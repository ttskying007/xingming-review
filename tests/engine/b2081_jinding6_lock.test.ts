/**
 * B2081 锁：金鼎神秘赋批六——5 rank（阴阳纯一/支干刑害/用神休囚/秀气浅薄/驿马冲击）
 * 教训：①驿马判据含年/日马被月/时冲——柱内共振多，反例须逐位核对（年午马申被月寅冲是合法命中）；②秀气浅薄=扶恰 1 处（0 或 2 均不中）；③用神休囚须月支克或泄日干（财月不中）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding6 } from '../../src/engine/bazi/bazi_jinding_6.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2081 金鼎神秘赋批六锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('隂阳纯一者孤');
    expect(corpus).toContain('支干刑害者疾');
    expect(corpus).toContain('用神休囚者难求富贵');
    expect(corpus).toContain('秀气浅薄者多是艺术');
    expect(corpus).toContain('驿马冲击驰驱红尘');
  });
  it('0.2 台账 B2081 条目已登记', () => {
    expect(ledger).toContain('B2081（六百三十六');
  });
  it('1.1 阴阳纯一（全阳/全阴；支含阴反例）', () => {
    const r1 = assessJinding6([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }], '戊', '寅');
    expect(r1.hits.find((h) => h.rank === '阴阳纯一')).toBeDefined();
    const r1b = assessJinding6([{ gan: '乙', zhi: '丑' }, { gan: '丁', zhi: '卯' }, { gan: '己', zhi: '巳' }, { gan: '辛', zhi: '未' }], '己', '卯');
    expect(r1b.hits.find((h) => h.rank === '阴阳纯一')).toBeDefined();
    const r1c = assessJinding6([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '丑' }], '戊', '寅');
    expect(r1c.hits.find((h) => h.rank === '阴阳纯一')).toBeUndefined();
  });
  it('1.2 支干刑害（寅巳刑+子未害 2 组；仅 1 组反例）', () => {
    const r2 = assessJinding6([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '巳' }, { gan: '癸', zhi: '未' }], '庚', '寅');
    expect(r2.hits.find((h) => h.rank === '支干刑害')).toBeDefined();
    const r2b = assessJinding6([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '巳' }, { gan: '戊', zhi: '辰' }], '庚', '寅');
    expect(r2b.hits.find((h) => h.rank === '支干刑害')).toBeUndefined();
  });
  it('1.3 用神休囚（月巳火克金+庚无根；月寅财月反例）', () => {
    const r3 = assessJinding6([{ gan: '甲', zhi: '午' }, { gan: '丁', zhi: '巳' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '子' }], '庚', '巳');
    expect(r3.hits.find((h) => h.rank === '用神休囚')).toBeDefined();
    const r3b = assessJinding6([{ gan: '甲', zhi: '午' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '子' }], '庚', '寅');
    expect(r3b.hits.find((h) => h.rank === '用神休囚')).toBeUndefined();
  });
  it('1.4 秀气浅薄（庚日扶仅申 1 处；扶 2 处反例）', () => {
    const r4 = assessJinding6([{ gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '午' }, { gan: '庚', zhi: '申' }, { gan: '壬', zhi: '子' }], '庚', '午');
    expect(r4.hits.find((h) => h.rank === '秀气浅薄')).toBeDefined();
    const r4b = assessJinding6([{ gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '午' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '午' }], '庚', '午');
    expect(r4b.hits.find((h) => h.rank === '秀气浅薄')).toBeUndefined();
  });
  it('1.5 驿马冲击（年子马寅被时申冲；时酉反例）', () => {
    const r5 = assessJinding6([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '申' }], '庚', '寅');
    expect(r5.hits.find((h) => h.rank === '驿马冲击')).toBeDefined();
    const r5b = assessJinding6([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '酉' }], '庚', '寅');
    expect(r5b.hits.find((h) => h.rank === '驿马冲击')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding6([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }], '戊', '寅');
    expect(r.summary).toContain('金鼎神秘赋批六');
    expect(reportSrc).toContain('assessJinding6');
    expect(reportSrc).toContain('B2081 金鼎神秘赋批六');
  });
});
