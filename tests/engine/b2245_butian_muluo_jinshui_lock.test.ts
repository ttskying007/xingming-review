/**
 * B2245 锁：步天经僧道格木罗相会/金水情星两态（L1902/L1906）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessButianGuijian } from '../../src/engine/qizheng/qizheng_butian_jingju';
import type { StarPosition } from '../../src/engine/types';

const sp = (name: string, palace: string): StarPosition => ({
  name, longitude: 0, speed: 0.5, isRetrograde: false, palaceIndex: 0,
  palaceName: palace, mansionName: '危', mansionDegree: 1, mansionDegreeIn宿: 1, brightness: '明',
});
const R = '金星';
const go = (o: object) => assessButianGuijian(o as never);

describe('B2245 步天经木罗山林（L1902）', () => {
  it('r1 木罗同宫→山林客', () => {
    expect(go({ stars: { 木星: sp('木星', '卯'), 罗睺: sp('罗睺', '卯') }, mingGongName: '申', mingDuRuler: R, isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经木罗山林')).toBe(true);
  });
  it('r2 木罗异宫不判', () => {
    expect(go({ stars: { 木星: sp('木星', '卯'), 罗睺: sp('罗睺', '辰') }, mingGongName: '申', mingDuRuler: R, isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经木罗山林')).toBe(false);
  });
});

describe('B2245 步天经金水情星两态（L1906）', () => {
  it('r3 金水同宫无间→有情', () => {
    expect(go({ stars: { 金星: sp('金星', '辰'), 水星: sp('水星', '辰') }, mingGongName: '申', mingDuRuler: R, isDaytime: false, yearGan: '甲' }).map((n) => n.rule)).toContain('步天经金水有情');
  });
  it('r4 金水同宫有第三星→间断刻薄', () => {
    const ns = go({ stars: { 金星: sp('金星', '辰'), 水星: sp('水星', '辰'), 火星: sp('火星', '辰') }, mingGongName: '申', mingDuRuler: R, isDaytime: false, yearGan: '甲' });
    expect(ns.map((n) => n.rule)).toContain('步天经金水间断');
    expect(ns.find((n) => n.rule === '步天经金水间断')!.verdict).toContain('火星间断');
  });
  it('r5 金水异宫不判', () => {
    expect(go({ stars: { 金星: sp('金星', '辰'), 水星: sp('水星', '巳') }, mingGongName: '申', mingDuRuler: R, isDaytime: false, yearGan: '甲' }).some((n) => n.rule.startsWith('步天经金水'))).toBe(false);
  });
});

describe('B2245 存续与落账', () => {
  it('r6 B2241 前批判据不回退', () => {
    expect(go({ stars: { 金星: sp('金星', '丑') }, mingGongName: '申', mingDuRuler: R, isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经命主向贵')).toBe(true);
  });
  it('r7 B2243 前批判据不回退', () => {
    expect(go({ stars: { 土星: sp('土星', '辰') }, mingGongName: '亥', mingDuRuler: '水星', isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经凶神破库')).toBe(true);
  });
  it('r8 引语异体对齐（炁/刼/嵗）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('木炁为孤尅'); expect(d).toContain('亡刼临之'); expect(d).toContain('居嵗驾');
  });
  it('r9 台账 B2245（八百）落账+诚实登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2245（八百');
    expect(led).toContain('性别参数');
    expect(led).toContain('洛书飞数起例含糊');
  });
  it('r10 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2244_yin3d_live_recheck174_lock.test.ts', 'utf-8')).toContain('B2244');
  });
});
