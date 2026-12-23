/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字流月事件引擎（P0 核心）
 *
 * 输入：出生年干支、日主用神、大运干支、流年干支
 * 输出：12 个月逐月事件窗口（EventWindow 数组）
 *
 * 流程：
 *   1. 五虎遁月 → 12 月干支
 *   2. 每月构建 BaziEventContext
 *   3. 评估所有事件规则 → 命中列表
 *   4. 映射为 EventWindow 统一契约
 *
 * 参考：《渊海子平·五虎遁月》《三命通会·流月引动》
 * 概率口径遵循"诚实化红线"：输出"可能/概率/条件触发"。
 */

import type { BaziChart } from './bazi_engine.ts';
import type { BaziEventContext, BaziEventRule, BaziEventMatch, YongShenAnalysis } from './event_rule_common.ts';
import {
  getMonthGanZhi, getShiShen, evaluateRules, isLiuhe,
} from './event_rule_common.ts';
import { alignDirectionSign } from '../common/event_engine_shared.ts';
import { calculateBaziDayWindows } from './bazi_daily_window.ts'; // B1102 月窗日层接线
import { MARRIAGE_EVENT_RULES } from './event_rules_marriage.ts';
import { KINSHIP_EVENT_RULES } from './event_rules_kinship.ts';
import { calculateBaziScoring } from './bazi_scoring.ts';
import { buildYearCompositeCached, computeWuxingStrength } from './bazi_year_composite.ts';
import { CAREER_WEALTH_EVENT_RULES } from './event_rules_career_wealth.ts';
import { HEALTH_RISK_EVENT_RULES } from './event_rules_health_risk.ts';
import { STUDY_MIGRATION_EVENT_RULES } from './event_rules_study_migration.ts';
import type { EventWindow, EventSystemDetail } from '../types.ts';
import { TIANGAN, BRANCHES } from '../constants.ts';

// ═══════════════════════════════════════════════════════
// 类型
// ═══════════════════════════════════════════════════════

export interface BaziMonthlyEventInput {
  /** 八字排盘 */
  chart: BaziChart;
  /** 出生年份 */
  birthYear: number;
  /** 目标流年 */
  year: number;
  /** 当前大运干支（可选，如 '' 则不评估大运相关规则） */
  dayunGanZhi?: string;
  /** 用神分析（可选） */
  yongshen?: YongShenAnalysis | null;
  /** 性别 */
  sex: 'male' | 'female';
}

export interface BaziMonthlyEvent {
  month: number;
  monthGanZhi: string;
  monthGan: string;
  monthZhi: string;
  events: BaziEventMatch[];
  score: number;  // 0-100 月度综合评分
}

export interface BaziYearlyEventResult {
  year: number;
  months: BaziMonthlyEvent[];
  /** 全年聚合事件窗口（按事件类型合并多个月份） */
  yearlyWindows: EventWindow[];
  /** 各体系证据详情 */
  systemDetails: EventSystemDetail[];
}

// ═══════════════════════════════════════════════════════
// 全部事件规则聚合
// ═══════════════════════════════════════════════════════

const ALL_BAZI_EVENT_RULES: BaziEventRule[] = [
  ...MARRIAGE_EVENT_RULES,
  ...KINSHIP_EVENT_RULES,
  ...CAREER_WEALTH_EVENT_RULES,
  ...HEALTH_RISK_EVENT_RULES,
  ...STUDY_MIGRATION_EVENT_RULES,
];

// ═══════════════════════════════════════════════════════
// 主入口
// ═══════════════════════════════════════════════════════

/**
 * 对指定年份逐月计算八字事件窗口。
 * 返回 12 个月的事件列表 + 全年聚合 EventWindow 数组。
 */
