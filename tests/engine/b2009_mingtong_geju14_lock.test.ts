/**
 * B2009 锁：明通赋·格局十四篇批——3 判据实装（専印合禄/正气柱/井栏乂）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu14 } from '../../src/engine/bazi/bazi_mingtong_geju14.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2009 明通赋格局十四篇批锁', () => {
  it('0.1 语证：格局十四篇引语逐字在语料', () => {
    expect(corpus).toContain('癸无丙火戊巳庚申时合一巳之财官');
    expect(corpus).toContain('壬有子午卯酉正气柱兼四季之土禄');
    expect(corpus).toContain('庚日全逢润下忌壬癸巳午之方时遇子申其福减半');
  });
  it('0.2 台账 B2009 条目已登记', () => {
    expect(ledger).toContain('B2009（五百六十四');
  });
  it('1.1 専印合禄：癸日+庚申时+无丙戊巳', () => {
    const r = assessMingTongGeJu14(
      [
        { gan: '壬', zhi: '戌' },
        { gan: '壬', zhi: '戌' },
        { gan: '癸', zhi: '丑' },
        { gan: '庚', zhi: '申' },
      ],
      '癸', '戌',
    );
    expect(r.hits.find((h) => h.rank === '専印合禄')).toBeDefined();
  });
  it('1.2 正气柱：壬日四支全子午卯酉', () => {
    const r = assessMingTongGeJu14(
      [
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '午' },
        { gan: '壬', zhi: '卯' },
        { gan: '壬', zhi: '酉' },
      ],
      '壬', '午',
    );
    expect(r.hits.find((h) => h.rank === '正气柱')).toBeDefined();
  });
  it('1.3 井栏乂：庚日申子辰全+时支申福减半分层', () => {
    const r = assessMingTongGeJu14(
      [
        { gan: '戊', zhi: '申' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '辰' },
        { gan: '戊', zhi: '申' },
      ],
      '庚', '子',
    );
    const hit = r.hits.find((h) => h.rank === '井栏乂');
    expect(hit).toBeDefined();
    expect(hit!.verdict).toContain('福减半');
  });
  it('1.4 summary 3 条+接线', () => {
    const r = assessMingTongGeJu14(
      [
        { gan: '壬', zhi: '戌' },
        { gan: '壬', zhi: '戌' },
        { gan: '癸', zhi: '丑' },
        { gan: '庚', zhi: '申' },
      ],
      '癸', '戌',
    );
    expect(r.summary!.split('/').length).toBe(3);
    expect(reportSrc).toContain('assessMingTongGeJu14');
    expect(reportSrc).toContain('【三命通会·明通赋·格局十四篇·');
  });
});
