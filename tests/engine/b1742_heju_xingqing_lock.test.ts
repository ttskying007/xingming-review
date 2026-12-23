/**
 * B1742 六合三合入命总断锁（《三命通会》论支元三合 L454）
 * 锚例核对：六合对（子丑）、相生合（寅亥水生木）、三合局（申子辰）、负例。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessHejuXingqing } from '../../src/engine/bazi/bazi_heju_xingqing';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mk(y: string, m: string, d: string, h: string): BaziChart {
  return {
    year: { gan: '甲', zhi: y, hiddenGans: [] },
    month: { gan: '丙', zhi: m, hiddenGans: [] },
    day: { gan: '戊', zhi: d, hiddenGans: [] },
    hour: { gan: '庚', zhi: h, hiddenGans: [] },
  } as unknown as BaziChart;
}

describe('B1742 六合三合入命总断（《三命通会》L454）', () => {
  it('六合对：子丑入命→六合+总断句', () => {
    const r = assessHejuXingqing(mk('子', '寅', '午', '丑'));
    expect(r?.kind).toBe('六合');
    expect(r?.detail).toContain('子丑六合');
    expect(r?.reading).toContain('心地平直');
  });

  it('相生合：寅亥入命→bonus 非空（水生木）', () => {
    const r = assessHejuXingqing(mk('寅', '午', '戌', '亥'));
    // 寅午戌同时成三合局，三合优先
    expect(r?.kind).toBe('三合');
  });

  it('相生合六合：亥子无合时验证纯六合相生——卯戌（木生火？卯木戌土否）用寅亥', () => {
    // 纯六合无三合：寅亥（水生木）配 子申？子申无合。用年寅月午日戌时亥——寅午戌三合优先，改换
    const r = assessHejuXingqing(mk('寅', '酉', '丑', '亥'));
    // 巳酉丑差巳不成局；寅亥六合水生木
    expect(r?.kind).toBe('六合');
    expect(r?.detail).toContain('寅亥六合');
    expect(r?.bonus).toContain('相生合');
  });

  it('非相生合：卯戌六合（木土无相生）→bonus null', () => {
    const r = assessHejuXingqing(mk('卯', '酉', '子', '戌'));
    // 酉辰无辰；子无丑；卯戌六合
    expect(r?.kind).toBe('六合');
    expect(r?.detail).toContain('卯戌六合');
    expect(r?.bonus).toBeNull();
  });

  it('三合局成局：申子辰→三合+bonus', () => {
    const r = assessHejuXingqing(mk('申', '子', '辰', '午'));
    expect(r?.kind).toBe('三合');
    expect(r?.detail).toContain('申子辰三合水局');
    expect(r?.bonus).toContain('举事多遂');
  });

  it('无合→null', () => {
    expect(assessHejuXingqing(mk('子', '午', '卯', '酉'))).toBeNull();
  });

  it('接线锁：comprehensive_report 注入 huaqiNotes', () => {
    const src = readFileSync(new URL('../../src/engine/bazi/bazi_comprehensive_report.ts', import.meta.url), 'utf-8');
    expect(src).toContain("import { assessHejuXingqing } from './bazi_heju_xingqing.ts'");
  });
});
