/**
 * B2079 锁：金鼎神秘赋批五——6 rank（年中无气/月内逢空/时在墓中/合地秀/得天生/五行无气）
 * 教训：①月支同行共振得天生（r1 月申金=庚日）合法；②印/根检查按五行干支全柱扫——未土算印（r5 首例不中合法）；③六合配对须 used 去重——1 组不中。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding5 } from '../../src/engine/bazi/bazi_jinding_5.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2079 金鼎神秘赋批五锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('年中无气防而散失元基');
    expect(corpus).toContain('月内逢空门户消索');
    expect(corpus).toContain('时在墓中后嗣');
    expect(corpus).toContain('合地秀者贵');
    expect(corpus).toContain('五行无气者贫');
  });
  it('0.2 台账 B2079 条目已登记', () => {
    expect(ledger).toContain('B2079（六百三十四');
  });
  it('1.1 年中无气（甲年无根+月申克；月午反例）', () => {
    const r1 = assessJinding5([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '申' }, { gan: '庚', zhi: '子' }, { gan: '戊', zhi: '辰' }], '庚', '申');
    expect(r1.hits.find((h) => h.rank === '年中无气')).toBeDefined();
    const r1b = assessJinding5([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '午' }, { gan: '庚', zhi: '子' }, { gan: '戊', zhi: '辰' }], '庚', '午');
    expect(r1b.hits.find((h) => h.rank === '年中无气')).toBeUndefined();
  });
  it('1.2 月内逢空（甲子日空戌亥+月戌；月辰反例）', () => {
    const r2 = assessJinding5([{ gan: '丁', zhi: '卯' }, { gan: '丙', zhi: '戌' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '辰' }], '甲', '戌');
    expect(r2.hits.find((h) => h.rank === '月内逢空')).toBeDefined();
    const r2b = assessJinding5([{ gan: '丁', zhi: '卯' }, { gan: '丙', zhi: '辰' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '辰' }], '甲', '辰');
    expect(r2b.hits.find((h) => h.rank === '月内逢空')).toBeUndefined();
  });
  it('1.3 时在墓中（甲日时未；时酉反例）', () => {
    const r3 = assessJinding5([{ gan: '壬', zhi: '申' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '未' }], '甲', '子');
    expect(r3.hits.find((h) => h.rank === '时在墓中')).toBeDefined();
    const r3c = assessJinding5([{ gan: '壬', zhi: '申' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '子' }, { gan: '癸', zhi: '酉' }], '甲', '子');
    expect(r3c.hits.find((h) => h.rank === '时在墓中')).toBeUndefined();
  });
  it('1.4 合地秀（子丑+寅亥 2 组；无六合反例）+得天生（庚月酉；月午反例）', () => {
    const r4 = assessJinding5([{ gan: '甲', zhi: '子' }, { gan: '丁', zhi: '丑' }, { gan: '庚', zhi: '寅' }, { gan: '癸', zhi: '亥' }], '庚', '酉');
    expect(r4.hits.find((h) => h.rank === '合地秀')).toBeDefined();
    expect(r4.hits.find((h) => h.rank === '得天生')).toBeDefined();
    const r4c = assessJinding5([{ gan: '甲', zhi: '戌' }, { gan: '丁', zhi: '巳' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '申' }], '庚', '午');
    expect(r4c.hits.find((h) => h.rank === '合地秀')).toBeUndefined();
    expect(r4c.hits.find((h) => h.rank === '得天生')).toBeUndefined();
  });
  it('1.5 五行无气（缺土+无印无根；戊透印反例）', () => {
    const r5b = assessJinding5([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '癸', zhi: '卯' }], '庚', '寅');
    expect(r5b.hits.find((h) => h.rank === '五行无气')).toBeDefined();
    const r5c = assessJinding5([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '辰' }], '庚', '寅');
    expect(r5c.hits.find((h) => h.rank === '五行无气')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding5([{ gan: '丁', zhi: '卯' }, { gan: '丙', zhi: '戌' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '辰' }], '甲', '戌');
    expect(r.summary).toContain('金鼎神秘赋批五');
    expect(reportSrc).toContain('assessJinding5');
    expect(reportSrc).toContain('B2079 金鼎神秘赋批五');
  });
});
