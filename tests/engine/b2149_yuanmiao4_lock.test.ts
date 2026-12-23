/**
 * B2149 锁：元妙论批四（13 判据·叠干/三合局/四库刑冲结构域）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanmiao4 } from '../../src/engine/bazi/bazi_yuanmiao_6.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2149 元妙论批四锁', () => {
  it('0.1 语证：引语逐字在语料（含鐡/綉异体）', () => {
    for (const q of ['庚逢水重水冷金寒最喜炎热', '白虎备润下之水曰富曰荣', '勾陈局全润下奔波之徒', '朱雀三合元武困弱之軰', '金生秋月土重重贫无寸鐡', '火长夏天金叠叠富有千钟', '春木专遇水多贫贱之流', '冬水独逢金盛寒弱之軰', '辰戌丑未遇刑冲无人不发', '火向春林逢木旺好去求名', '土临季地见金多堪来出仕', '甲乙夏荣土星厚功名半喜足田庄', '丙丁冬盛水源清爵禄全欣荣锦綉']) {
      expect(corpus).toContain(q);
    }
  });
  it('0.2 台账 B2149 条目已登记', () => {
    expect(ledger).toContain('B2149（七百零四');
  });
  it('1.1 润下三合局×金土火日', () => {
    const r1a = assessYuanmiao4([{ gan: '壬', zhi: '申' }, { gan: '戊', zhi: '子' }, { gan: '庚', zhi: '辰' }, { gan: '丁', zhi: '卯' }], '庚');
    expect(r1a.hits.map((h) => h.rank)).toEqual(['白虎润下']);
    const r2 = assessYuanmiao4([{ gan: '甲', zhi: '申' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }], '戊');
    expect(r2.hits.map((h) => h.rank)).toEqual(['勾陈润下']);
    const r3 = assessYuanmiao4([{ gan: '壬', zhi: '申' }, { gan: '戊', zhi: '辰' }, { gan: '丙', zhi: '子' }, { gan: '丁', zhi: '酉' }], '丙');
    expect(r3.hits.map((h) => h.rank)).toEqual(['朱雀元武']);
  });
  it('1.2 叠干+月令（金秋土重/火夏金叠/春木水多/冬水金盛/庚逢水重）', () => {
    const r4 = assessYuanmiao4([{ gan: '戊', zhi: '戌' }, { gan: '己', zhi: '酉' }, { gan: '辛', zhi: '卯' }, { gan: '戊', zhi: '子' }], '辛');
    expect(r4.hits.map((h) => h.rank)).toEqual(['金秋土重']);
    const r5 = assessYuanmiao4([{ gan: '庚', zhi: '午' }, { gan: '辛', zhi: '未' }, { gan: '丁', zhi: '卯' }, { gan: '辛', zhi: '亥' }], '丁');
    expect(r5.hits.map((h) => h.rank)).toEqual(['火夏金叠']);
    const r6 = assessYuanmiao4([{ gan: '癸', zhi: '寅' }, { gan: '壬', zhi: '卯' }, { gan: '乙', zhi: '未' }, { gan: '癸', zhi: '酉' }], '乙');
    expect(r6.hits.map((h) => h.rank)).toEqual(['春木水多']);
    const r7 = assessYuanmiao4([{ gan: '辛', zhi: '亥' }, { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '丑' }, { gan: '庚', zhi: '午' }], '壬');
    expect(r7.hits.map((h) => h.rank)).toEqual(['冬水金盛']);
    const r1b = assessYuanmiao4([{ gan: '壬', zhi: '子' }, { gan: '癸', zhi: '酉' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '申' }], '庚');
    expect(r1b.hits.map((h) => h.rank)).toEqual(['庚逢水重']);
  });
  it('1.3 四库刑冲+月令透干（四库/火春林/土季金多/甲乙夏土厚/丙丁冬水）', () => {
    const r8 = assessYuanmiao4([{ gan: '甲', zhi: '戌' }, { gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '丑' }, { gan: '庚', zhi: '未' }], '壬');
    expect(r8.hits.map((h) => h.rank)).toEqual(['四库逢刑冲']);
    const r9 = assessYuanmiao4([{ gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '卯' }, { gan: '丙', zhi: '辰' }, { gan: '戊', zhi: '午' }], '丙');
    expect(r9.hits.map((h) => h.rank)).toEqual(['火春林木旺']);
    const r10 = assessYuanmiao4([{ gan: '庚', zhi: '子' }, { gan: '辛', zhi: '丑' }, { gan: '戊', zhi: '辰' }, { gan: '辛', zhi: '卯' }], '戊');
    expect(r10.hits.map((h) => h.rank)).toEqual(['土季金多']);
    const r11 = assessYuanmiao4([{ gan: '戊', zhi: '午' }, { gan: '己', zhi: '未' }, { gan: '乙', zhi: '卯' }, { gan: '丁', zhi: '亥' }], '乙');
    expect(r11.hits.map((h) => h.rank)).toEqual(['甲乙夏土厚']);
    const r12 = assessYuanmiao4([{ gan: '壬', zhi: '子' }, { gan: '癸', zhi: '丑' }, { gan: '丙', zhi: '寅' }, { gan: '丁', zhi: '酉' }], '丙');
    expect(r12.hits.map((h) => h.rank)).toEqual(['丙丁冬水源清']);
  });
  it('1.4 反例+summary', () => {
    const r0 = assessYuanmiao4([{ gan: '庚', zhi: '申' }, { gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '午' }, { gan: '辛', zhi: '酉' }], '甲');
    expect(r0.hits).toHaveLength(0);
    const r1a = assessYuanmiao4([{ gan: '壬', zhi: '申' }, { gan: '戊', zhi: '子' }, { gan: '庚', zhi: '辰' }, { gan: '丁', zhi: '卯' }], '庚');
    expect((r1a.summary || '')).toContain('元妙论批四');
  });
  it('1.5 接线', () => {
    expect(reportSrc).toContain('assessYuanmiao4');
    expect(reportSrc).toContain('B2149 元妙论批四');
  });
});
