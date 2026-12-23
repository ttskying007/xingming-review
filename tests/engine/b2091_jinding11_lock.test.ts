/**
 * B2091 锁：金鼎神秘赋批十一——5 rank（尅刑冲击/倒食逢财/财印相刑/秀中带鬼/干支重会提网悬针）
 * 教训：①食神=我生者 SHENG[dayWx]（戊土食神=金非火）；②财印相刑反例须无刑冲+无悬针字+重会<2 组；③倒食=偏印（生我同性阳干）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding11 } from '../../src/engine/bazi/bazi_jinding_11.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2091 金鼎神秘赋批十一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('公吏之命多带尅刑');
    expect(corpus).toContain('东西战鬪南北冲击');
    expect(corpus).toContain('倒食逢财夹贵逢破');
    expect(corpus).toContain('财印相刑引用无气');
    expect(corpus).toContain('秀中带鬼贵气损伤');
    expect(corpus).toContain('干支重会提网悬针');
    expect(corpus).toContain('兵卒之命与吏大同');
  });
  it('0.2 台账 B2091 条目已登记', () => {
    expect(ledger).toContain('B2091（六百四十六');
  });
  it('1.1 尅刑冲击（刑冲对≥2；无刑冲反例）', () => {
    const r1 = assessJinding11([{ gan: '庚', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '寅' }, { gan: '壬', zhi: '申' }], '戊', '子');
    expect(r1.hits.find((h) => h.rank === '尅刑冲击')).toBeDefined();
    const r1b = assessJinding11([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '辰' }, { gan: '戊', zhi: '辰' }, { gan: '丁', zhi: '巳' }], '戊', '辰');
    expect(r1b.hits.find((h) => h.rank === '尅刑冲击')).toBeUndefined();
  });
  it('1.2 倒食逢财（偏印+财干并见；去财干反例）', () => {
    const r2 = assessJinding11([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '子' }, { gan: '壬', zhi: '子' }], '戊', '子');
    expect(r2.hits.find((h) => h.rank === '倒食逢财')).toBeDefined();
    const r2b = assessJinding11([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '戌' }, { gan: '丁', zhi: '巳' }], '戊', '寅');
    expect(r2b.hits.find((h) => h.rank === '倒食逢财')).toBeUndefined();
  });
  it('1.3 财印相刑（财印并透+刑冲≥1；无刑冲反例）', () => {
    const r3 = assessJinding11([{ gan: '壬', zhi: '子' }, { gan: '丙', zhi: '午' }, { gan: '戊', zhi: '申' }, { gan: '戊', zhi: '子' }], '戊', '午');
    expect(r3.hits.find((h) => h.rank === '财印相刑')).toBeDefined();
    const r3b = assessJinding11([{ gan: '壬', zhi: '寅' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '戌' }, { gan: '戊', zhi: '戌' }], '戊', '寅');
    expect(r3b.hits.find((h) => h.rank === '财印相刑')).toBeUndefined();
  });
  it('1.4 秀中带鬼（鬼干+食神干+财印杂；去食神反例）', () => {
    const r4 = assessJinding11([{ gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }, { gan: '丁', zhi: '巳' }], '戊', '辰');
    expect(r4.hits.find((h) => h.rank === '秀中带鬼')).toBeDefined();
    const r4b = assessJinding11([{ gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '丁', zhi: '卯' }, { gan: '丙', zhi: '辰' }], '戊', '辰');
    expect(r4b.hits.find((h) => h.rank === '秀中带鬼')).toBeUndefined();
  });
  it('1.5 干支重会提网悬针（重会≥2+悬针字；无悬针字反例）', () => {
    const r5 = assessJinding11([{ gan: '甲', zhi: '子' }, { gan: '甲', zhi: '子' }, { gan: '戊', zhi: '午' }, { gan: '戊', zhi: '午' }], '戊', '子');
    expect(r5.hits.find((h) => h.rank === '干支重会提网悬针')).toBeDefined();
    const r5b = assessJinding11([{ gan: '乙', zhi: '丑' }, { gan: '乙', zhi: '丑' }, { gan: '丁', zhi: '巳' }, { gan: '丁', zhi: '巳' }], '丁', '丑');
    expect(r5b.hits.find((h) => h.rank === '干支重会提网悬针')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding11([{ gan: '庚', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '寅' }, { gan: '壬', zhi: '申' }], '戊', '子');
    expect(r.summary).toContain('金鼎神秘赋批十一');
    expect(reportSrc).toContain('assessJinding11');
    expect(reportSrc).toContain('B2091 金鼎神秘赋批十一');
  });
});
