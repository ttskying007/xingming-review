/**
 * B2125 锁：金玉赋批一（7 判据）
 * 判据：年伤日主/时克日辰/日克年兮/寅申巳亥叠犯/子午卯酉重逢/木秀火明/水深土厚；引语逐字+正反例+接线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinyu1 } from '../../src/engine/bazi/bazi_jinyu_1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2125 金玉赋批一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('年伤日主乃父与子而不亲');
    expect(corpus).toContain('时尅日辰是子不遵于父命');
    expect(corpus).toContain('日尅年兮下去犯上');
    expect(corpus).toContain('寅申己亥叠犯有聪眀生发之心');
    expect(corpus).toContain('子午卯酉重逢耽酒色荒淫之志');
    expect(corpus).toContain('木秀火眀拟作塩梅调鼎客');
    expect(corpus).toContain('水深土厚当为舟楫巨川');
  });
  it('0.2 台账 B2125 条目已登记', () => {
    expect(ledger).toContain('B2125（六百八十');
  });
  it('1.1 年伤日主+时克日辰+日克年兮（正例）', () => {
    const r1 = assessJinyu1([{ gan: '庚', zhi: '申' }, { gan: '壬', zhi: '午' }, { gan: '甲', zhi: '辰' }, { gan: '癸', zhi: '酉' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['年伤日主']);
    const r2 = assessJinyu1([{ gan: '壬', zhi: '辰' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r2.hits.map((h) => h.rank)).toEqual(['时克日辰']);
    const r3 = assessJinyu1([{ gan: '戊', zhi: '辰' }, { gan: '丙', zhi: '辰' }, { gan: '甲', zhi: '申' }, { gan: '壬', zhi: '子' }], '甲');
    expect(r3.hits.map((h) => h.rank)).toEqual(['日克年兮']);
  });
  it('1.2 寅申巳亥叠犯+子午卯酉重逢（正例）', () => {
    const r4 = assessJinyu1([{ gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '申' }, { gan: '甲', zhi: '戌' }, { gan: '癸', zhi: '亥' }], '甲');
    expect(r4.hits.map((h) => h.rank)).toEqual(['寅申巳亥叠犯']);
    const r5 = assessJinyu1([{ gan: '壬', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '子' }], '甲');
    expect(r5.hits.map((h) => h.rank)).toEqual(['子午卯酉重逢']);
  });
  it('1.3 木秀火明+水深土厚（正例）+反例', () => {
    const r6 = assessJinyu1([{ gan: '壬', zhi: '午' }, { gan: '丙', zhi: '辰' }, { gan: '甲', zhi: '午' }, { gan: '壬', zhi: '申' }], '甲');
    expect(r6.hits.map((h) => h.rank)).toEqual(['木秀火明']);
    const r7 = assessJinyu1([{ gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '午' }, { gan: '庚', zhi: '戌' }], '壬');
    expect(r7.hits.map((h) => h.rank)).toEqual(['水深土厚']);
    const r0 = assessJinyu1([{ gan: '癸', zhi: '酉' }, { gan: '庚', zhi: '申' }, { gan: '甲', zhi: '戌' }, { gan: '壬', zhi: '子' }], '甲');
    expect(r0.hits).toHaveLength(0);
  });
  it('1.4 summary+接线', () => {
    const r = assessJinyu1([{ gan: '庚', zhi: '申' }, { gan: '壬', zhi: '午' }, { gan: '甲', zhi: '辰' }, { gan: '癸', zhi: '酉' }], '甲');
    expect(r.summary).toContain('金玉赋批一');
    expect(reportSrc).toContain('assessJinyu1');
    expect(reportSrc).toContain('B2125 金玉赋批一');
  });
});