export function analyzeBaziMonthlyEvents(
  input: BaziMonthlyEventInput,
): BaziYearlyEventResult {
  const { chart, birthYear, year, dayunGanZhi, yongshen, sex } = input;
  const age = year - birthYear;

  // 流年干支
  const yearGanIdx = ((year - 4) % 10 + 10) % 10;
  const yearZhiIdx = ((year - 4) % 12 + 12) % 12;
  const yearGan = TIANGAN[yearGanIdx];
  const yearZhi = BRANCHES[yearZhiIdx];
  const yearGanZhi = yearGan + yearZhi;

  // 日主
  const dayGan = chart.day.gan;
  const dayZhi = chart.day.zhi;

  // 大运干支
  const dayunGan = dayunGanZhi ? dayunGanZhi[0] : undefined;
  const dayunZhi = dayunGanZhi ? dayunGanZhi[1] : undefined;

  // 命格×大运×流年三层复合（B63 补全：事件链接入格局传导）
  let yearComposite: ReturnType<typeof buildYearCompositeCached> = null;
  try {
    const scoring = calculateBaziScoring(chart);
    yearComposite = buildYearCompositeCached(chart, scoring, year);
  } catch {
    yearComposite = null; // 格局计算异常时降级（事件规则无复合仍可跑）
  }

  // 十二个月事件
  const months: BaziMonthlyEvent[] = [];
  // 全年事件窗口（去重后）
  const yearlyEventMap = new Map<string, { eventType: string; match: BaziEventMatch; months: number[] }>();

  // B188：本命五行力量（每次调用算一次，供规则落古籍本命格局门）；失败降级 undefined（规则内回退）
  let wuxingStrength: Record<string, number> | undefined;
  try {
    wuxingStrength = computeWuxingStrength(chart, calculateBaziScoring(chart));
  } catch {
    wuxingStrength = undefined;
  }

  for (let m = 1; m <= 12; m++) {
    const monthGanZhi = getMonthGanZhi(yearGan, m);
    const monthGan = monthGanZhi[0];
    const monthZhi = monthGanZhi[1];

    // 构建上下文
    const ctx: BaziEventContext = {
      chart,
      birthYear,
      age,
      year,
      yearGan,
      yearZhi,
      yearGanZhi,
      dayGan,
      dayZhi,
      sex,
      yongshen,
      wuxingStrength,
      dayunGanZhi,
      dayunGan,
      dayunZhi,
      yearComposite,
      month: m,
      monthGanZhi,
      monthGan,
      monthZhi,
    };

    // 评估所有规则
    const existingEvents = new Set<string>();
    const matches = evaluateRules(ALL_BAZI_EVENT_RULES, ctx, existingEvents);

    // 月度评分（基于事件数量和概率加权）
    let score = 55; // 基准
    for (const match of matches) {
      score += match.probability > 0.6 ? 6 : match.probability > 0.4 ? 3 : 1;
    }
    score = Math.max(0, Math.min(100, Math.round(score)));

    months.push({
      month: m,
      monthGanZhi,
      monthGan,
      monthZhi,
      events: matches,
      score,
    });

    // 聚合到全年
    for (const match of matches) {
      const key = match.rule.eventType + ':' + match.rule.id;
      if (yearlyEventMap.has(key)) {
        yearlyEventMap.get(key)!.months.push(m);
      } else {
        yearlyEventMap.set(key, { eventType: match.rule.eventType, match, months: [m] });
      }
    }
  }

  // 转换为 EventWindow 数组
  const yearlyWindows: EventWindow[] = [];
  const systemDetails: EventSystemDetail[] = [];

  for (const [, entry] of yearlyEventMap) {
    const { match, months: hitMonths } = entry;
    // B1187 应期月收敛：流年依赖但月度无区分度的年判据规则（如 kinship_08/09 只看流年
    // 干支，12 个月全真）逐月投射时窗首月恒为 M1，跨年同月同型键重复（B1143 锁失败根因）。
    // 收敛到「流月合动应期月」（合为应期——《三命通会》论应期），窗月携带流年区分信号。
    const yearCtx = { chart, birthYear, age, year, yearGan, yearZhi, yearGanZhi, dayGan, dayZhi, sex, yongshen, dayunGanZhi, dayunGan, dayunZhi } as BaziEventContext;
    const monthInvariant = isMonthInvariantMatch(match.rule, { ...yearCtx, yearComposite, wuxingStrength });
    const yearInvariant = isYearInvariantMatch(match.rule, { ...yearCtx, yearComposite, wuxingStrength });
    const bestMonth = (monthInvariant && !yearInvariant) ? getResonanceMonth(yearGan, yearZhi) : hitMonths[0];
    const monthCtx = months.find(m => m.month === bestMonth);
    const ctx = monthCtx ? {
      chart, birthYear, age, year, yearGan, yearZhi, yearGanZhi,
      dayGan, dayZhi, sex, yongshen,
      dayunGanZhi, dayunGan, dayunZhi,
      month: bestMonth,
      monthGanZhi: monthCtx.monthGanZhi,
      monthGan: monthCtx.monthGan,
      monthZhi: monthCtx.monthZhi,
    } as BaziEventContext : null;

    const evidence = ctx ? match.rule.getEvidence(ctx) : match.evidence;
    // B1102 日层接线：流日敏感窗（古法流日干支冲合伏吟应期；月窗 ±3 中心锚）
    let dayCenter: number | null = null;
    if (ctx) {
      const dw = calculateBaziDayWindows(ctx);
      if (dw.dayWindows.length > 0) {
        const top = dw.dayWindows[0];
        dayCenter = Math.round((top.startDay + top.endDay) / 2);
        const dayBasis = top.basis[0] ?? '';
        if (dayBasis) evidence.push(`〔流日应期窗〕${dayBasis}`);
      }
    }

    // 婚恋窗口分级（B82a「通道年 vs 应期年」）：有 tier 标注的规则
    // 在证据首行加分级语义，UI 展开/徽标两级展示均可见
    const isMarriage = match.rule.eventType === 'MARRIAGE_FORMATION' || match.rule.eventType === 'MARRIAGE_CONFLICT';
    if (isMarriage && match.tier) {
      const levelText = match.tier === 'key'
        ? '窗口分级：应期年——多重引动聚齐，组合触发高峰'
        : '窗口分级：通道年——婚恋通道活跃，应期未至';
      evidence.unshift(levelText);
    }

    // 构造 EventSystemDetail
    // B535：融合出口方向符号校正（见 event_engine_shared.alignDirectionSign）——
    // 八字规则 base 跨 0.5 中线，仅校正方向符号，强度 |p−0.5| 与同向排序不变；
    // confidence 仍由原始概率映射（置信 ≠ 方向），月度评分（L171）仍用原值
    const outProb = alignDirectionSign(match.rule.eventType, match.probability);
    const detail: EventSystemDetail = {
      system: 'bazi',
      probability: outProb,
      confidence: match.probability * 0.85 + 0.1, // 置信度≈概率映射
      basis: evidence,
      ruleIds: [match.rule.id],
      detail: match.rule.description,
    };
    // B192 大运带本底标注（非破坏，对齐 B187 先例）：结构性不变性探针——
    // 变换流年干支判据结果不变者即纯大运/本命层规则（大运期内每年恒成窗，
    // 年层不携带事件年区分信号）。不改概率/档位/不过滤（行为过滤待命例库标定）
    if (ctx && isYearInvariantMatch(match.rule, { ...ctx, yearComposite, wuxingStrength })) {
      detail.dayunBandBackground = true;
      detail.detail += '；⚠B192 大运带本底标注：本规则判据不随流年干支变化（纯大运/本命层，变换流年干支判据结果不变），该大运期内每年成窗，年层不携带事件年区分信号，年层有效性待命例库标定';
    } else if (ctx && monthInvariant && !yearInvariant) {
      detail.detail += `；⚠B1187 应期月收敛标注：本规则判据为年层判据（不随流月变化，12 流月恒真），窗月按「合为应期」收敛至流月合动月（流月支与流年支同位/六合），窗月携带流年区分信号`;
    }
    systemDetails.push(detail);

    // 构造 EventWindow
    const window: EventWindow = {
      eventType: match.rule.eventType as any,
      year,
      month: bestMonth,
      // B1102：日层接线——取该月首敏感日窗中心为应期日锚（±dayWindow 区间）
      monthDay: dayCenter ?? undefined,
      dayWindow: dayCenter != null ? 3 : undefined,
      probability: outProb,
      confidence: match.probability * 0.85 + 0.1,
      age,
      condition: match.rule.description,
      evidence,
      sourceSystems: ['bazi'],
      systemDetails: [detail],
      tier: match.tier,
    };
    yearlyWindows.push(window);
  }

  // 按概率降序
  yearlyWindows.sort((a, b) => b.probability - a.probability);

  return {
    year,
    months,
    yearlyWindows,
    systemDetails,
  };
}

