/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 批3 回归测试：R6 人生K线补全 + R7 百年批算补全 + R8 综合报告扩展。
 * 分两层：
 *  - 引擎级：真实排盘 → calculateLifecycle → buildFullCrossValidation，
 *    断言 R7 年度/大运全系统字段贯通、R8 21 对输出结构（nodata 而非假分）。
 *  - 源码级：LifeKlinePanel/SummaryReportPanel 的 8 线、转折点详析、
 *    1-80 岁全量表与大运分组折叠等 UI 结构（node 环境无法挂载 React）。
 */

import { describe, it, expect, vi, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { calculateTiebanWithKinship } from '../../src/engine/tieban/tieban_engine';
import { calculateShaozi } from '../../src/engine/shaozi/shaozi_engine';
import { calculateHuangji } from '../../src/engine/huangji/huangji_engine';
import { runDading } from '../../src/engine/runners/dading_runner';
import { calculateLifecycle } from '../../src/engine/lifecycle_engine';
import { buildFullCrossValidation } from '../../src/engine/cross_system_integration';
import { solarToLunar } from '../../src/engine/date_selection_engine';
import type { FullXMSYReport } from '../../src/engine/types';

vi.setConfig({ testTimeout: 180000 });

const read = (rel: string) => readFileSync(new URL(`../../src/${rel}`, import.meta.url), 'utf8');

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

/** 一次排盘获取全部 7 系统引擎结果 */
function buildReport(dateStr: string) {
  const d = new Date(dateStr);
  const bazi = calculateBazi(dateStr, BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
  const baziScoring = calculateBaziScoring(bazi);
  const lunar = solarToLunar(d);
  const hourIdx = Math.floor(((d.getHours() + 1) % 24) / 2);
  const ziwei = calculateZiweiChart({
    lunarYear: lunar.year, lunarMonth: lunar.month, lunarDay: lunar.day,
    hour: hourIdx, yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
    gender: 'male' as 'male' | 'female',
  });
  const tieban = calculateTiebanWithKinship(bazi);
  const shaozi = calculateShaozi({
    yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
    monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
    dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
    hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
    birthHour: d.getHours(), birthMinute: d.getMinutes(),
    birthYear: d.getFullYear(),
    lunarMonth: lunar.month, lunarDay: lunar.day,
  });
  const huangji = calculateHuangji(
    { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours() },
    d.getFullYear(),
  );
  const dading = runDading(bazi, d, { gender: '男' }).dadingResult;
  return { bazi, baziScoring, ziwei, tieban, shaozi, huangji, dading };
}

const birthData = {
  year: 1990, month: 6, day: 15, hour: 8, gender: '男',
  birthLongitude: BEIJING_LNG, birthLatitude: BEIJING_LAT, birthTimezone: 8,
};

let lc: ReturnType<typeof calculateLifecycle> | null = null;

// ═══════════════════════════════════════════
// R7/R8 引擎级端到端（真实排盘，计算一次 60 年复用）
// ═══════════════════════════════════════════

describe('R7/R8 全系统引擎贯通', () => {
  beforeAll(() => {
    const engines = buildReport('1990-06-15 08:00:00');
    lc = calculateLifecycle(birthData, {
      astrometricData: { bazi: engines.bazi } as FullXMSYReport['astrometricData'],
      baziScoring: engines.baziScoring,
      ziweiChart: engines.ziwei,
      huangjiResult: engines.huangji,
      tiebanResult: engines.tieban,
      shaoziResult: engines.shaozi,
      dadingResult: engines.dading,
    } as Partial<FullXMSYReport>, 60);
  });

  it('R7 年度分析贯通大定等级/评分与七政（无数据系统不参与而非 0 分）', () => {
    expect(lc).not.toBeNull();
    const yearly = lc!.yearlyAnalyses;
    expect(yearly.length).toBeGreaterThan(50);

    // 大定贯通：flow 覆盖年份应有 level（吉/小吉/平/小凶/凶）与映射分
    const withDading = yearly.filter((y) => y.dadingLevel !== undefined);
    expect(withDading.length).toBeGreaterThan(0);
    for (const y of withDading) {
      expect(typeof y.dadingScore).toBe('number');
      expect(['吉', '小吉', '平', '小凶', '凶']).toContain(y.dadingLevel);
      expect(y.dadingScore!).toBeGreaterThanOrEqual(0);
      expect(y.dadingScore!).toBeLessThanOrEqual(100);
    }

    // 七政贯通
    expect(yearly.filter((y) => y.qizhengScore !== undefined).length).toBeGreaterThan(0);

    // 年度交叉验证：全系统 agreement ∈ [0,1]
    for (const y of yearly.slice(0, 20)) {
      expect(y.crossValidation.systemAgreement).toBeGreaterThanOrEqual(0);
      expect(y.crossValidation.systemAgreement).toBeLessThanOrEqual(1);
    }
  });

  it('R7 大运段全系统取证：7 字段齐备 + agreement 合理', () => {
    expect(lc).not.toBeNull();
    const dayuns = lc!.dayunAnalyses;
    expect(dayuns.length).toBeGreaterThan(0);
    for (const dy of dayuns) {
      const cv = dy.crossValidation;
      // 7 系统字段 key 齐备（原 3 + 新增 4）
      expect(cv).toHaveProperty('baziDayun');
      expect(cv).toHaveProperty('ziweiDaxian');
      expect(cv).toHaveProperty('huangjiCycle');
      expect(cv).toHaveProperty('tiebanClause');
      expect(cv).toHaveProperty('shaoziClause');
      expect(cv).toHaveProperty('dadingLevel');
      expect(cv).toHaveProperty('qizhengTransit');
      // 大定等级合法（若有）
      if (cv.dadingLevel) expect(['吉', '小吉', '平', '小凶', '凶']).toContain(cv.dadingLevel);
      expect(cv.agreement).toBeGreaterThanOrEqual(0);
      expect(cv.agreement).toBeLessThanOrEqual(1);
      expect(Array.isArray(cv.conflicts)).toBe(true);
    }
  });

  it('R8 buildFullCrossValidation 输出 7 系统两两 21 对（nodata 而非假分）', () => {
    expect(lc).not.toBeNull();
    const engines = buildReport('1990-06-15 08:00:00');
    const r = buildFullCrossValidation({
      astrometricData: { bazi: engines.bazi } as FullXMSYReport['astrometricData'],
      baziScoring: engines.baziScoring,
      ziweiChart: engines.ziwei,
      huangjiResult: engines.huangji,
      tiebanResult: engines.tieban,
      shaoziResult: engines.shaozi,
      dadingResult: engines.dading,
      lifecycleReport: lc!,
    } as Partial<FullXMSYReport>);

    // 21 对且两两不重复
    expect(r.pairs).toHaveLength(21);
    const names = r.pairs.map((p) => `${p.a}-${p.b}`);
    expect(new Set(names).size).toBe(21);
    // 覆盖全部 7 系统
    const involved = new Set<string>();
    for (const p of r.pairs) { involved.add(p.a); involved.add(p.b); }
    expect(involved.size).toBe(7);

    // 每对结构完整
    for (const p of r.pairs) {
      expect(typeof p.a).toBe('string');
      expect(typeof p.b).toBe('string');
      expect(['strong', 'moderate', 'weak', 'conflict', 'nodata']).toContain(p.level);
      expect(Array.isArray(p.evidence)).toBe(true);
      expect(Array.isArray(p.conflicts)).toBe(true);
    }

    // nodata 对 agreement 为 null（待数据，不造假分）
    const nodata = r.pairs.filter((p) => p.level === 'nodata');
    for (const p of nodata) expect(p.agreement).toBeNull();
    for (const p of r.pairs.filter((p) => p.level !== 'nodata')) {
      expect(p.agreement).not.toBeNull();
      expect(p.agreement!).toBeGreaterThanOrEqual(0);
      expect(p.agreement!).toBeLessThanOrEqual(1);
    }

    // 有真实年度数据时，至少存在非 nodata 对（证据来自近 20 年相关系数等）
    expect(r.pairs.some((p) => p.level !== 'nodata')).toBe(true);
    // 汇总文案提及 21 对
    expect(r.summary).toContain('21');
  });
});

// ═══════════════════════════════════════════
// R6 人生K线（源码级断言）
// ═══════════════════════════════════════════

describe('R6 人生K线补全', () => {
  it('K线 8 线数据生成：LineKey/LINE_CONFIG/七系统权重', () => {
    const src = read('components/panels/LifeKlinePanel.tsx');
    // 8 种线键
    for (const k of ['composite', 'huangji', 'bazi', 'ziwei', 'tieban', 'shaozi', 'dading', 'qizheng']) {
      expect(src).toContain(k);
    }
    expect(src).toContain('composite: { label: "综合"');
    expect(src).toContain('qizheng: { label: "七政四余"');
    // 综合权重：皇极0.2 + 八字0.2 + 紫微0.15 + 铁板0.12 + 邵子0.12 + 大定0.11 + 七政0.10
    expect(src).toContain('huangji: 0.2, bazi: 0.2, ziwei: 0.15, tieban: 0.12, shaozi: 0.12, dading: 0.11, qizheng: 0.1');
    // 数据源：铁板/邵子置信度、大定等级映射、七政公共评分函数
    expect(src).toContain('DADING_LEVEL_SCORE');
    expect(src).toContain('computeQizhengYearScore');
    expect(src).toContain('Math.max(0.35, tb.confidence)');
    expect(src).toContain('Math.max(0.35, sz.confidence)');
  });

  it('App.tsx 向 K线面板传入全部 7 系统结果', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/tiebanResult=\{tiebanResult\}/);
    expect(app).toMatch(/shaoziResult=\{shaoziResult\}/);
    expect(app).toMatch(/dadingResult=\{dadingResult\}/);
    expect(app).toMatch(/astroChart=\{report\?\.astrometricData\}/);
  });

  it('转折点详情字段与全量输出（无 slice(0,8) 截断）', () => {
    const src = read('components/panels/LifeKlinePanel.tsx');
    // 转折点：带符号 delta + 各系统 systemDeltas（from/to）
    expect(src).toContain('systemDeltas');
    expect(src).toContain('abs(delta) <= 15');
    expect(src).toContain('Math.abs(to - from) > 15');
    // 移除 8 个上限（计划：全量显示滚动列表）
    expect(src).not.toContain('slice(0, 8)');
    // 转折点详析区块（全量滚动列表）：波动系统徽章 + 触发领域 + 各系统论据
    expect(src).toContain('关键转折点详析');
    expect(src).toContain('波动系统：');
    expect(src).toContain('触发领域：');
    expect(src).toContain('max-h-[420px]');
  });
});

