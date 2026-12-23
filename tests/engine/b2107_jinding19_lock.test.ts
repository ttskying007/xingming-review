/**
 * B2107 锁：金鼎神秘赋批十九（兄弟段 2 rank：昆仲必多/昆仲雕零，五行旺方支）
 * 判据：日干五行旺方支在柱≥2→必多；旺方全无+冲方支在柱→雕零；其余→无断（诚实）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding19 } from '../../src/engine/bazi/bazi_jinding_19.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2107 金鼎神秘赋批十九锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('再论兄弟以及妻子');
    expect(corpus).toContain('木人春降到寅亥卯昆仲必多');
    expect(corpus).toContain('金命秋生临巳申酉兄弟盈门');
    expect(corpus).toContain('水居润下遇干坎同气多荣');
    expect(corpus).toContain('火向炎上居离巽连枝共美');
    expect(corpus).toContain('土临四季伯叔成行');
    expect(corpus).toContain('到于酉亥雕零');
  });
  it('0.2 台账 B2107 条目已登记', () => {
    expect(ledger).toContain('B2107（六百六十二');
  });
  it('1.1 木人春降（正例+雕零正例+双反例）', () => {
    const r1 = assessJinding19([{ gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '亥' }], '甲');
    expect(r1.hits.find((h) => h.rank === '昆仲必多')).toBeDefined();
    const r1b = assessJinding19([{ gan: '甲', zhi: '申' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '辛', zhi: '未' }], '甲');
    expect(r1b.hits.find((h) => h.rank === '昆仲雕零')).toBeDefined();
    const r1c = assessJinding19([{ gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '辛', zhi: '未' }], '甲');
    expect(r1c.hits).toHaveLength(0);
  });
  it('1.2 金命秋生（正例+雕零正例）', () => {
    const r2 = assessJinding19([{ gan: '庚', zhi: '申' }, { gan: '乙', zhi: '酉' }, { gan: '辛', zhi: '巳' }, { gan: '丁', zhi: '卯' }], '庚');
    expect(r2.hits.find((h) => h.rank === '昆仲必多')).toBeDefined();
    const r2b = assessJinding19([{ gan: '庚', zhi: '寅' }, { gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '子' }, { gan: '丁', zhi: '卯' }], '庚');
    expect(r2b.hits.find((h) => h.rank === '昆仲雕零')).toBeDefined();
  });
  it('1.3 水居润下（正例+雕零正例）', () => {
    const r3 = assessJinding19([{ gan: '壬', zhi: '子' }, { gan: '癸', zhi: '亥' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '寅' }], '壬');
    expect(r3.hits.find((h) => h.rank === '昆仲必多')).toBeDefined();
    const r3b = assessJinding19([{ gan: '壬', zhi: '巳' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '戌' }, { gan: '辛', zhi: '未' }], '壬');
    expect(r3b.hits.find((h) => h.rank === '昆仲雕零')).toBeDefined();
  });
  it('1.4 火炎上+土四季（正例）', () => {
    const r4 = assessJinding19([{ gan: '丙', zhi: '午' }, { gan: '丁', zhi: '巳' }, { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '子' }], '丙');
    expect(r4.hits.find((h) => h.rank === '昆仲必多')).toBeDefined();
    const r4b = assessJinding19([{ gan: '丙', zhi: '子' }, { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '辰' }, { gan: '辛', zhi: '卯' }], '丙');
    expect(r4b.hits.find((h) => h.rank === '昆仲雕零')).toBeDefined();
    const r5 = assessJinding19([{ gan: '戊', zhi: '戌' }, { gan: '己', zhi: '未' }, { gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '子' }], '戊');
    expect(r5.hits.find((h) => h.rank === '昆仲必多')).toBeDefined();
  });
  it('1.5 summary 措辞+接线', () => {
    const r = assessJinding19([{ gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '亥' }], '甲');
    expect(r.summary).toContain('金鼎神秘赋批十九');
    expect(reportSrc).toContain('assessJinding19');
    expect(reportSrc).toContain('B2107 金鼎神秘赋批十九');
  });
});
