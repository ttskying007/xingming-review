/**
 * B2153 锁：精防论批二（13 判据·禄刑破合空亡域）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJingfang2, xunKong } from '../../src/engine/bazi/bazi_jingfang_2.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const jf1Src = readFileSync('src/engine/bazi/bazi_jingfang_1.ts', 'utf-8');

describe('B2153 精防论批二锁', () => {
  it('0.1 语证：引语逐字在语料（含髙/刼/竒/軰/防异体）', () => {
    for (const q of ['财冲禄破市井屠儿', '日居专禄支神全合贵无疑', '早年无子皆因时日刑身', '子卯之中逢一癸富且不贫', '时上偏官有制晚子英竒', '刑多则终有残疾', '破多则一生苦恨', '六合会财兴贩经营之軰', '有印无官享见成清髙之命', '七煞无制乃为防恶之徒', '时日俱空妻儿不力', '慷慨者偏财刼刃', '食神生旺胜似财官']) {
      expect(corpus).toContain(q);
    }
  });
  it('0.2 台账 B2153 条目已登记', () => {
    expect(ledger).toContain('B2153（七百零八');
  });
  it('1.1 禄冲财破/日居专禄/时日刑身', () => {
    expect(assessJingfang2([{ gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '申' }, { gan: '甲', zhi: '午' }, { gan: '己', zhi: '卯' }], '甲').hits.map((h) => h.rank)).toEqual(['禄冲财破']);
    expect(assessJingfang2([{ gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '丑' }, { gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '辰' }], '甲').hits.map((h) => h.rank)).toEqual(['日居专禄']);
    expect(assessJingfang2([{ gan: '丁', zhi: '巳' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '己', zhi: '丑' }], '甲').hits.map((h) => h.rank)).toEqual(['时日刑身']);
  });
  it('1.2 子卯逢癸/时值空亡/时上偏官有制', () => {
    expect(assessJingfang2([{ gan: '癸', zhi: '卯' }, { gan: '辛', zhi: '未' }, { gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' }], '甲').hits.map((h) => h.rank)).toEqual(['子卯逢癸']);
    expect(xunKong('甲', '午')).toEqual(['辰', '巳']);
    expect(assessJingfang2([{ gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '午' }, { gan: '戊', zhi: '辰' }], '甲').hits.map((h) => h.rank)).toEqual(['时值空亡']);
    expect(assessJingfang2([{ gan: '丙', zhi: '亥' }, { gan: '己', zhi: '丑' }, { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' }], '甲').hits.map((h) => h.rank)).toEqual(['时上偏官有制']);
  });
  it('1.3 刑多/破多/六合会财/有印无官/七煞无制/慷慨偏财', () => {
    expect(assessJingfang2([{ gan: '丙', zhi: '丑' }, { gan: '庚', zhi: '未' }, { gan: '甲', zhi: '戌' }, { gan: '己', zhi: '巳' }], '甲').hits.map((h) => h.rank)).toEqual(['刑多']);
    expect(assessJingfang2([{ gan: '丙', zhi: '子' }, { gan: '辛', zhi: '卯' }, { gan: '甲', zhi: '午' }, { gan: '丁', zhi: '酉' }], '甲').hits.map((h) => h.rank)).toEqual(['破多']);
    expect(assessJingfang2([{ gan: '丙', zhi: '子' }, { gan: '己', zhi: '丑' }, { gan: '甲', zhi: '辰' }, { gan: '乙', zhi: '巳' }], '甲').hits.map((h) => h.rank)).toEqual(['六合会财']);
    expect(assessJingfang2([{ gan: '丙', zhi: '寅' }, { gan: '癸', zhi: '巳' }, { gan: '甲', zhi: '午' }, { gan: '戊', zhi: '子' }], '甲').hits.map((h) => h.rank)).toEqual(['有印无官']);
    expect(assessJingfang2([{ gan: '庚', zhi: '午' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '子' }, { gan: '己', zhi: '巳' }], '甲').hits.map((h) => h.rank)).toEqual(['七煞无制']);
    expect(assessJingfang2([{ gan: '戊', zhi: '辰' }, { gan: '乙', zhi: '子' }, { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '寅' }], '甲').hits.map((h) => h.rank)).toEqual(['慷慨偏财']);
  });
  it('1.4 反例+summary', () => {
    const r0 = assessJingfang2([{ gan: '丙', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '寅' }], '甲');
    expect(r0.hits).toHaveLength(0);
    const r6 = assessJingfang2([{ gan: '丙', zhi: '丑' }, { gan: '庚', zhi: '未' }, { gan: '甲', zhi: '戌' }, { gan: '己', zhi: '巳' }], '甲');
    expect((r6.summary || '')).toContain('精防论批二');
  });
  it('1.5 接线+B2151 ⑧ quote 补全', () => {
    expect(reportSrc).toContain('assessJingfang2');
    expect(reportSrc).toContain('B2153 精防论批二');
    expect(jf1Src).toContain('食神生旺胜似财官');
  });
});
