/**
 * B2115 锁：金鼎神秘赋批二十三（入赘段 4 判据）
 * 判据：金居寅卯/木乡丑未/魁罡华盖/丑未寡宿；引语逐字+正反例+接线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding23 } from '../../src/engine/bazi/bazi_jinding_23.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2115 金鼎神秘赋批二十三锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('金居金位遇卯寅');
    expect(corpus).toContain('木到木乡逢丑未');
    expect(corpus).toContain('日时犯月鬼破门');
    expect(corpus).toContain('入墓魁罡临命见华葢');
    expect(corpus).toContain('一生就妻为活');
    expect(corpus).toContain('丑未重犯遇寡宿');
    expect(corpus).toContain('半世从妇入舍');
  });
  it('0.2 台账 B2115 条目已登记', () => {
    expect(ledger).toContain('B2115（六百七十');
  });
  it('1.1 金居寅卯（①③共振）+木乡丑未（正例）', () => {
    const r1 = assessJinding23([{ gan: '庚', zhi: '辰' }, { gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '辰' }, { gan: '辛', zhi: '卯' }], '庚');
    expect(r1.hits.map((h) => h.rank).sort()).toEqual(['金居寅卯', '魁罡华盖']);
    const r2 = assessJinding23([{ gan: '甲', zhi: '戌' }, { gan: '己', zhi: '未' }, { gan: '甲', zhi: '戌' }, { gan: '癸', zhi: '丑' }], '甲');
    expect(r2.hits.map((h) => h.rank)).toEqual(['木乡丑未']);
  });
  it('1.2 魁罡华盖+丑未寡宿（正例）+反例', () => {
    const r3 = assessJinding23([{ gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '辰' }, { gan: '丙', zhi: '寅' }], '庚');
    expect(r3.hits.map((h) => h.rank)).toEqual(['魁罡华盖']);
    const r4 = assessJinding23([{ gan: '壬', zhi: '戌' }, { gan: '丁', zhi: '未' }, { gan: '壬', zhi: '戌' }, { gan: '丁', zhi: '未' }], '壬');
    expect(r4.hits.map((h) => h.rank)).toEqual(['丑未寡宿']);
    const r0 = assessJinding23([{ gan: '壬', zhi: '午' }, { gan: '戊', zhi: '申' }, { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '子' }], '壬');
    expect(r0.hits).toHaveLength(0);
  });
  it('1.3 summary+接线', () => {
    const r = assessJinding23([{ gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '辰' }, { gan: '丙', zhi: '寅' }], '庚');
    expect(r.summary).toContain('金鼎神秘赋批二十三');
    expect(reportSrc).toContain('assessJinding23');
    expect(reportSrc).toContain('B2115 金鼎神秘赋批二十三');
  });
});
