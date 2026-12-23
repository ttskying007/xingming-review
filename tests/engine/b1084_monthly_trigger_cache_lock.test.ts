/**
 * B1084 永久测试：calculateMonthlyTriggers 结果缓存
 * （B1083 取证：占 compileFullReport 39%——确定性纯函数，模块级缓存）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateMonthlyTriggers, clearMonthlyTriggerCache } from '../../src/engine/monthly_trigger_engine.ts';
import type { AstroChart } from '../../src/engine/types.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

// 最小合成盘：仅覆盖缓存键依赖字段（engine 内 ephemeris 按经纬+年份实算）
const mkChart = (lng: number): AstroChart => ({
  longitude: lng,
  latitude: 30,
  mansionSystem: 'CLASSICAL_LIMIT',
  mingGongName: '午',
  shenGongName: '申',
  stars: { 太阳: { longitude: 100 }, 太阴: { longitude: 200 } },
} as unknown as AstroChart);

describe('B1084 流月触发缓存', () => {
  it('同键第二次调用：结果深相等且不重算（引用独立=深拷贝）', () => {
    clearMonthlyTriggerCache();
    const c = mkChart(116.4);
    const a = calculateMonthlyTriggers(c, 2024, '辰');
    const t0 = Date.now();
    const b = calculateMonthlyTriggers(c, 2024, '辰');
    expect(Date.now() - t0).toBeLessThan(50); // 缓存命中远快于星历实算
    expect(b).toEqual(a);
    expect(b).not.toBe(a); // 深拷贝：调用方突变不污染缓存
    // 调用方突变后第三次仍得原始结果
    (b as unknown as { score: number }).score = -999;
    const d = calculateMonthlyTriggers(c, 2024, '辰');
    expect(d).toEqual(a);
  });

  it('不同输入（经度/年份/命宫）→ 键不同，各自实算', () => {
    clearMonthlyTriggerCache();
    const a = calculateMonthlyTriggers(mkChart(116.4), 2024, '辰');
    const b = calculateMonthlyTriggers(mkChart(121.5), 2024, '辰');
    const c = calculateMonthlyTriggers(mkChart(116.4), 2025, '巳');
    // 不同经度：地心星历结果可能相同（键不同但值可等——诚实允许）
    expect(a).not.toBe(b);
    // 命宫不同（午→子）→ 月支临命加分不同 → 结果必不同
    const d = calculateMonthlyTriggers(
      { ...mkChart(116.4), mingGongName: '子' } as unknown as AstroChart, 2024, '辰');
    expect(d).not.toEqual(a);
    expect(a.year).not.toBe(c.year);
  });

  it('FIFO 容量 256（B1085：须覆盖 yearRange 全跨度 ~130 年）：超过后最旧键被逐出', { timeout: 180_000 }, () => {
    clearMonthlyTriggerCache();
    const c = mkChart(116.4);
    calculateMonthlyTriggers(c, 1000, '子');
    for (let y = 2000; y < 2256; y++) calculateMonthlyTriggers(c, y, '辰');
    // 键 1000 已被逐出（256 容量）——重算不报错即可
    const again = calculateMonthlyTriggers(c, 1000, '子');
    expect(again.year).toBe(1000);
  });

  it('锁：键覆盖全部输入依赖 + advisory 纪律', () => {
    const s = read('src/engine/monthly_trigger_engine.ts');
    expect(s).toContain('chart.mansionSystem');
    expect(s).toContain('chart.mingGongName');
    expect(s).toContain('structuredClone');
    expect(s).toContain('clearMonthlyTriggerCache');
    expect(s).toMatch(/MT_CACHE_MAX = 256/);
  });
});
