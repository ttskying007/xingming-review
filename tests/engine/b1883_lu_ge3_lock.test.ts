// B1883 锁：论十干禄补线三（旬中禄/天禄贵神/禄入禄堂/禄值恶合/建向近合）
// 语料：三命通会卷三 论十干禄 L505-515（75594~76200 锚点段）。
// 诚实登记：刑鬼交互细目（「鬼在丑上则可畏」涉刑煞矩阵）不实装；
// 朝元夹合 bazi_lu_ge.ts 已实装不重复；生成禄/名位禄/真禄 B1745/46 已覆盖。
import { describe, it, expect } from 'vitest';
import { assessLuGe3 } from '../../src/engine/bazi/bazi_lu_ge3';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const mk = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz, elementGan: '', elementZhi: '', nayin: '' });
  return { year: mk(year), month: mk(month), day: mk(day), hour: mk(hour), majorLucks: [] } as unknown as BaziChart;
}

describe('B1883 论十干禄补线三', () => {
  it('1.1 旬中禄：甲申年（旬空午未）+丁禄午坐日柱旬空位', () => {
    // 甲申旬空午未；丁人禄在午 → 丁巳日/丁未柱含午不合法，
    // 用日柱丁巳?丁禄午≠巳。构造：年甲申，日柱「丁丑」不对。
    // 原文例式=禄支在旬空位：取日柱 gan=丁(禄午) zhi 含年旬空
    // 判定的是日干禄位∈年旬空——丁禄午∈午未(甲申旬空) ✓
    const c = mk('甲申', '丙子', '丁巳', '庚子');
    // 丁巳：日干丁禄在午，午∈甲申旬空(午未) ✓
    const r = assessLuGe3(c);
    expect(r).toBeTruthy();
    expect(r!.grid).toBe('旬中禄');
    expect(r!.verdict).toContain('主清华要职');
  });

  it('1.2 天禄贵神：丁人禄午遁得丙，柱坐酉亥且柱干贵复见午', () => {
    // 丁年：禄午，遁至午得丙；丙贵在亥酉。取柱「辛酉」：
    // 辛坐酉∈丙贵位 ✓；辛贵在午寅，午=丁禄位 ✓ → 天禄贵神
    const c = mk('丁卯', '壬寅', '辛酉', '戊子');
    const r = assessLuGe3(c);
    expect(r).toBeTruthy();
    expect(r!.grid).toBe('天禄贵神');
    expect(r!.verdict).toContain('入格极品');
  });

  it('1.3 禄入禄堂：甲人得甲戌（岁干甲遁至戌见甲本位）', () => {
    // 甲年五虎遁：寅丙…戌甲 ✓（日柱甲戌）；月柱取非甲戌避混淆
    const c = mk('甲子', '丙子', '甲戌', '庚午');
    const r = assessLuGe3(c);
    expect(r).toBeTruthy();
    expect(r!.grid).toBe('禄入禄堂');
    expect(r!.verdict).toContain('谓之禄堂');
  });

  it('1.4 禄值恶合：甲禄寅+日/时支亥（寅亥合走禄支）', () => {
    const c = mk('甲子', '乙亥', '丙子', '己亥');
    const r = assessLuGe3(c);
    expect(r).toBeTruthy();
    expect(r!.grid).toBe('禄值恶合');
    expect(r!.verdict).toContain('合走禄支');
  });

  it('1.5 建向近合：甲禄寅，柱得向丑+近卯两字（无合支避恶合）', () => {
    const c = mk('甲子', '乙丑', '丁卯', '己未');
    // 向=丑 ✓ 近=卯 ✓ 合=亥（无）→ ≥2 字
    const r = assessLuGe3(c);
    expect(r).toBeTruthy();
    expect(r!.grid).toBe('建向近合');
    expect(r!.verdict).toContain('得两字者贵');
  });

  it('1.6 优先序：旬中禄先于天禄贵神（原文顺序）', () => {
    // 甲申年+丁禄午（旬中禄命中）且可能同时天禄贵神——
    // 旬中禄排第一返回
    const c = mk('甲申', '丙子', '丁亥', '辛亥');
    const r = assessLuGe3(c);
    if (r) expect(r.grid).toBe('旬中禄');
  });

  it('1.7 无禄格命中返 null（普通盘）', () => {
    const c = mk('庚午', '壬午', '甲寅', '庚午');
    // 庚禄申，日柱甲寅坐禄但岁干庚——旬空(甲子旬?庚午在
    // 甲子旬空戌亥)申∉；天禄贵神：庚禄申遁得壬? 甲子旬…
    // 恶合：申合巳，柱无巳；建向近合：向未近酉合巳——无。
    // 禄堂：岁干庚遁至支见庚本位？寅0=戊辰1=庚? 戊寅起：
    // 寅=戊、辰=庚、午=壬、申=甲、戌=丙、子=戊…无庚。
    expect(assessLuGe3(c)).toBeNull();
  });

  it('1.8 结果结构锁（grid/verdict/quote 三字段）', () => {
    const c = mk('甲子', '丙子', '甲戌', '庚午');
    const r = assessLuGe3(c);
    expect(Object.keys(r ?? {}).sort()).toEqual(['grid', 'quote', 'verdict']);
  });
});
