/**
 * B3211 锁：命海全编卷六「论运行吉凶」交伤生死诀（bazi_dayun_xingdi.ts 扩展）
 * 语证：minghai_quanbian_juan6.txt @1030 照录。机判=日干×大运支十二长生阶段+六冲原局；
 * B2195 得数（禄旺集）/反背（墓绝集）覆盖域去重。注记级不评分。
 * 甲干行地：亥长生/寅临官/卯帝旺；辰衰/巳病/午死/未墓/申绝。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessJiaoshangShengsi, JIAOSHANG_QUOTE } from '../../src/engine/bazi/bazi_dayun_xingdi.ts';

describe('b3211 交伤生死诀锁', () => {
  it('锁1: 生旺域——甲日寅运临官（B2195 得数集含寅→去重不出）', () => {
    // 甲得数 hao=[亥,寅,卯]：寅被 B2195 覆盖→去重
    expect(assessJiaoshangShengsi('甲', '丙寅', ['子', '子', '子', '子'])).toHaveLength(0);
  });

  it('锁2: 生旺域——甲日酉运（帝旺？否：酉=胎）乙日酉临官补注', () => {
    // 乙行地 hao=[亥,寅,卯]；乙日酉=临官（逆行午起：午长生巳沐浴辰冠带卯临官）——不在得数集？卯在集。
    // 乙日酉：乙逆行 长生午 沐浴巳 冠带辰 临官卯 帝旺寅 → 酉=胎。改用丁日酉=临官且丁得数集无酉。
    const r = assessJiaoshangShengsi('丁', '丁酉', ['子', '子', '子', '子']);
    const sw = r.find(x => x.kind === '生旺');
    expect(sw).toBeTruthy();
    expect(sw!.verdict).toContain('亨通顯逹逢生旺');
  });

  it('锁3: 生死域——甲日申运绝（B2195 反背集含申→去重不出）；甲日午运死（反背集无午→出注）', () => {
    expect(assessJiaoshangShengsi('甲', '甲申', ['子'])).toHaveLength(0);
    const r = assessJiaoshangShengsi('甲', '甲午', ['子']);
    const ss = r.find(x => x.kind === '生死');
    expect(ss).toBeTruthy();
    expect(ss!.verdict).toContain('墓絕死');
  });

  it('锁4: 并冲域——大运支冲原局支（甲日庚午运冲原局子）', () => {
    const r = assessJiaoshangShengsi('甲', '庚午', ['子', '子', '子', '子']);
    const pc = r.find(x => x.kind === '并冲');
    expect(pc).toBeTruthy();
    expect(pc!.verdict).toContain('遯遇迍危遇併衝');
  });

  it('锁5: 无冲无生旺死绝→空', () => {
    // 甲日辰运=衰（非生旺亦非墓绝死）且辰不冲子
    expect(assessJiaoshangShengsi('甲', '戊辰', ['子', '丑'])).toHaveLength(0);
  });

  it('锁6: 接线锚+语证锚+去重语义双锚', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain('assessJiaoshangShengsi(chart.day.gan, dy.ganZhi');
    expect(src).toContain('交伤生死诀·命海全编卷六');
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/minghai_quanbian_juan6.txt'), 'utf-8');
    expect(corpus).toContain('亨通顯逹逢生旺');
    expect(corpus).toContain('此是交傷生死訣');
    expect(JIAOSHANG_QUOTE).toContain('生旺発來墓絶死');
  });
});
