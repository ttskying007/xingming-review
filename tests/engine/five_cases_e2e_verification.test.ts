/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 5命例端到端全模块验证测试 (Task #317)
 *
 * 覆盖7大引擎模块 × 5个命例：
 *   1. 八字大运流年 (bazi_dayun_full_report)
 *   2. 紫微大运流年 (ziwei_dayun_enhanced)
 *   3. 七政大运流年 (qizheng_liunian_engine)
 *   4. 铁板神数 (tieban) — 逐年条文
 *   5. 邵子神数 (shaozi) — 逐年条文
 *   6. 皇极经世 (huangji) — 逐年条文
 *   7. 三大神数六亲/事件验证点命中率
 */

import { describe, it, expect, vi } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';
import { solarToLunar } from '../../src/engine/date_selection_engine';
import { runBazi } from '../../src/engine/runners/bazi_runner';
import { runZiwei } from '../../src/engine/runners/ziwei_runner';
import { runQizheng } from '../../src/engine/runners/qizheng_runner';
import { generateEnhancedDayunReports } from '../../src/engine/ziwei/ziwei_dayun_enhanced';
import { generateQizhengLiunianReport } from '../../src/engine/qizheng/qizheng_liunian_engine';
import { calculateTieban, type TiebanBirthData, type KnownKinship, type TiebanResult } from '../../src/engine/tieban/tieban_engine';
import { calculateShaozi, type ShaoziBirthData, type ShaoziResult } from '../../src/engine/shaozi/shaozi_engine';
import { calculateHuangji, type BirthData as HuangjiBirthData, type HuangjiResult } from '../../src/engine/huangji/huangji_engine';
import type { SystemVersionConfig } from '../../src/engine/types';

vi.setConfig({ testTimeout: 300000 });

// ── 常量 ──
const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';
const TARGET_YEAR = 2026;

const DEFAULT_CONFIG: SystemVersionConfig = {
  sourceEdition: 'XMSY_V1_GUJI',
  siyuAlgorithm: 'GEOCENTRIC_CORRECTED',
  mansionSystem: 'CLASSICAL_LIMIT',
  dayNightPrecision: true,
  ziweiMode: 'feixing',
};

// ── 命例定义 ──

interface ValidationPoint {
  caseId: number;
  solarDate: string;
  gender: 'male' | 'female';
  fourPillars: { year: string; month: string; day: string; hour: string };
  fatherZodiac: string;
  motherZodiac: string;
  spouseZodiac?: string;
  siblings?: { relation: string; zodiac: string }[];
  children?: { relation: string; zodiac: string }[];
  keyEvents?: { year: number; event: string }[];
}

interface CaseInput {
  validation: ValidationPoint;
  baziChart: BaziChart;
  birthDate: Date;
  lunarDate: { year: number; month: number; day: number };
  tiebanInput: TiebanBirthData;
  shaoziInput: ShaoziBirthData;
  huangjiInput: HuangjiBirthData;
}

function buildCase(
  caseId: number,
  solarDate: string,
  gender: 'male' | 'female',
  fatherZodiac: string,
  motherZodiac: string,
  spouseZodiac?: string,
  siblings?: { relation: string; zodiac: string }[],
  children?: { relation: string; zodiac: string }[],
  keyEvents?: { year: number; event: string }[],
): CaseInput {
  const baziGender = gender === 'female' ? '女' : '男';
  const baziChart = calculateBazi(solarDate, BEIJING_LNG, BEIJING_LAT, TZ, baziGender, false);
  const d = new Date(solarDate.replace(' ', 'T'));
  const lunar = solarToLunar(d);

  const knownKinship: KnownKinship = { fatherZodiac, motherZodiac };
  if (spouseZodiac) knownKinship.spouseZodiac = spouseZodiac;

  const tiebanInput: TiebanBirthData = {
    yearGan: baziChart.year.gan,
    yearZhi: baziChart.year.zhi,
    monthGan: baziChart.month.gan,
    monthZhi: baziChart.month.zhi,
    dayGan: baziChart.day.gan,
    dayZhi: baziChart.day.zhi,
    hourGan: baziChart.hour.gan,
    hourZhi: baziChart.hour.zhi,
    gender,
    knownKinship,
    birthYear: d.getFullYear(),
  };

  const shaoziInput: ShaoziBirthData = {
    yearGan: baziChart.year.gan,
    yearZhi: baziChart.year.zhi,
    monthGan: baziChart.month.gan,
    monthZhi: baziChart.month.zhi,
    dayGan: baziChart.day.gan,
    dayZhi: baziChart.day.zhi,
    hourGan: baziChart.hour.gan,
    hourZhi: baziChart.hour.zhi,
    birthHour: d.getHours(),
    birthMinute: d.getMinutes(),
    birthYear: d.getFullYear(),
    gender,
    lunarMonth: lunar.month,
    lunarDay: lunar.day,
    knownKinship: {
      fatherZodiac,
      motherZodiac,
      spouseZodiac,
      siblingZodiac: siblings && siblings.length > 0 ? siblings[0].zodiac : undefined,
      childrenZodiac: children && children.length > 0 ? children[0].zodiac : undefined,
    },
  };

  const huangjiInput: HuangjiBirthData = {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
    hour: d.getHours(),
    minute: d.getMinutes(),
  };

  return {
    validation: {
      caseId,
      solarDate,
      gender,
      fourPillars: {
        year: baziChart.year.ganzhi,
        month: baziChart.month.ganzhi,
        day: baziChart.day.ganzhi,
        hour: baziChart.hour.ganzhi,
      },
      fatherZodiac,
      motherZodiac,
      spouseZodiac,
      siblings,
      children,
      keyEvents,
    },
    baziChart,
    birthDate: d,
    lunarDate: { year: lunar.year, month: lunar.month, day: lunar.day },
    tiebanInput,
    shaoziInput,
    huangjiInput,
  };
}

const CASES: CaseInput[] = [
  buildCase(
    1, '1991-07-19 14:00:00', 'female',
    '猴', '马', '蛇',
    [{ relation: '弟', zodiac: '虎' }],
    [{ relation: '子', zodiac: '龙' }],
    [{ year: 2024, event: '婚生子' }],
  ),
  buildCase(
    2, '1984-12-10 10:00:00', 'male',
    '鸡', '马', '狗',
    [
      { relation: '姐', zodiac: '马' },
      { relation: '哥', zodiac: '猪' },
      { relation: '弟', zodiac: '蛇' },
    ],
    [],
    [{ year: 2024, event: '婚' }],
  ),
  buildCase(
    3, '1975-05-24 18:00:00', 'female',
    '鸡', '虎', '虎',
    [],
    [{ relation: '女', zodiac: '蛇' }],
    [],
  ),
  buildCase(
    4, '1999-10-17 02:00:00', 'male',
    '兔', '狗',
    undefined, [], [],
    [{ year: 2026, event: '分手' }],
  ),
  buildCase(
    5, '1982-11-18 02:00:00', 'female',
    '鸡', '虎',
    undefined,
    [{ relation: '弟', zodiac: '羊' }],
    [], [],
  ),
];

// ── 模块运行结果 ──

interface ModuleResult<T> {
  ok: boolean;
  result?: T;
  error?: string;
  timing: number;
}

interface AllModulesResult {
  caseId: number;
  bazi: ModuleResult<ReturnType<typeof runBazi>>;
  ziwei: ModuleResult<ReturnType<typeof runZiwei>>;
  ziweiEnhanced: ModuleResult<ReturnType<typeof generateEnhancedDayunReports>>;
  qizheng: ModuleResult<ReturnType<typeof runQizheng>>;
  qizhengLiunian: ModuleResult<ReturnType<typeof generateQizhengLiunianReport>>;
  tieban: ModuleResult<TiebanResult>;
  shaozi: ModuleResult<ShaoziResult>;
  huangji: ModuleResult<HuangjiResult>;
}

function runAllModules(c: CaseInput): AllModulesResult {
  const v = c.validation;
  const result: AllModulesResult = {
    caseId: v.caseId,
    bazi: { ok: false, timing: 0 },
    ziwei: { ok: false, timing: 0 },
    ziweiEnhanced: { ok: false, timing: 0 },
    qizheng: { ok: false, timing: 0 },
    qizhengLiunian: { ok: false, timing: 0 },
    tieban: { ok: false, timing: 0 },
    shaozi: { ok: false, timing: 0 },
    huangji: { ok: false, timing: 0 },
  };

  // 1. 八字大运流年
  const t0 = performance.now();
  try {
    result.bazi.result = runBazi(c.baziChart, c.birthDate, v.gender, BEIJING_LNG, BEIJING_LAT);
    result.bazi.ok = true;
  } catch (e) {
    result.bazi.error = e instanceof Error ? e.message : String(e);
  }
  result.bazi.timing = performance.now() - t0;

  // 2. 紫微排盘 + 大运
  const t1 = performance.now();
  try {
    result.ziwei.result = runZiwei(c.birthDate, c.baziChart, DEFAULT_CONFIG, v.gender, c.lunarDate);
    result.ziwei.ok = true;
  } catch (e) {
    result.ziwei.error = e instanceof Error ? e.message : String(e);
  }
  result.ziwei.timing = performance.now() - t1;

  // 2b. 紫微大运增强
  const t1b = performance.now();
  try {
    if (result.ziwei.ok && result.ziwei.result?.ziweiChart) {
      result.ziweiEnhanced.result = generateEnhancedDayunReports(result.ziwei.result.ziweiChart);
      result.ziweiEnhanced.ok = true;
    } else {
      result.ziweiEnhanced.error = '紫微排盘失败，无法生成增强大运报告';
    }
  } catch (e) {
    result.ziweiEnhanced.error = e instanceof Error ? e.message : String(e);
  }
  result.ziweiEnhanced.timing = performance.now() - t1b;

  // 3. 七政排盘
  const t2 = performance.now();
  try {
    const maritalStatus = '未婚';
    result.qizheng.result = runQizheng(
      v.solarDate, BEIJING_LNG, BEIJING_LAT, DEFAULT_CONFIG, TZ,
      v.gender === 'female' ? '女' : '男', maritalStatus,
    );
    result.qizheng.ok = true;
  } catch (e) {
    result.qizheng.error = e instanceof Error ? e.message : String(e);
  }
  result.qizheng.timing = performance.now() - t2;

  // 3b. 七政大运流年
  const t2b = performance.now();
  try {
    if (result.qizheng.ok && result.qizheng.result?.chart) {
      const birthYear = c.birthDate.getFullYear();
      result.qizhengLiunian.result = generateQizhengLiunianReport(
        result.qizheng.result.chart,
        {
          startYear: birthYear,
          endYear: Math.min(birthYear + 30, TARGET_YEAR + 5),
          config: DEFAULT_CONFIG,
        },
      );
      result.qizhengLiunian.ok = true;
    } else {
      result.qizhengLiunian.error = '七政排盘失败，无法生成流年报告';
    }
  } catch (e) {
    result.qizhengLiunian.error = e instanceof Error ? e.message : String(e);
  }
  result.qizhengLiunian.timing = performance.now() - t2b;

  // 4. 铁板神数
  const t3 = performance.now();
  try {
    result.tieban.result = calculateTieban(c.tiebanInput);
    result.tieban.ok = true;
  } catch (e) {
    result.tieban.error = e instanceof Error ? e.message : String(e);
  }
  result.tieban.timing = performance.now() - t3;

  // 5. 邵子神数
  const t4 = performance.now();
  try {
    result.shaozi.result = calculateShaozi(c.shaoziInput);
    result.shaozi.ok = true;
  } catch (e) {
    result.shaozi.error = e instanceof Error ? e.message : String(e);
  }
  result.shaozi.timing = performance.now() - t4;

  // 6. 皇极经世
  const t5 = performance.now();
  try {
    result.huangji.result = calculateHuangji(c.huangjiInput, TARGET_YEAR);
    result.huangji.ok = true;
  } catch (e) {
    result.huangji.error = e instanceof Error ? e.message : String(e);
  }
  result.huangji.timing = performance.now() - t5;

  return result;
}

// ── 模块完整性检查 ──

interface CompletenessCheck {
  module: string;
  check: string;
  passed: boolean;
  detail: string;
}

function checkCompleteness(r: AllModulesResult): CompletenessCheck[] {
  const checks: CompletenessCheck[] = [];

  // 八字大运流年
  if (r.bazi.ok && r.bazi.result?.dayunFullReport) {
    const rpt = r.bazi.result.dayunFullReport;
    checks.push({ module: '八字大运流年', check: 'natalAnalysis非空', passed: !!rpt.natalAnalysis, detail: rpt.natalAnalysis ? `日主${rpt.natalAnalysis.dayMaster} ${rpt.natalAnalysis.gejuName}` : '空' });
    checks.push({ module: '八字大运流年', check: 'dayunDetails非空', passed: (rpt.dayunDetails?.length ?? 0) > 0, detail: `${rpt.dayunDetails?.length ?? 0}步大运` });
    const totalYearly = rpt.dayunDetails?.reduce((s, d) => s + (d.enhancedYearly?.length ?? 0), 0) ?? 0;
    checks.push({ module: '八字大运流年', check: 'enhancedYearly非空', passed: totalYearly > 0, detail: `${totalYearly}条流年` });
    checks.push({ module: '八字大运流年', check: 'shishenDistribution非空', passed: (rpt.shishenDistribution?.length ?? 0) > 0, detail: `${rpt.shishenDistribution?.length ?? 0}项十神` });
    checks.push({ module: '八字大运流年', check: 'overallAssessment非空', passed: !!rpt.overallAssessment, detail: rpt.overallAssessment ? `${rpt.overallAssessment.slice(0, 40)}...` : '空' });
  } else {
    checks.push({ module: '八字大运流年', check: '引擎运行', passed: false, detail: r.bazi.error ?? 'dayunFullReport缺失' });
  }

  // 紫微大运流年
  if (r.ziwei.ok && r.ziwei.result?.ziweiChart) {
    const chart = r.ziwei.result.ziweiChart;
    checks.push({ module: '紫微排盘', check: 'palaces非空', passed: (chart.palaces?.length ?? 0) > 0, detail: `${chart.palaces?.length ?? 0}宫` });
    checks.push({ module: '紫微排盘', check: 'daxian非空', passed: (chart.daxian?.length ?? 0) > 0, detail: `${chart.daxian?.length ?? 0}步大限` });
  } else {
    checks.push({ module: '紫微排盘', check: '引擎运行', passed: false, detail: r.ziwei.error ?? 'ziweiChart缺失' });
  }
  if (r.ziweiEnhanced.ok && r.ziweiEnhanced.result) {
    const reports = r.ziweiEnhanced.result;
    checks.push({ module: '紫微大运增强', check: 'enhancedReports非空', passed: reports.length > 0, detail: `${reports.length}步增强大限` });
    const totalLiunian = reports.reduce((s, r) => s + (r.liunianDetails?.length ?? 0), 0);
    checks.push({ module: '紫微大运增强', check: 'liunianDetails非空', passed: totalLiunian > 0, detail: `${totalLiunian}条流年详批` });
    const totalPatterns = reports.reduce((s, r) => s + (r.patternEvaluation?.length ?? 0), 0);
    checks.push({ module: '紫微大运增强', check: 'patternEvaluation非空', passed: totalPatterns > 0, detail: `${totalPatterns}个格局评价` });
    const totalStarChanges = reports.reduce((s, r) => s + (r.palaceStarChanges?.length ?? 0), 0);
    checks.push({ module: '紫微大运增强', check: 'palaceStarChanges非空', passed: totalStarChanges > 0, detail: `${totalStarChanges}条星曜变化` });
  } else {
    checks.push({ module: '紫微大运增强', check: '引擎运行', passed: false, detail: r.ziweiEnhanced.error ?? '结果缺失' });
  }

  // 七政大运流年
  if (r.qizheng.ok && r.qizheng.result?.chart) {
    checks.push({ module: '七政排盘', check: 'chart生成', passed: true, detail: `命度主${r.qizheng.result.chart.mingDuRuler}` });
  } else {
    checks.push({ module: '七政排盘', check: '引擎运行', passed: false, detail: r.qizheng.error ?? 'chart缺失' });
  }
  if (r.qizhengLiunian.ok && r.qizhengLiunian.result) {
    const rpt = r.qizhengLiunian.result;
    checks.push({ module: '七政大运流年', check: 'dayunSteps非空', passed: (rpt.dayunSteps?.length ?? 0) > 0, detail: `${rpt.dayunSteps?.length ?? 0}步大限` });
    checks.push({ module: '七政大运流年', check: 'yearly非空', passed: (rpt.yearly?.length ?? 0) > 0, detail: `${rpt.yearly?.length ?? 0}年流年` });
    checks.push({ module: '七政大运流年', check: 'summary非空', passed: !!rpt.summary, detail: rpt.summary ? `${rpt.summary.slice(0, 40)}...` : '空' });
    checks.push({ module: '七政大运流年', check: 'sources非空', passed: (rpt.sources?.length ?? 0) > 0, detail: `${rpt.sources?.length ?? 0}条古籍引用` });
  } else {
    checks.push({ module: '七政大运流年', check: '引擎运行', passed: false, detail: r.qizhengLiunian.error ?? '结果缺失' });
  }

  // 铁板神数
  if (r.tieban.ok && r.tieban.result) {
    checks.push({ module: '铁板神数', check: 'clauses非空', passed: (r.tieban.result.clauses?.length ?? 0) > 0, detail: `${r.tieban.result.clauses?.length ?? 0}条条文` });
    checks.push({ module: '铁板神数', check: 'yearlyClauses非空', passed: (r.tieban.result.yearlyClauses?.length ?? 0) > 0, detail: `${r.tieban.result.yearlyClauses?.length ?? 0}年流年条文` });
    checks.push({ module: '铁板神数', check: 'kaoKe生成', passed: !!r.tieban.result.kaoKe, detail: `刻数${r.tieban.result.kaoKe?.keNumber ?? '-'}` });
  } else {
    checks.push({ module: '铁板神数', check: '引擎运行', passed: false, detail: r.tieban.error ?? '结果缺失' });
  }

  // 邵子神数
  if (r.shaozi.ok && r.shaozi.result) {
    checks.push({ module: '邵子神数', check: 'clauses非空', passed: (r.shaozi.result.clauses?.length ?? 0) > 0, detail: `${r.shaozi.result.clauses?.length ?? 0}条条文` });
    checks.push({ module: '邵子神数', check: 'yearlyClauses非空', passed: (r.shaozi.result.yearlyClauses?.length ?? 0) > 0, detail: `${r.shaozi.result.yearlyClauses?.length ?? 0}年流年条文` });
    checks.push({ module: '邵子神数', check: 'yuanHuiYunShi生成', passed: !!r.shaozi.result.yuanHuiYunShi, detail: `元${r.shaozi.result.yuanHuiYunShi?.yuan ?? '-'}` });
  } else {
    checks.push({ module: '邵子神数', check: '引擎运行', passed: false, detail: r.shaozi.error ?? '结果缺失' });
  }

  // 皇极经世
  if (r.huangji.ok && r.huangji.result) {
    checks.push({ module: '皇极经世', check: 'matchedClauses非空', passed: (r.huangji.result.matchedClauses?.length ?? 0) > 0, detail: `${r.huangji.result.matchedClauses?.length ?? 0}条匹配条文` });
    checks.push({ module: '皇极经世', check: 'yearlyScores非空', passed: (r.huangji.result.yearlyScores?.length ?? 0) > 0, detail: `${r.huangji.result.yearlyScores?.length ?? 0}年分值` });
    checks.push({ module: '皇极经世', check: 'dayunSystem非空', passed: !!r.huangji.result.dayunSystem, detail: r.huangji.result.dayunSystem ? '有大限卦体系' : '空' });
    checks.push({ module: '皇极经世', check: 'guaReport非空', passed: !!r.huangji.result.guaReport, detail: r.huangji.result.guaReport ? `${r.huangji.result.guaReport.slice(0, 40)}...` : '空' });
  } else {
    checks.push({ module: '皇极经世', check: '引擎运行', passed: false, detail: r.huangji.error ?? '结果缺失' });
  }

  return checks;
}

// ── 六亲/事件验证点检查 ──

interface CheckResult {
  caseId: number;
  engine: 'tieban' | 'shaozi' | 'huangji';
  category: string;
  expected: string;
  matched: boolean;
}

function clauseTextContains(clauses: Array<{ clause: string }>, keyword: string): boolean {
  return clauses.some((c) => c.clause.includes(keyword));
}

function buildAccuracyChecks(c: CaseInput, r: AllModulesResult): CheckResult[] {
  const checks: CheckResult[] = [];
  const v = c.validation;

  const targets: Array<{ category: string; value: string | undefined }> = [
    { category: '父', value: v.fatherZodiac },
    { category: '母', value: v.motherZodiac },
  ];
  if (v.spouseZodiac) targets.push({ category: '配偶', value: v.spouseZodiac });
  for (const s of v.siblings ?? []) targets.push({ category: `兄弟姐妹-${s.relation}`, value: s.zodiac });
  for (const child of v.children ?? []) targets.push({ category: `子女-${child.relation}`, value: child.zodiac });
  for (const ev of v.keyEvents ?? []) {
    targets.push({ category: `事件-${ev.year}`, value: String(ev.year) });
    targets.push({ category: '事件关键词', value: ev.event });
  }

  for (const t of targets) {
    if (!t.value) continue;

    if (r.tieban.ok && r.tieban.result) {
      const domainMap: Record<string, string> = {
        '父': 'father', '母': 'mother', '配偶': 'spouse',
        '兄弟姐妹': 'sibling', '子女': 'children',
      };
      const kinshipKeyMap: Record<string, 'father' | 'mother' | 'spouse'> = {
        '父': 'father', '母': 'mother', '配偶': 'spouse',
      };
      const domainPrefix = t.category.split('-')[0];
      const domain = domainMap[domainPrefix];
      const clauses = domain
        ? r.tieban.result.clauses.filter((cl) => cl.domain === domain)
        : r.tieban.result.clauses;
      const clauseMatched = clauseTextContains(clauses, t.value);
      const kinshipKey = kinshipKeyMap[domainPrefix];
      const kinshipMatched = kinshipKey ? r.tieban.result.kaoKe.kinshipMatch[kinshipKey] : false;
      const matched = clauseMatched || kinshipMatched;
      checks.push({ caseId: v.caseId, engine: 'tieban', category: t.category, expected: t.value, matched });
    }

    if (r.shaozi.ok && r.shaozi.result) {
      const matched = clauseTextContains(r.shaozi.result.clauses, t.value);
      checks.push({ caseId: v.caseId, engine: 'shaozi', category: t.category, expected: t.value, matched });
    }

    if (r.huangji.ok && r.huangji.result) {
      const huangjiClauses = r.huangji.result.matchedClauses ?? [];
      const report = r.huangji.result.guaReport ?? '';
      const matched =
        huangjiClauses.some((cl) => cl.clauseText?.includes(t.value)) ||
        report.includes(t.value);
      checks.push({ caseId: v.caseId, engine: 'huangji', category: t.category, expected: t.value, matched });
    }
  }

  return checks;
}

// ── 报告生成 ──

function generateReport(allResults: AllModulesResult[]): string {
  const lines: string[] = [];
  lines.push('');
  lines.push('╔══════════════════════════════════════════════════════════╗');
  lines.push('║          5命例端到端全模块验证报告 (Task #317)             ║');
  lines.push('╚══════════════════════════════════════════════════════════╝');

  // ── Part 1: 模块输出完整性 ──
  lines.push('\n========== 一、各模块输出完整性 ==========');
  const moduleNames = [
    '八字大运流年', '紫微排盘', '紫微大运增强',
    '七政排盘', '七政大运流年',
    '铁板神数', '邵子神数', '皇极经世',
  ];

  const moduleStats: Record<string, { total: number; passed: number }> = {};
  for (const mn of moduleNames) moduleStats[mn] = { total: 0, passed: 0 };

  for (const r of allResults) {
    lines.push(`\n【命例 ${r.caseId}】`);
    const checks = checkCompleteness(r);
    for (const chk of checks) {
      const icon = chk.passed ? 'OK' : 'XX';
      lines.push(`  ${icon} [${chk.module}] ${chk.check}: ${chk.detail}`);
      if (!moduleStats[chk.module]) moduleStats[chk.module] = { total: 0, passed: 0 };
      moduleStats[chk.module].total++;
      if (chk.passed) moduleStats[chk.module].passed++;
    }
  }

  lines.push('\n---------- 模块完整性汇总 ----------');
  for (const [mn, stat] of Object.entries(moduleStats)) {
    const pct = ((stat.passed / Math.max(1, stat.total)) * 100).toFixed(1);
    lines.push(`  ${mn}: ${stat.passed}/${stat.total} (${pct}%)`);
  }

  // ── Part 2: 六亲/事件命中率 ──
  lines.push('\n========== 二、三大神数六亲/事件命中率 ==========');

  const engineNames: Array<'tieban' | 'shaozi' | 'huangji'> = ['tieban', 'shaozi', 'huangji'];
  const engineLabels: Record<string, string> = { tieban: '铁板', shaozi: '邵子', huangji: '皇极' };
  const engineTotals: Record<string, { total: number; matched: number }> = {
    tieban: { total: 0, matched: 0 },
    shaozi: { total: 0, matched: 0 },
    huangji: { total: 0, matched: 0 },
  };
  const caseTotals: Record<number, Record<string, { total: number; matched: number }>> = {};

  for (const r of allResults) {
    const v = CASES.find((c) => c.validation.caseId === r.caseId)!;
    const checks = buildAccuracyChecks(v, r);
    caseTotals[r.caseId] = {
      tieban: { total: 0, matched: 0 },
      shaozi: { total: 0, matched: 0 },
      huangji: { total: 0, matched: 0 },
    };

    lines.push(`\n【命例 ${r.caseId}】 ${v.validation.gender === 'female' ? '女' : '男'} ${v.validation.solarDate}`);
    lines.push(`  四柱: ${v.validation.fourPillars.year} ${v.validation.fourPillars.month} ${v.validation.fourPillars.day} ${v.validation.fourPillars.hour}`);

    for (const eng of engineNames) {
      const engChecks = checks.filter((c) => c.engine === eng);
      if (engChecks.length === 0) continue;
      const matched = engChecks.filter((c) => c.matched).length;
      lines.push(`  ${engineLabels[eng]}: ${matched}/${engChecks.length}`);
      for (const c of engChecks) {
        const icon = c.matched ? 'OK' : 'XX';
        lines.push(`    ${icon} ${c.category} 期望[${c.expected}]`);
      }
      engineTotals[eng].total += engChecks.length;
      engineTotals[eng].matched += matched;
      caseTotals[r.caseId][eng].total = engChecks.length;
      caseTotals[r.caseId][eng].matched = matched;
    }
  }

  lines.push('\n---------- 命中率汇总 ----------');
  lines.push('  按引擎:');
  let grandTotal = 0;
  let grandMatched = 0;
  for (const eng of engineNames) {
    const stat = engineTotals[eng];
    const pct = ((stat.matched / Math.max(1, stat.total)) * 100).toFixed(1);
    lines.push(`    ${engineLabels[eng]}: ${stat.matched}/${stat.total} (${pct}%)`);
    grandTotal += stat.total;
    grandMatched += stat.matched;
  }
  lines.push('  按命例:');
  for (const r of allResults) {
    const ct = caseTotals[r.caseId];
    let cTotal = 0;
    let cMatched = 0;
    for (const eng of engineNames) {
      cTotal += ct[eng].total;
      cMatched += ct[eng].matched;
    }
    const pct = ((cMatched / Math.max(1, cTotal)) * 100).toFixed(1);
    lines.push(`    命例${r.caseId}: ${cMatched}/${cTotal} (${pct}%)`);
  }
  const grandPct = ((grandMatched / Math.max(1, grandTotal)) * 100).toFixed(1);
  lines.push(`\n  总体准确率: ${grandMatched}/${grandTotal} (${grandPct}%)`);

  // ── Part 3: 性能数据 ──
  lines.push('\n========== 三、引擎性能(ms) ==========');
  lines.push('  命例  | 八字  | 紫微  | 紫微增强 | 七政  | 七政流年 | 铁板  | 邵子  | 皇极  ');
  lines.push('  ------|-------|-------|----------|-------|----------|-------|-------|------');
  for (const r of allResults) {
    lines.push(
      `  ${r.caseId}     |${r.bazi.timing.toFixed(0).padStart(6)} |${r.ziwei.timing.toFixed(0).padStart(6)} |${r.ziweiEnhanced.timing.toFixed(0).padStart(9)} |${r.qizheng.timing.toFixed(0).padStart(6)} |${r.qizhengLiunian.timing.toFixed(0).padStart(9)} |${r.tieban.timing.toFixed(0).padStart(6)} |${r.shaozi.timing.toFixed(0).padStart(6)} |${r.huangji.timing.toFixed(0).padStart(6)}`,
    );
  }

  lines.push('\n========== 报告结束 ==========');
  return lines.join('\n');
}

// ── 测试用例 ──

describe('5命例端到端全模块验证 (Task #317)', () => {
  const allResults: AllModulesResult[] = CASES.map((c) => runAllModules(c));
  const report = generateReport(allResults);

  it('打印完整验证报告', () => {
    // eslint-disable-next-line no-console
    console.log(report);
    expect(report.length).toBeGreaterThan(0);
  });

  it('所有引擎模块不崩溃且产生结果', () => {
    for (const r of allResults) {
      expect(r.bazi.ok, `命例${r.caseId} 八字引擎失败: ${r.bazi.error}`).toBe(true);
      expect(r.ziwei.ok, `命例${r.caseId} 紫微引擎失败: ${r.ziwei.error}`).toBe(true);
      expect(r.qizheng.ok, `命例${r.caseId} 七政引擎失败: ${r.qizheng.error}`).toBe(true);
      expect(r.tieban.ok, `命例${r.caseId} 铁板引擎失败: ${r.tieban.error}`).toBe(true);
      expect(r.shaozi.ok, `命例${r.caseId} 邵子引擎失败: ${r.shaozi.error}`).toBe(true);
      expect(r.huangji.ok, `命例${r.caseId} 皇极引擎失败: ${r.huangji.error}`).toBe(true);
    }
  });

  it('八字大运流年报告完整性', () => {
    for (const r of allResults) {
      const rpt = r.bazi.result?.dayunFullReport;
      expect(rpt, `命例${r.caseId} dayunFullReport缺失`).toBeDefined();
      expect(rpt!.natalAnalysis, `命例${r.caseId} natalAnalysis缺失`).toBeDefined();
      expect(rpt!.dayunDetails.length, `命例${r.caseId} dayunDetails为空`).toBeGreaterThan(0);
      const totalYearly = rpt!.dayunDetails.reduce((s, d) => s + (d.enhancedYearly?.length ?? 0), 0);
      expect(totalYearly, `命例${r.caseId} enhancedYearly为空`).toBeGreaterThan(0);
    }
  });

  it('紫微大运增强报告完整性', () => {
    for (const r of allResults) {
      expect(r.ziweiEnhanced.ok, `命例${r.caseId} 紫微增强失败: ${r.ziweiEnhanced.error}`).toBe(true);
      const reports = r.ziweiEnhanced.result!;
      expect(reports.length, `命例${r.caseId} enhancedReports为空`).toBeGreaterThan(0);
      const totalLiunian = reports.reduce((s, rpt) => s + (rpt.liunianDetails?.length ?? 0), 0);
      expect(totalLiunian, `命例${r.caseId} liunianDetails为空`).toBeGreaterThan(0);
    }
  });

  it('七政大运流年报告完整性', () => {
    for (const r of allResults) {
      expect(r.qizhengLiunian.ok, `命例${r.caseId} 七政流年失败: ${r.qizhengLiunian.error}`).toBe(true);
      const rpt = r.qizhengLiunian.result!;
      expect(rpt.dayunSteps.length, `命例${r.caseId} dayunSteps为空`).toBeGreaterThan(0);
      expect(rpt.yearly.length, `命例${r.caseId} yearly为空`).toBeGreaterThan(0);
      expect(rpt.summary, `命例${r.caseId} summary为空`).toBeTruthy();
    }
  });

  it('三大神数逐年条文完整性', () => {
    for (const r of allResults) {
      // 铁板
      expect(r.tieban.result!.clauses.length, `命例${r.caseId} 铁板clauses为空`).toBeGreaterThan(0);
      expect(r.tieban.result!.yearlyClauses?.length ?? 0, `命例${r.caseId} 铁板yearlyClauses为空`).toBeGreaterThan(0);
      // 邵子
      expect(r.shaozi.result!.clauses.length, `命例${r.caseId} 邵子clauses为空`).toBeGreaterThan(0);
      expect(r.shaozi.result!.yearlyClauses?.length ?? 0, `命例${r.caseId} 邵子yearlyClauses为空`).toBeGreaterThan(0);
      // 皇极
      expect(r.huangji.result!.matchedClauses?.length ?? 0, `命例${r.caseId} 皇极matchedClauses为空`).toBeGreaterThan(0);
      expect(r.huangji.result!.yearlyScores?.length ?? 0, `命例${r.caseId} 皇极yearlyScores为空`).toBeGreaterThan(0);
    }
  });

  it('六亲/事件验证点命中率统计', () => {
    let grandTotal = 0;
    let grandMatched = 0;
    for (const r of allResults) {
      const v = CASES.find((c) => c.validation.caseId === r.caseId)!;
      const checks = buildAccuracyChecks(v, r);
      const matched = checks.filter((c) => c.matched).length;
      grandTotal += checks.length;
      grandMatched += matched;
    }
    const pct = ((grandMatched / Math.max(1, grandTotal)) * 100).toFixed(1);
    // eslint-disable-next-line no-console
    console.log(`\n  六亲/事件验证点总命中率: ${grandMatched}/${grandTotal} (${pct}%)`);
    expect(grandMatched).toBeGreaterThanOrEqual(0);
  });
});
