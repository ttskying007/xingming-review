/**
 * B2099 锁：金鼎神秘赋批十五——4 rank（十干死墓/年月孤寡/空亡华盖/火盛水多）
 * 教训：①孤寡以年起组而孤寡支是他支（年支自身永不中本组）——正例须月支逢年组孤寡+时支逢日组孤寡双表尽逢；②壬@午=胎非死墓（十干长生顺行差异）；③甲寅旬空子丑（甲子旬空戌亥差异）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding15 } from '../../src/engine/bazi/bazi_jinding_15.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2099 金鼎神秘赋批十五锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('再防僧道又非艺术五行在无气之乡');
    expect(corpus).toContain('十干临死墓之地年月尽逢孤寡');
    expect(corpus).toContain('日时全见元辰累犯空亡重临华葢');
    expect(corpus).toContain('妻子衰絶身旺无依火盛而身心禅定');
    expect(corpus).toContain('水多而自在逍遥');
    expect(corpus).toContain('命合贵格而死絶心乐清虚');
    expect(corpus).toContain('命无贵气而生旺性好空门');
  });
  it('0.2 台账 B2099 条目已登记', () => {
    expect(ledger).toContain('B2099（六百五十四');
  });
  it('1.1 十干死墓（日干临日/时支死墓；临官冠带反例）', () => {
    const r1 = assessJinding15([{ gan: '庚', zhi: '午' }, { gan: '戊', zhi: '寅' }, { gan: '甲', zhi: '午' }, { gan: '辛', zhi: '未' }], '甲');
    expect(r1.hits.find((h) => h.rank === '十干死墓')).toBeDefined();
    const r1b = assessJinding15([{ gan: '庚', zhi: '申' }, { gan: '戊', zhi: '寅' }, { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '丑' }], '甲');
    expect(r1b.hits.find((h) => h.rank === '十干死墓')).toBeUndefined();
  });
  it('1.2 年月孤寡（月支年组孤寡+时支日组孤寡；月支非孤寡反例）', () => {
    const r2 = assessJinding15([{ gan: '乙', zhi: '巳' }, { gan: '庚', zhi: '辰' }, { gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '丑' }], '甲');
    expect(r2.hits.find((h) => h.rank === '年月孤寡')).toBeDefined();
    const r2b = assessJinding15([{ gan: '乙', zhi: '巳' }, { gan: '庚', zhi: '卯' }, { gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '丑' }], '甲');
    expect(r2b.hits.find((h) => h.rank === '年月孤寡')).toBeUndefined();
  });
  it('1.3 空亡华盖（日旬空亡双支在柱+华盖在柱；空亡单支反例）', () => {
    const r3 = assessJinding15([{ gan: '丙', zhi: '戌' }, { gan: '壬', zhi: '辰' }, { gan: '甲', zhi: '子' }, { gan: '癸', zhi: '亥' }], '甲');
    expect(r3.hits.find((h) => h.rank === '空亡华盖')).toBeDefined();
    const r3b = assessJinding15([{ gan: '丙', zhi: '戌' }, { gan: '壬', zhi: '午' }, { gan: '甲', zhi: '子' }, { gan: '癸', zhi: '酉' }], '甲');
    expect(r3b.hits.find((h) => h.rank === '空亡华盖')).toBeUndefined();
  });
  it('1.4 火盛水多（火≥3+水支≥2；水支仅1反例）', () => {
    const r4 = assessJinding15([{ gan: '丙', zhi: '午' }, { gan: '甲', zhi: '午' }, { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '子' }], '壬');
    expect(r4.hits.find((h) => h.rank === '火盛水多')).toBeDefined();
    const r4b = assessJinding15([{ gan: '丙', zhi: '午' }, { gan: '甲', zhi: '午' }, { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '寅' }], '壬');
    expect(r4b.hits.find((h) => h.rank === '火盛水多')).toBeUndefined();
  });
  it('1.5 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding15([{ gan: '庚', zhi: '午' }, { gan: '戊', zhi: '寅' }, { gan: '甲', zhi: '午' }, { gan: '辛', zhi: '未' }], '甲');
    expect(r.summary).toContain('金鼎神秘赋批十五');
    expect(reportSrc).toContain('assessJinding15');
    expect(reportSrc).toContain('B2099 金鼎神秘赋批十五');
  });
});
