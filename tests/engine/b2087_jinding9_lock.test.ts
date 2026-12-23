/**
 * B2087 锁：金鼎神秘赋批九——3 rank（暗中得贵/正官正印/禄马朝元）
 * 教训：①禄马朝元三重排除——寅申冲/辰戌冲/天干克（丙克庚、甲克戊）任一即 broken，正例须 [戊辰,戊辰,庚午,庚申]（戊土生庚无克、支无冲）；②午在柱即共振正官正印（庚贵位午）合法。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding9 } from '../../src/engine/bazi/bazi_jinding_9.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2087 金鼎神秘赋批九锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('甲戊庚引至丑未');
    expect(corpus).toContain('此谓暗中得贵');
    expect(corpus).toContain('甲逢酉位');
    expect(corpus).toContain('庚到离宫得气');
    expect(corpus).toContain('此为正官正印');
    expect(corpus).toContain('禄马朝元');
    expect(corpus).toContain('若无刑冲尅破必作鼎鼐神仙');
  });
  it('0.2 台账 B2087 条目已登记', () => {
    expect(ledger).toContain('B2087（六百四十二');
  });
  it('1.1 暗中得贵（庚日贵丑未柱见未；无丑未反例）', () => {
    const r1 = assessJinding9([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '申' }, { gan: '壬', zhi: '未' }], '庚', '寅');
    expect(r1.hits.find((h) => h.rank === '暗中得贵')).toBeDefined();
    const r1b = assessJinding9([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '申' }, { gan: '壬', zhi: '辰' }], '庚', '寅');
    expect(r1b.hits.find((h) => h.rank === '暗中得贵')).toBeUndefined();
  });
  it('1.2 正官正印（庚日贵位午在柱）', () => {
    const r2 = assessJinding9([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '辰' }], '庚', '寅');
    expect(r2.hits.find((h) => h.rank === '正官正印')).toBeDefined();
  });
  it('1.3 禄马朝元（禄申+马申无冲克；寅申冲反例+禄缺反例）', () => {
    const r3 = assessJinding9([{ gan: '戊', zhi: '辰' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }, { gan: '庚', zhi: '申' }], '庚', '辰');
    expect(r3.hits.find((h) => h.rank === '禄马朝元')).toBeDefined();
    const r3b = assessJinding9([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '庚', zhi: '申' }], '庚', '寅');
    expect(r3b.hits.find((h) => h.rank === '禄马朝元')).toBeUndefined();
    const r3c = assessJinding9([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '辰' }, { gan: '庚', zhi: '申' }], '庚', '寅');
    expect(r3c.hits.find((h) => h.rank === '禄马朝元')).toBeUndefined();
  });
  it('1.4 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding9([{ gan: '戊', zhi: '辰' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }, { gan: '庚', zhi: '申' }], '庚', '辰');
    expect(r.summary).toContain('金鼎神秘赋批九');
    expect(reportSrc).toContain('assessJinding9');
    expect(reportSrc).toContain('B2087 金鼎神秘赋批九');
  });
});
