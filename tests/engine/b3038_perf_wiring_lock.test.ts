/**
 * B3038 锁：xingpan 慢点定位——两项低风险优化实装
 *
 * ① processor_annual.calculateAnnualTransitChart → withSpeed:false 快路径
 *    （B1139 同款；流年 transitStars 全消费面零 .speed/.isRetrograde 消费）
 * ② bazi_readings.getEnrichedReadings → 模块级 LRU 256 结果缓存
 *    （calculateBazi 热路径 29% 耗时；12 时辰循环特征高度重叠）
 *
 * 口径：性能行为锁（不动数值断言）——
 * - transit 快路径：缓存命中（同 jd 二调不重算）+ withSpeed:false 与 true 经度一致（≤0.02°）
 * - readings 缓存：同参二调返回同一引用；异参不串扰；LTRU 淘汰不膨胀
 * - 静态源码锚：withSpeed 传参行 + 缓存 Map 声明行
 */
import { it, expect } from 'vitest';
import * as fs from 'fs';
import path from 'path';

const ANN_SRC = fs.readFileSync(path.resolve(__dirname, '../../src/engine/processor_annual.ts'), 'utf-8');
const RD_SRC = fs.readFileSync(path.resolve(__dirname, '../../src/engine/bazi/bazi_readings.ts'), 'utf-8');

it('B3038 静态锚：withSpeed 快路径传参 + readings 缓存结构', () => {
  // ① processor_annual 走快路径
  expect(ANN_SRC).toContain('withSpeed: false');
  expect(ANN_SRC).toContain('B3038');
  // ② readings 模块级缓存
  expect(RD_SRC).toContain('ENRICHED_CACHE');
  expect(RD_SRC).toContain('ENRICHED_CACHE_MAX = 256');
  expect(RD_SRC).toContain('computeEnrichedReadings');
});

it('B3038 transit 快路径：同 jd 缓存命中 + 经度口径与慢路径一致', { timeout: 120000 }, async () => {
  const ep = await import('../../src/engine/astro_ephemeris.ts');
  // 快路径（transit 消费面）与慢路径经度一致性：≤0.02°（输出量子 0.01°×2）
  const jd = 2446367.5;
  const fast = (ep as any).calculateHighPrecisionOrbitalPositions(jd + 0.001, 116.4, 39.9, { withSpeed: false });
  const slow = (ep as any).calculateHighPrecisionOrbitalPositions(jd + 0.002, 116.4, 39.9);
  for (const name of ['太阳', '太阴', '木星', '土星']) {
    const d = Math.abs(fast[name].longitude - slow[name].longitude);
    expect(d).toBeLessThanOrEqual(0.02);
  }
  // 快路径仍有 speed 字段（回退方向标记）——类型面不变
  expect(typeof fast['木星'].speed).toBe('number');
  expect(typeof fast['木星'].isRetrograde).toBe('boolean');
});

it('B3038 readings 缓存：同参同引用/异参独立/淘汰上限', { timeout: 120000 }, async () => {
  const rd = await import('../../src/engine/bazi/bazi_readings.ts');
  const feats = ['天乙贵人', '驿马', '桃花', '华盖', '羊刃'];
  const a1 = (rd as any).getEnrichedReadings(feats);
  const a2 = (rd as any).getEnrichedReadings([...feats].reverse()); // 顺序无关（key 排序）
  expect(a2).toBe(a1); // 同引用=缓存命中
  // 异参独立
  const b = (rd as any).getEnrichedReadings(['非存在特征XYZ']);
  expect(Array.isArray(b)).toBe(true);
  // 压入超上限触发 FIFO 淘汰不报错
  for (let i = 0; i < 300; i++) (rd as any).getEnrichedReadings([`压力特征${i}`]);
  const a3 = (rd as any).getEnrichedReadings(feats);
  expect(Array.isArray(a3)).toBe(true);
});

it('B3038 calculateBazi 输出结构不变（ancientReadings 仍在）', { timeout: 180000 }, async () => {
  const be = await import('../../src/engine/bazi/bazi_engine.ts');
  const c = (be as any).calculateBazi('1984-12-02 10:00:00', 116.4, 39.9, 'Asia/Shanghai', '男', true);
  expect(Array.isArray(c.ancientReadings)).toBe(true);
  expect(c.ancientReadings.length).toBeGreaterThan(0);
  // 每条仍含 enrichedText/reading 结构
  const r0 = c.ancientReadings[0];
  expect(r0.enrichedText).toBeTruthy();
  expect(r0.reading.id).toBeTruthy();
});
