/**
 * B1985 锁：明通赋·格局二篇批——4 判据实装（东海徐子平撰易水万育吾解第五段）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu2 } from '../../src/engine/bazi/bazi_mingtong_geju2.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1985 明通赋格局二篇批锁', () => {
  it('0.1 语证：格局二篇引语逐字在语料', () => {
    expect(corpus).toContain('日禄归时没官星号青云得路');
    expect(corpus).toContain('月令七煞而煞身俱强当为黒头宰相');
    expect(corpus).toContain('时上偏财而财命并旺须出白屋公卿');
    expect(corpus).toContain('建禄坐禄或归禄遇财官印绶富贵长年');
  });

  it('0.2 台账 B1985 条目已登记', () => {
    expect(ledger).toContain('B1985（五百四十');
  });

  it('1.1 日禄归时：甲日时寅+无官+月支非禄（丁卯 己亥 甲子 丙寅）', () => {
    const r = assessMingTongGeJu2(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '己', zhi: '亥' },
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '亥',
    );
    expect(r.hits.find((h) => h.rank === '日禄归时')).toBeDefined();
  });

  it('1.2 月令七煞：甲日申月庚煞+寅通根+煞透（庚申 壬申 甲寅 丙子）', () => {
    const r = assessMingTongGeJu2(
      [
        { gan: '庚', zhi: '申' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '申',
    );
    expect(r.hits.find((h) => h.rank === '月令七煞')).toBeDefined();
  });

  it('1.3 时上偏财：甲日时戊偏财+无比劫+无刑冲（丙子 辛未 甲申 戊辰）', () => {
    const r = assessMingTongGeJu2(
      [
        { gan: '丙', zhi: '子' },
        { gan: '辛', zhi: '未' },
        { gan: '甲', zhi: '申' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '未',
    );
    expect(r.hits.find((h) => h.rank === '时上偏财')).toBeDefined();
  });

  it('1.4 坐禄遇财官印：甲日日支寅禄+己财癸印透（己酉 癸酉 甲寅 丙子）', () => {
    const r = assessMingTongGeJu2(
      [
        { gan: '己', zhi: '酉' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '酉',
    );
    expect(r.hits.find((h) => h.rank === '坐禄遇财官印')).toBeDefined();
  });

  it('1.5 summary 4 条+接线', () => {
    const r = assessMingTongGeJu2(
      [
        { gan: '己', zhi: '酉' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '酉',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessMingTongGeJu2');
    expect(reportSrc).toContain('【三命通会·明通赋·格局二篇·');
  });
});