/**
 * 便捷接口：单年全量事件窗口（供 processor.ts / event_fusion.ts 调用）
 */
export function getBaziEventWindows(
  chart: BaziChart,
  birthYear: number,
  year: number,
  dayunGanZhi?: string,
  yongshen?: YongShenAnalysis | null,
  sex?: 'male' | 'female',
): EventWindow[] {
  const result = analyzeBaziMonthlyEvents({
    chart,
    birthYear,
    year,
    dayunGanZhi,
    yongshen,
    sex: sex ?? 'male',
  });
  return result.yearlyWindows;
}

/**
 * 多年度事件窗口（批量接口）
 */
export function getBaziMultiYearEventWindows(
  chart: BaziChart,
  birthYear: number,
  years: number[],
  dayunGanZhi?: string,
  yongshen?: YongShenAnalysis | null,
  sex?: 'male' | 'female',
): EventWindow[] {
  const allWindows: EventWindow[] = [];
  for (const year of years) {
    const windows = getBaziEventWindows(chart, birthYear, year, dayunGanZhi, yongshen, sex);
    allWindows.push(...windows);
  }
  return allWindows;
}

/**
 * B192 结构性不变性探针：变换流年干支（保持大运/原局/月令不变）重跑规则 check，
 * 全部变体仍为 true → 判据为纯大运/本命层（如 career_10/11 只看 dayunGejuLayer，
 * 大运期内每年恒成窗，年层不携带事件年区分信号）。任一变体失败/异常 → false。
 */
