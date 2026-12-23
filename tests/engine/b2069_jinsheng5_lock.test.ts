/**
 * B2069 锁：金声玉振赋批五收官——5 判据 6 rank（一旬和气/归禄爱财/归禄见官/官令财优/从革三奇/曲直印绶）
 * 教训：①同位干支（己巳/庚午类干支同序）永远同属甲子旬——破旬反例须用异位柱（如甲戌属甲戌旬）；②官令财优正例月支须官干旺支（甲官辛→金旺酉），月午金囚不中；③曲直印绶壬癸透才算（戊透不中）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinsheng5 } from '../../src/engine/bazi/bazi_jinsheng_5.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2069 金声玉振赋批五锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('一旬和气乐以忘忧');
    expect(corpus).toContain('归禄爱财星见官则损夀');
    expect(corpus).toContain('正官得时令有印不如财');
    expect(corpus).toContain('从革复出乎三竒血食迄千年');
    expect(corpus).toContain('曲直兼资乎印绶仁声播九有');
  });
  it('0.2 台账 B2069 条目已登记', () => {
    expect(ledger).toContain('B2069（六百二十四');
  });
  it('1.1 一旬和气（原文例甲子壬申己巳癸酉；甲戌破旬反例）', () => {
    const r1 = assessJinsheng5([{ gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '己', zhi: '巳' }, { gan: '癸', zhi: '酉' }], '己', '申');
    expect(r1.hits.find((h) => h.rank === '一旬和气')).toBeDefined();
    const r1b = assessJinsheng5([{ gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '午' }, { gan: '己', zhi: '巳' }, { gan: '癸', zhi: '酉' }], '己', '午');
    expect(r1b.hits.find((h) => h.rank === '一旬和气')).toBeUndefined();
  });
  it('1.2 归禄爱财/归禄见官（壬日禄亥+时辛亥）', () => {
    const r2 = assessJinsheng5([{ gan: '丙', zhi: '午' }, { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '辰' }, { gan: '辛', zhi: '亥' }], '壬', '子');
    expect(r2.hits.find((h) => h.rank === '归禄爱财')).toBeDefined();
    const r2b = assessJinsheng5([{ gan: '丙', zhi: '午' }, { gan: '己', zhi: '酉' }, { gan: '壬', zhi: '辰' }, { gan: '辛', zhi: '亥' }], '壬', '酉');
    expect(r2b.hits.find((h) => h.rank === '归禄见官')).toBeDefined();
    const r2c = assessJinsheng5([{ gan: '庚', zhi: '午' }, { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '辰' }, { gan: '辛', zhi: '亥' }], '壬', '子');
    expect(r2c.hits.find((h) => h.rank === '归禄爱财')).toBeUndefined();
  });
  it('1.3 官令财优（甲日+辛官透+月酉金旺+戊财透；月午囚反例）', () => {
    const r3 = assessJinsheng5([{ gan: '戊', zhi: '辰' }, { gan: '辛', zhi: '酉' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }], '甲', '酉');
    expect(r3.hits.find((h) => h.rank === '官令财优')).toBeDefined();
    const r3b = assessJinsheng5([{ gan: '戊', zhi: '辰' }, { gan: '辛', zhi: '未' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }], '甲', '午');
    expect(r3b.hits.find((h) => h.rank === '官令财优')).toBeUndefined();
  });
  it('1.4 从革三奇（庚日+巳酉丑全+戊透；干头不合反例）', () => {
    const r4 = assessJinsheng5([{ gan: '戊', zhi: '巳' }, { gan: '丁', zhi: '酉' }, { gan: '庚', zhi: '丑' }, { gan: '己', zhi: '卯' }], '庚', '酉');
    expect(r4.hits.find((h) => h.rank === '从革三奇')).toBeDefined();
    const r4b = assessJinsheng5([{ gan: '丁', zhi: '巳' }, { gan: '丁', zhi: '酉' }, { gan: '庚', zhi: '丑' }, { gan: '己', zhi: '卯' }], '庚', '酉');
    expect(r4b.hits.find((h) => h.rank === '从革三奇')).toBeUndefined();
  });
  it('1.5 曲直印绶（甲日+寅卯辰全+壬透；戊透反例）', () => {
    const r5 = assessJinsheng5([{ gan: '壬', zhi: '寅' }, { gan: '癸', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '午' }], '甲', '卯');
    expect(r5.hits.find((h) => h.rank === '曲直印绶')).toBeDefined();
    const r5b = assessJinsheng5([{ gan: '丁', zhi: '寅' }, { gan: '戊', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '午' }], '甲', '卯');
    expect(r5b.hits.find((h) => h.rank === '曲直印绶')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（金声玉振赋前缀）', () => {
    const r = assessJinsheng5([{ gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '己', zhi: '巳' }, { gan: '癸', zhi: '酉' }], '己', '申');
    expect(r.summary).toContain('金声玉振赋批五');
    expect(r.summary).toContain('收官');
    expect(reportSrc).toContain('assessJinsheng5');
    expect(reportSrc).toContain('B2069 金声玉振赋批五');
  });
});
