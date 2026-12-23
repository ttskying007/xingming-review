/**
 * B3267 锁：《五行精纪·干神二域》三格机判（三五连合/鬼合/干头相类）。
 * 语证：wuxing_jingji.txt @12900（阎东叟书）/@17036（广信集）/@12672（壶中子）。
 */
import { describe, it, expect } from 'vitest';
import {
  assessGanshenGe2,
  SANWU_QUOTE, GUIHE_QUOTE, PIANLU_QUOTE,
  type PillarLite,
} from '../../src/engine/bazi/bazi_ganshen_ge2.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B3267 五行精纪干神二域三格', () => {
  it('语证 verbatim 锚（三引书判语）', () => {
    expect(SANWU_QUOTE).toContain('尤胜五行连珠格。（阎东叟书）');
    expect(GUIHE_QUOTE).toBe('以上官鬼相伤，公立庶几。（广信集）');
    expect(PIANLU_QUOTE).toBe('位之偏禄，偏禄者多无科名，虽富而官卑。（壶中子）');
  });

  it('三五连合·顺挑不犯他干：甲乙丙+甲（年月日三元+时干在组内）', () => {
    const hits = assessGanshenGe2([P('甲', '子'), P('乙', '丑'), P('丙', '寅'), P('甲', '卯')], '甲');
    const sw = hits.filter(h => h.grid === '三五连合');
    expect(sw.length).toBe(1);
    expect(sw[0].detail).toContain('顺挑连合（年月日三干甲乙丙，不犯他干）');
    expect(sw[0].verdict).toContain('尤胜五行连珠格');
  });

  it('三五连合·倒垂犯杂降级：癸甲乙+庚（月日时倒垂，时干杂）', () => {
    const hits = assessGanshenGe2([P('庚', '子'), P('癸', '丑'), P('甲', '寅'), P('乙', '卯')], '庚');
    const sw = hits.filter(h => h.grid === '三五连合');
    expect(sw.length).toBe(1);
    expect(sw[0].detail).toContain('余犯杂干为杂数');
    expect(sw[0].verdict).toContain('杂数次之');
  });

  it('三五连合·非相邻不成（甲乙庚丙无相邻三元）', () => {
    const hits = assessGanshenGe2([P('甲', '子'), P('乙', '丑'), P('庚', '寅'), P('丙', '卯')], '甲');
    expect(hits.filter(h => h.grid === '三五连合').length).toBe(0);
  });

  it('鬼合格：甲人四柱他干并见庚与乙', () => {
    const hits = assessGanshenGe2([P('甲', '子'), P('庚', '午'), P('丙', '寅'), P('乙', '亥')], '甲');
    const gh = hits.filter(h => h.grid === '鬼合');
    expect(gh.length).toBe(1);
    expect(gh[0].detail).toBe('甲人见庚乙');
    expect(gh[0].verdict).toContain('官鬼相伤');
  });

  it('鬼合格·只见鬼干无合干不命中', () => {
    const hits = assessGanshenGe2([P('甲', '子'), P('庚', '午'), P('丙', '寅'), P('丁', '亥')], '甲');
    expect(hits.filter(h => h.grid === '鬼合').length).toBe(0);
  });

  it('干头相类：甲人得乙（偏禄官卑）', () => {
    const hits = assessGanshenGe2([P('甲', '子'), P('丙', '寅'), P('戊', '辰'), P('乙', '巳')], '甲');
    const pl = hits.filter(h => h.grid === '干头相类');
    expect(pl.length).toBe(1);
    expect(pl[0].detail).toBe('甲得乙');
    expect(pl[0].verdict).toContain('虽富而官卑');
  });

  it('并列多命中+负例+柱数不足', () => {
    // 甲人：乙(相类)+甲乙丙(年月日顺挑，时乙不犯)——两格齐出
    const multi = assessGanshenGe2([P('甲', '子'), P('乙', '丑'), P('丙', '寅'), P('乙', '卯')], '甲');
    const grids = multi.map(h => h.grid).sort();
    expect(grids).toEqual(['三五连合', '干头相类'].sort());
    expect(assessGanshenGe2([P('壬', '子'), P('壬', '丑'), P('壬', '寅'), P('壬', '卯')], '壬').length).toBe(0);
    expect(assessGanshenGe2([P('甲', '子'), P('乙', '丑'), P('丙', '寅')], '甲').length).toBe(0);
  });

  it('综合报告接线静态语证', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessGanshenGe2(shidiPillars, chart.year.gan)");
    expect(src).toContain('【五行精纪·${ge2.grid}格】');
  });
});
