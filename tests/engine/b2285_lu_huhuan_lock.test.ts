/**
 * B2285 锁：星平会海卷五·禄互换系（飞腾/拱/交/夹/正夹/双夹禄）
 * 语料：docs/gj/txt/xingping_huihai_j5_jixing_qili.txt
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLuHuhuan } from '../../src/engine/bazi/bazi_lu_huhuan';

describe('B2285 禄互换系', () => {
  it('r1 飞腾禄：甲申生见寅', () => {
    const ns = assessLuHuhuan([
      { gan: '甲', zhi: '申' }, { gan: '丙', zhi: '寅' },
      { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' },
    ], '甲');
    const hit = ns.find((n) => n.sha === '飞腾禄（禄马同乡）');
    expect(hit?.quote).toBe('假如甲申甲子甲辰生人见寅只此六位此又名禄马同科大责');
  });
  it('r2 拱禄：戊辰+丙午虚拱', () => {
    const ns = assessLuHuhuan([
      { gan: '戊', zhi: '辰' }, { gan: '丙', zhi: '午' },
      { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '申' },
    ], '戊');
    const hit = ns.find((n) => n.sha === '拱禄');
    expect(hit?.verdict).toContain('虚拱为贵');
  });
  it('r3 交禄：甲申+庚寅互换', () => {
    const ns = assessLuHuhuan([
      { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '寅' },
      { gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '子' },
    ], '甲');
    const hit = ns.find((n) => n.sha === '交禄（郊禄）');
    expect(hit?.quote).toBe('甲禄在寅庚禄在申互换往来其他仿此');
  });
  it('r4 夹禄：甲日支见卯丑', () => {
    const ns = assessLuHuhuan([
      { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '丑' },
      { gan: '丙', zhi: '卯' }, { gan: '庚', zhi: '午' },
    ], '甲');
    const hit = ns.find((n) => n.sha === '夹禄');
    expect(hit?.quote).toBe('前有卯后有丑');
  });
  it('r5 双夹禄：乙丑+甲辰', () => {
    const ns = assessLuHuhuan([
      { gan: '乙', zhi: '丑' }, { gan: '甲', zhi: '辰' },
      { gan: '戊', zhi: '戌' }, { gan: '庚', zhi: '午' },
    ], '乙');
    const hit = ns.find((n) => n.sha === '双夹禄');
    expect(hit?.verdict).toContain('两禄俱夹');
  });
  it('r6 接线+前批引擎存续', () => {
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessLuHuhuan');
    expect(readFileSync('src/engine/bazi/bazi_jixing_guiren.ts', 'utf-8')).toContain('assessJixingGuiren');
  });
  it('r7 台账 B2285（八百四十）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2285（八百四十');
  });
});
