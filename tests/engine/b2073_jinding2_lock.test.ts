/**
 * B2073 锁：金鼎神秘赋批二——5 判据（火秀离宫/水德坎位/纯阳空门/年月空亡/日时空亡）
 * 教训：①火秀离宫须木透（庚透无木不中）；②壬辰日属甲申旬空午未——月支午撞空亡共振合法命中，反例须避空（r2b/r2c 教训）；③纯阳空门与火秀/水德可共振（全阳干组例）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding2 } from '../../src/engine/bazi/bazi_jinding_2.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2073 金鼎神秘赋批二锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('炎炎火秀在离宫');
    expect(corpus).toContain('洋洋水徳宅坎位');
    expect(corpus).toContain('累犯纯阳定作空门');
    expect(corpus).toContain('父母难靠年月俱防空亡');
    expect(corpus).toContain('妻子易亏日时并临');
  });
  it('0.2 台账 B2073 条目已登记', () => {
    expect(ledger).toContain('B2073（六百二十八');
  });
  it('1.1 火秀离宫（丙日+月午+甲透；庚透无木反例）', () => {
    const r1 = assessJinding2([{ gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '辰' }, { gan: '戊', zhi: '戌' }], '丙', '午');
    expect(r1.hits.find((h) => h.rank === '火秀离宫')).toBeDefined();
    const r1b = assessJinding2([{ gan: '庚', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '辰' }, { gan: '戊', zhi: '戌' }], '丙', '午');
    expect(r1b.hits.find((h) => h.rank === '火秀离宫')).toBeUndefined();
  });
  it('1.2 水德坎位（壬日+月子；月午非坎位反例须避空亡共振）', () => {
    const r2 = assessJinding2([{ gan: '庚', zhi: '子' }, { gan: '戊', zhi: '子' }, { gan: '壬', zhi: '辰' }, { gan: '戊', zhi: '申' }], '壬', '子');
    expect(r2.hits.find((h) => h.rank === '水德坎位')).toBeDefined();
    const r2c = assessJinding2([{ gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '寅' }, { gan: '壬', zhi: '辰' }, { gan: '戊', zhi: '申' }], '壬', '午');
    expect(r2c.hits.find((h) => h.rank === '水德坎位')).toBeUndefined();
  });
  it('1.3 纯阳空门（四柱全阳干；含阴干反例）', () => {
    const r3 = assessJinding2([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }], '戊', '卯');
    expect(r3.hits.find((h) => h.rank === '纯阳空门')).toBeDefined();
    const r1c = assessJinding2([{ gan: '乙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '辰' }, { gan: '戊', zhi: '戌' }], '丙', '午');
    expect(r1c.hits.find((h) => h.rank === '纯阳空门')).toBeUndefined();
  });
  it('1.4 年月空亡（甲子日空戌亥+年戌；年寅月卯反例）', () => {
    const r45 = assessJinding2([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '亥' }], '甲', '子');
    expect(r45.hits.find((h) => h.rank === '年月空亡')).toBeDefined();
    const r4b = assessJinding2([{ gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '卯' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }], '甲', '卯');
    expect(r4b.hits.find((h) => h.rank === '年月空亡')).toBeUndefined();
  });
  it('1.5 日时空亡（甲子日空戌亥+时亥；时寅反例）', () => {
    const r45 = assessJinding2([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '亥' }], '甲', '子');
    expect(r45.hits.find((h) => h.rank === '日时空亡')).toBeDefined();
    const r5b = assessJinding2([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }], '甲', '子');
    expect(r5b.hits.find((h) => h.rank === '日时空亡')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding2([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '亥' }], '甲', '子');
    expect(r.summary).toContain('金鼎神秘赋批二');
    expect(reportSrc).toContain('assessJinding2');
    expect(reportSrc).toContain('B2073 金鼎神秘赋批二');
  });
});
