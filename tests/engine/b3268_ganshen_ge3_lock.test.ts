/**
 * B3268 锁：《五行精纪·荣神格/五行纯阴阳格》机判。
 * 语证：wuxing_jingji.txt @12542（神白经）/@12721（五行纯阴阳格）。
 * 登记锁：喜神（三命铃）判据歧义三义不可排除=起例不全不装（红线 4）。
 */
import { describe, it, expect } from 'vitest';
import {
  assessGanshenGe3,
  RONGSHEN_QUOTE, CHUNYINYANG_QUOTE,
  type PillarLite,
} from '../../src/engine/bazi/bazi_ganshen_ge3.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B3268 五行精纪荣神格/纯阴阳格', () => {
  it('语证 verbatim 锚', () => {
    expect(RONGSHEN_QUOTE).toBe('主人心明，日时金见者足寿，富贵多权。（神白经）');
    expect(CHUNYINYANG_QUOTE).toContain('甲丙戊庚壬为纯阳，乙丁己辛癸为纯阴');
  });

  it('荣神格·春月甲日命中', () => {
    const hits = assessGanshenGe3([P('丙', '寅'), P('丁', '卯'), P('甲', '子'), P('乙', '丑')], '卯');
    const rs = hits.filter(h => h.grid === '荣神格');
    expect(rs.length).toBe(1);
    expect(rs[0].detail).toBe('春月日时干合季');
    expect(rs[0].verdict).toContain('主人心明，富贵多权');
  });

  it('荣神格·四季土月戊己日时+金见追加注记（寿元红线改写不含寿字）', () => {
    const hits = assessGanshenGe3([P('甲', '戌'), P('丙', '戌'), P('戊', '申'), P('己', '未')], '戌');
    const rs = hits.filter(h => h.grid === '荣神格');
    expect(rs.length).toBe(1);
    expect(rs[0].verdict).toContain('日时见金者更佳');
    expect(rs[0].verdict).not.toContain('寿');
  });

  it('荣神格·日时干均不合季不命中', () => {
    expect(assessGanshenGe3([P('甲', '寅'), P('乙', '卯'), P('壬', '子'), P('癸', '亥')], '卯')
      .filter(h => h.grid === '荣神格').length).toBe(0);
  });

  it('五行纯阴阳格·四柱全阳/全阴命中', () => {
    const yang = assessGanshenGe3([P('甲', '子'), P('丙', '寅'), P('戊', '辰'), P('庚', '午')], '子');
    const y = yang.filter(h => h.grid === '五行纯阴阳格');
    expect(y.length).toBe(1);
    expect(y[0].detail).toBe('四柱天干甲丙戊庚（纯阳）');
    expect(y[0].verdict).toContain('天元之气不杂');
    const yin = assessGanshenGe3([P('乙', '丑'), P('丁', '卯'), P('辛', '巳'), P('癸', '未')], '丑');
    const yi = yin.filter(h => h.grid === '五行纯阴阳格');
    expect(yi.length).toBe(1);
    expect(yi[0].detail).toContain('纯阴');
  });

  it('阴阳混杂不命中', () => {
    expect(assessGanshenGe3([P('甲', '子'), P('乙', '丑'), P('丙', '寅'), P('丁', '卯')], '子')
      .filter(h => h.grid === '五行纯阴阳格').length).toBe(0);
  });

  it('并列多命中+柱数不足', () => {
    // 春月+日干甲+四柱全阴干不可能同盘；纯阳盘配夏月不中荣神 → 独命中；构造春月全阴：乙日+丁时全阴
    const both = assessGanshenGe3([P('乙', '丑'), P('丁', '卯'), P('乙', '亥'), P('丁', '卯')], '卯');
    const grids = both.map(h => h.grid).sort();
    expect(grids).toEqual(['五行纯阴阳格', '荣神格'].sort());
    expect(assessGanshenGe3([P('甲', '子'), P('丙', '寅'), P('戊', '辰')], '子').length).toBe(0);
  });

  it('登记锁：喜神域不起例不装（红线 4）——模块内无喜神判据', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/engine/bazi/bazi_ganshen_ge3.ts', 'utf-8');
    expect(src).toContain('红线 4 起例不全登记不装');
    expect(src).not.toContain("grid: '喜神'");
  });

  it('综合报告接线静态语证', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessGanshenGe3(shidiPillars, chart.month.zhi)");
    expect(src).toContain('【五行精纪·${ge3.grid}】');
  });
});
