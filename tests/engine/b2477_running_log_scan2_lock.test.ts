/** B2477 锁：10-07/10-08 运行日志例行扫描二（守则7 隔批职责）
 *
 * 扫描面：user_activity-20261007/08.jsonl（2798 事件）+ client_errors-2026-10-07.jsonl（17 条）。
 * 实测结论：16 条 /api/calculate 401 auth（16 个不同匿名 session 各 1 次，间隔 33-173s=
 * 未登录访客探测流量，非同 session 循环重试）；client_errors 17 条=13 授权过期 401 +
 * 3 分析失败同源 + 1 未持 mingli 授权 403——全部为 userEnforce 付费门控按设计拦截，
 * parseApiError 转译提示正确，无引擎/前端错误缺陷。
 */
import { describe, it, expect } from 'vitest';
import { basename } from 'node:path';
import { logExists, readLog, listLogs } from '../fixtures/log_archive_reader.ts';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

function jsonlLines(f: string): unknown[] {
  if (!logExists(basename(f))) return [];   // B3487：明文或归档 .gz
  return readLog(basename(f)).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

describe('B2477 运行日志例行扫描二（10-07/10-08）', () => {
  it('锁1 401 auth 事件为匿名分散探测（16 session 各 1 次，无循环重试缺陷）', () => {
    const events = [...jsonlLines('server/data/user_activity-20261007.jsonl'), ...jsonlLines('server/data/user_activity-20261008.jsonl')] as Array<Record<string, unknown>>;
    const auth401 = events.filter((e) => JSON.stringify(e).includes('"auth"') && JSON.stringify(e).includes('401'));
    expect(auth401.length).toBe(16);
    const sessions = new Set(auth401.map((e) => (e as { sessionId?: string }).sessionId));
    expect(sessions.size).toBe(16); // 每 session 恰 1 次 → 非自动重试循环
  });

  it('锁2 client_errors 10-07 共 17 条且全部为授权拦截语义（无渲染/计算崩溃）', () => {
    const errs = jsonlLines('server/data/client_errors-2026-10-07.jsonl') as Array<{ message?: string }>;
    expect(errs.length).toBe(17);
    for (const e of errs) {
      expect(e.message).toMatch(/授权|登录/);
    }
  });

  it('锁3 client_errors 最新文件 ≥10-08（B2524 演进口径：网络瞬断域；B3256 宽化）', () => {
    const errs = listLogs('client_errors-').filter((f) => /^client_errors-\d{4}-\d{2}-\d{2}\.jsonl$/.test(f)).sort();
    // B3256 宽化：10-16 新窗 3 条=生产网络瞬断（2×引擎动态 import Failed to fetch @xm365.top + 1×阴宅 520），非渲染/计算崩溃——B2524 同型演进
    expect(errs[errs.length - 1] >= 'client_errors-2026-10-08.jsonl').toBe(true);
    // 10-08 全量复核（B2520 扫描七口径）：1 条且为 Cesium 模块加载网络失败
    const oct08 = jsonlLines('server/data/client_errors-2026-10-08.jsonl') as Array<{ message?: string }>;
    expect(oct08.length).toBe(1);
    expect(oct08[0].message).toContain('Cesium');
  });
});