// ═══════════════════════════════════════════
// R8 综合报告（源码级断言）
// ═══════════════════════════════════════════

describe('R8 综合报告扩展', () => {
  it('SummaryReportPanel 交叉验证区块为 21 对全量卡（无假分/硬编码 3 对）', () => {
    const src = read('components/panels/SummaryReportPanel.tsx');
    expect(src).toContain('buildFullCrossValidation');
    expect(src).toContain('crossPairs.map');
    expect(src).toContain('待数据');
    expect(src).not.toContain('cp.label');
    expect(src).not.toContain('cp.pct');
  });

  it('关键年份 1-80 岁全量：年龄/年份/综合分/大运/流年干支/事件/论据 + 大运分组折叠', () => {
    const src = read('components/panels/SummaryReportPanel.tsx');
    // 1-80 岁过滤
    expect(src).toContain('y.age < 1 || y.age > 80');
    // 大运分组折叠（默认展开）
    expect(src).toContain('dayunGroups');
    expect(src).toContain('collapsedDayuns');
    // 七系统迷你评分条
    expect(src).toContain('systemAverages');
    // 全量曲线
    expect(src).toContain('ScoreLineChart');
    // 新表头列
    expect(src).toContain('各系统论据');
    expect(src).toContain('流年干支');
    expect(src).toContain('关键事件/趋势');
    // 旧列已移除
    expect(src).not.toContain('ky.shishen');
    expect(src).not.toContain('ky.advice');
  });
});
