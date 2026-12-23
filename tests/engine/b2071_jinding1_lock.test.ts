/**
 * B2071 锁：金鼎神秘赋批一——5 判据（禄马同乡/刚金遇火/旺火得水/勾陈得位/玄武当权）
 * 教训：②刚金遇火正例须「干透丙丁+支见巳午」双条件——仅支午火而无丙丁干透不中（r2c 教训）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding1 } from '../../src/engine/bazi/bazi_jinding_1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2071 金鼎神秘赋批一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('生时值禄马同乡');
    expect(corpus).toContain('刚金遇火方成噐');
    expect(corpus).toContain('旺火得水为既济');
    expect(corpus).toContain('戊巳见寅卯得位于勾陈');
    expect(corpus).toContain('壬癸坐巳午当权于元武');
  });
  it('0.2 台账 B2071 条目已登记', () => {
    expect(ledger).toContain('B2071（六百二十六');
  });
  it('1.1 禄马同乡（甲日时支寅=禄位；辰非禄反例）', () => {
    const r1 = assessJinding1([{ gan: '丙', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '寅' }], '甲', '卯');
    expect(r1.hits.find((h) => h.rank === '禄马同乡')).toBeDefined();
    const r1b = assessJinding1([{ gan: '丙', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '辰' }], '甲', '卯');
    expect(r1b.hits.find((h) => h.rank === '禄马同乡')).toBeUndefined();
  });
  it('1.2 刚金遇火（庚日+丙透+午支；无火干透反例）', () => {
    const r2 = assessJinding1([{ gan: '丙', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '午' }], '庚', '卯');
    expect(r2.hits.find((h) => h.rank === '刚金遇火')).toBeDefined();
    const r2c = assessJinding1([{ gan: '戊', zhi: '寅' }, { gan: '戊', zhi: '卯' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '午' }], '庚', '卯');
    expect(r2c.hits.find((h) => h.rank === '刚金遇火')).toBeUndefined();
  });
  it('1.3 旺火得水（丙日+壬透+子支；无水干透反例）', () => {
    const r3 = assessJinding1([{ gan: '壬', zhi: '寅' }, { gan: '庚', zhi: '子' }, { gan: '丙', zhi: '辰' }, { gan: '戊', zhi: '戌' }], '丙', '子');
    expect(r3.hits.find((h) => h.rank === '旺火得水')).toBeDefined();
    const r3b = assessJinding1([{ gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '子' }, { gan: '丙', zhi: '辰' }, { gan: '戊', zhi: '戌' }], '丙', '子');
    expect(r3b.hits.find((h) => h.rank === '旺火得水')).toBeUndefined();
  });
  it('1.4 勾陈得位（戊日+卯支；无寅卯反例）', () => {
    const r4 = assessJinding1([{ gan: '乙', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '辛', zhi: '未' }, { gan: '癸', zhi: '丑' }], '戊', '辰');
    expect(r4.hits.find((h) => h.rank === '勾陈得位')).toBeDefined();
    const r4b = assessJinding1([{ gan: '乙', zhi: '亥' }, { gan: '戊', zhi: '辰' }, { gan: '辛', zhi: '未' }, { gan: '癸', zhi: '丑' }], '戊', '辰');
    expect(r4b.hits.find((h) => h.rank === '勾陈得位')).toBeUndefined();
  });
  it('1.5 玄武当权（壬日+午支；无巳午反例）', () => {
    const r5 = assessJinding1([{ gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '辰' }, { gan: '壬', zhi: '申' }, { gan: '庚', zhi: '午' }], '壬', '辰');
    expect(r5.hits.find((h) => h.rank === '玄武当权')).toBeDefined();
    const r5b = assessJinding1([{ gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '辰' }, { gan: '壬', zhi: '申' }, { gan: '庚', zhi: '戌' }], '壬', '辰');
    expect(r5b.hits.find((h) => h.rank === '玄武当权')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding1([{ gan: '丙', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '寅' }], '甲', '卯');
    expect(r.summary).toContain('金鼎神秘赋批一');
    expect(reportSrc).toContain('assessJinding1');
    expect(reportSrc).toContain('B2071 金鼎神秘赋批一');
    expect(reportSrc).toContain('金鼎神秘赋·');
  });
});
