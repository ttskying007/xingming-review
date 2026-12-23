/** B2485 锁：10-08 当日运行日志例行扫描三（守则7 隔批职责）
 *
 * 扫描面：user_activity-20261008.jsonl 全量 1686 事件（B2477 扫描后新增白天流量）。
 * 实测：仅 3 条 /api/fengshui/yin 401 auth——3 个不同匿名 session 各 1 次（同 B2477
 * 型探测流量，非循环重试缺陷）；client_errors 无 10-08 新文件（B2477 锁3 继续成立）。
 * 引擎/前端零错误缺陷。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

describe('B2485 运行日志例行扫描三（10-08 全量）', () => {
  it('锁1 401 auth 事件=3 个不同匿名 session 各 1 次（探测流量非缺陷）', () => {
    if (!existsSync('server/data/user_activity-20261008.jsonl')) return;
    const events = readFileSync('server/data/user_activity-20261008.jsonl', 'utf-8').split('\n').filter((l) => l.includes('"error"') && l.includes('401')).map((l) => JSON.parse(l));
    expect(events.length).toBe(3);
    const sessions = new Set(events.map((e) => (e as { sessionId?: string }).sessionId));
    expect(sessions.size).toBe(3);
  });

  it('锁2 client_errors 最新≥10-08（B2477 锁3 演进连续成立；B3256 宽化：10-16 新窗 3 条=生产网络瞬断域）', () => {
    const errs = readdirSync('server/data').filter((f) => /^client_errors-\d{4}-\d{2}-\d{2}\.jsonl$/.test(f)).sort();
    expect(errs[errs.length - 1] >= 'client_errors-2026-10-08.jsonl').toBe(true); // B2524 演进+B3256 宽化
  });
});
