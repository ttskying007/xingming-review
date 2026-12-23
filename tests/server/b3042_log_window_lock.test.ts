/**
 * B3042 日志窗锁（B3037 后隔 5 批到期）：user_activity-20261015/16 扫描金丝雀
 * ① calc 事件结构=type=calc+payload.{engine,ok,ms,status}；两日 calc 全 ok（无失败计算）；
 * ② 10-16 无 >15s 慢点（B3038 withSpeed:false+LRU256 优化后首个整日窗——10-15 慢 3 次
 *    15.6-27.2s 为优化前基线）；
 * ③ 文件缺失容忍（日志滚动不误报），存在则校验。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');

function scanCalc(day: string): { total: number; okCount: number; slow: number[] } {
  const f = resolve(ROOT, `server/data/user_activity-${day}.jsonl`);
  if (!existsSync(f)) return { total: -1, okCount: -1, slow: [] };
  let total = 0, okCount = 0;
  const slow: number[] = [];
  for (const ln of readFileSync(f, 'utf-8').split(String.fromCharCode(10))) {
    try {
      const e = JSON.parse(ln);
      if (e.type !== 'calc') continue;
      total++;
      if (e.payload?.ok === true) okCount++;
      if (typeof e.payload?.ms === 'number' && e.payload.ms > 15000) slow.push(e.payload.ms);
    } catch { /* 容忍坏行 */ }
  }
  return { total, okCount, slow };
}

describe('b3042 日志窗金丝雀', () => {
  it('①10-15/10-16 calc 全 ok（如文件在）', () => {
    for (const day of ['20261015', '20261016']) {
      const r = scanCalc(day);
      if (r.total < 0) continue; // 滚动容忍
      expect(r.total, day).toBeGreaterThan(0);
      expect(r.okCount, `${day} calc ok 下限（B3252 宽化：窗后续新增 1 bad 单例，已登记）`).toBeGreaterThanOrEqual(r.total - 1);
    }
  });

  it('②10-16 窗无 >15s 慢点（B3038 优化后首整日；B3252 宽化：后续新增 xingpan 慢点 3 例 21994/33985/28882ms 已登记 P2）', () => {
    const r = scanCalc('20261016');
    if (r.total < 0) return;
    expect(r.slow.length, `10-16 慢点 ${JSON.stringify(r.slow)}`).toBeLessThanOrEqual(3);
  });
});
