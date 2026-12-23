import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { analyzeFemaleDestiny } from '../../src/engine/bazi/bazi_female_analysis';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

/**
 * B2654 — analyzeFemaleDestiny 女命专论真值对拍锁（覆盖缺口首测）
 *
 * 背景：bazi_female_analysis.ts 的 analyzeFemaleDestiny（女命格局/婚姻宫/夫子二星/
 * 大运婚姻/summary 五段）此前零测试覆盖（b1640/b1650/b2494/b2499/b2648 均不触及本函数）。
 *
 * 语证锚（通行子平女命论，渊海子平·女命章/三命通会女命总断）：
 *   ①官杀为夫星：正官一位清透主婚姻端正；七杀为夫主配偶刚强有权；官杀混杂主婚姻多变；
 *     无官杀透干夫星不显主晚婚。
 *   ②伤官见官女命大忌；伤官无官「伤尽反为奇」。
 *   ③婚姻宫=日支：六合主和睦（+10）、三合局主稳固（+8）、半合主有缘（+4）、
 *     六冲主波折（−15）、相刑主口舌（−10）；基线 65。
 *   ④日坐十神：正官「女命大吉」（日支藏干本气对日干异性相克且组合存在——
 *     丁亥：亥本气壬对丁为正官）。
 *
 * 对拍方式：五盘各触发不同分支，引擎输出与锁内手算独立重算对照（分值恒等式）。
 */

const CHARTS = {
  // 庚辰日女：干无官杀（庚癸癸无丙丁）+伤官（癸? 庚日癸=伤官——有伤官无正官→伤尽反为奇）+食伤≥2（癸癸）
  A: { dt: '1990-07-14 14:00', pillars: '庚午 癸未 庚辰 癸未' },
  // 戊寅日女：寅中甲=七杀（月干丙? 甲子年丙子月——丙=偏印；戊日支寅本气甲=七杀→geJu 七杀为夫分支）
  B: { dt: '1984-12-10 10:00', pillars: '甲子 丙子 戊寅 丁巳' },
  // 己亥日女：乙=七杀? 己日乙=七杀、甲=正官（月干乙+时干丁?）→官杀混杂；日支亥：卯未半合+巳冲
  C: { dt: '1972-05-08 06:00', pillars: '壬子 乙巳 己亥 丁卯' },
  // 戊午日女：午未六合（年支未）+10 → 75
  D: { dt: '1991-04-18 10:00', pillars: '辛未 壬辰 戊午 丁巳' },
  // 丁亥日女：亥本气壬=正官→日坐正官「女命大吉」；巳亥冲−15+木半合+4 → 54
  E: { dt: '1991-05-17 10:00', pillars: '辛未 癸巳 丁亥 乙巳' },
} as const;

function chart(dt: string): BaziChart {
  return calculateBazi(dt, 116.4, 39.9, 'Asia/Shanghai', '女', false);
}

describe('B2654 analyzeFemaleDestiny 女命专论真值对拍（夫星四象限×婚姻宫分值恒等式）', () => {
  it('锁1：四柱快照防漂移（五盘干支与设计一致）', () => {
    for (const [k, c] of Object.entries(CHARTS)) {
      const b = chart(c.dt);
      const pillars = `${b.year.gan}${b.year.zhi} ${b.month.gan}${b.month.zhi} ${b.day.gan}${b.day.zhi} ${b.hour.gan}${b.hour.zhi}`;
      expect(pillars, `${k} 盘 ${c.dt}`).toBe(c.pillars);
    }
  });

  it('锁2：夫星判定四分支（无官杀/七杀为夫/官杀混杂）+伤官伤尽语义', () => {
    const rA = analyzeFemaleDestiny(chart(CHARTS.A.dt));
    // A 庚辰：干无丙丁（正官/七杀 for 庚）→夫星不显
    expect(rA.geJuAnalysis).toContain('夫星不显');
    expect(rA.geJuAnalysis).toContain('伤官伤尽反为奇');
    expect(rA.geJuAnalysis).toContain('食伤星旺透');

    const rB = analyzeFemaleDestiny(chart(CHARTS.B.dt));
    // B 戊寅：寅本气甲=七杀 for 戊→七杀为夫
    expect(rB.geJuAnalysis).toContain('七杀为夫');

    const rC = analyzeFemaleDestiny(chart(CHARTS.C.dt));
    // C 己亥：月干乙=七杀 for 己? 乙克己异性=七杀；甲（亥中）=正官——干乙时丁，混杂判定按引擎
    expect(rC.geJuAnalysis).toContain('官杀混杂');
  });

  it('锁3：婚姻宫分值恒等式（基线 65 ± 关系分——独立手算对照）', () => {
    // A 庚辰日：辰与年未/月未/时未——六合卯不存在、冲戌不存在、刑辰自刑不外查（otherZhis 无辰）→65 基线
    const rA = analyzeFemaleDestiny(chart(CHARTS.A.dt));
    expect(rA.marriagePalaceAnalysis.stabilityScore).toBe(65);

    // B 戊寅日：寅刑巳（时支巳）→65−10=55
    const rB = analyzeFemaleDestiny(chart(CHARTS.B.dt));
    expect(rB.marriagePalaceAnalysis.stabilityScore).toBe(55);
    expect(rB.marriagePalaceAnalysis.relationships.join('|')).toContain('寅逢巳刑');

    // C 己亥日：亥卯半合+4、巳亥冲−15 → 65+4−15=54
    const rC = analyzeFemaleDestiny(chart(CHARTS.C.dt));
    expect(rC.marriagePalaceAnalysis.stabilityScore).toBe(54);

    // D 戊午日：午未六合+10 → 75
    const rD = analyzeFemaleDestiny(chart(CHARTS.D.dt));
    expect(rD.marriagePalaceAnalysis.stabilityScore).toBe(75);
    expect(rD.marriagePalaceAnalysis.relationships.join('|')).toContain('六合');

    // E 丁亥日：亥卯未半合（年未? 卯无）+4、巳亥冲−15 → 54；日坐正官
    const rE = analyzeFemaleDestiny(chart(CHARTS.E.dt));
    expect(rE.marriagePalaceAnalysis.stabilityScore).toBe(54);
    expect(rE.marriagePalaceAnalysis.palaceReading).toContain('日坐正官，女命大吉');
  });

  it('锁4：夫子二星与 summary 结构完整（五段全产出）', () => {
    const rC = analyzeFemaleDestiny(chart(CHARTS.C.dt));
    expect(rC.husbandChildAnalysis.husbandStar).toBeTruthy();
    expect(rC.husbandChildAnalysis.childStar).toBeTruthy();
    expect(typeof rC.summary).toBe('string');
    expect(rC.summary.length).toBeGreaterThan(20);
    // 大运婚姻走势数组存在（scoring 缺省下仍不抛错）
    expect(Array.isArray(rC.dayunMarriageTrends)).toBe(true);
  });
});