function isYearInvariantMatch(rule: BaziEventRule, ctx: BaziEventContext): boolean {
  const stems = ['甲', '丙', '戊', '庚', '壬'];
  const branches = ['子', '辰', '午', '申', '戌'];
  for (let i = 0; i < stems.length; i++) {
    const variant: BaziEventContext = {
      ...ctx,
      yearGan: stems[i],
      yearZhi: branches[i],
      yearGanZhi: stems[i] + branches[i],
    };
    try {
      if (rule.check(variant) !== true) return false;
    } catch {
      return false;
    }
  }
  return true;
}

/** B1187：月度无区分度探针——流年依赖但 check 结果对全部 12 个流月相同（年判据规则逐月
 *  全真投射，窗首月恒为 M1，跨年同月同型键重复，B1143 锁失败根因）。
 *  与 B192 isYearInvariantMatch 同构，互补覆盖「流年依赖×月度恒真」象限。 */
function isMonthInvariantMatch(rule: BaziEventRule, ctx: BaziEventContext): boolean {
  for (let m = 1; m <= 12; m++) {
    const [mg, mz] = getMonthGanZhi(ctx.yearGan, m);
    const variant: BaziEventContext = { ...ctx, month: m, monthGanZhi: mg + mz, monthGan: mg, monthZhi: mz };
    try {
      if (rule.check(variant) !== true) return false;
    } catch {
      return false;
    }
  }
  return true;
}

/** B1187：应期引动月——古籍应期论「合为应期」（《三命通会》论应期以合动为应）：
 *  取首个流月支与流年支同位/六合的月。不同流年支锚定到不同月，
 *  使年判据规则在月层的窗月携带流年区分信号（b1143 不变量）。 */
function getResonanceMonth(yearGan: string, yearZhi: string): number {
  for (let m = 1; m <= 12; m++) {
    const [, mz] = getMonthGanZhi(yearGan, m);
    if (mz === yearZhi || isLiuhe(mz, yearZhi)) return m;
  }
  return 1; // 理论不可达（同位月必存在），兜底 M1
}
