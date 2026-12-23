/**
 * B3062 锁：日志窗扫描（10-16 全天窗 715 行，B3057 后新增）
 * 结论=零新增缺陷：calc 33=32ok+1bad（fengshui-yin 520 单例=同 B3057 同一事件 ts 1792132019454，
 *   复发规则「同窗≥2 或连续窗」未触发→维持观察不立案）；xingpan 22.0s=沿观察项（<38.4s 历史峰值）；
 *   geo 11/map 4/layout 2/stay 41 正常；chat_log 无新窗。
 */
import { describe, it, expect } from 'vitest';
import { readLog } from '../fixtures/log_archive_reader.ts';

describe('B3062 日志窗', () => {
  // B3594：日志保留会压缩 >7 天日志 → 统一走归档感知读取器（B3487）
  const lines = readLog('user_activity-20261016.jsonl').split('\n').filter(Boolean);

  it('1.1 calc 全 ok 除 fengshui-yin 520 单例（同事件不重复计）', () => {
    const calc = lines.map((l: string) => { try { return JSON.parse(l); } catch { return null; } })
      .filter((e) => e && e.type === 'calc') as Array<{ payload: Record<string, unknown> }>;
    expect(calc.length).toBeGreaterThanOrEqual(33); // B3252 宽化：活窗持续增长（终态 56）
    const bad = calc.filter((e) => !e.payload.ok);
    expect(bad.length).toBe(1);
    expect(bad[0].payload.engine).toBe('fengshui-yin');
    expect(bad[0].payload.status).toBe(520);
  });

  it('1.2 无 error 型事件新增', () => {
    const errs = lines.map((l: string) => { try { return JSON.parse(l); } catch { return null; } })
      .filter((e) => e && String(e.type).toLowerCase().includes('error'));
    expect(errs).toEqual([]);
  });
});
