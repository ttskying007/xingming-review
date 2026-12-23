/**
 * B2077 锁：金鼎神秘赋批四——6 rank（宅墓受煞/时落天中/合逢干头/日临絶位/刑尅互见/辰戌相加）
 * 教训：①反例须避开判据间共振——甲寅日例撞年申冲（宅墓受煞）、庚子日时辰撞甲午旬空（时落天中）均合法命中；②时落天中推旬依赖日柱干支序偶（(zhiIdx-ganIdx)%2==0）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding4 } from '../../src/engine/bazi/bazi_jinding_4.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2077 金鼎神秘赋批四锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('宅墓受煞门户多破');
    expect(corpus).toContain('时落天中');
    expect(corpus).toContain('合逢干头妻多');
    expect(corpus).toContain('日临絶位纵妻无恙亦多离');
    expect(corpus).toContain('刑尅互见身旺定作军徒');
  });
  it('0.2 台账 B2077 条目已登记', () => {
    expect(ledger).toContain('B2077（六百三十二');
  });
  it('1.1 宅墓受煞（年冲日；年寅日午反例）', () => {
    const r1 = assessJinding4([{ gan: '壬', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '辰' }], '庚', '寅');
    expect(r1.hits.find((h) => h.rank === '宅墓受煞')).toBeDefined();
    const r1b = assessJinding4([{ gan: '壬', zhi: '寅' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '辰' }], '庚', '午');
    expect(r1b.hits.find((h) => h.rank === '宅墓受煞')).toBeUndefined();
  });
  it('1.2 时落天中（甲子日空戌亥+时戌；时辰反例）', () => {
    const r2 = assessJinding4([{ gan: '丁', zhi: '卯' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '戌' }], '甲', '寅');
    expect(r2.hits.find((h) => h.rank === '时落天中')).toBeDefined();
    const r2b = assessJinding4([{ gan: '丁', zhi: '卯' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '辰' }], '甲', '寅');
    expect(r2b.hits.find((h) => h.rank === '时落天中')).toBeUndefined();
  });
  it('1.3 合逢干头（庚日+乙乙两透；乙一透反例）', () => {
    const r3 = assessJinding4([{ gan: '乙', zhi: '卯' }, { gan: '乙', zhi: '酉' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '寅' }], '庚', '辰');
    expect(r3.hits.find((h) => h.rank === '合逢干头')).toBeDefined();
    const r3b = assessJinding4([{ gan: '乙', zhi: '卯' }, { gan: '丁', zhi: '亥' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '寅' }], '庚', '辰');
    expect(r3b.hits.find((h) => h.rank === '合逢干头')).toBeUndefined();
  });
  it('1.4 日临絶位（甲坐申；甲坐寅反例）', () => {
    const r4 = assessJinding4([{ gan: '壬', zhi: '申' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '申' }, { gan: '戊', zhi: '辰' }], '甲', '寅');
    expect(r4.hits.find((h) => h.rank === '日临絶位')).toBeDefined();
    const r4b = assessJinding4([{ gan: '壬', zhi: '申' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '辰' }], '甲', '寅');
    expect(r4b.hits.find((h) => h.rank === '日临絶位')).toBeUndefined();
  });
  it('1.5 刑尅互见（庚禄申+寅巳申三刑；丑戌未+庚无禄反例）', () => {
    const r5 = assessJinding4([{ gan: '壬', zhi: '寅' }, { gan: '丁', zhi: '巳' }, { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '辰' }], '庚', '巳');
    expect(r5.hits.find((h) => h.rank === '刑尅互见')).toBeDefined();
    const r5b = assessJinding4([{ gan: '乙', zhi: '丑' }, { gan: '丁', zhi: '未' }, { gan: '庚', zhi: '戌' }, { gan: '戊', zhi: '辰' }], '庚', '未');
    expect(r5b.hits.find((h) => h.rank === '刑尅互见')).toBeUndefined();
  });
  it('1.6 辰戌相加（辰+戌同见；只辰反例）', () => {
    const r6 = assessJinding4([{ gan: '壬', zhi: '辰' }, { gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '子' }, { gan: '戊', zhi: '寅' }], '庚', '子');
    expect(r6.hits.find((h) => h.rank === '辰戌相加')).toBeDefined();
    const r6c = assessJinding4([{ gan: '壬', zhi: '辰' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '辰' }], '庚', '午');
    expect(r6c.hits.find((h) => h.rank === '辰戌相加')).toBeUndefined();
  });
  it('1.7 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding4([{ gan: '壬', zhi: '辰' }, { gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '子' }, { gan: '戊', zhi: '寅' }], '庚', '子');
    expect(r.summary).toContain('金鼎神秘赋批四');
    expect(reportSrc).toContain('assessJinding4');
    expect(reportSrc).toContain('B2077 金鼎神秘赋批四');
  });
});
