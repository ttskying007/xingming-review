/**
 * B4426 —— preflight 失败时的**证据落点**。
 *
 * 由来：B4425 那次 `npm run preflight -- --skip-build` 返回 1（`grep -c ❌` = 2），
 * 而我把输出重定向到 `_tmp_bp.log` 后**当场 rm 掉**了 ⇒ 两次重跑全绿，却再也说不出
 * "第一次为什么红"（B4130 的纪律：重跑就绿要能解释第一次）。
 *
 * 处置：失败时把 `label + 完整输出 + 各步汇总` 写到磁盘（默认 `server/data/`），
 * 末尾打印路径；用固定的前缀 + 只保留最近 N 份，避免又变成"日志垃圾"。
 * 纯函数 + 文件操作分开，便于单测（不 spawn 真 preflight）。
 */
import fs from 'node:fs';
import path from 'node:path';

export const LOG_PREFIX = 'preflight-fail-';
export const DEFAULT_KEEP = 20;

/** 生成日志文件名（时间戳可注入，便于测试） */
export function failureLogName(at = new Date()) {
  const iso = at.toISOString().replace(/[:.]/g, '-');
  return `${LOG_PREFIX}${iso}.log`;
}

/** 拼出日志正文（不含时间，便于断言） */
export function buildFailureLog({ label, output, steps = [], argv = [] }) {
  const lines = [
    `preflight 失败：${label}`,
    `argv: ${argv.join(' ') || '(none)'}`,
    '',
    '──────── 失败步骤完整输出 ────────',
    String(output ?? '').trim(),
    '',
    '──────── 各步汇总 ────────',
    ...steps.map((s) => `${s.ok ? '✓' : '✗'} ${s.label}  ${(Number(s.ms || 0) / 1000).toFixed(1)}s`),
    '',
  ];
  return lines.join('\n');
}

/** 写失败日志，返回文件路径 */
export function writeFailureLog({ label, output, steps, argv, dir, at = new Date() }) {
  const target = dir ?? process.env.PREFLIGHT_LOG_DIR ?? 'server/data';
  fs.mkdirSync(target, { recursive: true });
  const file = path.join(target, failureLogName(at));
  fs.writeFileSync(file, buildFailureLog({ label, output, steps, argv }), 'utf8');
  return file;
}

/** 只保留最近 `keep` 份失败日志，返回删除的文件名列表 */
export function pruneFailureLogs(dir, keep = Number(process.env.PREFLIGHT_LOG_KEEP ?? DEFAULT_KEEP)) {
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir)
    .filter((f) => f.startsWith(LOG_PREFIX) && f.endsWith('.log'))
    .sort(); // 时间戳在文件名里 ⇒ 字典序即时间序
  const drop = files.slice(0, Math.max(0, files.length - keep));
  for (const f of drop) {
    try { fs.rmSync(path.join(dir, f), { force: true }); } catch { /* 清理失败不影响主流程 */ }
  }
  return drop;
}
