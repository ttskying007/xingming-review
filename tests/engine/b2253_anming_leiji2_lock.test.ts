/**
 * B2253 锁：十二宫安命论乐忌曜续装（午/酉/亥宫）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessAnmingLeiji } from '../../src/engine/qizheng/qizheng_anming_leiji';
import type { StarPosition } from '../../src/engine/types';

const sp = (n: string, gong: string) => ({ name: n, longitude: 0, speed: 0, isRetrograde: false, palaceIndex: 0, palaceName: gong, mansionName: '轸', mansionDegree: 0, mansionDegreeIn宿: 0, brightness: '明' } as unknown as StarPosition);
const go = (o: object) => assessAnmingLeiji(o as never);

describe('B2253 余宫乐忌曜（L1974/L1987/L1992-93）', () => {
  it('r1 午命太阳居子→午命日居四正入庙', () => {
    expect(go({ stars: { 太阳: sp('太阳', '子') }, mingGongName: '午' }).map((n) => n.rule)).toContain('午命日居四正入庙');
  });
  it('r2 午命太阳居丑→不判（四正限定）', () => {
    expect(go({ stars: { 太阳: sp('太阳', '丑') }, mingGongName: '午' }).length).toBe(0);
  });
  it('r3 酉命火罗计孛居四正→四破局', () => {
    expect(go({ stars: { 罗睺: sp('罗睺', '卯'), 月孛: sp('月孛', '酉') }, mingGongName: '酉' }).map((n) => n.rule)).toContain('酉命四破局');
  });
  it('r4 酉命日月居四正→四正局', () => {
    expect(go({ stars: { 太阴: sp('太阴', '午') }, mingGongName: '酉' }).map((n) => n.rule)).toContain('酉命四正局');
  });
  it('r5 酉命破星居寅→不判（四正限定）', () => {
    expect(go({ stars: { 火星: sp('火星', '寅') }, mingGongName: '酉' }).length).toBe(0);
  });
  it('r6 亥命木居亥卯未→三合得地', () => {
    expect(go({ stars: { 木星: sp('木星', '未') }, mingGongName: '亥' }).map((n) => n.rule)).toContain('亥命木居三合得地');
  });
  it('r7 亥命木居辰酉→失地', () => {
    expect(go({ stars: { 木星: sp('木星', '辰') }, mingGongName: '亥' }).map((n) => n.rule)).toContain('亥命木居辰酉失地');
  });
  it('r8 亥命木居子→不判（得地失地限定）', () => {
    expect(go({ stars: { 木星: sp('木星', '子') }, mingGongName: '亥' }).length).toBe(0);
  });
});

describe('B2253 存续与落账', () => {
  it('r9 B2251 子丑判据不回退', () => {
    expect(go({ stars: { 火星: sp('火星', '子') }, mingGongName: '子' }).some((n) => n.rule === '子宫火罗乐曜')).toBe(true);
  });
  it('r10 台账 B2253（八百〇八）落账+诚实登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2253（八百〇八');
    expect(led).toContain('官禄星缺定义');
    expect(led).toContain('全部消费完毕');
  });
  it('r11 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2251_anming_leiji_lock.test.ts', 'utf-8')).toContain('B2251');
    expect(readFileSync('tests/engine/b2252_yin3d_live_recheck178_lock.test.ts', 'utf-8')).toContain('B2252');
  });
});
