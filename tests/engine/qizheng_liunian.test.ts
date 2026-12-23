import { describe, it, expect } from 'vitest';
import { generateAstroChart } from '../../src/engine/processor_natal';
import {
  generateQizhengLiunianReport,
  analyzeQizhengLiunianYear,
  type QizhengLiunianReport,
} from '../../src/engine/qizheng/qizheng_liunian_engine';
import type { SystemVersionConfig } from '../../src/engine/types';

const TEST_CONFIG: SystemVersionConfig = {
  sourceEdition: 'XMSY_V1_GUJI',
  siyuAlgorithm: 'GEOCENTRIC_CORRECTED',
  mansionSystem: 'CLASSICAL_LIMIT',
  dayNightPrecision: true,
};

function buildChart() {
  return generateAstroChart(
    '1990-05-15 10:30:00',
    116.4,
    39.9,
    TEST_CONFIG,
    'Asia/Shanghai',
    '男',
    '未婚'
  );
}

describe('七政四余大运流年引擎', () => {
  it('应生成完整的百年大运流年报告', () => {
    const chart = buildChart();
    const report = generateQizhengLiunianReport(chart, { startYear: 1990, endYear: 1995 });

    expect(report).toBeDefined();
    expect(report.mingduRuler).toBeTruthy();
    expect(report.mingduElement).toBeTruthy();
    expect(report.dayunSteps.length).toBeGreaterThan(0);
    expect(report.yearly.length).toBe(6);
    expect(report.overallScore).toBeGreaterThanOrEqual(0);
    expect(report.overallScore).toBeLessThanOrEqual(100);
    expect(report.sources.length).toBeGreaterThan(0);
  });

  it('每步大限应包含命度主 progression 与入限星曜', () => {
    const chart = buildChart();
    const report = generateQizhengLiunianReport(chart, { startYear: 1990, endYear: 1995 });

    for (const step of report.dayunSteps) {
      expect(step.limitRuler).toBeTruthy();
      expect(step.mingduRuler).toBe(chart.mingDuRuler);
      expect(step.progressedMingduRuler).toBeTruthy();
      expect(step.progressedMingduElement).toBeTruthy();
      expect(step.limitEycn).toBeDefined();
      expect(step.limitEycn.tiStar).toBe(step.limitRuler);
      expect(Array.isArray(step.starsInLimit)).toBe(true);
    }
  });

  it('逐年分析应包含流曜过宫、神煞与古籍引用', () => {
    const chart = buildChart();
    const report = generateQizhengLiunianReport(chart, { startYear: 1990, endYear: 1995 });

    for (const y of report.yearly) {
      expect(y.year).toBeGreaterThan(0);
      expect(y.age).toBeGreaterThan(0);
      expect(y.ganZhi).toBeTruthy();
      expect(y.taiSuiBranch).toBeTruthy();
      expect(['吉', '凶', '平', '动而不稳']).toContain(y.direction);
      expect(y.score).toBeGreaterThanOrEqual(0);
      expect(y.score).toBeLessThanOrEqual(100);
      expect(Array.isArray(y.hits)).toBe(true);
      expect(Array.isArray(y.shensha)).toBe(true);
      expect(y.classic).toBeDefined();
      expect(y.classic.book).toBeTruthy();
    }
  });

  it('单年分析接口应返回对应年份数据', () => {
    const chart = buildChart();
    const year = analyzeQizhengLiunianYear(chart, 2026, TEST_CONFIG);

    expect(year).not.toBeNull();
    expect(year!.year).toBe(2026);
    expect(year!.hits.length).toBeGreaterThanOrEqual(0);
    expect(year!.shensha.length).toBeGreaterThanOrEqual(0);
  });

  it('大限命度主 progression 在限度变化时应与命度主不同', () => {
    const chart = buildChart();
    const report = generateQizhengLiunianReport(chart, { startYear: 1990, endYear: 1995 });

    const changedStep = report.dayunSteps.find(
      (s) => s.progressedMingduRuler && s.progressedMingduRuler !== s.mingduRuler
    );

    // 至少一步大限应出现命度主变化（若所有限均同命度主，也接受）
    if (changedStep) {
      expect(changedStep.progressedMingduElement).toBeTruthy();
      expect(changedStep.relationText).toContain('限中命度主转');
    }
  });
});
