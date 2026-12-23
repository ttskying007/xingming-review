/**
 * B1961 锁：憎爱赋·格破篇第 3 批——4 判据实装（flat @400529 段）
 * 语证：「更若德神相扶定是推尊乡里贵禄拱位必然台省…福不福者吉处遭凶成不成者格局见破
 * 伤其格则伤福破其局则招祸譬若苗逢秋旱…智谋虽裕措用无成」
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZengAiGepo } from '../../src/engine/bazi/bazi_zengai_gepo.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1961 憎爱赋格破篇锁', () => {
  it('0.1 语证：格破篇引语逐字在语料', () => {
    expect(corpus).toContain('更若德神相扶定是推尊乡里贵禄拱位必然台省');
    expect(corpus).toContain('成不成者格局见破伤其格则伤福破其局则招祸');
    expect(corpus).toContain('苗逢秋旱而冬廪空虚花被春霜而夏果无成智谋虽裕措用无成');
  });

  it('0.2 台账 B1961 条目已登记', () => {
    expect(ledger).toContain('B1961（五百一十六');
  });

  it('1.1 德神相扶+贵禄拱位：甲日贵人丑未双支+癸印透+寅禄（癸丑 乙丑 甲寅 辛未）', () => {
    const r = assessZengAiGepo(
      [
        { gan: '癸', zhi: '丑' },
        { gan: '乙', zhi: '丑' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '丑',
    );
    expect(r.hits.find((h) => h.rank === '德神相扶')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '贵禄拱位')).toBeDefined();
  });

  it('1.2 格局见破：甲日辛官透+丁伤透（辛卯 丁卯 甲戌 丁卯）', () => {
    const r = assessZengAiGepo(
      [
        { gan: '辛', zhi: '卯' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '格局见破')).toBeDefined();
  });

  it('1.3 苗逢秋旱：甲身弱（无根无生扶）+食伤≥3（丙午 丁巳 甲午 丙子）', () => {
    const r = assessZengAiGepo(
      [
        { gan: '丙', zhi: '午' },
        { gan: '丁', zhi: '巳' },
        { gan: '甲', zhi: '午' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '巳',
    );
    expect(r.hits.find((h) => h.rank === '苗逢秋旱')).toBeDefined();
  });

  it('1.4 身旺豁免：甲寅日通根则苗逢秋旱不中（丙午 丁巳 甲寅 丙子）', () => {
    const r = assessZengAiGepo(
      [
        { gan: '丙', zhi: '午' },
        { gan: '丁', zhi: '巳' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '巳',
    );
    expect(r.hits.find((h) => h.rank === '苗逢秋旱')).toBeUndefined();
  });

  it('1.5 summary 4 条+接线', () => {
    const r = assessZengAiGepo(
      [
        { gan: '癸', zhi: '丑' },
        { gan: '乙', zhi: '丑' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '丑',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessZengAiGepo');
    expect(reportSrc).toContain('【三命通会·憎爱赋·格破篇·');
  });
});
