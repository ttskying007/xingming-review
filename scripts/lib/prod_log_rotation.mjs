/**
 * B5063 —— 生产日志轮转（`server/data/prod.log`）
 *
 * 现场（2026-11-24）：`prod.log` **181,510 行 / 13.4MB，不到一天**，而且**从不轮转**——
 * 它由 `start:prod` 用 `openSync(LOG_FILE,'a')` 打开后一直 append：
 *   · 一天 13MB ⇒ 一周 ~90MB、一月 ~400MB；
 *   · 本仓已经历过一次"磁盘写满 → 大批测试 ENOSPC 假红"（B3556），当时盘上只剩 7.4GB 临时目录。
 * `logs:retention` 只管 `user_activity/chat_log/client_errors/server_errors`（按天文件），
 * **不含 prod.log**，所以这条增长没有任何机制兜着。
 *
 * 口径：
 *   · 轮转发生在**启动时**（`start:prod` 打开 fd 之前）——进程运行中重命名自己的 stdout 会被
 *     fd 钉住（POSIX 语义），启动时做既安全又不会丢行；
 *   · 超过 `PROD_LOG_MAX_MB`（默认 20）才轮转；保留 `PROD_LOG_KEEP`（默认 3）份
 *     （`prod.log.1` 最新 … `prod.log.N` 最旧）；
 *   · 都不存在/不够大 ⇒ 一步都不做（dry 结果可断言）。
 *
 * 纯函数 `planProdLogRotation` 只算"谁改成谁"，`rotateProdLogIfNeeded` 才碰磁盘——
 * 便于单测在没有大文件的情况下覆盖全部边界。
 */
import fs from 'node:fs';
import path from 'node:path';

/** 默认上限（MB）与保留份数（可 env 覆盖；函数内现读，B4174） */
export function prodLogMaxBytes(env = process.env) {
  const mb = Number(env?.PROD_LOG_MAX_MB);
  const value = Number.isFinite(mb) && mb > 0 ? mb : 20;
  return Math.round(value * 1024 * 1024);
}

export function prodLogKeep(env = process.env) {
  const n = Number(env?.PROD_LOG_KEEP);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 3;
}

/**
 * 规划轮转（纯函数，不碰磁盘）。
 *
 * @param {{file:string, sizeBytes:number, maxBytes:number, keep:number, exists?:(p:string)=>boolean}} input
 * @returns {{rotate:boolean, sizeBytes:number, maxBytes:number, keep:number,
 *            steps:{from:string,to:string}[], drop:string[]}}
 */
export function planProdLogRotation(input) {
  const { file, sizeBytes, maxBytes, keep } = input;
  const exists = input.exists ?? (() => false);
  const base = {
    rotate: false,
    sizeBytes,
    maxBytes,
    keep,
    steps: [],
    drop: [],
  };
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return base;
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) return base;
  if (!Number.isFinite(keep) || keep < 1) return base;
  if (sizeBytes < maxBytes) return base;

  const steps = [];
  const drop = [];
  // 最旧的一份（prod.log.<keep>）让位：它要么被下一份挤掉，要么不存在
  const oldest = `${file}.${keep}`;
  if (exists(oldest)) drop.push(oldest);
  // 从新到旧依次改名：prod.log.k -> prod.log.(k+1)
  for (let i = keep - 1; i >= 1; i -= 1) {
    const from = `${file}.${i}`;
    if (exists(from)) steps.push({ from, to: `${file}.${i + 1}` });
  }
  steps.push({ from: file, to: `${file}.1` });
  return { rotate: true, sizeBytes, maxBytes, keep, steps, drop };
}

/**
 * 真跑轮转（启动时调用）。任何失败都**不阻断启动**（日志是辅助，不是前置条件），
 * 但要把原因打印出来，别静默。
 */
export function rotateProdLogIfNeeded(file = process.env.PROD_LOG_FILE || 'server/data/prod.log', opts = {}) {
  const exists = (p) => {
    try {
      return fs.existsSync(p);
    } catch {
      return false;
    }
  };
  let sizeBytes = 0;
  try {
    sizeBytes = exists(file) ? fs.statSync(file).size : 0;
  } catch (e) {
    return { rotated: false, reason: `stat 失败：${e?.message ?? e}`, plan: null };
  }
  const plan = planProdLogRotation({
    file,
    sizeBytes,
    maxBytes: opts.maxBytes ?? prodLogMaxBytes(opts.env ?? process.env),
    keep: opts.keep ?? prodLogKeep(opts.env ?? process.env),
    exists,
  });
  if (!plan.rotate) return { rotated: false, reason: '未达上限', plan };

  try {
    for (const d of plan.drop) {
      try {
        fs.rmSync(d, { force: true });
      } catch {
        /* 删不掉不影响改名 */
      }
    }
    for (const s of plan.steps) {
      if (!exists(s.from)) continue;
      fs.renameSync(s.from, s.to);
    }
  } catch (e) {
    return { rotated: false, reason: `轮转失败：${e?.message ?? e}`, plan };
  }
  return { rotated: true, reason: 'ok', plan };
}

/** 可读摘要（启动日志一行） */
export function describeRotation(result) {
  if (!result?.rotated) return null;
  const mb = (result.plan.sizeBytes / 1024 / 1024).toFixed(1);
  return `已轮转（原 ${mb}MB ≥ 上限 ${(result.plan.maxBytes / 1024 / 1024).toFixed(0)}MB，保留 ${result.plan.keep} 份）`;
}

export function prodLogPathForTest(dir, name = 'prod.log') {
  return path.join(dir, name);
}
