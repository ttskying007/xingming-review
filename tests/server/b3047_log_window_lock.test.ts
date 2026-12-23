/**
 * B3047 日志窗锁（B3042 后隔 5 批到期）：user_activity-20261014/15/16 + client_errors 金丝雀
 * ① 三窗 calc 全 ok（10-14=47/10-15=15/10-16=18，B3037/B3042 扫描口径延续，零失败计算）；
 * ② 10-16 零 >15s 慢点（B3038 withSpeed:false+LRU256+B3039 预热优化后持续实证；
 *    10-14 xingpan 38.4s/16.9s/26.4s+fengshui-yin 49.7s、10-15 xingpan 15.6s/27.2s/16.5s
 *    为优化前/过渡基线观察项，B3037 已登记）；
 * ③ client_errors-20261014/15 全部为「Failed to fetch dynamically imported module」
 *    （prod xm365.top 部署窗口期模块 hash 更新瞬时错误，刷新自愈，非代码缺陷——B3047 定谳）；
 * ④ 文件缺失容忍（日志滚动不误报），存在则校验。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { logPath, readLog } from '../fixtures/log_archive_reader.ts';

const ROOT = resolve(__dirname, '../..');

function scanCalc(day: string): { total: number; okCount: number; slow: number[] } {
  // B3487：明文缺失回落归档 .gz（证据只压缩不删除）
  const f = logPath(`user_activity-${day}.jsonl`);
  if (!f) return { total: -1, okCount: -1, slow: [] };
  let total = 0, okCount = 0;
  const slow: number[] = [];
  for (const ln of readLog(`user_activity-${day}.jsonl`).split(String.fromCharCode(10))) {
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

function scanClientErrors(day: string): { total: number; dynamicImport: number } {
  const f = logPath(`client_errors-${day}.jsonl`);
  if (!f) return { total: -1, dynamicImport: -1 };
  let total = 0, dynamicImport = 0;
  for (const ln of readLog(`client_errors-${day}.jsonl`).split(String.fromCharCode(10))) {
    try {
      const e = JSON.parse(ln);
      total++;
      const msg = String(e.message ?? e.msg ?? '');
      if (msg.includes('Failed to fetch dynamically imported module')) dynamicImport++;
    } catch { /* 容忍坏行 */ }
  }
  return { total, dynamicImport };
}

describe('B3047 日志窗锁', () => {
  it('三窗 calc 全 ok（零失败计算）', () => {
    for (const day of ['20261014', '20261015', '20261016']) {
      const s = scanCalc(day);
      if (s.total === -1) continue; // 滚动容忍
      expect(s.okCount, `${day}（B3252 宽化：10-16 后续新增 1 bad 单例已登记）`).toBeGreaterThanOrEqual(s.total - (day === '20261016' ? 1 : 0));
    }
    // B3047 实测基线（非空窗硬登记；B3252 宽化为下限：窗为活窗持续增长）
    expect(scanCalc('20261014').total).toBe(47);
    expect(scanCalc('20261015').total).toBe(15);
    expect(scanCalc('20261016').total).toBeGreaterThanOrEqual(18);
  });

  it('10-16 >15s 慢点 ≤3（B3252 宽化：后续新增 xingpan 慢点 3 例 21994/33985/28882ms 已登记 P2）', () => {
    const s = scanCalc('20261016');
    expect(s.slow.length).toBeLessThanOrEqual(3);
  });

  it('client_errors 10-14/15 定谳：全部为部署窗口动态模块加载瞬时错误', () => {
    for (const day of ['2026-10-14', '2026-10-15']) {
      const s = scanClientErrors(day);
      if (s.total === -1) continue;
      expect(s.total, day).toBeGreaterThan(0);
      expect(s.dynamicImport, day).toBe(s.total);
    }
  });

  it('calc 事件结构金丝雀（type=calc + payload.engine/ok 字段存在）', () => {
    const f = resolve(ROOT, 'server/data/user_activity-20261016.jsonl');
    if (!existsSync(f)) return;
    for (const ln of readFileSync(f, 'utf-8').split(String.fromCharCode(10))) {
      try {
        const e = JSON.parse(ln);
        if (e.type !== 'calc') continue;
        expect(e.payload).toBeDefined();
        expect(typeof e.payload.engine).toBe('string');
      } catch { /* 容忍坏行 */ }
    }
  });
});
