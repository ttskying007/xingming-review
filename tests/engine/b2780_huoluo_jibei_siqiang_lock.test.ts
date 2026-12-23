import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';

/**
 * B2780 — 火罗计孛守四强流年注记锁（台账 六百四十一）
 * 语证锚（《张果星宗·通元赋》郑希诚注 L1042）：
 *   「要知火罗计孛，福祸难言……或单守四维，独居四正，必主藩方帅府，威震边庭之贵。
 *   命宫田宅、夫妻、官禄谓之四强，火罗计孛守此数宫，或居庙乐，或为生恩，或化吉曜，
 *   方为合格。此类惟宜独行，怕相混杂，顺之乃吉，逆之为凶。若更独立，则为至贵，
 *   如若混处，则为灾害……或罗孛交战，计孛夹身，若此者必夭折遭刑宪而祸及身」。
 * 取法：四强=命宫/田宅/夫妻/官禄（郑注自注）；四余=火星/罗睺/计都/月孛流年盘宫支；
 *   生恩=恩用仇难角色（恩/用/体）操作化「或为生恩」；独行=强宫无七政混处；
 *   交战=罗孛同宫；夹身=计/孛分列身宫支两侧。
 * B2782 消账：化吉曜=本命年干十干变曜（qizheng_bianyao.getBianYaoTable 同源）——
 *   四余星化名∈吉化{禄福荫贵印权}→化吉（参与独立至贵）；∈凶化{暗耗刑囚}→化凶减损注。
 *   诚实登记：庙乐仍以恩用角色近似（brightness 属 natal 侧不适用流年盘）。
 *   1986 丙寅年干变曜：罗睺化印吉/计都化刑凶/月孛化权吉/火星化荫吉（探针实测）。
 * 黄金锚（探针实测）：1986-02-08 盘 2024→罗守命戌/计孛守妻辰独行「火罗计孛守四强」；
 *   1990-07-14 盘 2025→月孛守命卯独行生恩「独立至贵」；2027（1986 盘）→罗孛同踞子「罗孛交战」。
 */

describe('B2780 火罗计孛守四强', () => {
  const chartA = generateAstroChart('1986-02-08 10:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
  const chartB = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');

  it('锁1：守四强合格句——1986 盘 2024 罗守命/计孛守妻独行', () => {
    const r = analyzeQizhengLiunianYear(chartA, 2024)!;
    const g = r.huoLuoJiBeiSiQiang!;
    expect(g).toBeTruthy();
    expect(g.ge).toContain('火罗计孛守四强');
    expect(g.detail).toContain('守命宫（戌）');
    expect(g.detail).toContain('守妻宫（辰）');
    expect(g.detail).toContain('独行');
    expect(g.note).toContain('命宫田宅夫妻官禄谓之四强');
    expect(g.note).toContain('L1042');
  });

  it('锁2：独立至贵加强句——1990 盘 2025 月孛守命独行生恩', () => {
    const r = analyzeQizhengLiunianYear(chartB, 2025)!;
    const g = r.huoLuoJiBeiSiQiang!;
    expect(g.ge).toContain('独立至贵');
    expect(g.detail).toContain('月孛守命宫（卯）');
    expect(g.detail).toContain('生恩得地');
    expect(g.detail).toContain('藩方帅府');
  });

  it('锁3：罗孛交战凶句——1986 盘 2027 罗孛同踞子', () => {
    const r = analyzeQizhengLiunianYear(chartA, 2027)!;
    const g = r.huoLuoJiBeiSiQiang!;
    expect(g.ge).toContain('罗孛交战');
    expect(g.detail).toContain('同踞子宫交战');
    expect(g.note).toContain('罗孛交战计孛夹身必夭折遭刑宪');
  });

  it('锁4：混处为灾门控——1990 盘 2024 火星与太阴混处妻宫', () => {
    const r = analyzeQizhengLiunianYear(chartB, 2024)!;
    const g = r.huoLuoJiBeiSiQiang!;
    expect(g.ge).toContain('混处为灾');
    expect(g.detail).toContain('与太阴混处');
    expect(g.detail).toContain('怕相混杂');
  });

  it('锁5：四强口径——四宫无四余年不触发（门控）', () => {
    let none = 0, total = 0;
    for (let y = 2024; y <= 2059; y++) {
      total++;
      const r = analyzeQizhengLiunianYear(chartB, y)!;
      if (!r.huoLuoJiBeiSiQiang) none++;
    }
    expect(none).toBeGreaterThan(0); // 36 年中存在无触发年（门控非恒真）
    expect(total).toBe(36);
  });

  it('锁6b：化吉曜标注——1986 盘 2024 罗睺化印吉/计都化刑凶（十干变曜同源）', () => {
    const r = analyzeQizhengLiunianYear(chartA, 2024)!;
    const g = r.huoLuoJiBeiSiQiang!;
    expect(g.detail).toContain('罗睺化印吉');
    expect(g.detail).toContain('计都化刑凶');
    expect(g.detail).toContain('月孛化权吉');
    // 源锚：qizheng_bianyao 同源 import
    const src = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_liunian_engine.ts'), 'utf-8');
    expect(src).toContain("getBianYaoTable, type BianYaoName");
    expect(src).toContain('JI_HUA80');
  });

  it('锁6：return 透出+类型字段+语证源锚', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_liunian_engine.ts'), 'utf-8');
    expect(src).toContain('B2780 火罗计孛守四强注记');
    expect(src).toContain('huoLuoJiBeiSiQiang,');
    const r = analyzeQizhengLiunianYear(chartA, 2024)!;
    expect(r).toHaveProperty('huoLuoJiBeiSiQiang');
  });
});
