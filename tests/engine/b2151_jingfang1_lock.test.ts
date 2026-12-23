/**
 * B2151 锁：精防论批一（10 判据·十神透干结构域）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJingfang1 } from '../../src/engine/bazi/bazi_jingfang_1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2151 精防论批一锁', () => {
  it('0.1 语证：引语逐字在语料（含刼/凖/髙异体）', () => {
    for (const q of ['官煞混杂身弱则贫', '年月官星早年出仕', '财旺生官者乃贵少而富多', '伤官见财者又官髙而财足', '伤官见官妙遇财印之地', '正财被刼频见妻灾', '煞重有印逢食伤荣而有凖', '癸日癸时兼丑亥魁名及第入翰林', '壬日壬时叠寅辰髙爵承恩登御问']) {
      expect(corpus).toContain(q);
    }
  });
  it('0.2 台账 B2151 条目已登记', () => {
    expect(ledger).toContain('B2151（七百零六');
  });
  it('1.1 官煞混杂/年月官星/财旺生官', () => {
    const r1 = assessJingfang1([{ gan: '庚', zhi: '午' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '未' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['官煞混杂']);
    const r2 = assessJingfang1([{ gan: '丙', zhi: '戌' }, { gan: '辛', zhi: '巳' }, { gan: '甲', zhi: '午' }, { gan: '癸', zhi: '酉' }], '甲');
    expect(r2.hits.map((h) => h.rank)).toEqual(['年月官星']);
    const r3 = assessJingfang1([{ gan: '戊', zhi: '辰' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '未' }], '甲');
    expect(r3.hits.map((h) => h.rank)).toEqual(['财旺生官']);
  });
  it('1.2 伤官见财/伤官见官/正财逢劫', () => {
    const r4 = assessJingfang1([{ gan: '丁', zhi: '卯' }, { gan: '戊', zhi: '子' }, { gan: '甲', zhi: '申' }, { gan: '己', zhi: '巳' }], '甲');
    expect(r4.hits.map((h) => h.rank)).toEqual(['伤官见财']);
    const r5 = assessJingfang1([{ gan: '丁', zhi: '卯' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '午' }, { gan: '辛', zhi: '未' }], '甲');
    expect(r5.hits.map((h) => h.rank)).toEqual(['伤官见官']);
    const r6 = assessJingfang1([{ gan: '己', zhi: '巳' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '亥' }], '甲');
    expect(r6.hits.map((h) => h.rank)).toEqual(['正财逢劫']);
  });
  it('1.3 煞重印食/食神生财/癸日癸时/壬日壬时', () => {
    const r7 = assessJingfang1([{ gan: '庚', zhi: '午' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }], '甲');
    expect(r7.hits.map((h) => h.rank)).toEqual(['煞重印食']);
    const r8 = assessJingfang1([{ gan: '丙', zhi: '寅' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '子' }, { gan: '己', zhi: '巳' }], '甲');
    expect(r8.hits.map((h) => h.rank)).toEqual(['食神生财']);
    const r9 = assessJingfang1([{ gan: '丁', zhi: '丑' }, { gan: '壬', zhi: '子' }, { gan: '癸', zhi: '卯' }, { gan: '癸', zhi: '亥' }], '癸');
    expect(r9.hits.map((h) => h.rank)).toEqual(['癸日癸时']);
    const r10 = assessJingfang1([{ gan: '庚', zhi: '辰' }, { gan: '丁', zhi: '亥' }, { gan: '壬', zhi: '子' }, { gan: '壬', zhi: '寅' }], '壬');
    expect(r10.hits.map((h) => h.rank)).toEqual(['壬日壬时']);
  });
  it('1.4 反例+summary', () => {
    const r0 = assessJingfang1([{ gan: '丙', zhi: '寅' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '午' }, { gan: '癸', zhi: '酉' }], '甲');
    expect(r0.hits).toHaveLength(0);
    const r3v = assessJingfang1([{ gan: '戊', zhi: '辰' }, { gan: '癸', zhi: '酉' }, { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '未' }], '甲');
    expect((r3v.summary || '')).toContain('精防论批一');
  });
  it('1.5 接线', () => {
    expect(reportSrc).toContain('assessJingfang1');
    expect(reportSrc).toContain('B2151 精防论批一');
  });
});
