/**
 * B2083 锁：金鼎神秘赋批七——4 rank（金水闲慢/魁罡重犯/酉戌重逢/纯阳独尅）
 * 教训：①酉戌重逢=1 酉+1 戌即中（sum≥2）——反例须 0 酉或 0 戌；②魁罡重犯须魁罡柱≥2（仅 1 重不中）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding7 } from '../../src/engine/bazi/bazi_jinding_7.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2083 金鼎神秘赋批七锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('金水闲慢落魄清贫');
    expect(corpus).toContain('魁罡重犯生于屠宰');
    expect(corpus).toContain('酉戌重逢身作奴仆');
    expect(corpus).toContain('隂阳纯一者孤');
  });
  it('0.2 台账 B2083 条目已登记', () => {
    expect(ledger).toContain('B2083（六百三十八');
  });
  it('1.1 金水闲慢（庚日无火无土；有午火反例）', () => {
    const r1 = assessJinding7([{ gan: '壬', zhi: '子' }, { gan: '辛', zhi: '亥' }, { gan: '庚', zhi: '申' }, { gan: '癸', zhi: '酉' }], '庚', '亥');
    expect(r1.hits.find((h) => h.rank === '金水闲慢')).toBeDefined();
    const r1b = assessJinding7([{ gan: '壬', zhi: '子' }, { gan: '辛', zhi: '亥' }, { gan: '庚', zhi: '午' }, { gan: '癸', zhi: '酉' }], '庚', '亥');
    expect(r1b.hits.find((h) => h.rank === '金水闲慢')).toBeUndefined();
  });
  it('1.2 魁罡重犯（庚辰+壬辰 2 重；仅 1 重反例）', () => {
    const r2 = assessJinding7([{ gan: '庚', zhi: '辰' }, { gan: '丙', zhi: '戌' }, { gan: '壬', zhi: '辰' }, { gan: '甲', zhi: '午' }], '壬', '戌');
    expect(r2.hits.find((h) => h.rank === '魁罡重犯')).toBeDefined();
    const r2b = assessJinding7([{ gan: '庚', zhi: '辰' }, { gan: '丙', zhi: '寅' }, { gan: '壬', zhi: '午' }, { gan: '甲', zhi: '午' }], '壬', '寅');
    expect(r2b.hits.find((h) => h.rank === '魁罡重犯')).toBeUndefined();
  });
  it('1.3 酉戌重逢（2 酉 1 戌；0 戌反例）', () => {
    const r3 = assessJinding7([{ gan: '辛', zhi: '酉' }, { gan: '辛', zhi: '酉' }, { gan: '甲', zhi: '戌' }, { gan: '壬', zhi: '申' }], '甲', '酉');
    expect(r3.hits.find((h) => h.rank === '酉戌重逢')).toBeDefined();
    const r3b = assessJinding7([{ gan: '辛', zhi: '酉' }, { gan: '辛', zhi: '卯' }, { gan: '甲', zhi: '申' }, { gan: '乙', zhi: '丑' }], '甲', '卯');
    expect(r3b.hits.find((h) => h.rank === '酉戌重逢')).toBeUndefined();
  });
  it('1.4 纯阳独尅（全阳干+庚日无印无根；戊透印反例）', () => {
    const r4 = assessJinding7([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '卯' }], '庚', '寅');
    expect(r4.hits.find((h) => h.rank === '纯阳独尅')).toBeDefined();
    const r4b = assessJinding7([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '辰' }], '庚', '寅');
    expect(r4b.hits.find((h) => h.rank === '纯阳独尅')).toBeUndefined();
  });
  it('1.5 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding7([{ gan: '壬', zhi: '子' }, { gan: '辛', zhi: '亥' }, { gan: '庚', zhi: '申' }, { gan: '癸', zhi: '酉' }], '庚', '亥');
    expect(r.summary).toContain('金鼎神秘赋批七');
    expect(reportSrc).toContain('assessJinding7');
    expect(reportSrc).toContain('B2083 金鼎神秘赋批七');
  });
});
