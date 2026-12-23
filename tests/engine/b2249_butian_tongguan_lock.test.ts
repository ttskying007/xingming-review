/**
 * B2249 锁：步天经通关吉（L1951）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessButianGuijian } from '../../src/engine/qizheng/qizheng_butian_jingju';
import { anjiaOf } from '../../src/engine/qizheng/qizheng_angjia';

const go = (o: object) => assessButianGuijian(o as never);

describe('B2249 步天经通关吉（L1951）', () => {
  it('r1 anjiaOf 通关对表（子卯/丑寅/辰亥/巳戌/午酉/未申）', () => {
    expect(anjiaOf('子')).toBe('卯'); expect(anjiaOf('丑')).toBe('寅');
    expect(anjiaOf('亥')).toBe('辰'); expect(anjiaOf('戌')).toBe('巳');
    expect(anjiaOf('申')).toBe('未'); expect(anjiaOf('酉')).toBe('午');
  });
  it('r2 甲命命丑（通关未∈甲贵[丑,未]）→通关吉', () => {
    expect(go({ stars: {}, mingGongName: '丑', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' }).map((n) => n.rule)).toContain('步天经通关吉');
  });
  it('r3 壬命命戌（通关巳∈壬贵[卯,巳]）→通关吉', () => {
    expect(go({ stars: {}, mingGongName: '戌', mingDuRuler: '金星', isDaytime: false, yearGan: '壬' }).map((n) => n.rule)).toContain('步天经通关吉');
  });
  it('r4 甲命命子（通关卯非禄非贵）→不判', () => {
    expect(go({ stars: {}, mingGongName: '子', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经通关吉')).toBe(false);
  });
  it('r5 癸命命戌同判', () => {
    expect(go({ stars: {}, mingGongName: '戌', mingDuRuler: '金星', isDaytime: false, yearGan: '癸' }).some((n) => n.rule === '步天经通关吉')).toBe(true);
  });
});

describe('B2249 存续与落账', () => {
  it('r6 B2247 前批判据不回退', () => {
    expect(go({ stars: {}, mingGongName: '巳', mingDuRuler: '金星', isDaytime: false, yearGan: '甲', yearZhi: '申' }).some((n) => n.rule === '步天经劫煞居命')).toBe(true);
  });
  it('r7 B2245 前批判据不回退（四马）', () => {
    expect(go({ stars: {}, mingGongName: '申', mingDuRuler: '金星', isDaytime: false, yearGan: '甲' }).some((n) => n.rule === '步天经四马安命')).toBe(true);
  });
  it('r8 引语异体对齐（闗/刼）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('通闗'); expect(d).toContain('刃刼破碎');
  });
  it('r9 台账 B2249（八百〇四）落账+诚实登记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2249（八百〇四');
    expect(led).toContain('破碎/鬼星定义缺');
    expect(led).toContain('无加盘系统');
  });
  it('r10 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2248_yin3d_live_recheck176_lock.test.ts', 'utf-8')).toContain('B2248');
  });
});
