/**
 * B3152 — 羊陀二星总论+羊陀火铃四星总论玉蟾段补装锁
 * 语证：《紫微斗数全书》卷一（wikisource）——
 *   【羊陀二星总论】玉蟾先生曰：「怕临兄弟、田宅、父母三宫」「忌同日月则伤亲损目；
 *   刑并桃花则风流惹祸；刑与暗同行招暗疾而坏目；忌与杀暗同度招凌辱而生暗疾；
 *   权刑合杀疾病官厄不免；贪耗流年面上刺痕。二限更遇此，灾害不时而生也」。
 *   【羊陀火铃四星总论】玉蟾先生歌曰：「一名马扫星，又名短寿杀，君子失其权，小人犯
 *   刑法，孤独克六亲，灾祸常不歇，腰足唇齿伤，劳碌多蹇剥，破相又劳心，乞丐填沟壑」
 *   「武曲并贪狼，一世招凶恶」「疾厄若逢之，四时不离着」。
 * 判据：刑=擎羊、暗=巨门（化气曰暗）、杀暗=七杀/巨门；日月同宫限丑未；桃花=红鸾天喜
 *   咸池沐浴天姚。诚实登记不装：与火铃为凶伴只宜僧道（出家域）/合昌曲左右有暗痣眼痣
 *   （B2897 卷三辅弼格已覆盖）/忌贪狼合因花酒忘身（B2856 陀罗贪狼酒色成痨已覆盖同语义）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianShazonglunTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

describe('B3152 羊陀二星总论+四星总论玉蟾段', () => {
  it('锁1：源码锚——10 支语证句+诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('怕临兄弟田宅父母三宫）');
    expect(src).toContain('忌同日月则伤亲损目）');
    expect(src).toContain('刑并桃花则风流惹祸）');
    expect(src).toContain('刑与暗同行招暗疾而坏目）');
    expect(src).toContain('忌与杀暗同度招凌辱而生暗疾）');
    expect(src).toContain('权刑合杀疾病官厄不免）');
    expect(src).toContain('贪耗流年面上刺痕）');
    expect(src).toContain('乞丐填沟壑之戒');
    expect(src).toContain('武曲并贪狼一世招凶恶）');
    expect(src).toContain('疾厄若逢之四时不离着）');
    expect(src).toContain('B3152 修正：刑=擎羊、暗=巨门化气曰暗');
  });

  it('锁2：真盘命中——1986 丙寅盘田宅陀罗怕临三宫@辰(h0)/疾厄擎羊不离着@午(h2)', () => {
    const chart = calculateZiweiChart({ lunarYear: 1985, lunarMonth: 12, lunarDay: 30, hour: 0, yearGan: '丙', yearZhi: '寅', gender: 'male' });
    const tagsChen = detectLiunianShazonglunTrigger('辰', chart);
    expect(tagsChen.some((t) => t.includes('怕临兄弟田宅父母三宫'))).toBe(true);
    const chart2 = calculateZiweiChart({ lunarYear: 1985, lunarMonth: 12, lunarDay: 30, hour: 2, yearGan: '丙', yearZhi: '寅', gender: 'male' });
    expect(detectLiunianShazonglunTrigger('午', chart2).some((t) => t.includes('四时不离着'))).toBe(true);
  });

  it('锁3：真盘命中——1990 庚午盘@未(h4)四杀马扫星总注+@酉(h2)权刑合杀', () => {
    const chart = calculateZiweiChart({ lunarYear: 1990, lunarMonth: 8, lunarDay: 2, hour: 4, yearGan: '庚', yearZhi: '午', gender: 'female' });
    const tagsWei = detectLiunianShazonglunTrigger('未', chart);
    expect(tagsWei.some((t) => t.includes('一名马扫星'))).toBe(true);
    const chart2 = calculateZiweiChart({ lunarYear: 1990, lunarMonth: 8, lunarDay: 2, hour: 2, yearGan: '庚', yearZhi: '午', gender: 'female' });
    expect(detectLiunianShazonglunTrigger('酉', chart2).some((t) => t.includes('权刑合杀'))).toBe(true);
  });

  it('锁4：真盘命中——1983 癸亥盘@丑(h5)羊+日月伤亲损目；1984 甲子盘@卯(h0)刑暗同行；桃花风流@酉(h0)', () => {
    const chart = calculateZiweiChart({ lunarYear: 1983, lunarMonth: 1, lunarDay: 1, hour: 5, yearGan: '癸', yearZhi: '亥', gender: 'male' });
    expect(detectLiunianShazonglunTrigger('丑', chart).some((t) => t.includes('伤亲损目'))).toBe(true);
    const chart2 = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 2, lunarDay: 4, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'male' });
    expect(detectLiunianShazonglunTrigger('卯', chart2).some((t) => t.includes('刑与暗同行'))).toBe(true);
    const chart3 = calculateZiweiChart({ lunarYear: 1990, lunarMonth: 8, lunarDay: 2, hour: 0, yearGan: '庚', yearZhi: '午', gender: 'female' });
    expect(detectLiunianShazonglunTrigger('酉', chart3).some((t) => t.includes('风流惹祸'))).toBe(true);
  });
});
