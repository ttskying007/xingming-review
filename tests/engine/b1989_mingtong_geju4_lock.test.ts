/**
 * B1989 锁：明通赋·格局四篇批——5 判据实装（东海徐子平撰易水万育吾解第七段）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu4 } from '../../src/engine/bazi/bazi_mingtong_geju4.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1989 明通赋格局四篇批锁', () => {
  it('0.1 语证：格局四篇引语逐字在语料', () => {
    expect(corpus).toContain('身浅坐煞运行身旺之乡发财发福');
    expect(corpus).toContain('独主临官运至主贵之地加职加封');
    expect(corpus).toContain('食神生旺无印绶刑冲乃母食子禄');
    expect(corpus).toContain('倒食本宫临官旺乃侍臣叨禄之名');
    expect(corpus).toContain('日下正马而有助有生名');
  });

  it('0.2 台账 B1989 条目已登记', () => {
    expect(ledger).toContain('B1989（五百四十四');
  });

  it('1.1 日下正马：戊子日（子藏癸正财）+别支财助（癸亥 甲子 戊子 壬戌）', () => {
    const r = assessMingTongGeJu4(
      [
        { gan: '癸', zhi: '亥' },
        { gan: '甲', zhi: '子' },
        { gan: '戊', zhi: '子' },
        { gan: '壬', zhi: '戌' },
      ],
      '戊', '子',
    );
    expect(r.hits.find((h) => h.rank === '日下正马')).toBeDefined();
  });

  it('1.2 身浅坐煞：甲申日+身清无官食混（壬申 癸酉 甲申 壬戌）', () => {
    const r = assessMingTongGeJu4(
      [
        { gan: '壬', zhi: '申' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '申' },
        { gan: '壬', zhi: '戌' },
      ],
      '甲', '酉',
    );
    expect(r.hits.find((h) => h.rank === '身浅坐煞')).toBeDefined();
  });

  it('1.3 独主临官：丁巳日+天干无官星（乙丑 己卯 丁巳 丙午）', () => {
    const r = assessMingTongGeJu4(
      [
        { gan: '乙', zhi: '丑' },
        { gan: '己', zhi: '卯' },
        { gan: '丁', zhi: '巳' },
        { gan: '丙', zhi: '午' },
      ],
      '丁', '卯',
    );
    expect(r.hits.find((h) => h.rank === '独主临官')).toBeDefined();
  });

  it('1.4 食神生旺：甲日巳月丙食神+无偏印+月支无刑冲（丁卯 己巳 甲辰 丙子）', () => {
    const r = assessMingTongGeJu4(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '己', zhi: '巳' },
        { gan: '甲', zhi: '辰' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '巳',
    );
    expect(r.hits.find((h) => h.rank === '食神生旺')).toBeDefined();
  });

  it('1.5 倒食本宫：命例庚子见戊子（偏印坐子与日支同宫）（庚子 戊子 庚子 丙子）', () => {
    const r = assessMingTongGeJu4(
      [
        { gan: '庚', zhi: '子' },
        { gan: '戊', zhi: '子' },
        { gan: '庚', zhi: '子' },
        { gan: '丙', zhi: '子' },
      ],
      '庚', '子',
    );
    expect(r.hits.find((h) => h.rank === '倒食本宫')).toBeDefined();
  });

  it('1.6 summary 5 条+接线', () => {
    const r = assessMingTongGeJu4(
      [
        { gan: '庚', zhi: '子' },
        { gan: '戊', zhi: '子' },
        { gan: '庚', zhi: '子' },
        { gan: '丙', zhi: '子' },
      ],
      '庚', '子',
    );
    expect(r.summary!.split('/').length).toBe(5);
    expect(reportSrc).toContain('assessMingTongGeJu4');
    expect(reportSrc).toContain('【三命通会·明通赋·格局四篇·');
  });
});
