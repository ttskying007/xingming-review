/**
 * B2015 锁：继善篇批一——5 判据实装（衰则变官为鬼/旺则化鬼为官/时归日禄忌官/官印廊庙/非格非局）
 * 判据教训：①身弱=失令+无印比（r3 组合用例同触发旺则化鬼为官）；②官印廊庙破格=伤官或财透（己财对照正确不触发）；③时归日禄忌官=日禄归时+官煞透（与 B1673 归禄格正例互补）；④非格非局=无官煞印财食伤（比肩不计）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJishanPian1 } from '../../src/engine/bazi/bazi_jishan_pian1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2015 继善篇批一锁', () => {
  it('0.1 语证：继善篇引语逐字在语料', () => {
    expect(corpus).toContain('衰则变官为鬼');
    expect(corpus).toContain('旺则化鬼为官');
    expect(corpus).toContain('时归日禄生平不喜官星');
    expect(corpus).toContain('有官有印无破作廊庙之材');
    expect(corpus).toContain('非格非局见之焉得为竒');
  });
  it('0.2 台账 B2015 条目已登记', () => {
    expect(ledger).toContain('B2015（五百七十');
  });
  it('1.1 衰则变官为鬼：甲日酉月辛官透+无印比→触发', () => {
    const r1 = assessJishanPian1(
      [
        { gan: '辛', zhi: '酉' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '午' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '酉',
    );
    expect(r1.hits.find((h) => h.rank === '衰则变官为鬼')).toBeDefined();
  });
  it('1.2 旺则化鬼为官：甲日寅月得令+庚煞透→触发', () => {
    const r2 = assessJishanPian1(
      [
        { gan: '庚', zhi: '申' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
      ],
      '甲', '寅',
    );
    expect(r2.hits.find((h) => h.rank === '旺则化鬼为官')).toBeDefined();
  });
  it('1.3 时归日禄忌官：甲日时支寅+庚煞透→触发', () => {
    const r3 = assessJishanPian1(
      [
        { gan: '辛', zhi: '未' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '寅' },
      ],
      '甲', '卯',
    );
    expect(r3.hits.find((h) => h.rank === '时归日禄忌官')).toBeDefined();
  });
  it('1.4 官印廊庙：辛官癸印透无伤无财→触发；己财透→不触发', () => {
    const r4 = assessJishanPian1(
      [
        { gan: '辛', zhi: '未' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '子' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '酉',
    );
    expect(r4.hits.find((h) => h.rank === '官印廊庙')).toBeDefined();
    const r4b = assessJishanPian1(
      [
        { gan: '辛', zhi: '未' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '子' },
        { gan: '己', zhi: '巳' },
      ],
      '甲', '酉',
    );
    expect(r4b.hits.find((h) => h.rank === '官印廊庙')).toBeUndefined();
  });
  it('1.5 非格非局：甲日柱全比肩→触发', () => {
    const r5 = assessJishanPian1(
      [
        { gan: '甲', zhi: '寅' },
        { gan: '甲', zhi: '卯' },
        { gan: '甲', zhi: '寅' },
        { gan: '甲', zhi: '卯' },
      ],
      '甲', '卯',
    );
    expect(r5.hits.find((h) => h.rank === '非格非局')).toBeDefined();
  });
  it('1.6 summary 措辞+接线', () => {
    const r = assessJishanPian1(
      [
        { gan: '辛', zhi: '未' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '子' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '酉',
    );
    expect(r.summary).toContain('继善篇批一');
    expect(reportSrc).toContain('assessJishanPian1');
    expect(reportSrc).toContain('【三命通会·继善篇·');
  });
});
