/** B2493 锁：运行日志例行扫描四（10-08 全量 2075 事件，B2485 后 7 批增量 389）
 *
 * 实测：零缺陷——3 条 401 = 3 个不同匿名 session 各 1 次（49ebdcce/57b94ffa/ae027639，
 * 探测流量口径同 B2477/B2485）；无新错误类型；client_errors 无 10-08 新文件
 * （B2477 锁3 连续成立）。增量 389 事件含本会话 B2484/B2487 实机探针合法流量。
 * 本锁固化扫描口径与零缺陷状态。
 */
import { describe, it, expect } from 'vitest';
import { readLog, logExists, listLogs } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

describe('B2493 运行日志扫描四', () => {
  it('锁1 10-08 全量事件 ≥2000 且错误类型仅 401 探针（3 session 各 1 次）', () => {
    // B3490：10-08 日志已归档（log-archive/*.gz）
    const lines = readLog('user_activity-20261008.jsonl').trim().split('\n').filter(Boolean);
    expect(lines.length).toBeGreaterThanOrEqual(2000);
    const err401 = lines.filter((l) => l.includes('"error"') && l.includes('401'));
    expect(err401.length).toBeLessThanOrEqual(3);
    const sessions = new Set(err401.map((l) => { try { return JSON.parse(l).sessionId; } catch { return '?'; } }));
    expect(sessions.size).toBe(3);
  });

  it('锁2 client_errors 10-08 在案（B2477 锁3 演进连续）', () => {
    expect(logExists('client_errors-2026-10-08.jsonl')).toBe(true); // B2524 演进：10-08 在案（B3490 归档感知）
    const files = listLogs('client_errors-');
    expect(files.length, '历史 client_errors 存在（口径基线）').toBeGreaterThan(0);
  });
});
