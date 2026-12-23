/**
 * B2147 锁：元妙论批三（8 判据·刑冲破害结构域+月令透干组合域）
 * 教训落锁：①刑冲按去重支对计数（同支对刑+冲计 1）；③印=生我（SHENGof(印wx)===dayWx）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanmiao3 } from '../../src/engine/bazi/bazi_yuanmiao_5.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2147 元妙论批三锁', () => {
  it('0.1 语证：引语逐字在语料（含巳=己异体）', () => {
    expect(corpus).toContain('柱中滚浪刑冲');
    expect(corpus).toContain('命里交横破害');
    expect(corpus).toContain('比肩多见官煞印是魁星');
    expect(corpus).toContain('丙丁生于冬月贵于戊巳当头');
    expect(corpus).toContain('庚辛产在夏间妙乎壬癸得局');
    expect(corpus).toContain('庚辛夏长妙用勾陈');
    expect(corpus).toContain('甲乙秋生贵宜元武');
    expect(corpus).toContain('丙丁水多嫌北地逢戊巳反作贵推');
  });
  it('0.2 台账 B2147 条目已登记', () => {
    expect(ledger).toContain('B2147（七百零二');
  });
  it('1.1 刑冲/破害/魁星', () => {
    const r1 = assessYuanmiao3([{ gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '卯' }, { gan: '壬', zhi: '子' }], '戊');
    expect(r1.hits.map((h) => h.rank)).toEqual(['滚浪刑冲']);
    const r2 = assessYuanmiao3([{ gan: '甲', zhi: '子' }, { gan: '癸', zhi: '酉' }, { gan: '癸', zhi: '丑' }, { gan: '丙', zhi: '辰' }], '癸');
    expect(r2.hits.map((h) => h.rank)).toEqual(['交横破害']);
    const r3 = assessYuanmiao3([{ gan: '辛', zhi: '丑' }, { gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '子' }], '庚');
    expect(r3.hits.map((h) => h.rank)).toEqual(['官印魁星']);
  });
  it('1.2 月令组合四判据', () => {
    const r4 = assessYuanmiao3([{ gan: '庚', zhi: '子' }, { gan: '己', zhi: '丑' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '戌' }], '丙');
    expect(r4.hits.map((h) => h.rank)).toEqual(['冬月戊己当头']);
    const r5 = assessYuanmiao3([{ gan: '壬', zhi: '午' }, { gan: '癸', zhi: '未' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '子' }], '庚');
    expect(r5.hits.map((h) => h.rank)).toEqual(['夏产壬癸得局']);
    const r6 = assessYuanmiao3([{ gan: '戊', zhi: '午' }, { gan: '己', zhi: '未' }, { gan: '庚', zhi: '辰' }, { gan: '丙', zhi: '子' }], '庚');
    expect(r6.hits.map((h) => h.rank)).toEqual(['夏长勾陈']);
    const r7 = assessYuanmiao3([{ gan: '壬', zhi: '申' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r7.hits.map((h) => h.rank)).toEqual(['秋生玄武']);
  });
  it('1.3 水多逢戊己+反例', () => {
    const r8 = assessYuanmiao3([{ gan: '壬', zhi: '午' }, { gan: '癸', zhi: '卯' }, { gan: '丙', zhi: '戌' }, { gan: '己', zhi: '亥' }], '丙');
    expect(r8.hits.map((h) => h.rank)).toEqual(['水多逢戊己反贵']);
    const r0 = assessYuanmiao3([{ gan: '庚', zhi: '申' }, { gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '午' }, { gan: '辛', zhi: '酉' }], '甲');
    expect(r0.hits).toHaveLength(0);
    expect(r8.summary || '').toContain('元妙论批三');
  });
  it('1.4 丑未刑冲去重教训落锁（刑冲单支对不触发）', () => {
    const d = assessYuanmiao3([{ gan: '甲', zhi: '子' }, { gan: '戊', zhi: '未' }, { gan: '己', zhi: '巳' }, { gan: '丁', zhi: '丑' }], '己');
    expect(d.hits.map((h) => h.rank)).not.toContain('滚浪刑冲');
  });
  it('1.5 接线', () => {
    expect(reportSrc).toContain('assessYuanmiao3');
    expect(reportSrc).toContain('B2147 元妙论批三');
  });
});
