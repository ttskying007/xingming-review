/**
 * B2097 锁：金鼎神秘赋批十四——4 rank（德秀犯刑冲/学堂空亡/化而不成/华盖叠逢）
 * 教训：①学堂空亡正例日支须在空亡旬（甲子旬空戌亥）而非仅柱含空支；②华盖正例须避德秀共振（月支寅+丙透会共振①）；③自刑（辰辰/午午）计入刑冲。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding14 } from '../../src/engine/bazi/bazi_jinding_14.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2097 金鼎神秘赋批十四锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('命遇徳秀犯刑冲小道可观');
    expect(corpus).toContain('时逢学堂见空亡多能可鄙');
    expect(corpus).toContain('乙庚化金于坎艮');
    expect(corpus).toContain('此乃秀而不秀化而不成');
    expect(corpus).toContain('格局破损禄马不全');
    expect(corpus).toContain('天乙闲漫华葢叠逢');
    expect(corpus).toContain('必为九流艺业之人');
  });
  it('0.2 台账 B2097 条目已登记', () => {
    expect(ledger).toContain('B2097（六百五十二');
  });
  it('1.1 德秀犯刑冲（德秀透+刑冲；无刑冲反例）', () => {
    const r1 = assessJinding14([{ gan: '丙', zhi: '寅' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '午' }, { gan: '庚', zhi: '午' }], '甲', '寅');
    expect(r1.hits.find((h) => h.rank === '德秀犯刑冲')).toBeDefined();
    const r1b = assessJinding14([{ gan: '丙', zhi: '寅' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' }], '甲', '寅');
    expect(r1b.hits.find((h) => h.rank === '德秀犯刑冲')).toBeUndefined();
  });
  it('1.2 学堂空亡（时支=学堂+空亡支在柱；时支非学堂反例）', () => {
    const r2 = assessJinding14([{ gan: '丙', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '亥' }], '甲', '寅');
    expect(r2.hits.find((h) => h.rank === '学堂空亡')).toBeDefined();
    const r2b = assessJinding14([{ gan: '丙', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '丑' }], '甲', '寅');
    expect(r2b.hits.find((h) => h.rank === '学堂空亡')).toBeUndefined();
  });
  it('1.3 化而不成（合化对在柱+月支不在局；月支在局反例）', () => {
    const r3 = assessJinding14([{ gan: '乙', zhi: '亥' }, { gan: '庚', zhi: '辰' }, { gan: '甲', zhi: '申' }, { gan: '丙', zhi: '寅' }], '甲', '辰');
    expect(r3.hits.find((h) => h.rank === '化而不成')).toBeDefined();
    const r3b = assessJinding14([{ gan: '乙', zhi: '巳' }, { gan: '庚', zhi: '申' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }], '甲', '申');
    expect(r3b.hits.find((h) => h.rank === '化而不成')).toBeUndefined();
  });
  it('1.4 华盖叠逢（华盖支≥2；仅1位反例）', () => {
    const r4 = assessJinding14([{ gan: '壬', zhi: '辰' }, { gan: '甲', zhi: '辰' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '丑' }], '甲', '寅');
    expect(r4.hits.find((h) => h.rank === '华盖叠逢')).toBeDefined();
    const r4b = assessJinding14([{ gan: '壬', zhi: '辰' }, { gan: '甲', zhi: '午' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '丑' }], '甲', '午');
    expect(r4b.hits.find((h) => h.rank === '华盖叠逢')).toBeUndefined();
  });
  it('1.5 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding14([{ gan: '丙', zhi: '寅' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '午' }, { gan: '庚', zhi: '午' }], '甲', '寅');
    expect(r.summary).toContain('金鼎神秘赋批十四');
    expect(reportSrc).toContain('assessJinding14');
    expect(reportSrc).toContain('B2097 金鼎神秘赋批十四');
  });
});
