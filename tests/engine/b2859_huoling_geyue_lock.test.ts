/**
 * B2859 — 流年火星铃星卷一问星歌曰族锁（台账七百二十一）
 * 语证锚（《紫微斗数全书》卷一火星希夷先生歌曰 L463-468 / 铃星希夷先生歌曰 L475-481）：
 *   火星：「更与羊陀会，襁褓必灾迍，过房出外养，二姓可延生」「若得贪狼会，旺地贵无伦，
 *   封侯居上将，勋业着边庭」「三方无杀破，中年后始兴」；
 *   铃星：「若与贪狼会，指日立边庭，庙地财官贵，陷地主孤贫」「羊陀若凑合，其刑大不清，
 *   孤单并弃祖，残伤带疾人」「七杀主阵亡，破军财屋倾，廉宿羊刑会，劫空主刀兵，或遇贪狼宿，官禄亦不宁」。
 * 与 B2700（篇内入限吉凶诀 L2942/L2959）互补不重复：本族走卷一问星歌曰语义。
 * 真锚（探测实证）：
 *   A92 火星@寅同宫贪狼（流寅火贪同宫·会贪狼支）；
 *   C84 火星@寅（三方寅午戌无杀破→中年兴支）；F75 火星@酉同宫廉贞破军（廉破会火）；
 *   B86 铃星@卯同宫武曲七杀（七杀主阵亡支）；A92 铃星@戌同宫破军陀罗（破军财屋倾+羊陀凑合支）；
 *   F75 铃星@戌同宫文昌左辅（无杀冲照无同宫凶星→铃贪会照否定态）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianHuolingGeYueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2859 流年火星铃星卷一歌曰族', () => {
  it('锁1：源码锚——触发器+歌曰语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianHuolingGeYueTrigger');
    expect(src).toContain('襁褓必灾迍');
    expect(src).toContain('旺地贵无伦');
    expect(src).toContain('中年后始兴');
    expect(src).toContain('指日立边庭');
    expect(src).toContain('其刑大不清');
    expect(src).toContain('七杀主阵亡');
    expect(src).toContain('破军财屋倾');
    expect(src).toContain('劫空主刀兵');
    expect(src).toContain('官禄亦不宁');
    expect(src).toContain('keyYearTags.push(...detectLiunianHuolingGeYueTrigger(zhi, chart)); // B2859');
  });

  it('锁2：火星贪狼同宫庙旺封侯——1984甲寅盘 h=3 火贪@辰庙 真锚', () => {
    const c = buildChart(1984, 6, 10, '甲', '寅', 3);
    const t = detectLiunianHuolingGeYueTrigger('辰', c);
    expect(t.some((x) => x.includes('旺地贵无伦') && x.includes('封侯居上将'))).toBe(true);
  });

  it('锁3：火星三方无杀破中年兴——1992壬寅盘 h=0@丑 真锚 + 铃星七杀阵亡——1986 真锚', () => {
    const c92 = buildChart(1992, 3, 15, '壬', '寅', 0);
    const t = detectLiunianHuolingGeYueTrigger('丑', c92);
    expect(t.some((x) => x.includes('三方无杀破') && x.includes('中年后始兴'))).toBe(true);
    const c86 = buildChart(1986, 2, 8, '丙', '寅', 0);
    const t86 = detectLiunianHuolingGeYueTrigger('卯', c86);
    expect(t86.some((x) => x.includes('铃星') && x.includes('主阵亡'))).toBe(true);
  });

  it('锁4：铃星破军财屋倾+羊陀凑合——1992 真锚 + 非火铃流年零命中', () => {
    const c92 = buildChart(1992, 3, 15, '壬', '申', 0);
    const t = detectLiunianHuolingGeYueTrigger('戌', c92);
    expect(t.some((x) => x.includes('破军') && x.includes('财屋倾'))).toBe(true);
    expect(t.some((x) => x.includes('其刑大不清'))).toBe(true);
    const c90 = buildChart(1990, 5, 20, '庚', '午', 0);
    expect(detectLiunianHuolingGeYueTrigger('午', c90)).toEqual([]);
  });
});
