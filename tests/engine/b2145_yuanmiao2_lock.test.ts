/**
 * B2145 锁：元妙论批二（四方局 4+交辉相涵 2 判据）
 * 判据：木方/金方/水方/火方（三支全在柱+日干∈干组）+木火交辉/金水相涵（日干五行+同类干透≥1+相生干透）。
 * 教训落锁：用例须保证 pillars[2].gan===dayGan；金方语料「富贵无」疑脱「疑」字。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanmiao2 } from '../../src/engine/bazi/bazi_yuanmiao_4.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2145 元妙论批二锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('木全寅卯辰之方功名自有');
    expect(corpus).toContain('金备申酉戌之地富贵无');
    expect(corpus).toContain('水归亥子丑之源利名之客');
    expect(corpus).toContain('火临巳午未之域显达之人');
    expect(corpus).toContain('木旺宜火之交辉');
    expect(corpus).toContain('金坚爱水之相涵');
  });
  it('0.2 台账 B2145 条目已登记', () => {
    expect(ledger).toContain('B2145（七百');
  });
  it('1.1 木方/金方/水方（正例）', () => {
    const r1 = assessYuanmiao2([{ gan: '庚', zhi: '寅' }, { gan: '乙', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '壬', zhi: '寅' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['木方功名']);
    const r2 = assessYuanmiao2([{ gan: '丙', zhi: '申' }, { gan: '戊', zhi: '戌' }, { gan: '辛', zhi: '酉' }, { gan: '庚', zhi: '戌' }], '辛');
    expect(r2.hits.map((h) => h.rank)).toEqual(['金方富贵']);
    const r3 = assessYuanmiao2([{ gan: '癸', zhi: '亥' }, { gan: '癸', zhi: '丑' }, { gan: '壬', zhi: '子' }, { gan: '戊', zhi: '午' }], '癸');
    expect(r3.hits.map((h) => h.rank)).toEqual(['水方利名']);
  });
  it('1.2 火方/交辉/相涵（正例）', () => {
    const r4 = assessYuanmiao2([{ gan: '丁', zhi: '巳' }, { gan: '丙', zhi: '午' }, { gan: '乙', zhi: '未' }, { gan: '庚', zhi: '戌' }], '丙');
    expect(r4.hits.map((h) => h.rank)).toEqual(['火方显达']);
    const r5 = assessYuanmiao2([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '戌' }], '甲');
    expect(r5.hits.map((h) => h.rank)).toEqual(['木火交辉']);
    const r6 = assessYuanmiao2([{ gan: '戊', zhi: '戌' }, { gan: '辛', zhi: '未' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '戌' }], '庚');
    expect(r6.hits.map((h) => h.rank)).toEqual(['金水相涵']);
  });
  it('1.3 反例+summary', () => {
    const r0 = assessYuanmiao2([{ gan: '庚', zhi: '申' }, { gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '午' }, { gan: '辛', zhi: '酉' }], '甲');
    expect(r0.hits).toHaveLength(0);
    const r6v = assessYuanmiao2([{ gan: '戊', zhi: '戌' }, { gan: '辛', zhi: '未' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '戌' }], '庚');
    expect(r6v.summary || '').toContain('元妙论批二');
  });
  it('1.4 金方 verdict 注明疑脱字', () => {
    const r2 = assessYuanmiao2([{ gan: '丙', zhi: '申' }, { gan: '戊', zhi: '戌' }, { gan: '辛', zhi: '酉' }, { gan: '庚', zhi: '戌' }], '辛');
    expect(r2.hits[0].verdict).toContain('疑脱');
  });
  it('1.5 接线', () => {
    expect(reportSrc).toContain('assessYuanmiao2');
    expect(reportSrc).toContain('B2145 元妙论批二');
  });
});
