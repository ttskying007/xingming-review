/**
 * B2063 锁：金声玉振赋批二——5 判据实装（四柱归禄/木衰火旺/水冷金寒/甲春乙秋/丙卯难印）
 * 判据教训：①四柱归禄「干禄位配对」是按「任一其它支=本干禄」计（自柱支不算），r1b 用例丙寅甲午乙丑丁卯实为 3 归（甲得年寅/乙得时卯/丁得月午）非反例——真反例须全柱无禄配（r1c 壬子戊午丙寅庚午=0 归）；②官煞计数口径=岁月时干+支禄位（gsAll 含支配）；③甲春/乙秋分支共用 Q4 语证。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinsheng2 } from '../../src/engine/bazi/bazi_jinsheng_2.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2063 金声玉振赋批二锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('四柱尽归禄位享眉夀景福之人');
    expect(corpus).toContain('木衰火旺复行西天年夭折');
    expect(corpus).toContain('水冷金寒兼拱北身世浮沉');
    expect(corpus).toContain('甲春乙秋偏宜官煞重叠');
    expect(corpus).toContain('丙火卯月难资印绶生扶');
  });
  it('0.2 台账 B2063 条目已登记', () => {
    expect(ledger).toContain('B2063（六百一十八');
  });
  it('1.1 四柱归禄（干禄位配对≥3，原例丙寅甲午乙巳巳卯）', () => {
    const r1 = assessJinsheng2(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '午' },
        { gan: '乙', zhi: '巳' },
        { gan: '丁', zhi: '卯' },
      ],
      '乙', '午',
    );
    expect(r1.hits.find((h) => h.rank === '四柱归禄')).toBeDefined();
    // 反例：壬子戊午丙寅庚午 0 归 → 不中
    const r1b = assessJinsheng2(
      [
        { gan: '壬', zhi: '子' },
        { gan: '戊', zhi: '午' },
        { gan: '丙', zhi: '寅' },
        { gan: '庚', zhi: '午' },
      ],
      '丙', '午',
    );
    expect(r1b.hits.find((h) => h.rank === '四柱归禄')).toBeUndefined();
  });
  it('1.2 木衰火旺（木日+巳午未月+金透）', () => {
    const r2 = assessJinsheng2(
      [
        { gan: '庚', zhi: '午' },
        { gan: '壬', zhi: '午' },
        { gan: '甲', zhi: '午' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '午',
    );
    expect(r2.hits.find((h) => h.rank === '木衰火旺')).toBeDefined();
    // 反例：甲日午月无金透 → 不中
    const r2b = assessJinsheng2(
      [
        { gan: '癸', zhi: '午' },
        { gan: '壬', zhi: '午' },
        { gan: '甲', zhi: '午' },
        { gan: '己', zhi: '巳' },
      ],
      '甲', '午',
    );
    expect(r2b.hits.find((h) => h.rank === '木衰火旺')).toBeUndefined();
  });
  it('1.3 水冷金寒（金日+亥子丑月）', () => {
    const r3 = assessJinsheng2(
      [
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '子' },
        { gan: '庚', zhi: '子' },
        { gan: '壬', zhi: '午' },
      ],
      '庚', '子',
    );
    expect(r3.hits.find((h) => h.rank === '水冷金寒')).toBeDefined();
    // 反例：庚日卯月 → 不中
    const r3b = assessJinsheng2(
      [
        { gan: '己', zhi: '卯' },
        { gan: '丁', zhi: '卯' },
        { gan: '庚', zhi: '辰' },
        { gan: '壬', zhi: '午' },
      ],
      '庚', '卯',
    );
    expect(r3b.hits.find((h) => h.rank === '水冷金寒')).toBeUndefined();
  });
  it('1.4 甲春宜煞（甲日寅卯辰月+官煞≥2）/乙秋宜煞（乙日申酉戌月+煞≥1）', () => {
    const r4 = assessJinsheng2(
      [
        { gan: '辛', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '辰' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '卯',
    );
    expect(r4.hits.find((h) => h.rank === '甲春宜煞')).toBeDefined();
    const r4c = assessJinsheng2(
      [
        { gan: '辛', zhi: '酉' },
        { gan: '丁', zhi: '酉' },
        { gan: '乙', zhi: '酉' },
        { gan: '庚', zhi: '午' },
      ],
      '乙', '酉',
    );
    expect(r4c.hits.find((h) => h.rank === '乙秋宜煞')).toBeDefined();
    // 反例：甲日卯月无官煞 → 不中
    const r4b = assessJinsheng2(
      [
        { gan: '癸', zhi: '卯' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '辰' },
        { gan: '己', zhi: '巳' },
      ],
      '甲', '卯',
    );
    expect(r4b.hits.find((h) => h.rank === '甲春宜煞')).toBeUndefined();
  });
  it('1.5 丙卯难印（丙日卯月+印透）', () => {
    const r5 = assessJinsheng2(
      [
        { gan: '乙', zhi: '卯' },
        { gan: '己', zhi: '卯' },
        { gan: '丙', zhi: '戌' },
        { gan: '乙', zhi: '卯' },
      ],
      '丙', '卯',
    );
    expect(r5.hits.find((h) => h.rank === '丙卯难印')).toBeDefined();
    // 反例：丙日戌月 → 不中
    const r5b = assessJinsheng2(
      [
        { gan: '乙', zhi: '亥' },
        { gan: '己', zhi: '戌' },
        { gan: '丙', zhi: '戌' },
        { gan: '乙', zhi: '卯' },
      ],
      '丙', '戌',
    );
    expect(r5b.hits.find((h) => h.rank === '丙卯难印')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（金声玉振赋前缀）', () => {
    const r = assessJinsheng2(
      [
        { gan: '庚', zhi: '午' },
        { gan: '壬', zhi: '午' },
        { gan: '甲', zhi: '午' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '午',
    );
    expect(r.summary).toContain('金声玉振赋批二');
    expect(reportSrc).toContain('assessJinsheng2');
    expect(reportSrc).toContain('B2063 金声玉振赋批二');
  });
});
