import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianHuolingXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

/**
 * B2700 — 火星铃星入限吉凶诀锁（台账 565）
 * 语证：《紫微斗数全书》火星篇 L2942-2949 / 铃星篇 L2959-2966 / 火铃二星篇 L2979-2984：
 *   火星吉「火星得地限宫逢，喜气盈门百事通」/凶「火星一宿最乖张，无事官灾闹一场」
 *   铃星吉「贪狼相遇福还多；更加入庙逢诸吉，富贵声扬处处歌」/凶「守临二限必癫狂；若无吉曜来相照，未免招灾惹祸殃」
 * 口径：流年命宫坐火星/铃星；吉=贪狼同宫/对照（火贪铃贪）；火星得地=庙旺；铃星凶=陷+无吉曜。
 * 盘须传真实 yearGan（火铃按年支三合+时辰安星）。keyYearTags 第 24 家族。
 */
const GAN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const mk = (y: number, m: number, d: number, h: number) =>
  calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: GAN[(y - 4) % 10], yearZhi: '', gender: 'male' } as any);

describe('B2700 火星铃星入限吉凶诀', () => {
  it('锁1：火贪格——1980庚-03-15 h0 流年寅火星会贪狼 → 福还多', () => {
    const c = mk(1980, 3, 15, 0);
    const tags = detectLiunianHuolingXianTrigger('寅', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('福还多');
    expect(tags[0]).toContain('篇');
  });

  it('锁2：火星得地——1980庚-03-15 h1 流年卯火星庙旺 → 百事通', () => {
    const c = mk(1980, 3, 15, 1);
    const tags = detectLiunianHuolingXianTrigger('卯', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('百事通');
  });

  it('锁3：铃星入庙——1980庚-03-15 h0 流年寅铃星庙 → 富贵声扬', () => {
    const c = mk(1980, 3, 15, 0);
    const tags = detectLiunianHuolingXianTrigger('寅', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('入庙');
  });

  it('锁4：火星失地——1980庚-03-15 h5 流年未火星空宫 → 官灾', () => {
    const c = mk(1980, 3, 15, 5);
    const tags = detectLiunianHuolingXianTrigger('未', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('官灾');
  });

  it('锁5：铃星凶——1980庚-03-15 h4 流年寅铃星空宫 → 招灾惹祸殃', () => {
    const c = mk(1980, 3, 15, 4);
    const tags = detectLiunianHuolingXianTrigger('寅', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('祸殃');
  });

  it('锁6：门控+接线锚——非火铃宫→0；keyYearTags 第 24 家族', () => {
    const c = mk(1980, 3, 15, 0);
    expect(detectLiunianHuolingXianTrigger('子', c).length).toBe(0);
    const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('detectLiunianHuolingXianTrigger(zhi, chart)');
    expect(src).toContain('贪狼相遇福还多更加入庙逢诸吉');
  });
});
