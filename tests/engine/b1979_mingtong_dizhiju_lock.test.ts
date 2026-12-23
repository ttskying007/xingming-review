/**
 * B1979 锁：明通赋·地支局批——4 判据实装（东海徐子平撰易水万育吾解第二段）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongDizhiJu } from '../../src/engine/bazi/bazi_mingtong_dizhiju.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1979 明通赋地支局批锁', () => {
  it('0.1 语证：地支局引语逐字在语料', () => {
    expect(corpus).toContain('全备藏蓄于辰戌丑未长生镇居于巳亥寅申子午则成败相逆卯酉乃出入交互');
    expect(corpus).toContain('善恶相交却喜化恶崇善吉凶混杂至怕害吉添凶');
    expect(corpus).toContain('辰戌丑未四库之局寅申巳亥四生之局子午卯酉四败之局');
  });

  it('0.2 台账 B1979 条目已登记', () => {
    expect(ledger).toContain('B1979（五百三十四');
  });

  it('1.1 四库局全备：辰戌丑未全（戊辰 壬戌 丙丑 辛未）', () => {
    const r = assessMingTongDizhiJu(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '壬', zhi: '戌' },
        { gan: '丙', zhi: '丑' },
        { gan: '辛', zhi: '未' },
      ],
      '丙', '戌',
    );
    expect(r.hits.find((h) => h.rank === '四库局全备')).toBeDefined();
  });

  it('1.2 四生局镇居：寅申巳3位（甲寅 庚申 丙巳 甲戌）', () => {
    const r = assessMingTongDizhiJu(
      [
        { gan: '甲', zhi: '寅' },
        { gan: '庚', zhi: '申' },
        { gan: '丙', zhi: '巳' },
        { gan: '甲', zhi: '戌' },
      ],
      '丙', '申',
    );
    expect(r.hits.find((h) => h.rank === '四生局镇居')).toBeDefined();
  });

  it('1.3 四败局交互：子午卯3位（甲子 丙午 丁卯 庚午）', () => {
    const r = assessMingTongDizhiJu(
      [
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '庚', zhi: '午' },
      ],
      '丁', '午',
    );
    expect(r.hits.find((h) => h.rank === '四败局交互')).toBeDefined();
  });

  it('1.4 化恶崇善：甲日丁伤透火生土财（癸卯 甲寅 甲辰 丁卯）', () => {
    const r = assessMingTongDizhiJu(
      [
        { gan: '癸', zhi: '卯' },
        { gan: '甲', zhi: '寅' },
        { gan: '甲', zhi: '辰' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '寅',
    );
    expect(r.hits.find((h) => h.rank === '化恶崇善')).toBeDefined();
  });

  it('1.5 summary 4 条+接线', () => {
    const r = assessMingTongDizhiJu(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '壬', zhi: '戌' },
        { gan: '丙', zhi: '丑' },
        { gan: '辛', zhi: '未' },
      ],
      '丙', '戌',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessMingTongDizhiJu');
    expect(reportSrc).toContain('【三命通会·明通赋·地支局篇·');
  });
});
