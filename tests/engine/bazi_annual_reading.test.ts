/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 流年逐年详批契约测试（Phase 2 需求① Task 2.1/2.2/2.3）
 *
 * 覆盖：
 * - Task 2.1：runBazi 输出 annualReadings（每条 reading > 200 字）— 锚定 runner 接线契约
 * - Task 2.2：analyzeAllDayunLiunian 输出含 格局影响(gejuImpact)/流年神煞(shenshaActive)/影响领域(eventTypes) 字段
 *             （计划语义「格局强弱/神煞强弱/影响领域」与引擎实际字段名对应，按实际代码锚定）
 * - Task 2.3：generateAnnualReadings 的 reading 同时含【日主视角】与【月柱视角】段落标记
 */

import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import { generateAnnualReadings } from '../../src/engine/bazi/bazi_annual_reading';
import { runBazi } from '../../src/engine/runners/bazi_runner';
import {
  analyzeAllDayunLiunian,
  analyzeGejuDayunImpact,
} from '../../src/engine/bazi/geju_dayun_interaction';

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

function buildChart() {
  return calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
}

// ═══════════════ Task 2.1: runner 接线 + reading 全文契约 ═══════════════

describe('Task 2.1：runBazi 输出 annualReadings（流年详批全文契约）', () => {
  it('runBazi 结果含 annualReadings，且每条 annualReading.reading > 200 字', () => {
    const chart = buildChart();
    const r = runBazi(chart, new Date(1990, 5, 15, 12, 0, 0), 'male', BEIJING_LNG, BEIJING_LAT);
    expect(r.annualReadings).not.toBeNull();
    const segs = r.annualReadings!;
    expect(segs.length).toBeGreaterThan(0);
    const all = segs.flatMap((s) => s.annualReadings);
    expect(all.length).toBeGreaterThan(0);
    for (const ar of all) {
      expect(ar.reading.length, `${ar.year}年 reading 长度应 > 200`).toBeGreaterThan(200);
      expect(ar.ganzhi.length).toBe(2);
      expect(ar.tenGod.length).toBeGreaterThan(0);
      expect(typeof ar.score).toBe('number');
    }
  });

  it('大运段结构：起运前段 + 各大运段与 majorLucks 对齐（每段 10 年）', () => {
    const chart = buildChart();
    const scoring = calculateBaziScoring(chart);
    const results = generateAnnualReadings(chart, scoring);
    // B305：首段可为「起运前」（0-首运前一年，段长 < 10），后续各大运段每段 10 年
    const luckSegs = results.filter((s) => s.dayunGanzhi !== '起运前');
    expect(luckSegs.length).toBe(chart.majorLucks.length);
    for (let i = 0; i < luckSegs.length; i++) {
      expect(luckSegs[i].dayunGanzhi).toBe(chart.majorLucks[i].ganzhi);
      expect(luckSegs[i].dayunAge).toBe(chart.majorLucks[i].age);
      expect(luckSegs[i].annualReadings.length).toBe(10);
    }
    if (results[0].dayunGanzhi === '起运前') {
      expect(results[0].dayunAge).toBe(0);
      expect(results[0].annualReadings.length).toBeLessThan(10);
      expect(results[0].annualReadings.length).toBeGreaterThan(0);
    }
  });
});

// ═══════════════ Task 2.2: 神煞/格局影响矩阵数据契约 ═══════════════

describe('Task 2.2：analyzeAllDayunLiunian 输出含格局影响/神煞/影响领域字段', () => {
  it('每条输出含 gejuImpact（格局影响）、shenshaActive（流年神煞）、eventTypes（影响领域）', () => {
    const chart = buildChart();
    const scoring = calculateBaziScoring(chart);
    const birthYear = chart.majorLucks[0].startYear - chart.majorLucks[0].age;
    const all = analyzeAllDayunLiunian(chart, scoring, [birthYear + 30, birthYear + 40]);
    expect(all.length).toBeGreaterThan(0);
    for (const item of all) {
      expect(typeof item.gejuImpact, `${item.year}年 gejuImpact 应为文本`).toBe('string');
      expect(item.gejuImpact.length).toBeGreaterThan(0);
      expect(Array.isArray(item.shenshaActive), `${item.year}年 shenshaActive 应为数组`).toBe(true);
      expect(Array.isArray(item.eventTypes), `${item.year}年 eventTypes 应为数组`).toBe(true);
    }
    // 至少一年有流年神煞（太岁恒命中）与影响领域
    expect(all.some((i) => i.shenshaActive.length > 0)).toBe(true);
    expect(all.some((i) => i.eventTypes.length > 0)).toBe(true);
  });

  it('analyzeGejuDayunImpact 输出含 gejuAction（成格/引动/变格/破格/无涉）', () => {
    const chart = buildChart();
    const scoring = calculateBaziScoring(chart);
    const impacts = analyzeGejuDayunImpact(chart, scoring);
    expect(impacts.length).toBe(scoring.dayunScores.length);
    for (const im of impacts) {
      expect(['成格', '引动', '变格', '破格', '无涉']).toContain(im.gejuAction);
      expect(im.dayunGanZhi.length).toBe(2);
    }
  });
});

// ═══════════════ Task 2.3: 日主/月柱双视角 ═══════════════

describe('Task 2.3：reading 含【日主视角】与【月柱视角】段落标记', () => {
  it('有 scoring 路径：每条 reading 同时含两个视角标记，且月柱视角在日主视角之后', () => {
    const chart = buildChart();
    const scoring = calculateBaziScoring(chart);
    const results = generateAnnualReadings(chart, scoring);
    for (const seg of results) {
      for (const ar of seg.annualReadings) {
        expect(ar.reading, `${ar.year}年 reading 应含【日主视角】`).toContain('【日主视角】');
        expect(ar.reading, `${ar.year}年 reading 应含【月柱视角】`).toContain('【月柱视角】');
        expect(ar.reading.indexOf('【月柱视角】')).toBeGreaterThan(ar.reading.indexOf('【日主视角】'));
      }
    }
  });

  it('无 scoring 路径同样产出双视角段落', () => {
    const chart = buildChart();
    const results = generateAnnualReadings(chart);
    const first = results[0].annualReadings[0];
    expect(first.reading).toContain('【日主视角】');
    expect(first.reading).toContain('【月柱视角】');
  });
});
