/**
 * B2257 锁：望斗经中篇续装（minghai @6400~7600 段）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessWangdouZhongxia } from '../../src/engine/qizheng/qizheng_wangdou_zhongxia';
import type { AstroChart } from '../../src/engine/types';

const sp = (n: string, gong: string) => ({ name: n, longitude: 0, speed: 0, isRetrograde: false, palaceIndex: 0, palaceName: gong, mansionName: '轸', mansionDegree: 0, brightness: '明' } as never);
const mk = (stars: object, mg: string, ruler: string | null, shen: string) => ({ stars, mingGongName: mg, mingGongRuler: ruler, shenGongName: shen, isDaytime: true } as unknown as AstroChart);
const go = (c: AstroChart) => assessWangdouZhongxia(c).map((n) => n.rule);

describe('B2257 望斗经中篇续装', () => {
  it('r1 主宿随身→名不求而自得', () => {
    expect(go(mk({ 金星: sp('金星', '子'), 太阴: sp('太阴', '子') }, '酉', '金星', '午'))).toContain('主宿随身');
  });
  it('r2 孛欺金→妻用妾', () => {
    expect(go(mk({ 月孛: sp('月孛', '丑'), 金星: sp('金星', '丑') }, '卯', null, '卯'))).toContain('孛欺金妻用妾');
  });
  it('r3 炁对身→兄弟恰如秦楚', () => {
    expect(go(mk({ 紫气: sp('紫气', '子') }, '午', null, '午'))).toContain('炁对身兄弟秦楚');
  });
  it('r4 计罗蔽日→父子恩疏', () => {
    expect(go(mk({ 计都: sp('计都', '巳'), 太阳: sp('太阳', '巳') }, '卯', null, '卯'))).toContain('计罗蔽日父恩疏');
    expect(go(mk({ 罗睺: sp('罗睺', '巳'), 太阳: sp('太阳', '巳') }, '卯', null, '卯'))).toContain('计罗蔽日父恩疏');
  });
  it('r5 无误判（不满足不触发）', () => {
    expect(go(mk({ 紫气: sp('紫气', '丑'), 月孛: sp('月孛', '卯') }, '午', null, '卯')).filter((r) => r.includes('主宿') || r.includes('欺金') || r.includes('秦楚') || r.includes('蔽日')).length).toBe(0);
  });
});

describe('B2257 存续与落账', () => {
  it('r6 B2255 前批判据不回退', () => {
    const src = readFileSync('src/engine/qizheng/qizheng_wangdou_zhongxia.ts', 'utf-8');
    expect(src).toContain('金木居田宅承父基');
    expect(src).toContain('太白逢辰破落');
  });
  it('r7 台账 B2257（八百一十二）落账+诚实登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2257（八百一十二');
    expect(led).toContain('财帛主星缺映射');
  });
  it('r8 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2256_yin3d_live_recheck180_lock.test.ts', 'utf-8')).toContain('B2256');
    expect(readFileSync('tests/engine/b2255_wangdou_zhongxia2_lock.test.ts', 'utf-8')).toContain('B2255');
  });
  it('r9 引语异体照录（隨/對/尅域引语）', () => {
    const src = readFileSync('src/engine/qizheng/qizheng_wangdou_zhongxia.ts', 'utf-8');
    expect(src).toContain('主宿隨身，名不求而自得');
    expect(src).toContain('炁字對身，兄弟恰如秦楚');
    expect(src).toContain('計羅蔽日，父子恩疏');
  });
});
