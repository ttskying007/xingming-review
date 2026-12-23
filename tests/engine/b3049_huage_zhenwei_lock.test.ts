/**
 * B3049 巫咸化气入格/失局细法锁（B3040 登记项回扫，assessWuXianCuoyao 第 23 判）
 * 判据：日干与月干或时干五合（化格候选）——
 *  入格不破：月支∈化神旺地（B1740 五组月令口径：丁壬寅卯辰/乙庚申酉戌/丙辛亥子丑/
 *            甲己辰戌丑未/戊癸巳午戌）且四柱干无克化神之干 →「大显贵者十有八九」；
 *  失局有伤：合而不化（月支非旺地）或化神被干克破 →「论显荣者百无一二」。
 * 与 bazi_patterns B1740 化格主域关系：主域=格局级（implications 全文）；本判=巫咸
 * 真伪细法注记级（十有八九/百无一二双分支），语境不同并列（先例 ⑭归禄）。
 */
import { describe, it, expect } from 'vitest';
import { assessWuXianCuoyao } from '../../src/engine/bazi/bazi_wuxian_cuoyao.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxian_cuoyao.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B3049 化气入格/失局细法', () => {
  it('入格不破：甲日己月（甲己化土）+辰月（化神旺地）+柱无甲乙木 →命中入格', () => {
    const hits = assessWuXianCuoyao(
      [P('丙', '申'), P('己', '辰'), P('甲', '子'), P('庚', '午')], '甲');
    const h = hits.find((x) => x.grid === '化气入格');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('甲己化土');
    expect(h!.verdict).toContain('大显贵者十有八九');
  });

  it('失局：丁日壬时（丁壬合）+月支午（非木旺地=合而不化）→命中失局', () => {
    const hits = assessWuXianCuoyao(
      [P('庚', '子'), P('壬', '午'), P('丁', '卯'), P('壬', '寅')], '丁');
    const h = hits.find((x) => x.grid === '化气失局');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('非化神旺地');
    expect(h!.verdict).toContain('百无一二');
  });

  it('失局：乙日庚月（乙庚化金）+酉月得令但干见丙丁克破 →命中失局', () => {
    const hits = assessWuXianCuoyao(
      [P('丙', '子'), P('庚', '酉'), P('乙', '丑'), P('丁', '亥')], '乙');
    const h = hits.find((x) => x.grid === '化气失局');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('克破化神');
    // 同柱位不入格（克破优先失局分支）
    expect(hits.find((x) => x.grid === '化气入格')).toBeUndefined();
  });

  it('负例：日干无五合（甲日+月干庚/时干丙）→不命中', () => {
    const hits = assessWuXianCuoyao(
      [P('壬', '申'), P('庚', '辰'), P('甲', '子'), P('丙', '寅')], '甲');
    expect(hits.find((x) => x.grid === '化气入格')).toBeUndefined();
    expect(hits.find((x) => x.grid === '化气失局')).toBeUndefined();
  });

  it('月干五合优先于时干：甲日己月己时+辰月 →入格（非双出）', () => {
    const hits = assessWuXianCuoyao(
      [P('戊', '戌'), P('己', '辰'), P('甲', '子'), P('己', '巳')], '甲');
    expect(hits.filter((x) => x.grid === '化气入格' || x.grid === '化气失局').length).toBe(1);
    expect(hits.find((x) => x.grid === '化气入格')).toBeDefined();
  });

  it('并列注记：与巫咸族既有判并列（甲己辰月例同时可触发岁月相扶等不冲突）', () => {
    const hits = assessWuXianCuoyao(
      [P('丙', '申'), P('己', '辰'), P('甲', '子'), P('庚', '午')], '甲');
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits.every((h) => h.quote.length > 0)).toBe(true);
  });
});
