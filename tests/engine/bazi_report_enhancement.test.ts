/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Task 4.2 报告内容补充：综合报告纳入结构判定/流年详批摘要 + 导出同步
 *
 * 覆盖：
 * - generateComprehensiveReport 输出 structureJudgment（失时得令/强弱旺衰败/拱夹照全/顺逆旺衰）
 * - generateComprehensiveReport 输出 gejuDayunImpacts（格局-大运影响矩阵：成格/引动/变格/破格/无涉）
 * - generateComprehensiveReport 输出 annualReadings（流年逐年详批摘要：干支/十神/评分/全文）
 * - runBazi 复用 comprehensiveBaziReport.annualReadings（不重复计算）
 * - buildSectionBlocks 导出同步：ml_pattern 含结构判定、ml_dayun 含格局受化矩阵+流年详批摘要
 *   （HTML/Word/PDF 三格式共用 buildSectionBlocks → 一处补全三格式同步）
 */

import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import { generateComprehensiveReport } from '../../src/engine/bazi/bazi_comprehensive_report';
import { runBazi } from '../../src/engine/runners/bazi_runner';
import { buildSectionBlocks } from '../../src/utils/report_section_content';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry';
import type { FullXMSYReport } from '../../src/engine/types';

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

function buildChart() {
  return calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
}

describe('Task 4.2：综合报告纳入结构判定/流年详批摘要（引擎契约）', () => {
  it('generateComprehensiveReport 输出 structureJudgment（失时得令/强弱旺衰败/拱夹照全/顺逆旺衰）', () => {
    const chart = buildChart();
    const scoring = calculateBaziScoring(chart);
    const rep = generateComprehensiveReport(chart, scoring);
    expect(rep.structureJudgment).toBeDefined();
    const sj = rep.structureJudgment;
    expect(sj.shiShiDeLing.length).toBeGreaterThan(0);
    expect(['得令', '得生', '失令', '无气']).toContain(sj.shiShiDeLingLevel);
    expect(sj.qiangRuoWangShuaiBai.length).toBeGreaterThan(0);
    expect(sj.chaoGongFuJia.length).toBeGreaterThan(0);
    expect(sj.shunNiWangShuai.length).toBeGreaterThan(0);
  });

  it('generateComprehensiveReport 输出 gejuDayunImpacts（每步大运的格局受化判定）', () => {
    const chart = buildChart();
    const scoring = calculateBaziScoring(chart);
    const rep = generateComprehensiveReport(chart, scoring);
    expect(rep.gejuDayunImpacts.length).toBe(scoring.dayunScores.length);
    for (const im of rep.gejuDayunImpacts) {
      expect(['成格', '引动', '变格', '破格', '无涉']).toContain(im.gejuAction);
      expect(im.gejuActionDesc.length).toBeGreaterThan(0);
      expect(im.xiJiShift.length).toBeGreaterThan(0);
      expect(typeof im.score).toBe('number');
    }
  });

  it('generateComprehensiveReport 输出 annualReadings（逐年详批摘要：干支/十神/评分/全文/神煞）', () => {
    const chart = buildChart();
    const scoring = calculateBaziScoring(chart);
    const rep = generateComprehensiveReport(chart, scoring);
    expect(rep.annualReadings.length).toBeGreaterThan(0);
    // B305：首段可为「起运前」（段长 = 起运前年数）；大运段仍每段 10 年
    const dayunSeg = rep.annualReadings.find((s) => s.dayunGanzhi !== '起运前') ?? rep.annualReadings[0];
    expect(dayunSeg.annualReadings.length).toBe(10);
    const ar = dayunSeg.annualReadings[0];
    expect(ar.ganzhi.length).toBe(2);
    expect(ar.tenGod.length).toBeGreaterThan(0);
    expect(typeof ar.score).toBe('number');
    expect(ar.reading.length).toBeGreaterThan(100);
    expect(Array.isArray(ar.shenshaActive)).toBe(true);
  });

  it('runBazi 的 annualReadings 与 comprehensiveBaziReport.annualReadings 同一引用（复用不重复计算）', () => {
    const chart = buildChart();
    const r = runBazi(chart, new Date(1990, 5, 15, 12, 0, 0), 'male', BEIJING_LNG, BEIJING_LAT);
    expect(r.annualReadings).not.toBeNull();
    expect(r.comprehensiveBaziReport).toBeDefined();
    expect(r.comprehensiveBaziReport!.annualReadings).toBeDefined();
    expect(r.annualReadings).toBe(r.comprehensiveBaziReport!.annualReadings);
  });
});

describe('Task 4.2：导出同步（结构判定/格局受化矩阵/流年详批摘要入三格式）', () => {
  function buildExportReport() {
    const chart = buildChart();
    const scoring = calculateBaziScoring(chart);
    const comp = generateComprehensiveReport(chart, scoring);
    const timeline = scoring.dayunScores.map((d) => ({
      startAge: d.startAge,
      endAge: d.endAge,
      palaceName: d.ganZhi,
      mansionName: d.ganZhi,
      ruleTriggers: [],
      description: '',
    }));
    return {
      baziChart: chart,
      baziScoring: scoring,
      comprehensiveBaziReport: comp,
      baziAnnualReadings: comp.annualReadings,
      timeline,
    } as unknown as FullXMSYReport;
  }

  it('ml_pattern 章节含结构判定（失时得令/顺逆旺衰等）', () => {
    const blocks = buildSectionBlocks({
      sections: getSectionsByCategory('mingli').filter((s) => s.id === 'ml_pattern'),
      mingli: { report: buildExportReport(), userName: '测试命主' },
      yang: { data: null },
      yin: { data: null },
    });
    const html = blocks[0].bodyHtml;
    expect(html).toContain('结构判定');
    expect(html).toContain('失时得令');
  });

  it('ml_dayun 章节含格局·大运受化矩阵与流年逐年详批摘要', () => {
    const blocks = buildSectionBlocks({
      sections: getSectionsByCategory('mingli').filter((s) => s.id === 'ml_dayun'),
      mingli: { report: buildExportReport(), userName: '测试命主' },
      yang: { data: null },
      yin: { data: null },
    });
    const html = blocks[0].bodyHtml;
    expect(html).toContain('格局·大运受化矩阵');
    expect(html).toContain('流年逐年详批');
    expect(html).toContain('十年'); // 每年至少 10 行流年详批
  });
});
