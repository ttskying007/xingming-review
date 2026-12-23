/**
 * B2143 锁：元妙论批一（三合局 5 判据）
 * 判据：木局/火局/金局/水局/土局（三支全在柱+日干∈干组；土局四字全）；引语逐字+正反例+接线。
 * 教训落锁：四季局须辰戌丑未四字全（三字重复不算）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanmiao1 } from '../../src/engine/bazi/bazi_yuanmiao_3.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2143 元妙论批一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('亥卯未逢于甲乙富贵无疑');
    expect(corpus).toContain('寅午戌逢于丙丁荣华有准');
    expect(corpus).toContain('庚辛局全巳酉丑位重权髙');
    expect(corpus).toContain('壬癸格得申子辰禄优财足');
    expect(corpus).toContain('戊巳局全四季荣冠诸曹');
  });
  it('0.2 台账 B2143 条目已登记', () => {
    expect(ledger).toContain('B2143（六百九十八');
  });
  it('1.1 木局/火局/金局（正例）', () => {
    const r1 = assessYuanmiao1([{ gan: '乙', zhi: '亥' }, { gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '未' }, { gan: '戊', zhi: '辰' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['木局富贵']);
    const r2 = assessYuanmiao1([{ gan: '庚', zhi: '戌' }, { gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '午' }, { gan: '戊', zhi: '戌' }], '丙');
    expect(r2.hits.map((h) => h.rank)).toEqual(['火局荣华']);
    const r3 = assessYuanmiao1([{ gan: '己', zhi: '丑' }, { gan: '癸', zhi: '酉' }, { gan: '庚', zhi: '辰' }, { gan: '丁', zhi: '巳' }], '庚');
    expect(r3.hits.map((h) => h.rank)).toEqual(['金局权高']);
  });
  it('1.2 水局/土局+反例+summary', () => {
    const r4 = assessYuanmiao1([{ gan: '壬', zhi: '申' }, { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '辰' }, { gan: '戊', zhi: '午' }], '壬');
    expect(r4.hits.map((h) => h.rank)).toEqual(['水局禄优']);
    const r5 = assessYuanmiao1([{ gan: '庚', zhi: '戌' }, { gan: '乙', zhi: '丑' }, { gan: '戊', zhi: '辰' }, { gan: '丁', zhi: '未' }], '戊');
    expect(r5.hits.map((h) => h.rank)).toEqual(['土局荣冠']);
    const r0 = assessYuanmiao1([{ gan: '庚', zhi: '申' }, { gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '午' }, { gan: '辛', zhi: '酉' }], '甲');
    expect(r0.hits).toHaveLength(0);
    expect(r5.summary).toContain('元妙论批一');
  });
  it('1.3 四季局四字全教训（辰戌丑未缺未不中）', () => {
    const bad = assessYuanmiao1([{ gan: '庚', zhi: '戌' }, { gan: '乙', zhi: '丑' }, { gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '戌' }], '戊');
    expect(bad.hits).toHaveLength(0);
  });
  it('1.4 接线', () => {
    expect(reportSrc).toContain('assessYuanmiao1');
    expect(reportSrc).toContain('B2143 元妙论批一');
  });
});
