/**
 * B1751 月空+旌德煞+旌钺煞锁测试（《三命通会》卷三 论天月德 L573-579）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import {
  YUEKONG_MAP, JINGDE_MAP, JINGYUE_SHI, JINGYUE_GAN, assessJingyue,
} from '../../src/engine/bazi/bazi_jingyue_sha.ts';

describe('B1751 月空+旌德+旌钺', () => {
  it('表完备：月空/旌德各 12 支，旌钺两式各 12 支', () => {
    expect(Object.keys(YUEKONG_MAP).length).toBe(12);
    expect(Object.keys(JINGDE_MAP).length).toBe(12);
    expect(Object.keys(JINGYUE_SHI).length).toBe(12);
    expect(Object.keys(JINGYUE_GAN).length).toBe(12);
    expect(YUEKONG_MAP['寅']).toBe('壬');
    expect(JINGDE_MAP['午']).toBe('丙');
    expect(JINGYUE_SHI['申']).toBe('申');
    expect(JINGYUE_GAN['巳']).toBe('乙');
  });

  it('原例锚：寅年午月见壬干 → 月空壬', () => {
    const r = assessJingyue('寅', '午', [
      { gan: '甲', zhi: '午' }, { gan: '壬', zhi: '子' },
      { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '申' },
    ]);
    expect(r.yuekong).toBe('壬');
    expect(r.combined).toContain('月空壬');
  });

  it('旌德锚：戌年日干丙 → 旌德；钺时支寅 → 旌钺；德钺相会注记', () => {
    const r = assessJingyue('戌', '辰', [
      { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '丑' },
      { gan: '丙', zhi: '戌' }, { gan: '辛', zhi: '寅' },
    ]);
    expect(r.jingde).toBe('丙');
    expect(r.jingyue).toBe('钺');
    expect(r.combined).toContain('德钺相会');
  });

  it('干式钺负例：卯年见己干在年月柱（非必须）→ 仍命中（任柱干）；亥年无己/亥时 → 不命中', () => {
    const hit = assessJingyue('卯', '子', [
      { gan: '己', zhi: '巳' }, { gan: '丁', zhi: '丑' },
      { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '午' },
    ]);
    expect(hit.jingyue).toBe('钺');
    const miss = assessJingyue('亥', '子', [
      { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' },
      { gan: '丙', zhi: '辰' }, { gan: '戊', zhi: '申' },
    ]);
    expect(miss.jingyue).toBe('');
  });

  it('诚实登记锁：天德合/月厌/月煞/岁干德/天赦/天喜神 未混装', () => {
    const mod = readFileSync('src/engine/bazi/bazi_jingyue_sha.ts', 'utf-8');
    for (const kw of ['天德合', '月厌', '月煞', '岁干德', '天赦日', '天喜神']) {
      expect(mod).toContain(kw);
    }
  });

  it('接线锁：comprehensive_report 注入 B1751', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_jingyue_sha.ts'");
    expect(src).toContain('assessJingyue(');
    expect(src).toContain('B1751');
  });
});
