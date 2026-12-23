/**
 * B2089 锁：金鼎神秘赋批十——4 rank（财命有气/向禄财丰/身旺财化官/身衰财贫）
 * 教训：①yinBi 须排除日干自身（否则恒 ≥1 身衰永不中）；②印=生我者（金印=水干壬癸）非生我之支——身衰反例须印比干全避开；③rootZhi 仅支根，土日干以四季支为根。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding10 } from '../../src/engine/bazi/bazi_jinding_10.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2089 金鼎神秘赋批十锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('先防财命有气');
    expect(corpus).toContain('次观禄马不贫');
    expect(corpus).toContain('木临四季向禄自然充裕');
    expect(corpus).toContain('水到午上财旺必定丰隆');
    expect(corpus).toContain('身旺有气逢财化作官星');
    expect(corpus).toContain('身衰失时财多翻为贫汉');
  });
  it('0.2 台账 B2089 条目已登记', () => {
    expect(ledger).toContain('B2089（六百四十四');
  });
  it('1.1 财命有气（庚日财木甲透；无甲乙+无寅卯反例）', () => {
    const r1 = assessJinding10([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '申' }], '庚', '寅');
    expect(r1.hits.find((h) => h.rank === '财命有气')).toBeDefined();
    const r1b = assessJinding10([{ gan: '戊', zhi: '子' }, { gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '申' }], '庚', '戌');
    expect(r1b.hits.find((h) => h.rank === '财命有气')).toBeUndefined();
  });
  it('1.2 向禄财丰（甲日四支全辰戌丑未）', () => {
    const r2 = assessJinding10([{ gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '戌' }, { gan: '戊', zhi: '丑' }, { gan: '庚', zhi: '未' }], '甲', '戌');
    expect(r2.hits.find((h) => h.rank === '向禄财丰')).toBeDefined();
  });
  it('1.3 身旺财化官（根+印比+财星；印戊在柱）', () => {
    const r3 = assessJinding10([{ gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }, { gan: '庚', zhi: '午' }], '庚', '辰');
    expect(r3.hits.find((h) => h.rank === '身旺财化官')).toBeDefined();
  });
  it('1.4 身衰财贫（无根无印比+财透；印壬换丁官反例修复）', () => {
    const r4 = assessJinding10([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '午' }, { gan: '丁', zhi: '亥' }], '庚', '戌');
    expect(r4.hits.find((h) => h.rank === '身衰财贫')).toBeDefined();
    const r4b = assessJinding10([{ gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '子' }], '庚', '辰');
    expect(r4b.hits.find((h) => h.rank === '身衰财贫')).toBeUndefined();
  });
  it('1.5 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding10([{ gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '戌' }, { gan: '戊', zhi: '丑' }, { gan: '庚', zhi: '未' }], '甲', '戌');
    expect(r.summary).toContain('金鼎神秘赋批十');
    expect(reportSrc).toContain('assessJinding10');
    expect(reportSrc).toContain('B2089 金鼎神秘赋批十');
  });
});
