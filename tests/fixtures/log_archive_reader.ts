import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';

/**
 * B3487 — 日志证据的「归档感知」读取器（测试基础设施）
 *
 * 背景：2026-10-22 磁盘清理把 ≤10-15 的 `server/data/user_activity-*.jsonl` 压缩到
 * `server/data/log-archive/*.jsonl.gz`（564MB → 309MB），而 5 个历史日志锁直接按明文路径读取 →
 * 全仓分片跑出 6 个失败（证据还在，只是换成了 .gz）。
 *
 * 口径：**证据不删、只压缩**。测试统一经本模块读取，明文存在读明文，否则回落归档 .gz，
 * 两者都没有才算「证据缺失」（调用方断言 false 即可，错误信息里给出两个查找路径）。
 */

const ROOT = resolve(__dirname, '../..');
const DATA = join(ROOT, 'server', 'data');
const ARCHIVE = join(DATA, 'log-archive');

/** 明文或归档的绝对路径；都没有返回 null */
export function logPath(name: string): string | null {
  const plain = join(DATA, name);
  if (existsSync(plain)) return plain;
  const gz = join(ARCHIVE, `${name}.gz`);
  if (existsSync(gz)) return gz;
  return null;
}

/** 是否存在（明文或归档） */
export function logExists(name: string): boolean {
  return logPath(name) !== null;
}

/** 读取全文（明文或自动 gunzip） */
export function readLog(name: string): string {
  const p = logPath(name);
  if (!p) {
    throw new Error(`日志证据缺失：既无 server/data/${name} 也无 server/data/log-archive/${name}.gz`);
  }
  const buf = readFileSync(p);
  return p.endsWith('.gz') ? gunzipSync(buf).toString('utf8') : buf.toString('utf8');
}

/** 按前缀列出（明文 + 归档），返回去重后的文件名（如 `user_activity-20261007.jsonl`） */
export function listLogs(prefix: string): string[] {
  const out = new Set<string>();
  if (existsSync(DATA)) {
    for (const f of readdirSync(DATA)) if (f.startsWith(prefix)) out.add(f);
  }
  if (existsSync(ARCHIVE)) {
    for (const f of readdirSync(ARCHIVE)) {
      if (!f.startsWith(prefix)) continue;
      out.add(f.endsWith('.gz') ? f.slice(0, -3) : f);
    }
  }
  return [...out].sort();
}
