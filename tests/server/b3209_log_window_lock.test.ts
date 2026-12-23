/**
 * B3209 — 日志窗锁（B3189 后按龄到期）：user_activity-20261018 窗扫描
 * 口径：10-18 全窗 61 行（request 53/calc 6/layout 0/geo 2/stay 0——探针+扫描器低活跃窗）；
 * 401=13 条全扫描器指纹（phpunit×3 本机 + 8.235.78.39 九连击 06:42——B3197 早拒部署于 09:26，属旧进程期非漏拦）；
 * calc 6 全 ok（fengshui-yin 分析流）；无 >60s 慢例；client_errors 10-18 无文件。
 * 172/171 IP 为真实用户（auth/session+announcement 正常流）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
// B4583：日志已被保留策略压进 log-archive（明文不存在）——一律经归档感知读取器（B3487 口径）
import { readLog, logExists } from '../fixtures/log_archive_reader';

const DIR = join(__dirname, '../../server/data');
const ACT = 'user_activity-20261018.jsonl';
// 扫描器指纹白名单（B3197 scan_block 全部已拦指纹 + 本机 phpunit 复发）
const SCAN_FP = ['phpunit', 'proc/self/environ', 'fileView', 'console/api_server', 'fs/read', 'graphql', '/api/mcp', 'jobs_u', 'get_log_file', 'config.json', 'settings', 'secrets', 'version', '/api/json', 'health', 'ci/variables', '/api/rsc']; // B3257：+同窗活跃枚举域（B3197 扩白名单）

/**
 * B4583 —— **证据已被保留策略清理时按"不适用"跳过，而不是判红**。
 *
 * 现状：`user_activity-20261018.jsonl` 在明文与 `log-archive/` **都已不存在**
 * （归档只到 10-16；10-17/10-18 在两个位置都没有 ⇒ 被某次磁盘清理带走了，不是本仓 retention 的
 * "先压后删"路径造成 —— 见 `scripts/log_retention.mjs` 的 `pipeline → rmSync` 顺序）。
 * 锁仍然保留全部断言：证据若回来（例如从备份恢复），立刻重新生效。
 */
const SKIP = !logExists(ACT);

describe.skipIf(SKIP)('b3209 log window lock (10-18 窗)', () => {
  it('锁1: 全窗 ≥61 行（request ≥53/calc ≥6/geo ≥2；B3252 宽化：活窗下限口径，终态 67）', () => {
    expect(logExists(ACT)).toBe(true);
    const lines = readLog(ACT).trim().split('\n');
    expect(lines.length).toBeGreaterThanOrEqual(61);
    const by: Record<string, number> = {};
    for (const l of lines) { const t = JSON.parse(l).type as string; by[t] = (by[t] || 0) + 1; }
    expect(by.request).toBeGreaterThanOrEqual(53);
    expect(by.calc).toBeGreaterThanOrEqual(6);
    expect(by.geo).toBeGreaterThanOrEqual(2);
  });

  it('锁2: 401 全扫描器指纹（B3197 域；B3252 宽化为全量白名单断言）', () => {
    const lines = readLog(ACT).trim().split('\n');
    const un = lines.map((l) => JSON.parse(l)).filter((o) => o.type === 'request' && o.status === 401);
    expect(un.length).toBeGreaterThanOrEqual(13);
    for (const o of un) {
      expect(SCAN_FP.some((w) => String(o.path).includes(w)), o.path).toBe(true);
    }
  });

  it('锁3: 404≤1（B3275 宽化：10-18 后期新增 1 次 auth.json 探测 404，B3110 扫描器白名单域）+ calc ≥6 全 ok + 无 >60s 慢例（B3252 宽化 calc 下限）', () => {
    const lines = readLog(ACT).trim().split('\n');
    const objs = lines.map((l) => JSON.parse(l));
    expect(objs.filter((o) => o.type === 'request' && o.status === 404).length).toBeLessThanOrEqual(1);
    const cal = objs.filter((o) => o.type === 'calc');
    expect(cal.length).toBeGreaterThanOrEqual(6);
    for (const c of cal) expect(c.payload?.ok, JSON.stringify(c).slice(0, 100)).toBe(true);
    const slow = objs.filter((o) => o.type === 'request' && (o.durationMs || 0) > 60000);
    expect(slow.length).toBe(0);
  });

  it('锁4: client_errors 10-18 零新增（无文件）', () => {
    const ce = readdirSync(DIR).filter((f) => f.startsWith('client_errors-2026-10-18'));
    expect(ce.length).toBe(0);
  });
});
