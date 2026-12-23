/**
 * B2001 锁：明通赋·格局十篇批——5 判据实装（官坐刃头/贵压三刑/德盖七煞/花迎六合/孤寡带印）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu10 } from '../../src/engine/bazi/bazi_mingtong_geju10.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2001 明通赋格局十篇批锁', () => {
  it('0.1 语证：格局十篇引语逐字在语料', () => {
    expect(corpus).toContain('官坐刃头终被刑贵压三刑须执政');
    expect(corpus).toContain('德葢七煞必是安禅之士花迎六合岂非淫荡之人');
    expect(corpus).toContain('孤寡双全带官印当膺住持无则只为道行');
  });
  it('0.2 台账 B2001 条目已登记', () => {
    expect(ledger).toContain('B2001（五百五十六');
  });
  it('1.1 官坐刃头：甲日辛官透+月支卯刃（辛卯 丁卯 甲子 辛未）', () => {
    const r = assessMingTongGeJu10(
      [
        { gan: '辛', zhi: '卯' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '子' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '官坐刃头')).toBeDefined();
  });
  it('1.2 贵压三刑：甲日寅巳申全+未贵（甲寅 乙巳 甲申 辛未）', () => {
    const r = assessMingTongGeJu10(
      [
        { gan: '甲', zhi: '寅' },
        { gan: '乙', zhi: '巳' },
        { gan: '甲', zhi: '申' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '巳',
    );
    expect(r.hits.find((h) => h.rank === '贵压三刑')).toBeDefined();
  });
  it('1.3 德盖七煞：甲日寅月天德丁透+庚煞（庚午 丁寅 甲子 辛未）', () => {
    const r = assessMingTongGeJu10(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丁', zhi: '寅' },
        { gan: '甲', zhi: '子' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '寅',
    );
    expect(r.hits.find((h) => h.rank === '德盖七煞')).toBeDefined();
  });
  it('1.4 花迎六合：年支午→卯桃花+日支戌六合（甲午 丁卯 甲戌 辛未）', () => {
    const r = assessMingTongGeJu10(
      [
        { gan: '甲', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '戌' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '花迎六合')).toBeDefined();
  });
  it('1.5 孤寡带印：甲日戌年孤亥寡未+癸印透（庚戌 丁卯 甲亥 癸未）', () => {
    const r = assessMingTongGeJu10(
      [
        { gan: '庚', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '亥' },
        { gan: '癸', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '孤寡带印')).toBeDefined();
  });
  it('1.6 summary 5 条+接线', () => {
    const r = assessMingTongGeJu10(
      [
        { gan: '庚', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '亥' },
        { gan: '癸', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r.summary!.split('/').length).toBe(5);
    expect(reportSrc).toContain('assessMingTongGeJu10');
    expect(reportSrc).toContain('【三命通会·明通赋·格局十篇·');
  });
});
