/**
 * B2085 锁：金鼎神秘赋批八——6 rank（满盘印绶/年月并伤/年时并伤/破命/破月/破时/破日）
 * 教训：①反例共振密集——印干反例[戊,己,庚,壬]时干壬被年戊克（年时并伤共振），须时干同日干；②破月反例月支寅冲日申，须换辰（子申合水非冲）；③冲互为破——日支冲他支（破命/月/时）与他支冲日支（破日）成对命中，正例双 rank 合法。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding8 } from '../../src/engine/bazi/bazi_jinding_8.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2085 金鼎神秘赋批八锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('满盘印绶俱生身不贵即富');
    expect(corpus).toContain('年月并伤父母妻妾难为');
    expect(corpus).toContain('年时并伤怙恃继嗣不保');
    expect(corpus).toContain('破命者少失双亲');
    expect(corpus).toContain('破月者长尅昆季');
    expect(corpus).toContain('破日者一身独立');
    expect(corpus).toContain('破时者老无结果');
  });
  it('0.2 台账 B2085 条目已登记', () => {
    expect(ledger).toContain('B2085（六百四十');
  });
  it('1.1 满盘印绶（庚日土印 3 透；2 透反例）', () => {
    const r1 = assessJinding8([{ gan: '戊', zhi: '子' }, { gan: '己', zhi: '丑' }, { gan: '庚', zhi: '寅' }, { gan: '戊', zhi: '卯' }], '庚', '子');
    expect(r1.hits.find((h) => h.rank === '满盘印绶')).toBeDefined();
    const r1b = assessJinding8([{ gan: '戊', zhi: '子' }, { gan: '己', zhi: '丑' }, { gan: '庚', zhi: '寅' }, { gan: '庚', zhi: '卯' }], '庚', '子');
    expect(r1b.hits.find((h) => h.rank === '满盘印绶')).toBeUndefined();
  });
  it('1.2 年月并伤（甲年庚月互克；甲年丙月反例）', () => {
    const r2 = assessJinding8([{ gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '寅' }, { gan: '壬', zhi: '辰' }], '丙', '午');
    expect(r2.hits.find((h) => h.rank === '年月并伤')).toBeDefined();
    const r2b = assessJinding8([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '午' }, { gan: '庚', zhi: '申' }, { gan: '壬', zhi: '辰' }], '庚', '午');
    expect(r2b.hits.find((h) => h.rank === '年月并伤')).toBeUndefined();
  });
  it('1.3 年时并伤（甲年戊时互克；甲年壬时反例）', () => {
    const r3 = assessJinding8([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '午' }], '庚', '寅');
    expect(r3.hits.find((h) => h.rank === '年时并伤')).toBeDefined();
    const r3b = assessJinding8([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '辰' }, { gan: '庚', zhi: '申' }, { gan: '壬', zhi: '子' }], '庚', '辰');
    expect(r3b.hits.find((h) => h.rank === '年时并伤')).toBeUndefined();
  });
  it('1.4 破命+破日（日午冲年子成对；无冲反例）', () => {
    const r4 = assessJinding8([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '辰' }], '庚', '寅');
    expect(r4.hits.find((h) => h.rank === '破命')).toBeDefined();
    expect(r4.hits.find((h) => h.rank === '破日')).toBeDefined();
    const r4b = assessJinding8([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '申' }], '庚', '寅');
    expect(r4b.hits.find((h) => h.rank === '破命')).toBeUndefined();
    expect(r4b.hits.find((h) => h.rank === '破日')).toBeUndefined();
  });
  it('1.5 破月/破时（日支冲月支/时支）', () => {
    const r5 = assessJinding8([{ gan: '甲', zhi: '申' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '辰' }], '庚', '子');
    expect(r5.hits.find((h) => h.rank === '破月')).toBeDefined();
    const r6 = assessJinding8([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '戌' }], '庚', '寅');
    expect(r6.hits.find((h) => h.rank === '破时')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding8([{ gan: '戊', zhi: '子' }, { gan: '己', zhi: '丑' }, { gan: '庚', zhi: '寅' }, { gan: '戊', zhi: '卯' }], '庚', '子');
    expect(r.summary).toContain('金鼎神秘赋批八');
    expect(reportSrc).toContain('assessJinding8');
    expect(reportSrc).toContain('B2085 金鼎神秘赋批八');
  });
});
