/**
 * B1983 锁：明通赋·格局篇批——4 判据实装（东海徐子平撰易水万育吾解第四段）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu } from '../../src/engine/bazi/bazi_mingtong_geju.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1983 明通赋格局篇批锁', () => {
  it('0.1 语证：格局篇引语逐字在语料', () => {
    expect(corpus).toContain('内有杂气财官相兼偏正两印同宫禄马号为内外三竒');
    expect(corpus).toContain('真官时遇命强早受金紫之封');
    expect(corpus).toContain('良马月乘时健末迁银青之职');
    expect(corpus).toContain('月印附日无财气为黄榜招贤');
  });

  it('0.2 台账 B1983 条目已登记', () => {
    expect(ledger).toContain('B1983（五百三十八');
  });

  it('1.1 真官时遇：甲日酉月正官+寅通根+时丙食神（己酉 癸酉 甲寅 丙子）', () => {
    const r = assessMingTongGeJu(
      [
        { gan: '己', zhi: '酉' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '酉',
    );
    expect(r.hits.find((h) => h.rank === '真官时遇')).toBeDefined();
  });

  it('1.2 良马月乘：甲日丑月正财+寅通根+无冲（甲子 丁丑 甲寅 丙子）', () => {
    const r = assessMingTongGeJu(
      [
        { gan: '甲', zhi: '子' },
        { gan: '丁', zhi: '丑' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '丑',
    );
    expect(r.hits.find((h) => h.rank === '良马月乘')).toBeDefined();
  });

  it('1.3 月印附日：甲日子月癸正印+天干无财（庚子 丙子 甲寅 壬申）', () => {
    const r = assessMingTongGeJu(
      [
        { gan: '庚', zhi: '子' },
        { gan: '丙', zhi: '子' },
        { gan: '甲', zhi: '寅' },
        { gan: '壬', zhi: '申' },
      ],
      '甲', '子',
    );
    expect(r.hits.find((h) => h.rank === '月印附日')).toBeDefined();
  });

  it('1.4 神煞相绊：财印透干并存（己巳 癸酉 甲寅 丙子）', () => {
    const r = assessMingTongGeJu(
      [
        { gan: '己', zhi: '巳' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '酉',
    );
    expect(r.hits.find((h) => h.rank === '神煞相绊')).toBeDefined();
  });

  it('1.5 summary 4 条+接线', () => {
    const r = assessMingTongGeJu(
      [
        { gan: '己', zhi: '酉' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '酉',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessMingTongGeJu');
    expect(reportSrc).toContain('【三命通会·明通赋·格局篇·');
  });
});
