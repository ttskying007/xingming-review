/**
 * B2093 锁：金鼎神秘赋批十二——4 rank（局中煞重/主本破伤/羊刃贵助/悬针煞扶）
 * 教训：①印五行=生我者须反查 SHENG[k]===dayWx（内联表方向反了→水当金印）；②主本破伤=煞重+印比全无；③羊刃仅五阳干（甲丙戊庚壬）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding12 } from '../../src/engine/bazi/bazi_jinding_12.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2093 金鼎神秘赋批十二锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('局中煞重而干支不等');
    expect(corpus).toContain('甲见卯支丙临三丁');
    expect(corpus).toContain('乙丁逢蛇戊土奔马');
    expect(corpus).toContain('悬针遇吉煞相扶');
    expect(corpus).toContain('羊刃有贵神相助');
    expect(corpus).toContain('从行伍而有权禄');
  });
  it('0.2 台账 B2093 条目已登记', () => {
    expect(ledger).toContain('B2093（六百四十八');
  });
  it('1.1 局中煞重（杀透≥2；杀透仅1反例）', () => {
    const r1 = assessJinding12([{ gan: '丙', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '午' }], '庚', '子');
    expect(r1.hits.find((h) => h.rank === '局中煞重')).toBeDefined();
    const r1b = assessJinding12([{ gan: '丙', zhi: '午' }, { gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '午' }], '庚', '午');
    expect(r1b.hits.find((h) => h.rank === '局中煞重')).toBeUndefined();
  });
  it('1.2 主本破伤（煞重+无印比；印在反例+比在反例）', () => {
    const r1 = assessJinding12([{ gan: '丙', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '午' }], '庚', '子');
    expect(r1.hits.find((h) => h.rank === '主本破伤')).toBeDefined();
    const r2b = assessJinding12([{ gan: '丙', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '寅' }], '庚', '子');
    expect(r2b.hits.find((h) => h.rank === '主本破伤')).toBeUndefined();
    const r2c = assessJinding12([{ gan: '丙', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '辛', zhi: '巳' }], '庚', '子');
    expect(r2c.hits.find((h) => h.rank === '主本破伤')).toBeUndefined();
  });
  it('1.3 羊刃贵助（刃支+贵支；贵不在反例）', () => {
    const r3 = assessJinding12([{ gan: '乙', zhi: '卯' }, { gan: '己', zhi: '丑' }, { gan: '甲', zhi: '午' }, { gan: '辛', zhi: '未' }], '甲', '丑');
    expect(r3.hits.find((h) => h.rank === '羊刃贵助')).toBeDefined();
    const r3b = assessJinding12([{ gan: '乙', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '午' }, { gan: '丁', zhi: '卯' }], '甲', '辰');
    expect(r3b.hits.find((h) => h.rank === '羊刃贵助')).toBeUndefined();
  });
  it('1.4 悬针煞扶（悬针支+杀透；无悬针支反例）', () => {
    const r1 = assessJinding12([{ gan: '丙', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '午' }], '庚', '子');
    expect(r1.hits.find((h) => h.rank === '悬针煞扶')).toBeDefined();
    const r4b = assessJinding12([{ gan: '乙', zhi: '丑' }, { gan: '己', zhi: '丑' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '辰' }], '甲', '丑');
    expect(r4b.hits.find((h) => h.rank === '悬针煞扶')).toBeUndefined();
  });
  it('1.5 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding12([{ gan: '丙', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '午' }], '庚', '子');
    expect(r.summary).toContain('金鼎神秘赋批十二');
    expect(reportSrc).toContain('assessJinding12');
    expect(reportSrc).toContain('B2093 金鼎神秘赋批十二');
  });
});
