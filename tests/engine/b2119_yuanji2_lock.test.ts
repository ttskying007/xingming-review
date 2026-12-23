/**
 * B2119 锁：元机赋批二（逐干四时 5 判据）
 * 判据：甲乙秋/丙丁冬/戊己春/庚辛夏/壬癸土旺；引语逐字+正反例+接线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanji2 } from '../../src/engine/bazi/bazi_yuanji_2.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2119 元机赋批二锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('甲乙秋生金透露水木火运荣昌');
    expect(corpus).toContain('丙丁冬降水汪洋火土木方贵显');
    expect(corpus).toContain('戊巳春生西南方有救');
    expect(corpus).toContain('庚辛夏长水土运无妨');
    expect(corpus).toContain('壬癸逢于土旺金木宜荣');
  });
  it('0.2 台账 B2119 条目已登记', () => {
    expect(ledger).toContain('B2119（六百七十四');
  });
  it('1.1 秋金透+冬水汪+春生（正例）', () => {
    const r1 = assessYuanji2([{ gan: '庚', zhi: '辰' }, { gan: '乙', zhi: '酉' }, { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['甲乙秋生金透']);
    const r2 = assessYuanji2([{ gan: '壬', zhi: '子' }, { gan: '壬', zhi: '子' }, { gan: '丙', zhi: '午' }, { gan: '庚', zhi: '子' }], '丙');
    expect(r2.hits.map((h) => h.rank)).toEqual(['丙丁冬降水汪']);
    const r3 = assessYuanji2([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '子' }], '戊');
    expect(r3.hits.map((h) => h.rank)).toEqual(['戊己春生']);
  });
  it('1.2 夏长+土旺（正例）+反例', () => {
    const r4 = assessYuanji2([{ gan: '甲', zhi: '午' }, { gan: '庚', zhi: '午' }, { gan: '辛', zhi: '卯' }, { gan: '戊', zhi: '子' }], '辛');
    expect(r4.hits.map((h) => h.rank)).toEqual(['庚辛夏长']);
    const r5 = assessYuanji2([{ gan: '甲', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '癸', zhi: '亥' }, { gan: '壬', zhi: '子' }], '癸');
    expect(r5.hits.map((h) => h.rank)).toEqual(['壬癸逢土旺']);
    const r0 = assessYuanji2([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '午' }], '庚');
    expect(r0.hits).toHaveLength(0);
  });
  it('1.3 summary+接线', () => {
    const r = assessYuanji2([{ gan: '庚', zhi: '辰' }, { gan: '乙', zhi: '酉' }, { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r.summary).toContain('元机赋批二');
    expect(reportSrc).toContain('assessYuanji2');
    expect(reportSrc).toContain('B2119 元机赋批二');
  });
});
