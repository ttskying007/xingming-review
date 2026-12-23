#!/usr/bin/env node
/**
 * B3594 — 日志保留策略（默认 dry-run）
 *
 * 需求来自真实的两次"磁盘写满"事故（B3556：C: 只剩 23MB → 整套测试 ENOSPC 假崩溃）：
 * 行为日志 `user_activity-*.jsonl` 约 **10MB/天**、`chat_log-*`/`client_errors-*`/`server_errors-*` 同量级累积，
 * 而仓库里没有任何自动保留策略——全靠人手 `log-archive/*.gz`。人手做过的事就必须留在命令里。
 *
 * 规则（都可调）：
 *   1. **只处理白名单文件名**（`user_activity-*` / `chat_log-*` / `client_errors-*` / `server_errors-*` / `yin_perf-*`），
 *      `*.jsonl` 之外一律不碰；**绝不**碰数据存储（history_data / history_full / config / license / case_library / customer_profiles）；
 *   2. 早于 `--days N`（默认 7）的文件 → gzip 成 `log-archive/<name>.gz`（已存在则跳过，不覆盖）；
 *   3. `log-archive/` 里早于 `--keep-archive N`（默认 90）天的 `.gz` → 删除；
 *   4. 默认 **dry-run**，只打印计划；`--apply` 才动文件。
 *
 * 用法：
 *   node scripts/log_retention.mjs                 # 计划
 *   node scripts/log_retention.mjs --apply         # 执行
 *   node scripts/log_retention.mjs --days 3 --keep-archive 30 --apply
 *   node scripts/log_retention.mjs --json          # 机读输出
 */
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (name, def) => {
  const i = args.indexOf(name);
  if (i < 0) return def;
  const v = Number(args[i + 1]);
  return Number.isFinite(v) ? v : def;
};
const APPLY = args.includes('--apply');
const JSON_OUT = args.includes('--json');
const DAYS = flag('--days', 7);
const KEEP_ARCHIVE = flag('--keep-archive', 90);
const DIR = process.env.LOG_DIR || path.resolve(process.cwd(), 'server', 'data');
const ARCHIVE = process.env.LOG_ARCHIVE_DIR || path.join(DIR, 'log-archive');

/** 白名单：只有这些前缀的 `.jsonl` 会被压缩/清理 */
const PATTERNS = [/^user_activity-\d+\.jsonl$/, /^chat_log-\d*\.jsonl$/, /^client_errors-\d+\.jsonl$/, /^server_errors-\d+\.jsonl$/, /^yin_perf-\d+\.jsonl$/];
const isWhitelisted = (name) => PATTERNS.some((re) => re.test(name));

/** 显式黑名单（即使未来白名单放宽，也绝不碰这些） */
const FORBIDDEN = [/^history_data/, /^history_full/, /^config\.json$/, /^license_data/, /^case_library/, /^user_profiles/, /^knowledge_base/, /^input_draft/, /customer_profiles/];
const isForbidden = (name) => FORBIDDEN.some((re) => re.test(name));

const cutoff = Date.now() - DAYS * 86400_000;
const archiveCutoff = Date.now() - KEEP_ARCHIVE * 86400_000;

const toGzip = [];
const toPrune = [];
let scannedBytes = 0;

if (existsSync(DIR)) {
  for (const name of readdirSync(DIR)) {
    if (!isWhitelisted(name)) continue;
    if (isForbidden(name)) continue;                       // 双保险
    const p = path.join(DIR, name);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (!st.isFile()) continue;
    scannedBytes += st.size;
    // 以 mtime 判断"这一天已经过去"；文件名里的日期不可靠（可能被手工改过）
    if (st.mtimeMs < cutoff) toGzip.push({ name, bytes: st.size, gz: `${name}.gz` });
  }
}

if (existsSync(ARCHIVE)) {
  for (const name of readdirSync(ARCHIVE)) {
    if (!name.endsWith('.gz')) continue;
    const p = path.join(ARCHIVE, name);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (!st.isFile()) continue;
    if (st.mtimeMs < archiveCutoff) toPrune.push({ name, bytes: st.size });
  }
}

const report = {
  ok: true,
  mode: APPLY ? 'apply' : 'dry-run',
  dir: DIR,
  archiveDir: ARCHIVE,
  olderThanDays: DAYS,
  keepArchiveDays: KEEP_ARCHIVE,
  scannedLogFilesBytes: scannedBytes,
  plannedGzip: toGzip,
  plannedPrune: toPrune,
  gzipSavedBytes: 0,
  prunedBytes: toPrune.reduce((a, f) => a + f.bytes, 0),
};

if (APPLY) {
  mkdirSync(ARCHIVE, { recursive: true });
  let saved = 0;
  for (const f of toGzip) {
    const src = path.join(DIR, f.name);
    const dst = path.join(ARCHIVE, f.gz);
    if (existsSync(dst)) {
      // 已归档过：只删原文件（保留归档，不覆盖）
      try { rmSync(src); saved += f.bytes; } catch { /* 删不掉就留着，下次再来 */ }
      continue;
    }
    try {
      await pipeline(createReadStream(src), createGzip({ level: 8 }), createWriteStream(dst));
      const gzBytes = statSync(dst).size;
      rmSync(src);
      saved += f.bytes - gzBytes;
    } catch {
      // 压缩失败：保留原文件（绝不先删再压）
    }
  }
  for (const f of toPrune) {
    try { rmSync(path.join(ARCHIVE, f.name)); } catch { /* 忽略 */ }
  }
  report.gzipSavedBytes = saved;
}

const line = JSON_OUT
  ? JSON.stringify(report)
  : [
    `目录：${report.dir}（归档：${report.archiveDir}）`,
    `模式：${report.mode} ｜ 待压缩(>${DAYS}天)：${report.plannedGzip.length} 个 ｜ 待清理归档(>${KEEP_ARCHIVE}天)：${report.plannedPrune.length} 个`,
    ...report.plannedGzip.slice(0, 10).map((f) => `   gzip ${f.name}（${(f.bytes / 1048576).toFixed(1)}MB）→ log-archive/${f.gz}`),
    ...report.plannedPrune.slice(0, 10).map((f) => `   rm   log-archive/${f.name}（${(f.bytes / 1048576).toFixed(1)}MB）`),
    APPLY ? `已回收约 ${(report.gzipSavedBytes + report.prunedBytes) / 1048576}MB` : '（dry-run：加 --apply 执行）',
  ].join('\n');
console.log(line);
