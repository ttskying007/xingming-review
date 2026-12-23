/**
 * B2255 锁：望斗经中篇续装（minghai @5200~6400 段）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessWangdouZhongxia } from '../../src/engine/qizheng/qizheng_wangdou_zhongxia';
import type { AstroChart } from '../../src/engine/types';

const sp = (n: string, gong: string) => ({ name: n, longitude: 0, speed: 0, isRetrograde: false, palaceIndex: 0, palaceName: gong, mansionName: '轸', mansionDegree: 0, mansionDegreeIn宿: 0, brightness: '明' } as never);
const mk = (stars: object, mg: string) => ({ stars, mingGongName: mg, isDaytime: true } as unknown as AstroChart);
const go = (c: AstroChart) => assessWangdouZhongxia(c).map((n) => n.rule);

describe('B2255 望斗经中篇续装', () => {
  it('r1 金/木居田宅宫(命+7)→承父基', () => {
    expect(go(mk({ 金星: sp('金星', '子') }, '巳'))).toContain('金木居田宅承父基');
    expect(go(mk({ 木星: sp('木星', '戌') }, '卯'))).toContain('金木居田宅承父基');
  });
  it('r2 土居四季宫→肌必豐肥', () => {
    expect(go(mk({ 土星: sp('土星', '戌') }, '卯'))).toContain('土居四季肌丰肥');
    expect(go(mk({ 土星: sp('土星', '丑') }, '卯'))).toContain('土居四季肌丰肥');
  });
  it('r3 火土同宫→終作無成之子', () => {
    expect(go(mk({ 火星: sp('火星', '酉'), 土星: sp('土星', '酉') }, '卯'))).toContain('熒星近土无成');
  });
  it('r4 金星居辰→永為破落之徒', () => {
    expect(go(mk({ 金星: sp('金星', '辰') }, '卯'))).toContain('太白逢辰破落');
  });
  it('r5 无星/异宫不误判', () => {
    expect(go(mk({ 水星: sp('水星', '子') }, '卯')).filter((r) => r.includes('承父基') || r.includes('肌丰') || r.includes('无成') || r.includes('破落')).length).toBe(0);
  });
});

describe('B2255 存续与落账', () => {
  it('r6 B2181/B2185 前批判据不回退', () => {
    const src = readFileSync('src/engine/qizheng/qizheng_wangdou_zhongxia.ts', 'utf-8');
    expect(src).toContain('命主受克');
    expect(src).toContain('金孛爲媒');
  });
  it('r7 台账 B2255（八百一十）落账+诚实登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2255（八百一十');
    expect(led).toContain('OCR 歧义');
    expect(led).toContain('金寒水冷');
  });
  it('r8 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2254_yin3d_live_recheck179_lock.test.ts', 'utf-8')).toContain('B2254');
    expect(readFileSync('tests/engine/b2253_anming_leiji2_lock.test.ts', 'utf-8')).toContain('B2253');
  });
  it('r9 引语异体照录（豳/熒/爲）', () => {
    const src = readFileSync('src/engine/qizheng/qizheng_wangdou_zhongxia.ts', 'utf-8');
    expect(src).toContain('金木居豳');
    expect(src).toContain('熒星近土，終作無成之子');
    expect(src).toContain('永爲破落之徒');
  });
});
