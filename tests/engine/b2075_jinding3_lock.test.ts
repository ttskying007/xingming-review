/**
 * B2075 锁：金鼎神秘赋批三——6 rank（孤寡卯酉/子午死墓/嫌忌双冲×2/子午双包/干支一气/贵人得地）
 * 教训：①贵人得地≥2 对门槛——戊→丑、癸→卯 等单干配对易共振，反例须全干避开贵支；②子午双包须 2子+2午 成对——1子1午仅中死墓；③嫌忌双冲互斥分支（子午嫌巳亥优先于卯酉忌寅申）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding3 } from '../../src/engine/bazi/bazi_jinding_3.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2075 金鼎神秘赋批三锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('孤寡卯酉生逢尅战');
    expect(corpus).toContain('子午全居死墓走他乡');
    expect(corpus).toContain('子午最嫌巳亥');
    expect(corpus).toContain('命内干支一气贵至王侯');
    expect(corpus).toContain('甲戊庚引至丑未');
  });
  it('0.2 台账 B2075 条目已登记', () => {
    expect(ledger).toContain('B2075（六百三十');
  });
  it('1.1 孤寡卯酉（卯+酉对冲；寅申例不中）', () => {
    const r1 = assessJinding3([{ gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '酉' }, { gan: '己', zhi: '丑' }, { gan: '乙', zhi: '丑' }], '己', '丑');
    expect(r1.hits.find((h) => h.rank === '孤寡卯酉')).toBeDefined();
    const r1b = assessJinding3([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '申' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }], '戊', '辰');
    expect(r1b.hits.find((h) => h.rank === '孤寡卯酉')).toBeUndefined();
  });
  it('1.2 子午死墓（子+午互见；子卯反例）', () => {
    const r2 = assessJinding3([{ gan: '庚', zhi: '子' }, { gan: '壬', zhi: '午' }, { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '寅' }], '甲', '辰');
    expect(r2.hits.find((h) => h.rank === '子午死墓')).toBeDefined();
    const r2b = assessJinding3([{ gan: '庚', zhi: '子' }, { gan: '癸', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '寅' }], '甲', '辰');
    expect(r2b.hits.find((h) => h.rank === '子午死墓')).toBeUndefined();
  });
  it('1.3 嫌忌双冲（子午+巳亥；无冲支反例）', () => {
    const r3 = assessJinding3([{ gan: '庚', zhi: '子' }, { gan: '乙', zhi: '巳' }, { gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '亥' }], '丁', '卯');
    expect(r3.hits.find((h) => h.rank === '子午嫌巳亥')).toBeDefined();
    const r3c = assessJinding3([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '丑' }, { gan: '丙', zhi: '辰' }, { gan: '丁', zhi: '未' }], '丙', '辰');
    expect(r3c.hits.find((h) => h.rank === '子午嫌巳亥')).toBeUndefined();
    expect(r3c.hits.find((h) => h.rank === '卯酉忌寅申')).toBeUndefined();
  });
  it('1.4 子午双包（2子+2午；1子1午仅中死墓）', () => {
    const r6 = assessJinding3([{ gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '午' }], '丙', '子');
    expect(r6.hits.find((h) => h.rank === '子午双包')).toBeDefined();
    const r6b = assessJinding3([{ gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }], '丙', '寅');
    expect(r6b.hits.find((h) => h.rank === '子午双包')).toBeUndefined();
    expect(r6b.hits.find((h) => h.rank === '子午死墓')).toBeDefined();
  });
  it('1.5 干支一气（四干全同；杂干反例）', () => {
    const r4 = assessJinding3([{ gan: '甲', zhi: '戌' }, { gan: '甲', zhi: '戌' }, { gan: '甲', zhi: '戌' }, { gan: '甲', zhi: '戌' }], '甲', '戌');
    expect(r4.hits.find((h) => h.rank === '干支一气')).toBeDefined();
    const r4b = assessJinding3([{ gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '午' }], '甲', '戌');
    expect(r4b.hits.find((h) => h.rank === '干支一气')).toBeUndefined();
  });
  it('1.6 贵人得地（甲→丑+戊→未 2 对；全干避开贵支反例）', () => {
    const r5 = assessJinding3([{ gan: '甲', zhi: '丑' }, { gan: '戊', zhi: '未' }, { gan: '丙', zhi: '辰' }, { gan: '庚', zhi: '午' }], '丙', '辰');
    expect(r5.hits.find((h) => h.rank === '贵人得地')).toBeDefined();
    const r5c = assessJinding3([{ gan: '甲', zhi: '子' }, { gan: '乙', zhi: '丑' }, { gan: '丙', zhi: '辰' }, { gan: '丁', zhi: '巳' }], '丙', '辰');
    expect(r5c.hits.find((h) => h.rank === '贵人得地')).toBeUndefined();
  });
  it('1.7 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding3([{ gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '酉' }, { gan: '己', zhi: '丑' }, { gan: '乙', zhi: '丑' }], '己', '丑');
    expect(r.summary).toContain('金鼎神秘赋批三');
    expect(reportSrc).toContain('assessJinding3');
    expect(reportSrc).toContain('B2075 金鼎神秘赋批三');
  });
});
