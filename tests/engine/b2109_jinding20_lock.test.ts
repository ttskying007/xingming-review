/**
 * B2109 锁：金鼎神秘赋批二十（妻子段逐干细表 5 判据）
 * 判据：戊癸三妻/甲逢二巳/丙逢重辛/庚乙偏房/壬重丁；引语逐字校验+正反例对。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding20 } from '../../src/engine/bazi/bazi_jinding_20.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2109 金鼎神秘赋批二十锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('年合日时犯戊癸决主三妻');
    expect(corpus).toContain('甲逢二巳到巳午不止两妇');
    expect(corpus).toContain('丙逢重辛居酉子多招');
    expect(corpus).toContain('庚与乙合生卯午定有偏房');
    expect(corpus).toContain('壬逢重丁在巳酉重婚别室');
    expect(corpus).toContain('阳合隂盛妻双立');
    expect(corpus).toContain('阳合隂衰妻再娶');
  });
  it('0.2 台账 B2109 条目已登记', () => {
    expect(ledger).toContain('B2109（六百六十四');
  });
  it('1.1 戊癸三妻（正例+反例）', () => {
    const r1 = assessJinding20([{ gan: '戊', zhi: '子' }, { gan: '壬', zhi: '戌' }, { gan: '癸', zhi: '卯' }, { gan: '辛', zhi: '酉' }], '癸');
    expect(r1.hits.find((h) => h.rank === '戊癸三妻')).toBeDefined();
    const r1b = assessJinding20([{ gan: '戊', zhi: '子' }, { gan: '癸', zhi: '亥' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '酉' }], '甲');
    expect(r1b.hits).toHaveLength(0);
  });
  it('1.2 甲逢二巳（正例+反例）', () => {
    const r2 = assessJinding20([{ gan: '辛', zhi: '巳' }, { gan: '丁', zhi: '巳' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r2.hits.find((h) => h.rank === '甲逢二巳')).toBeDefined();
    const r2b = assessJinding20([{ gan: '辛', zhi: '巳' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r2b.hits).toHaveLength(0);
  });
  it('1.3 丙逢重辛+庚乙偏房（正例+反例）', () => {
    const r3 = assessJinding20([{ gan: '辛', zhi: '卯' }, { gan: '辛', zhi: '卯' }, { gan: '丙', zhi: '申' }, { gan: '丁', zhi: '酉' }], '丙');
    expect(r3.hits.find((h) => h.rank === '丙逢重辛')).toBeDefined();
    const r3b = assessJinding20([{ gan: '辛', zhi: '卯' }, { gan: '庚', zhi: '寅' }, { gan: '丙', zhi: '午' }, { gan: '戊', zhi: '戌' }], '丙');
    expect(r3b.hits).toHaveLength(0);
    const r4 = assessJinding20([{ gan: '甲', zhi: '申' }, { gan: '乙', zhi: '亥' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '寅' }], '庚');
    expect(r4.hits.find((h) => h.rank === '庚乙偏房')).toBeDefined();
    const r4b = assessJinding20([{ gan: '甲', zhi: '辰' }, { gan: '乙', zhi: '亥' }, { gan: '庚', zhi: '子' }, { gan: '戊', zhi: '寅' }], '庚');
    expect(r4b.hits).toHaveLength(0);
  });
  it('1.4 壬重丁（正例+反例）', () => {
    const r5 = assessJinding20([{ gan: '丁', zhi: '未' }, { gan: '丁', zhi: '未' }, { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '戌' }], '壬');
    expect(r5.hits.find((h) => h.rank === '壬重丁')).toBeDefined();
    const r5b = assessJinding20([{ gan: '丁', zhi: '未' }, { gan: '庚', zhi: '戌' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '辰' }], '壬');
    expect(r5b.hits).toHaveLength(0);
  });
  it('1.5 summary 措辞+接线', () => {
    const r = assessJinding20([{ gan: '戊', zhi: '子' }, { gan: '壬', zhi: '戌' }, { gan: '癸', zhi: '卯' }, { gan: '辛', zhi: '酉' }], '癸');
    expect(r.summary).toContain('金鼎神秘赋批二十');
    expect(reportSrc).toContain('assessJinding20');
    expect(reportSrc).toContain('B2109 金鼎神秘赋批二十');
  });
});
