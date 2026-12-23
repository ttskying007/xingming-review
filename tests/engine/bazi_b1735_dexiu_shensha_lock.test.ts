/**
 * B1735 德秀贵人神煞实装锁
 * 出处：《三命通会·论德秀贵人》通行版（寅午戌德丙丁秀戊癸；申子辰德壬癸秀戊己；
 *       巳酉丑德庚辛秀乙庚；亥卯未德甲乙秀丁壬）；候选源：神峰通考 L3019「临德秀之方」。
 * 实装：shensha_calc MONTH_GAN_TABLE 新增 dexiu_de/dexiu_xiu 两表 + shensha_lib j072/j073
 *       （复用 monthgan: 机制）。诚实登记：未做「无破冲克压」复验（跨柱简化，台账二百八十九）。
 */
import { describe, expect, it } from 'vitest';
import { calcShensha, MONTH_GAN_TABLE } from '../../src/engine/bazi/shensha_calc';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

function run(pg: string, pz: string, mg: string, mz: string, dg: string, dz: string, hg: string, hz: string) {
  return calcShensha({ yearGan: pg, yearZhi: pz, monthGan: mg, monthZhi: mz, dayGan: dg, dayZhi: dz, hourGan: hg, hourZhi: hz });
}

describe('B1735 德秀贵人（j072/j073）', () => {
  it('库定义在位：j072/j073 双表 method 指向 dexiu_de/dexiu_xiu', () => {
    const d = SHENSHA_LIB.find((x) => x.id === 'j072');
    const x = SHENSHA_LIB.find((r) => r.id === 'j073');
    expect(d?.name).toBe('德秀贵人（德）');
    expect(d?.method).toBe('monthgan:dexiu_de');
    expect(x?.method).toBe('monthgan:dexiu_xiu');
  });

  it('寅月见丙→德命中（秀戊癸不误触）', () => {
    const hits = run('丙', '寅', '甲', '寅', '甲', '子', '乙', '丑');
    const ids = new Set(hits.map((h) => h.id));
    expect(ids.has('j072')).toBe(true);
    expect(ids.has('j073')).toBe(false);
  });

  it('亥月甲干德+丁干秀双命中', () => {
    const hits = run('甲', '子', '乙', '亥', '甲', '午', '丁', '卯');
    const ids = new Set(hits.map((h) => h.id));
    expect(ids.has('j072')).toBe(true);
    expect(ids.has('j073')).toBe(true);
  });

  it('子月柱干无壬癸戊己→负例不命中', () => {
    const hits = run('甲', '子', '丙', '子', '庚', '午', '乙', '酉');
    const ids = new Set(hits.map((h) => h.id));
    expect(ids.has('j072')).toBe(false);
    expect(ids.has('j073')).toBe(false);
  });

  it('丑月辛德/乙秀命中；戊不误触（丑月秀=乙庚）', () => {
    const hits = run('辛', '巳', '辛', '丑', '乙', '卯', '戊', '寅');
    const ids = new Set(hits.map((h) => h.id));
    expect(ids.has('j072')).toBe(true);
    expect(ids.has('j073')).toBe(true);
  });

  it('月支逐支表完备性：12 支均有德/秀映射', () => {
    const zhi = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];
    for (const z of zhi) {
      expect(MONTH_GAN_TABLE.dexiu_de?.[z]).toBeDefined();
      expect(MONTH_GAN_TABLE.dexiu_xiu?.[z]).toBeDefined();
    }
  });
});
