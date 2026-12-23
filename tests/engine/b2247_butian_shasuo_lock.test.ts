/**
 * B2247 锁：步天经劫煞居命/阳刃居命/亡神居命（L1917-L1921）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessButianGuijian } from '../../src/engine/qizheng/qizheng_butian_jingju';
import type { StarPosition } from '../../src/engine/types';

const sp = (name: string, palace: string): StarPosition => ({
  name, longitude: 0, speed: 0.5, isRetrograde: false, palaceIndex: 0,
  palaceName: palace, mansionName: '危', mansionDegree: 1, mansionDegreeIn宿: 1, brightness: '明',
});
const go = (o: object) => assessButianGuijian(o as never);

describe('B2247 步天经煞居命三判（L1918/L1920/L1921）', () => {
  it('r1 申年命巳→劫煞居命', () => {
    expect(go({ stars: {}, mingGongName: '巳', mingDuRuler: '金星', isDaytime: false, yearGan: '甲', yearZhi: '申' }).map((n) => n.rule)).toContain('步天经劫煞居命');
  });
  it('r2 无 yearZhi 劫煞/亡神不判', () => {
    const ns = go({ stars: {}, mingGongName: '巳', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' });
    expect(ns.some((n) => n.rule === '步天经劫煞居命')).toBe(false);
    expect(ns.some((n) => n.rule === '步天经亡神居命')).toBe(false);
  });
  it('r3 庚年命酉→阳刃居命（禄前一位）', () => {
    expect(go({ stars: {}, mingGongName: '酉', mingDuRuler: '金星', isDaytime: false, yearGan: '庚', yearZhi: '申' }).map((n) => n.rule)).toContain('步天经阳刃居命');
  });
  it('r4 阳刃非命宫不判', () => {
    expect(go({ stars: {}, mingGongName: '申', mingDuRuler: '金星', isDaytime: false, yearGan: '庚', yearZhi: '申' }).some((n) => n.rule === '步天经阳刃居命')).toBe(false);
  });
  it('r5 寅年命巳→亡神居命', () => {
    expect(go({ stars: {}, mingGongName: '巳', mingDuRuler: '金星', isDaytime: false, yearGan: '甲', yearZhi: '寅' }).map((n) => n.rule)).toContain('步天经亡神居命');
  });
});

describe('B2247 存续与落账', () => {
  it('r6 B2245 前批判据不回退', () => {
    expect(go({ stars: { 木星: sp('木星', '卯'), 罗睺: sp('罗睺', '卯') }, mingGongName: '申', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经木罗山林')).toBe(true);
  });
  it('r7 B2243 前批判据不回退（四马）', () => {
    expect(go({ stars: {}, mingGongName: '申', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经四马安命')).toBe(true);
  });
  it('r8 引语异体对齐（刼/氷/防）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('刼煞原来是煞魁'); expect(d).toContain('履薄氷'); expect(d).toContain('入幽防');
  });
  it('r9 台账 B2247（八百〇二）落账+诚实登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2247（八百〇二');
    expect(led).toContain('鬼局/天盘加合/大限行限域');
  });
  it('r10 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2246_yin3d_live_recheck175_lock.test.ts', 'utf-8')).toContain('B2246');
  });
});
