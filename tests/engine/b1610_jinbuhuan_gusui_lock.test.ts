/**
 * B1610 永久锁：金不换骨髓歌断首域实装（甲乙木 24 组）
 * 语证：docs/gj/txt/shenfeng_tongkao.txt L1005-1028。
 */
import { describe, it, expect } from 'vitest';
import { assessJinbuhuanGusui } from '../../src/engine/bazi/bazi_jinbuhuan_gusui';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mkChart(y: string, m: string, d: string, h: string): BaziChart {
  const pillar = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz, elementGan: '', elementZhi: '', nayin: '' });
  return {
    year: pillar(y), month: pillar(m), day: pillar(d), hour: pillar(h),
    luckDirection: '顺', luckStartAge: 3, majorLucks: [],
  } as unknown as BaziChart;
}

describe('B1610 金不换骨髓歌断锁', () => {
  it('锁1 甲子月印绶：逆行为喜（无条件域必命中）', () => {
    const r = assessJinbuhuanGusui(mkChart('甲子', '丙子', '甲午', '甲子'));
    const e = r.rules[0];
    expect(e.hit).toBe(true);
    expect(e.direction).toBe('逆');
    expect(e.citation).toContain('顺行不似逆行高');
  });

  it('锁2 甲卯月条件域：有杀命中/无杀不判（双向）', () => {
    const hit = assessJinbuhuanGusui(mkChart('庚午', '己卯', '甲申', '甲子'));
    // 申藏庚=七杀（对甲）→ hasSha
    expect(hit.rules[0].hit).toBe(true);
    const miss = assessJinbuhuanGusui(mkChart('甲子', '丁卯', '甲午', '甲子'));
    // 丁卯月局无庚辛申酉…藏干：子(癸)卯(乙)午(丁己)子(癸)——无金→无杀
    expect(miss.rules[0].hit).toBe(false);
    expect(miss.rules[0].reason).toContain('未命中');
  });

  it('锁3 乙亥月印生身：逆走西南；甲子歌域外日干诚实覆盖注记', () => {
    const r = assessJinbuhuanGusui(mkChart('乙亥', '丁亥', '乙未', '丙子'));
    expect(r.rules[0].direction).toBe('逆');
    const jiYin2 = assessJinbuhuanGusui(mkChart('甲戌', '丙寅', '己卯', '甲子'));
    expect(jiYin2.coverageNote).toContain('原文缺失');
    expect(jiYin2.rules).toHaveLength(0);
  });

  it('锁4 ruleBasis 与语证链；丙丁扩展域命中', () => {
    const r = assessJinbuhuanGusui(mkChart('甲子', '丙子', '甲午', '甲子'));
    expect(r.ruleBasis).toBe('神峰通考·金不换骨髓歌断');
    expect(r.citations.length).toBeGreaterThan(0);
    // 丙子月：有官（水见）→顺行；壬子月丙子局：壬水正官对丙
    const bing = assessJinbuhuanGusui(mkChart('壬子', '壬子', '丙午', '甲午'));
    expect(bing.rules[0].direction).toBe('顺');
    // 丁酉月偏财：辛金为偏财对丁→caiSha 命中→逆
    const ding = assessJinbuhuanGusui(mkChart('辛丑', '丁酉', '丁卯', '庚子'));
    expect(ding.rules[0].direction).toBe('逆');
    expect(ding.rules[0].citation).toContain('大运逆行多顺遂');
  });

  it('锁5 戊己扩展域：戊子两可/己子逆/己寅原文缺诚实登记', () => {
    const wu = assessJinbuhuanGusui(mkChart('壬子', '壬子', '戊辰', '戊戌'));
    expect(wu.rules[0].direction).toBe('两可');
    const ji = assessJinbuhuanGusui(mkChart('甲子', '丙子', '己卯', '甲子'));
    // 子局：甲乙木见→七杀对己→youSha 命中→逆
    expect(ji.rules[0].direction).toBe('逆');
    const jiYin = assessJinbuhuanGusui(mkChart('甲戌', '丙寅', '己卯', '甲子'));
    expect(jiYin.coverageNote).toContain('原文缺失');
    expect(jiYin.rules).toHaveLength(0);
  });

  it('锁6 庚辛壬癸收尾域：庚子财杀命中/癸子顺/癸寅反向判据诚实登记', () => {
    const geng = assessJinbuhuanGusui(mkChart('甲申', '丙子', '庚午', '壬午'));
    // 申藏庚壬（对庚：壬=食神，庚=比肩）…甲=偏财→caiSha 命中
    expect(geng.rules[0].hit).toBe(true);
    const gui = assessJinbuhuanGusui(mkChart('丙子', '庚子', '癸巳', '丙辰'));
    expect(gui.rules[0].direction).toBe('顺');
    expect(gui.rules[0].citation).toContain('财官重见最为奇');
    const guiYin = assessJinbuhuanGusui(mkChart('甲寅', '丙寅', '癸亥', '甲寅'));
    expect(guiYin.rules[0].direction).toBe('两可');
  });
});
