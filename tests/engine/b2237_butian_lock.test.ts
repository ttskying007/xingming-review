/**
 * B2237 锁：步天经警句十二宫喜忌
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessButianJingju, BUTIAN_XIJI } from '../../src/engine/qizheng/qizheng_butian_jingju';
import type { StarPosition } from '../../src/engine/types';

const sp = (name: string, palace: string): StarPosition => ({
  name, longitude: 0, speed: 0.5, isRetrograde: false,
  palaceIndex: 0, palaceName: palace, mansionName: '危', mansionDegree: 1,
  mansionDegreeIn宿: 1, brightness: '明',
});

describe('B2237 步天经警句十二宫喜忌', () => {
  it('r1 子宫忌木', () => {
    const ns = assessButianJingju({ stars: { 木星: sp('木星', '子') }, mingGongName: '子' });
    expect(ns.some((n) => n.rule === '步天经忌星临命')).toBe(true);
  });
  it('r2 子宫喜金', () => {
    const ns = assessButianJingju({ stars: { 金星: sp('金星', '子') }, mingGongName: '子' });
    expect(ns.some((n) => n.rule === '步天经喜星临命')).toBe(true);
  });
  it('r3 子宫炁不忌', () => {
    const ns = assessButianJingju({ stars: { 紫气: sp('紫气', '子') }, mingGongName: '子' });
    expect(ns.filter((n) => n.rule === '步天经忌星临命')).toHaveLength(0);
  });
  it('r4 卯不忌罗戌忌罗', () => {
    const a = assessButianJingju({ stars: { 罗睺: sp('罗睺', '卯') }, mingGongName: '卯' });
    const b = assessButianJingju({ stars: { 罗睺: sp('罗睺', '戌') }, mingGongName: '戌' });
    expect(a.filter((n) => n.rule === '步天经忌星临命')).toHaveLength(0);
    expect(b.some((n) => n.rule === '步天经忌星临命')).toBe(true);
  });
  it('r5 辰喜水孛酉忌水孛', () => {
    const a = assessButianJingju({ stars: { 月孛: sp('月孛', '辰') }, mingGongName: '辰' });
    const b = assessButianJingju({ stars: { 月孛: sp('月孛', '酉') }, mingGongName: '酉' });
    expect(a.some((n) => n.rule === '步天经喜星临命')).toBe(true);
    expect(b.some((n) => n.rule === '步天经忌星临命')).toBe(true);
  });
  it('r6 午忌木喜金水', () => {
    const ns = assessButianJingju({ stars: { 木星: sp('木星', '午'), 金星: sp('金星', '午') }, mingGongName: '午' });
    expect(ns.some((n) => n.rule === '步天经喜星临命')).toBe(true);
    expect(ns.some((n) => n.rule === '步天经忌星临命')).toBe(true);
  });
  it('r7 未知宫不注记', () => {
    const ns = assessButianJingju({ stars: { 木星: sp('木星', '子') }, mingGongName: '' });
    expect(ns).toHaveLength(0);
  });
});
describe('B2237 存续与落账', () => {
  it('r8 喜忌表 12 宫齐备', () => {
    expect(Object.keys(BUTIAN_XIJI).sort()).toEqual(['丑', '亥', '午', '卯', '子', '寅', '巳', '戌', '未', '申', '辰', '酉']);
  });
  it('r9 引语逐字', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('十二宫中何所忌加临原守细推求宝瓶最怕飞来木紫炁临之不必忧丑宫又喜金临照木炁分明是我仇大喜火罗为福气若还水孛转为仇');
  });
  it('r10 诚实声明（韵文优先/季节差异）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('韵文与斋曰注解冲突处从韵文');
    expect(d).toContain('季节令差异');
  });
  it('r11 接线存续', () => {
    const p = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(p).toContain('assessButianJingju');
    expect(p).toContain('qizhengButianNotes, // B2237');
    const t = readFileSync('src/engine/types.ts', 'utf-8');
    expect(t).toContain('qizhengButianNotes');
  });
  it('r12 台账 B2237（七百九十二）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2237（七百九十二');
  });
  it('r13 诚实不装登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('巳宫昼生限定');
    expect(led).toContain('季节差异');
  });
  it('r14 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2235_erbai5_lock.test.ts', 'utf-8')).toContain('B2235');
    expect(readFileSync('tests/engine/b2236_yin3d_live_recheck170_lock.test.ts', 'utf-8')).toContain('B2236');
  });
  it('r15 前批引擎存续（erbai 15 条）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('同室操戈必遭祸变');
    expect(d).toContain('相顺相生当观向背');
  });
  it('r16 十二宫喜忌注记判定', () => {
    const ns = assessButianJingju({ stars: { 土星: sp('土星', '未'), 火星: sp('火星', '未') }, mingGongName: '未' });
    expect(ns.some((n) => n.rule === '步天经喜星临命')).toBe(true);
    expect(ns.some((n) => n.rule === '步天经忌星临命')).toBe(true);
  });
});
