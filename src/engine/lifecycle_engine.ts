/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 百年大运流年批算引擎 + 多系统交叉验证
 *
 * 对出生年到出生年+N（默认100）逐年计算：
 *   1. 八字大运 + 流年干支 + 评分 + 喜忌判断
 *   2. 紫微大限 + 流年宫位 + 评分
 *   3. 皇极值年卦 + 卦气分
 *   4. 铁板条文匹配
 *   5. 邵子条文匹配
 *   6. 交叉验证（多系统一致性评估）
 */

import { TIANGAN, BRANCHES, SANXING_GROUPS, ZIXING_BRANCHES } from "./constants.ts"; // B742 三刑单源收口
import type { FullXMSYReport, BaziChart, BaziScoring, BirthData } from "./types.ts";
import type { ZiweiChart } from "./ziwei/ziwei_engine.ts";
import type { HuangjiResult } from "./huangji/huangji_engine.ts";
import type { TiebanResult } from "./tieban/tieban_engine.ts";
import type { ShaoziResult } from "./shaozi/shaozi_engine.ts";
import { get60Ganzhi, ZHI_CANG_GAN, getTenGod, getTwelveChangsheng } from "./bazi/bazi_engine.ts";
import { splitDayunHalves, type DayunHalf } from "./bazi/bazi_dayun_split.ts";
import { FIVE_ELEMENTS } from "./bazi/ganzhi.ts";
import { calculatePalaceScoreBreakdown } from "./ziwei/ziwei_scoring.ts";
import { getDaxianIndexByAge, calcLiunianMingGong, calcLiuyueMingGong } from "./ziwei/ziwei_transit.ts";
import { getWorldFortuneForYear } from "./huangji/huangji_cycles.ts";
import { calculateMonthlyHexagrams, type MonthlyHexagram } from "./huangji/huangji_monthly.ts";
import { getClausesByDomain } from "./tieban/tieban_engine.ts";
import { getTiebanClauseMap } from "./tieban/tieban_clause_index.ts";
import type { TiebanClause } from "./tieban/tieban_clause_index.ts";
import { getShaoziYearly } from "./shaozi/shaozi_engine.ts";
import { detectPatternTransitions, type PatternTransition } from "./pattern_transition.ts";
import { analyzeTaisui, type TaisuiResult } from "./bazi/bazi_taisui.ts";
import { analyzeLiuyue, type LiuyueAnalysis } from "./bazi/bazi_liuyue.ts";
import { findRelevantPassages } from "./bazi/bazi_source_passages.ts";
import { perfStart, perfEnd } from "./utils/perf_logger.ts";

// ═══════════════════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════════════════

export interface YearlyCrossValidation {
  systemAgreement: number;
  consensusDirection: "positive" | "negative" | "neutral";
  conflicts: string[];
}

// ── 新增类型：十神组合 / 流年神煞 / 动态用神 / 大运交接 / 详细事件 ──

export interface ShishenCombination {
  name: string;
  liunianShishen: string;
  natalShishen: string;
  effect: string;
  domain: string;
  score: number; // -10 to +10
}

export interface LiunianShensha {
  name: string;
  type: 'auspicious' | 'inauspicious' | 'neutral';
  description: string;
  scoreEffect: number;
}

export interface DynamicYongshen {
  originalYongshen: string[];
  dayunYongshen: string;
  changed: boolean;
  reason: string;
}

export interface DayunTransition {
  fromDayun: string;
  toDayun: string;
  transitionYear: number;
  stabilityScore: number;
  advice: string;
}

export interface DetailedEvent {
  year: number;
  title: string;
  domain: string;
  probability: number;
  basis: string[];
}

// ── 精确条文匹配类型 ──

export interface PreciseClauseMatch {
  system: 'tieban' | 'shaozi';
  clauseId: number | null;    // null表示无精确匹配
  clause: string | null;
  matchMethod: 'exact' | 'none'; // 精确匹配或无匹配
  domain: string;             // 条文领域
  content: string;            // 条文内容摘要
}

// ── 紫微流月叠加 ──

export interface MonthlyZiwei {
  month: number;           // 1-12
  palaceName: string;      // 流月命宫所在宫位
  mainStars: string[];     // 该宫主星
  score: number;           // 流月评分 0-100
  huaEffect: string;       // 流月四化影响
  summary: string;         // 月度一句话
}

// ── 交叉验证语义化 ──

export interface DomainValidation {
  domain: string;
  baziSignal: 'positive' | 'negative' | 'neutral';
  ziweiSignal: 'positive' | 'negative' | 'neutral';
  huangjiSignal: 'positive' | 'negative' | 'neutral';
  tiebanSignal?: string;         // 铁板条文领域关键词
  shaoziSignal?: string;         // 邵子条文领域关键词
  agreement: 'strong' | 'moderate' | 'weak' | 'conflict';
  consensus: string;             // 共识描述
}

export interface SemanticConflict {
  domain: string;
  description: string;
  systems: string[];
}

export interface SemanticCrossValidation {
  domains: {
    wealth: DomainValidation;     // 财运
    career: DomainValidation;     // 事业
    marriage: DomainValidation;   // 婚姻
    health: DomainValidation;     // 健康
  };
  overallAgreement: number;      // 0-1
  conflicts: SemanticConflict[];
}

// ── 事件预测概率化 ──

export interface PredictedEvent {
  type: string;              // 事件类型
  domain: string;            // 领域
  probability: number;       // 概率 0-1
  severity: 'high' | 'medium' | 'low';
  timingWindow: string;      // 时间窗口（如"农历三月至五月"）
  evidence: string[];        // 命理依据
  systemSources: string[];   // 来源系统
}

// ── 增强八字流年：完整十神+神煞+刑冲合害 ──

export interface EnhancedBaziLiunian {
  /** 流年天干与原局四柱天干的完整关系（十神+合/克/生） */
  tianganRelations: {
    withYearGan: string;
    withMonthGan: string;
    withDayGan: string;
    withHourGan: string;
  };
  /** 流年地支与原局四柱地支的完整关系（六合/六冲/刑/害/破） */
  dizhiRelations: {
    withYearZhi: string;
    withMonthZhi: string;
    withDayZhi: string;
    withHourZhi: string;
  };
  /** 完整十神列表（流年天干十神 + 流年地支藏干十神） */
  allShishen: string[];
  /** 刑冲合害完整列表 */
  xingchongHehai: {
    type: '合' | '冲' | '刑' | '害' | '破';
    elements: string[];
    effect: string;
    score: number;
  }[];
  /** 综合事件预测（带领域标签） */
  predictedEvents: {
    domain: string;
    event: string;
    probability: number;
    evidence: string;
  }[];
}

// ── 增强 YearlyAnalysis ──
export interface YearlyAnalysis {
  age: number;
  year: number;
  baziDayun?: string;
  baziLiunian: string;
  baziScore: number;
  baziYongshenMatch: boolean;
  baziEvents: string[];
  ziweiDaxian?: string;
  ziweiLiunian: string;
  ziweiScore: number;
  ziweiEvents: string[];
  huangjiHexagram: string;
  huangjiScore: number;
  tiebanClauseId?: number;
  tiebanClause?: string;
  shaoziClauseId?: number;
  shaoziClause?: string;
  tiebanPrecise?: PreciseClauseMatch;
  shaoziPrecise?: PreciseClauseMatch;
  patternTransition?: PatternTransition;
  crossValidation: YearlyCrossValidation;
  overallScore: number;
  overallTrend: "rising" | "stable" | "declining";
  summary: string;
  shishenCombinations: ShishenCombination[];
  liunianShensha: LiunianShensha[];
  dynamicYongshen: DynamicYongshen;
  dayunTransition?: DayunTransition;
  detailedEvents: DetailedEvent[];
  monthlyZiwei?: MonthlyZiwei[];             // 12个月的紫微流月
  monthlyHuangji?: MonthlyHexagram[];          // 12个月的皇极值月卦
  semanticCrossValidation?: SemanticCrossValidation; // 语义化交叉验证
  predictedEvents?: PredictedEvent[];         // 概率化事件预测
  enhancedBazi?: EnhancedBaziLiunian;         // 增强八字流年（完整十神+刑冲合害）
  taisuiResult?: TaisuiResult;                // 太岁规则分析（三命通会）
  liuyue?: LiuyueAnalysis[];                  // 八字流月分析（12个月）
  qizhengScore?: number;                      // 七政四余年度评分
  qizhengNotes?: string;                      // 七政四余年度解读
  baziPassages?: string[];                    // 八字古籍原文断语
  ziweiPassages?: string[];                   // 紫微古籍原文断语
  monthlyScores?: number[];                   // 12个月综合评分(0-100)
  tiebanScore?: number;                       // 铁板年度评分
  shaoziScore?: number;                       // 邵子年度评分
  dadingScore?: number;                       // 大定数年度评分（等级映射）
  dadingLevel?: string;                       // 大定数年度等级（吉/小吉/平/小凶/凶）
}

export interface DayunCrossValidation {
  baziDayun: string;
  ziweiDaxian: string;
  huangjiCycle: string;
  agreement: number;
  conflicts: string[];
  /** 铁板大运段条文（中点年精确匹配） */
  tiebanClause?: string;
  /** 邵子大运段条文（中点年精确匹配） */
  shaoziClause?: string;
  /** 大定数大运段等级（中点年） */
  dadingLevel?: string;
  /** 七政四余大运段行限解读（中点年） */
  qizhengTransit?: string;
}

export interface DayunAnalysis {
  dayunName: string;
  startAge: number;
  endAge: number;
  years: YearlyAnalysis[];
  /** 上运/下运细分（天干前5年 / 地支后5年，各含主管十神与神煞） */
  halves: DayunHalf[];
  dayunScore: number;
  dayunSummary: string;
  crossValidation: DayunCrossValidation;
  patternTransitions?: PatternTransition[];
}

export interface LifecycleReport {
  totalYears: number;
  dayunAnalyses: DayunAnalysis[];
  yearlyAnalyses: YearlyAnalysis[];
  peakYears: YearlyAnalysis[];
  troughYears: YearlyAnalysis[];
  turningPoints: YearlyAnalysis[];
}

// BirthData imported from types.ts

// ═══════════════════════════════════════════════════════
// 常量
// ═══════════════════════════════════════════════════════

const ELEMENT_GEN: Record<string, string> = {
  "木": "火", "火": "土", "土": "金", "金": "水", "水": "木",
};
const ELEMENT_KE: Record<string, string> = {
  "木": "土", "土": "水", "水": "火", "火": "金", "金": "木",
};

// ═══════════════════════════════════════════════════════
// 八字流年计算
// ═══════════════════════════════════════════════════════

function getYearGanzhi(year: number): string {
  const idx = ((year - 4) % 60 + 60) % 60;
  return get60Ganzhi(idx);
}

function findCurrentDayun(
  baziChart: BaziChart,
  age: number,
): { ganzhi: string; startAge: number } | null {
  const lucks = baziChart.majorLucks;
  if (!lucks || lucks.length === 0) return null;
  for (let i = lucks.length - 1; i >= 0; i--) {
    if (age >= lucks[i].age) {
      return { ganzhi: lucks[i].ganzhi, startAge: lucks[i].age };
    }
  }
  return null;
}

/**
 * 计算八字流年评分（0-100）
 * 基于大运基础分 + 流年干支喜忌修正
 */
function calcBaziYearlyScore(
  baziChart: BaziChart,
  baziScoring: BaziScoring | undefined,
  year: number,
  age: number,
): { score: number; yongshenMatch: boolean; events: string[] } {
  const dayGan = baziChart.day.gan;
  const dayElement = FIVE_ELEMENTS[dayGan] || "木";

  // 喜用神
  const xiElements = baziScoring?.xiElements || [];
  const jiElements = baziScoring?.jiElements || [];

  // 大运基础分
  const dayun = findCurrentDayun(baziChart, age);
  let baseScore = 50;
  if (dayun && baziScoring?.dayunScores) {
    const ds = baziScoring.dayunScores.find(
      (d) => age >= d.startAge && age <= d.endAge,
    );
    if (ds) baseScore = ds.score;
  }

  // 流年干支
  const yearGZ = getYearGanzhi(year);
  const yearGan = yearGZ[0];
  const yearZhi = yearGZ[1];
  const yearGanEl = FIVE_ELEMENTS[yearGan] || "木";
  const yearZhiEl = FIVE_ELEMENTS[yearZhi] || "木";

  let fluctuation = 0;
  let yongshenMatch = false;

  if (xiElements.includes(yearGanEl)) { fluctuation += 8; yongshenMatch = true; }
  if (xiElements.includes(yearZhiEl)) { fluctuation += 8; yongshenMatch = true; }
  if (jiElements.includes(yearGanEl)) fluctuation -= 8;
  if (jiElements.includes(yearZhiEl)) fluctuation -= 8;

  // 流年地支与日支关系
  const dayZhi = baziChart.day.zhi;
  if (yearZhi === dayZhi) fluctuation -= 5; // 伏吟
  const clashMap: Record<string, string> = {
    "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥",
    "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳",
  };
  if (clashMap[yearZhi] === dayZhi) fluctuation -= 8;

  // 十二长生状态
  const changsheng = getTwelveChangsheng(dayGan, yearZhi);
  const csBonus: Record<string, number> = {
    "长生": 6, "冠带": 5, "临官": 8, "帝旺": 10,
    "衰": -3, "病": -5, "死": -8, "墓": -4, "绝": -10,
  };
  fluctuation += csBonus[changsheng] || 0;

  const score = Math.max(0, Math.min(100, Math.round(baseScore + fluctuation)));

  // 推断事件
  const events: string[] = [];
  const tenGod = getTenGod(dayGan, yearGan);
  if (tenGod === "正财" || tenGod === "偏财") events.push("财运波动");
  if (tenGod === "正官" || tenGod === "七杀") events.push("事业变动");
  if (tenGod === "食神" || tenGod === "伤官") events.push("才艺/子息");
  if (tenGod === "正印" || tenGod === "偏印") events.push("学业/贵人");
  if (clashMap[yearZhi] === dayZhi) events.push("日支逢冲·婚姻/身体变动");
  if (changsheng === "墓" || changsheng === "绝") events.push("运势低迷·宜守");
  if (changsheng === "帝旺" || changsheng === "临官") events.push("运势高峰·宜进取");

  return { score, yongshenMatch, events };
}

// ═══════════════════════════════════════════════════════
// 增强八字流年：完整十神+神煞+刑冲合害计算
// ═══════════════════════════════════════════════════════

const LIUHE: [string, string, string][] = [
  ["子", "丑", "土"], ["寅", "亥", "木"], ["卯", "戌", "火"],
  ["辰", "酉", "金"], ["巳", "申", "水"], ["午", "未", "火"],
];
const LIUCHONG: [string, string][] = [
  ["子", "午"], ["丑", "未"], ["寅", "申"], ["卯", "酉"], ["辰", "戌"], ["巳", "亥"],
];
// B742：SANXING 收敛 constants.ts 单源（组级 [a,b,c,名]）
const SANXING = SANXING_GROUPS as unknown as [string, string, string, string][];
// B742：ZIXING 收敛 constants.ts 单源（自刑四支派生）
const ZIXING: [string, string][] = ZIXING_BRANCHES.map(z => [z, z] as [string, string]);const LIUHAI: [string, string][] = [
  ["子", "未"], ["丑", "午"], ["寅", "巳"], ["卯", "辰"], ["申", "亥"], ["酉", "戌"],
];
const LIUPO: [string, string][] = [
  ["子", "酉"], ["丑", "辰"], ["寅", "亥"], ["卯", "午"], ["巳", "申"], ["未", "戌"],
];

const TIANGAN_WUXING: Record<string, string> = {
  "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土",
  "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水",
};

function tianganRelation(target: string, other: string): string {
  const shishen = getTenGod(target, other);
  // B3865：两侧各自兜底后再比相等 ⇒ 都缺失会被判「比和」；先判解析成功
  const el1Raw = TIANGAN_WUXING[target];
  const el2Raw = TIANGAN_WUXING[other];
  const el1 = el1Raw ?? "木";
  const el2 = el2Raw ?? "木";
  let wuxingRel = "";
  // B3865：缺数据 ⇒ 关系写「无法判定」（旧实现两侧兜底成「木」⇒ 落「比和」）
  if (!el1Raw || !el2Raw) wuxingRel = "无法判定";
  else if (ELEMENT_GEN[el1] === el2) wuxingRel = "我生";
  else if (ELEMENT_GEN[el2] === el1) wuxingRel = "生我";
  else if (ELEMENT_KE[el1] === el2) wuxingRel = "我克";
  else if (ELEMENT_KE[el2] === el1) wuxingRel = "克我";
  else if (el1 === el2) wuxingRel = "比和";
  // 天干五合检测
  const hePairs: [string, string, string][] = [
    ["甲", "己", "土"], ["乙", "庚", "金"], ["丙", "辛", "水"],
    ["丁", "壬", "木"], ["戊", "癸", "火"],
  ];
  const heInfo = hePairs.find(([a, b]) => (a === target && b === other) || (b === target && a === other));
  const heSuffix = heInfo ? `·天干合化${heInfo[2]}` : "";
  return `${shishen}(${wuxingRel})${heSuffix}`;
}

function dizhiRelation(liunianZhi: string, natalZhi: string): string {
  const parts: string[] = [];
  if (liunianZhi === natalZhi) parts.push("伏吟");
  for (const [a, b, el] of LIUHE) {
    if ((a === liunianZhi && b === natalZhi) || (b === liunianZhi && a === natalZhi)) {
      parts.push(`六合化${el}`);
    }
  }
  for (const [a, b] of LIUCHONG) {
    if ((a === liunianZhi && b === natalZhi) || (b === liunianZhi && a === natalZhi)) {
      parts.push("六冲");
    }
  }
  for (const [a, b] of LIUHAI) {
    if ((a === liunianZhi && b === natalZhi) || (b === liunianZhi && a === natalZhi)) {
      parts.push("六害");
    }
  }
  for (const [a, b] of LIUPO) {
    if ((a === liunianZhi && b === natalZhi) || (b === liunianZhi && a === natalZhi)) {
      parts.push("六破");
    }
  }
  // 自刑
  for (const [a, b] of ZIXING) {
    if (a === liunianZhi && b === natalZhi) parts.push("自刑");
  }
  return parts.length > 0 ? parts.join("·") : "无特殊关系";
}

function collectXingchongHehai(
  liunianZhi: string,
  pillars: BaziChart,
): EnhancedBaziLiunian["xingchongHehai"] {
  const result: EnhancedBaziLiunian["xingchongHehai"] = [];
  const pillarZhis: { zhi: string; label: string }[] = [
    { zhi: pillars.year.zhi, label: "年支" },
    { zhi: pillars.month.zhi, label: "月支" },
    { zhi: pillars.day.zhi, label: "日支" },
    { zhi: pillars.hour.zhi, label: "时支" },
  ];
  for (const p of pillarZhis) {
    // 六合
    for (const [a, b, el] of LIUHE) {
      if ((a === liunianZhi && b === p.zhi) || (b === liunianZhi && a === p.zhi)) {
        result.push({ type: "合", elements: [liunianZhi, p.zhi], effect: `流年${liunianZhi}与${p.label}${p.zhi}六合化${el}`, score: 6 });
      }
    }
    // 六冲
    for (const [a, b] of LIUCHONG) {
      if ((a === liunianZhi && b === p.zhi) || (b === liunianZhi && a === p.zhi)) {
        result.push({ type: "冲", elements: [liunianZhi, p.zhi], effect: `流年${liunianZhi}冲${p.label}${p.zhi}，主变动不安`, score: -7 });
      }
    }
    // 六害
    for (const [a, b] of LIUHAI) {
      if ((a === liunianZhi && b === p.zhi) || (b === liunianZhi && a === p.zhi)) {
        result.push({ type: "害", elements: [liunianZhi, p.zhi], effect: `流年${liunianZhi}害${p.label}${p.zhi}，主暗中损害`, score: -4 });
      }
    }
    // 六破
    for (const [a, b] of LIUPO) {
      if ((a === liunianZhi && b === p.zhi) || (b === liunianZhi && a === p.zhi)) {
        result.push({ type: "破", elements: [liunianZhi, p.zhi], effect: `流年${liunianZhi}破${p.label}${p.zhi}，主破耗损`, score: -3 });
      }
    }
    // 自刑
    for (const [a] of ZIXING) {
      if (a === liunianZhi && a === p.zhi) {
        result.push({ type: "刑", elements: [liunianZhi, p.zhi], effect: `流年${liunianZhi}与${p.label}${p.zhi}自刑，主自我折磨`, score: -5 });
      }
    }
  }
  // 三刑检测（流年+原局三支构成三刑）
  for (const [a, b, _c, name] of SANXING) {
    const allZhis = [liunianZhi, ...pillarZhis.map(p => p.zhi)];
    const hasA = allZhis.includes(a);
    const hasB = allZhis.includes(b);
    const hasC = _c === a ? allZhis.filter(z => z === a).length >= 2 : allZhis.includes(_c);
    if (hasA && hasB && hasC && (allZhis.includes(liunianZhi))) {
      // 确保流年参与
      if (liunianZhi === a || liunianZhi === b || liunianZhi === _c) {
        result.push({ type: "刑", elements: [a, b, _c], effect: `三刑(${name})成局，主刑伤灾祸`, score: -8 });
      }
    }
  }
  return result;
}

function computeEnhancedBaziLiunian(
  baziChart: BaziChart,
  yearGan: string,
  yearZhi: string,
): EnhancedBaziLiunian {
  const dayGan = baziChart.day.gan;

  // 天干关系
  const tianganRelations = {
    withYearGan: tianganRelation(dayGan, yearGan) + ` [流年${yearGan} vs 年干${baziChart.year.gan}: ${tianganRelation(baziChart.year.gan, yearGan)}]`,
    withMonthGan: tianganRelation(baziChart.month.gan, yearGan),
    withDayGan: tianganRelation(dayGan, yearGan),
    withHourGan: tianganRelation(baziChart.hour.gan, yearGan),
  };

  // 地支关系
  const dizhiRelations = {
    withYearZhi: dizhiRelation(yearZhi, baziChart.year.zhi),
    withMonthZhi: dizhiRelation(yearZhi, baziChart.month.zhi),
    withDayZhi: dizhiRelation(yearZhi, baziChart.day.zhi),
    withHourZhi: dizhiRelation(yearZhi, baziChart.hour.zhi),
  };

  // 完整十神
  const allShishen: string[] = [];
  allShishen.push(getTenGod(dayGan, yearGan));
  const cangGans = ZHI_CANG_GAN[yearZhi] || [];
  for (const cg of cangGans) {
    allShishen.push(getTenGod(dayGan, cg));
  }

  // 刑冲合害
  const xch = collectXingchongHehai(yearZhi, baziChart);

  // 综合事件预测
  const predictedEvents: EnhancedBaziLiunian["predictedEvents"] = [];
  const dayGanShishen = getTenGod(dayGan, yearGan);
  const domainMap: Record<string, string> = {
    "正财": "财运", "偏财": "财运", "正官": "事业", "七杀": "事业",
    "食神": "才艺/子息", "伤官": "才艺/口舌", "正印": "学业/贵人", "偏印": "学术/孤独",
    "比肩": "人际/竞争", "劫财": "财运/人际",
  };
  predictedEvents.push({
    domain: domainMap[dayGanShishen] || "综合",
    event: `流年天干${yearGan}为${dayGanShishen}，主${domainMap[dayGanShishen] || "综合"}领域波动`,
    probability: 0.6,
    evidence: `流年天干十神${dayGanShishen}`,
  });
  // 地支藏干事件
  for (const cg of cangGans) {
    const ss = getTenGod(dayGan, cg);
    predictedEvents.push({
      domain: domainMap[ss] || "综合",
      event: `流年地支${yearZhi}藏${cg}(${ss})，暗含${domainMap[ss] || "综合"}信号`,
      probability: 0.4,
      evidence: `流年地支藏干十神${ss}`,
    });
  }
  // 刑冲合害事件
  for (const x of xch) {
    const prob = x.score < 0 ? Math.min(0.8, Math.abs(x.score) / 10) : Math.min(0.7, x.score / 10);
    predictedEvents.push({
      domain: x.type === "合" ? "人际/合作" : x.type === "冲" ? "变动" : "刑伤",
      event: x.effect,
      probability: prob,
      evidence: `${x.type}关系：${x.elements.join("·")}`,
    });
  }

  return { tianganRelations, dizhiRelations, allShishen, xingchongHehai: xch, predictedEvents };
}

// ═══════════════════════════════════════════════════════
// 十神组合分析 (30+种组合)
// ═══════════════════════════════════════════════════════

interface ShishenComboRule {
  a: string; b: string; name: string; effect: string; domain: string; score: number;
}

const SHISHEN_COMBO_RULES: ShishenComboRule[] = [
  { a: "食神", b: "七杀", name: "食神制杀", effect: "以才华制服压力与竞争对手", domain: "事业", score: 8 },
  { a: "伤官", b: "正官", name: "伤官见官", effect: "口舌是非、官讼或职场冲突", domain: "官非", score: -8 },
  { a: "偏财", b: "正印", name: "财星破印", effect: "因财损名或学业健康受扰", domain: "学业/健康", score: -6 },
  { a: "偏印", b: "食神", name: "枭神夺食", effect: "财源被截、投资失利", domain: "财运", score: -7 },
  { a: "七杀", b: "正印", name: "杀印相生", effect: "权力与学识相辅、升职进修", domain: "事业/学业", score: 9 },
  { a: "正官", b: "正印", name: "官印相生", effect: "仕途顺遂、贵人提携", domain: "事业", score: 8 },
  { a: "食神", b: "正财", name: "食神生财", effect: "以技艺才华获取稳定收入", domain: "财运", score: 7 },
  { a: "伤官", b: "偏财", name: "伤官生偏财", effect: "投机获利或意外之财", domain: "财运", score: 6 },
  { a: "比肩", b: "偏财", name: "比肩夺财", effect: "同行竞争致破财或合作纠纷", domain: "财运", score: -5 },
  { a: "劫财", b: "正财", name: "劫财夺正财", effect: "合伙破财、配偶财务争端", domain: "财运/婚姻", score: -7 },
  { a: "正印", b: "伤官", name: "印制伤官", effect: "贵人化解口舌、转危为安", domain: "人际", score: 5 },
  { a: "偏印", b: "七杀", name: "枭杀相生", effect: "偏门学术或技术权力精进", domain: "学业/技术", score: 4 },
  { a: "正财", b: "正官", name: "财官双美", effect: "财运事业双收、名利兼得", domain: "事业/财运", score: 9 },
  { a: "偏财", b: "七杀", name: "财滋杀", effect: "因财惹祸或金钱引发压力", domain: "财运/事业", score: -5 },
  { a: "食神", b: "偏印", name: "食神逢枭", effect: "表达受阻、计划被搅", domain: "人际/事业", score: -6 },
  { a: "伤官", b: "正印", name: "伤官配印", effect: "才华获权威认可、学术突破", domain: "学业/名声", score: 7 },
  { a: "七杀", b: "食神", name: "杀逢食制", effect: "原局压力被流年才华化解", domain: "事业", score: 7 },
  { a: "正官", b: "伤官", name: "官逢伤", effect: "原局地位受流年挑战动摇", domain: "事业", score: -7 },
  { a: "正印", b: "偏财", name: "印逢财", effect: "原局保障受流年财务冲击", domain: "健康/学业", score: -5 },
  { a: "食神", b: "食神", name: "食神重叠", effect: "口福才艺加倍、宜创作表达", domain: "才华/子息", score: 5 },
  { a: "伤官", b: "伤官", name: "伤官重叠", effect: "叛逆心加重、多口舌纷争", domain: "人际", score: -4 },
  { a: "七杀", b: "七杀", name: "七杀重叠", effect: "压力倍增、竞争激烈", domain: "事业/健康", score: -6 },
  { a: "正官", b: "正官", name: "正官重叠", effect: "官星太重、压力或重复考核", domain: "事业", score: -3 },
  { a: "偏印", b: "偏印", name: "枭神重叠", effect: "多疑焦虑、不利投资", domain: "心理/财运", score: -5 },
  { a: "正印", b: "正印", name: "正印重叠", effect: "印星太旺、思虑过度行动迟缓", domain: "学业/健康", score: 2 },
  { a: "偏财", b: "偏财", name: "偏财重叠", effect: "财缘广但易散、流动之财", domain: "财运", score: 4 },
  { a: "正财", b: "正财", name: "正财重叠", effect: "稳定进财但过于保守", domain: "财运", score: 4 },
  { a: "比肩", b: "比肩", name: "比肩重叠", effect: "同辈助力或竞争加剧", domain: "人际", score: 1 },
  { a: "劫财", b: "劫财", name: "劫财重叠", effect: "争夺激烈、破财风险高", domain: "财运/人际", score: -6 },
  { a: "食神", b: "正官", name: "食神合官", effect: "以才华获得正式职位认可", domain: "事业", score: 6 },
  { a: "伤官", b: "七杀", name: "伤官驾杀", effect: "以非常手段制服强敌", domain: "事业", score: 7 },
  { a: "偏财", b: "正官", name: "财旺生官", effect: "财力支撑事业地位提升", domain: "事业/财运", score: 7 },
];

/**
 * 分析流年天干十神与原局四柱十神的组合关系
 */
export function analyzeShishenCombinations(
  liunianGan: string,
  pillars: BaziChart,
): ShishenCombination[] {
  const dayGan = pillars.day.gan;
  const liunianShishen = getTenGod(dayGan, liunianGan);
  const result: ShishenCombination[] = [];
  const usedNames = new Set<string>();
  const pillarList: { key: string; gan: string }[] = [
    { key: "年柱", gan: pillars.year.gan },
    { key: "月柱", gan: pillars.month.gan },
    { key: "时柱", gan: pillars.hour.gan },
  ];
  // 流年天干十神 vs 原局天干十神
  for (const p of pillarList) {
    const natalSs = getTenGod(dayGan, p.gan);
    for (const r of SHISHEN_COMBO_RULES) {
      if (r.a === liunianShishen && r.b === natalSs && !usedNames.has(r.name)) {
        result.push({ name: r.name, liunianShishen, natalShishen: `${natalSs}(${p.key})`, effect: r.effect, domain: r.domain, score: r.score });
        usedNames.add(r.name);
      }
    }
  }
  // 反向：原局天干 vs 流年天干
  for (const p of pillarList) {
    const natalSs = getTenGod(dayGan, p.gan);
    for (const r of SHISHEN_COMBO_RULES) {
      if (r.b === liunianShishen && r.a === natalSs && !usedNames.has(r.name)) {
        result.push({ name: r.name, liunianShishen: `${natalSs}(${p.key})`, natalShishen: liunianShishen, effect: r.effect, domain: r.domain, score: r.score });
        usedNames.add(r.name);
      }
    }
  }
  // 地支藏干十神
  for (const p of pillarList) {
    const cangs = ZHI_CANG_GAN[pillars[p.key === "年柱" ? "year" : p.key === "月柱" ? "month" : "hour"].zhi] || [];
    for (const cg of cangs) {
      const cgSs = getTenGod(dayGan, cg);
      for (const r of SHISHEN_COMBO_RULES) {
        if (r.a === liunianShishen && r.b === cgSs && !usedNames.has(r.name)) {
          result.push({ name: r.name, liunianShishen, natalShishen: `${cgSs}(${p.key}藏)`, effect: r.effect, domain: r.domain, score: r.score });
          usedNames.add(r.name);
        }
      }
    }
  }
  // 特殊：官杀混杂
  const hasGuan = pillarList.some(p => getTenGod(dayGan, p.gan) === "正官") ||
    pillarList.flatMap(p => (ZHI_CANG_GAN[pillars[p.key === "年柱" ? "year" : p.key === "月柱" ? "month" : "hour"].zhi] || []).map(cg => getTenGod(dayGan, cg))).includes("正官");
  const hasSha = pillarList.some(p => getTenGod(dayGan, p.gan) === "七杀") ||
    pillarList.flatMap(p => (ZHI_CANG_GAN[pillars[p.key === "年柱" ? "year" : p.key === "月柱" ? "month" : "hour"].zhi] || []).map(cg => getTenGod(dayGan, cg))).includes("七杀");
  if ((liunianShishen === "正官" && hasSha) || (liunianShishen === "七杀" && hasGuan)) {
    if (!usedNames.has("官杀混杂")) {
      result.push({ name: "官杀混杂", liunianShishen, natalShishen: "原局官杀并见", effect: "事业压力交织、多变动", domain: "事业", score: -4 });
      usedNames.add("官杀混杂");
    }
  }
  // 特殊：食伤混杂
  if ((liunianShishen === "食神" && hasSha && hasGuan) || (liunianShishen === "伤官" && hasGuan)) {
    if (!usedNames.has("食伤混杂")) {
      result.push({ name: "食伤混杂", liunianShishen, natalShishen: "原局食伤并见", effect: "想法多但难聚焦", domain: "事业/创造", score: -2 });
      usedNames.add("食伤混杂");
    }
  }
  return result;
}

// ═══════════════════════════════════════════════════════
// 流年神煞计算 (12+种)
// ═══════════════════════════════════════════════════════

export function calcLiunianShensha(
  liunianZhi: string,
  pillars: BaziChart,
): LiunianShensha[] {
  const dayGan = pillars.day.gan;
  const yearZhi = pillars.year.zhi;
  const dayZhi = pillars.day.zhi;
  const result: LiunianShensha[] = [];
  const add = (n: string, t: LiunianShensha["type"], d: string, s: number) => result.push({ name: n, type: t, description: d, scoreEffect: s });

  // 1.太岁 2.岁破
  if (liunianZhi === yearZhi) add("太岁", "neutral", "流年与生年太岁相同，主变动", -2);
  const clashMap: Record<string, string> = { "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥", "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳" };
  if (clashMap[liunianZhi] === yearZhi) add("岁破", "inauspicious", "流年冲太岁，主变动不安", -5);

  // 3.驿马
  const getYima = (z: string) => { if (["申","子","辰"].includes(z)) return "寅"; if (["寅","午","戌"].includes(z)) return "申"; if (["巳","酉","丑"].includes(z)) return "亥"; if (["亥","卯","未"].includes(z)) return "巳"; return ""; };
  if (liunianZhi === getYima(yearZhi) || liunianZhi === getYima(dayZhi)) add("驿马", "neutral", "主迁移奔波或出行频繁", 0);

  // 4.桃花(咸池)
  const getTaohua = (z: string) => { if (["申","子","辰"].includes(z)) return "酉"; if (["寅","午","戌"].includes(z)) return "卯"; if (["巳","酉","丑"].includes(z)) return "午"; if (["亥","卯","未"].includes(z)) return "子"; return ""; };
  if (liunianZhi === getTaohua(yearZhi) || liunianZhi === getTaohua(dayZhi)) add("桃花", "neutral", "咸池桃花，主人缘异性缘", 1);

  // 5.天乙贵人
  const tianyiMap: Record<string, string[]> = { "甲": ["丑","未"], "戊": ["丑","未"], "庚": ["丑","未"], "乙": ["子","申"], "己": ["子","申"], "丙": ["亥","酉"], "丁": ["亥","酉"], "壬": ["卯","巳"], "癸": ["卯","巳"], "辛": ["午","寅"] };
  if ((tianyiMap[dayGan] || []).includes(liunianZhi)) add("天乙贵人", "auspicious", "得贵人相助逢凶化吉", 5);

  // 6.天德 / 7.月德
  const tiandeMap: Record<string, string> = { "寅": "丁", "卯": "申", "辰": "壬", "巳": "辛", "午": "亥", "未": "甲", "申": "癸", "酉": "寅", "戌": "丙", "亥": "乙", "子": "巳", "丑": "庚" };
  const yuedeMap: Record<string, string> = { "寅": "丙", "卯": "甲", "辰": "壬", "巳": "庚", "午": "丙", "未": "甲", "申": "壬", "酉": "庚", "戌": "丙", "亥": "甲", "子": "壬", "丑": "庚" };
  if (tiandeMap[pillars.month.zhi] === liunianZhi) add("天德", "auspicious", "天德照临化解灾厄", 4);
  if (yuedeMap[pillars.month.zhi] === liunianZhi) add("月德", "auspicious", "月德护佑平安顺遂", 3);

  // 8.劫煞
  const getJiesha = (z: string) => { if (["申","子","辰"].includes(z)) return "巳"; if (["寅","午","戌"].includes(z)) return "亥"; if (["巳","酉","丑"].includes(z)) return "寅"; if (["亥","卯","未"].includes(z)) return "申"; return ""; };
  if (liunianZhi === getJiesha(yearZhi) || liunianZhi === getJiesha(dayZhi)) add("劫煞", "inauspicious", "主突发意外或破财", -3);

  // 9.亡神
  const getWangshen = (z: string) => { if (["申","子","辰"].includes(z)) return "亥"; if (["寅","午","戌"].includes(z)) return "巳"; if (["巳","酉","丑"].includes(z)) return "申"; if (["亥","卯","未"].includes(z)) return "寅"; return ""; };
  if (liunianZhi === getWangshen(yearZhi) || liunianZhi === getWangshen(dayZhi)) add("亡神", "inauspicious", "主暗损阴耗或心神不安", -2);

  // 10.将星
  const getJiangxing = (z: string) => { if (["申","子","辰"].includes(z)) return "子"; if (["寅","午","戌"].includes(z)) return "午"; if (["巳","酉","丑"].includes(z)) return "酉"; if (["亥","卯","未"].includes(z)) return "卯"; return ""; };
  if (liunianZhi === getJiangxing(yearZhi) || liunianZhi === getJiangxing(dayZhi)) add("将星", "auspicious", "主掌权得势领导力增强", 3);

  // 11.华盖
  const getHuagai = (z: string) => { if (["申","子","辰"].includes(z)) return "辰"; if (["寅","午","戌"].includes(z)) return "戌"; if (["巳","酉","丑"].includes(z)) return "丑"; if (["亥","卯","未"].includes(z)) return "未"; return ""; };
  if (liunianZhi === getHuagai(yearZhi) || liunianZhi === getHuagai(dayZhi)) add("华盖", "neutral", "主学术宗教艺术灵感", 1);

  // 12.羊刃
  const yangrenMap: Record<string, string> = { "甲": "卯", "乙": "辰", "丙": "午", "丁": "未", "戊": "午", "己": "未", "庚": "酉", "辛": "戌", "壬": "子", "癸": "丑" };
  if (liunianZhi === yangrenMap[dayGan]) add("羊刃", "inauspicious", "主刚烈冲动或血光手术", -4);

  // 13.禄神
  const luMap: Record<string, string> = { "甲": "寅", "乙": "卯", "丙": "巳", "丁": "午", "戊": "巳", "己": "午", "庚": "申", "辛": "酉", "壬": "亥", "癸": "子" };
  if (liunianZhi === luMap[dayGan]) add("禄神", "auspicious", "主福禄俸禄收入增加", 4);

  return result;
}

// ═══════════════════════════════════════════════════════
// 动态用神变化
// ═══════════════════════════════════════════════════════

export function calcDynamicYongshen(
  pillars: BaziChart,
  xiElements: string[],
  dayunGZ: string | undefined,
): DynamicYongshen {
  const original = [...xiElements];
  if (!dayunGZ || dayunGZ.length < 2) {
    return { originalYongshen: original, dayunYongshen: original.join("/"), changed: false, reason: "无大运数据" };
  }
  const dayunGan = dayunGZ[0];
  const dayunZhi = dayunGZ[1];
  const dayunGanEl = FIVE_ELEMENTS[dayunGan] || "木";
  const dayunZhiEl = FIVE_ELEMENTS[dayunZhi] || "木";

  // 大运天干透出用神
  if (xiElements.includes(dayunGanEl)) {
    return { originalYongshen: original, dayunYongshen: dayunGanEl, changed: false, reason: `大运天干${dayunGan}(${dayunGanEl})透出用神，用神得力` };
  }
  // 大运地支为用神之根
  if (xiElements.includes(dayunZhiEl)) {
    return { originalYongshen: original, dayunYongshen: dayunZhiEl, changed: false, reason: `大运地支${dayunZhi}(${dayunZhiEl})为用神之根，根基稳固` };
  }
  // 大运天干克制用神
  const dayGanEl = FIVE_ELEMENTS[pillars.day.gan] || "木";
  if (ELEMENT_KE[dayunGanEl] === dayGanEl || ELEMENT_KE[dayGanEl] === dayunGanEl) {
    return { originalYongshen: original, dayunYongshen: original.join("/"), changed: true, reason: `大运${dayunGan}(${dayunGanEl})与日主形成生克，用神受扰需辅用神` };
  }
  // 大运地支冲用神之根
  const clashMap: Record<string, string> = { "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥", "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳" };
  const dayZhiEl = FIVE_ELEMENTS[pillars.day.zhi] || "木";
  if (xiElements.includes(dayZhiEl) && clashMap[dayunZhi] === pillars.day.zhi) {
    return { originalYongshen: original, dayunYongshen: "辅用神", changed: true, reason: `大运地支${dayunZhi}冲日支${pillars.day.zhi}，用神根基受损格局降级` };
  }
  return { originalYongshen: original, dayunYongshen: original.join("/"), changed: false, reason: `大运${dayunGZ}对用神无明显影响` };
}

// ═══════════════════════════════════════════════════════
// 大运交接年分析
// ═══════════════════════════════════════════════════════

export function detectDayunTransition(
  baziChart: BaziChart,
  age: number,
  prevDayun: string | undefined,
  currentDayun: string | undefined,
  year: number,
): DayunTransition | undefined {
  if (!currentDayun || !prevDayun || prevDayun === currentDayun) return undefined;
  const fromGanEl = FIVE_ELEMENTS[prevDayun[0]] || "木";
  const fromZhiEl = FIVE_ELEMENTS[prevDayun[1]] || "木";
  const toGanEl = FIVE_ELEMENTS[currentDayun[0]] || "木";
  const toZhiEl = FIVE_ELEMENTS[currentDayun[1]] || "木";

  let stability = 50;
  let advice = "交接之际宜稳中求变";
  if (fromGanEl === toGanEl) { stability += 20; advice = "五行延续，过渡平稳，可正常推进事务"; }
  else if (ELEMENT_GEN[fromGanEl] === toGanEl) { stability += 15; advice = "大运五行相生，交接顺畅渐进过渡"; }
  else if (ELEMENT_GEN[toGanEl] === fromGanEl) { stability += 10; advice = "新运生旧运，平稳过渡宜顺势而为"; }
  else if (ELEMENT_KE[fromGanEl] === toGanEl || ELEMENT_KE[toGanEl] === fromGanEl) { stability -= 20; advice = "大运五行相克，交接动荡宜谨慎保守"; }
  const clashMap: Record<string, string> = { "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥", "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳" };
  if (clashMap[prevDayun[1]] === currentDayun[1]) { stability -= 15; advice += "；地支相冲，变动剧烈"; }
  return { fromDayun: prevDayun, toDayun: currentDayun, transitionYear: year, stabilityScore: Math.max(0, Math.min(100, stability)), advice };
}

// ═══════════════════════════════════════════════════════
// 详细事件构建
// ═══════════════════════════════════════════════════════

function buildDetailedEvents(
  age: number, year: number,
  shishenCombos: ShishenCombination[],
  shensha: LiunianShensha[],
  baziEvents: string[],
): DetailedEvent[] {
  const events: DetailedEvent[] = [];
  for (const c of shishenCombos.slice(0, 3)) {
    const prob = Math.min(90, Math.max(20, 50 + c.score * 4));
    events.push({ year, title: `${c.name}：${c.effect}`, domain: c.domain, probability: prob, basis: [`流年${c.liunianShishen}遇原局${c.natalShishen}`] });
  }
  for (const s of shensha.filter(x => x.type !== "neutral").slice(0, 2)) {
    events.push({ year, title: `${s.name}：${s.description}`, domain: "综合", probability: Math.min(80, Math.max(25, 50 + s.scoreEffect * 5)), basis: ["流年地支查神煞"] });
  }
  for (const e of baziEvents.slice(0, 2)) {
    if (!events.some(ev => ev.title.includes(e.substring(0, 4)))) {
      events.push({ year, title: e, domain: "八字", probability: 55, basis: ["流年干支喜忌与十二长生"] });
    }
  }
  return events.slice(0, 6);
}

// ═══════════════════════════════════════════════════════
// 增强年度总结
// ═══════════════════════════════════════════════════════

function generateEnhancedSummary(
  age: number, overallScore: number,
  cv: YearlyCrossValidation,
  shishenCombos: ShishenCombination[],
  shensha: LiunianShensha[],
  dynYs: DynamicYongshen,
  detailedEvents: DetailedEvent[],
  transition: DayunTransition | undefined,
): string {
  let s = overallScore >= 75 ? "运程昌隆，诸事顺遂" : overallScore >= 60 ? "运势平顺，稳中向好" : overallScore >= 45 ? "运势平淡，宜守不宜攻" : "运势低迷，宜韬光养晦";
  // 十神依据
  if (shishenCombos.length > 0) {
    const top = shishenCombos.slice(0, 3).map(c => c.name);
    s += `。十神格局：${top.join("、")}`;
  }
  // 神煞
  const aus = shensha.filter(x => x.type === "auspicious");
  const ina = shensha.filter(x => x.type === "inauspicious");
  if (aus.length > 0) s += `。吉星：${aus.map(x => x.name).join("、")}`;
  if (ina.length > 0) s += `。凶煞：${ina.map(x => x.name).join("、")}`;
  // 用神
  if (dynYs.changed) s += `。${dynYs.reason}`;
  // 大运交接
  if (transition) s += `。大运交接(${transition.fromDayun}→${transition.toDayun})：${transition.advice}`;
  // 事件
  if (detailedEvents.length > 0) {
    s += `。重点预测：${detailedEvents.slice(0, 3).map(e => `${e.title}(${e.domain},${e.probability}%)`).join("；")}`;
  }
  // 交叉验证
  if (cv.consensusDirection === "positive" && cv.systemAgreement >= 0.8) s += "。多系统共振向吉";
  else if (cv.consensusDirection === "negative" && cv.systemAgreement >= 0.8) s += "。多系统共振向凶";
  else if (cv.conflicts.length > 0) s += "。系统间存在分歧需综合研判";
  return s;
}

// ═══════════════════════════════════════════════════════
// 紫微流年计算
// ═══════════════════════════════════════════════════════

function calcZiweiYearly(
  ziweiChart: ZiweiChart | undefined,
  age: number,
  year: number,
): { daxianName: string; liunianName: string; score: number; events: string[] } {
  if (!ziweiChart) {
    return { daxianName: "无", liunianName: "无", score: 50, events: [] };
  }

  const daxianIdx = getDaxianIndexByAge(ziweiChart, age);
  const dx = ziweiChart.daxian[daxianIdx];
  const daxianPalace = dx ? ziweiChart.palaces[dx.palace] : undefined;
  const daxianName = daxianPalace?.name || "无";

  // 流年命宫推算（太岁法简化）
  const yearZhiIdx = ((year - 4) % 12 + 12) % 12;
  const birthYearZhiIdx = ziweiChart.birthYearZhiIndex ?? ((yearZhiIdx) % 12);
  const mingGongIdx = ziweiChart.mingGong;
  const liunianPalaceIdx = ((mingGongIdx + yearZhiIdx - birthYearZhiIdx) % 12 + 12) % 12;
  const liunianPalace = ziweiChart.palaces[liunianPalaceIdx];
  const liunianName = liunianPalace?.name || "未知";

  // 大限宫位评分
  let daxianScore = 50;
  if (daxianPalace) {
    daxianScore = calculatePalaceScoreBreakdown(daxianPalace).finalScore;
  }

  // 流年宫位评分
  let liunianScore = 50;
  if (liunianPalace) {
    liunianScore = calculatePalaceScoreBreakdown(liunianPalace).finalScore;
  }

  // 综合 = 大限60% + 流年40%
  const score = Math.max(0, Math.min(100, Math.round(daxianScore * 0.6 + liunianScore * 0.4)));

  const events: string[] = [];
  if (liunianPalace) {
    if (liunianPalace.sihua.length > 0) events.push(`流年四化: ${liunianPalace.sihua.join("、")}`);
    if (liunianPalace.shaStars.length > 2) events.push("煞星聚集·防变动");
    if (liunianPalace.mainStars.length === 0) events.push("空宫·借星安宫");
    if (liunianName === "命宫") events.push("流年入命·自我觉醒");
    if (liunianName === "夫妻") events.push("流年入夫妻·感情焦点");
    if (liunianName === "财帛") events.push("流年入财帛·财务焦点");
    if (liunianName === "官禄") events.push("流年入官禄·事业焦点");
  }

  return { daxianName, liunianName, score, events };
}

// ═══════════════════════════════════════════════════════
// 皇极流年计算
// ═══════════════════════════════════════════════════════

function calcHuangjiYearly(
  huangjiResult: HuangjiResult | undefined,
  birthYear: number,
  year: number,
): { hexagram: string; score: number } {
  if (!huangjiResult?.yearlyScores?.length) {
    return { hexagram: "未知", score: 50 };
  }

  const sorted = [...huangjiResult.yearlyScores].sort((a, b) => a.year - b.year);
  const exact = sorted.find((y) => y.year === year);
  if (exact) {
    return { hexagram: exact.gua, score: exact.finalScore };
  }

  // 插值
  const before = sorted.filter((y) => y.year < year).pop();
  const after = sorted.find((y) => y.year > year);
  if (before && after) {
    const t = (year - before.year) / (after.year - before.year);
    const interp = Math.round(before.finalScore + (after.finalScore - before.finalScore) * t);
    return { hexagram: before.gua, score: Math.max(0, Math.min(100, interp)) };
  }
  if (before) return { hexagram: before.gua, score: before.finalScore };
  if (after) return { hexagram: after.gua, score: after.finalScore };
  return { hexagram: "未知", score: 50 };
}

// ═══════════════════════════════════════════════════════
// 七政四余年度评分
// ═══════════════════════════════════════════════════════

/**
 * 七政四余年度评分（0-100）
 * 基于流年太岁与本命日月位置关系 + 恩用仇难关系评估
 */
function calcQizhengYearlyScore(
  year: number,
  birthData: BirthData,
  baziChart: BaziChart | undefined,
  report: Partial<FullXMSYReport>,
): { score: number; notes: string } {
  if (!baziChart) return { score: 50, notes: "无八字数据，七政四余评分默认" };

  const yearGZ = getYearGanzhi(year);
  const yearGan = yearGZ[0];
  const yearZhi = yearGZ[1];
  const dayGan = baziChart.day.gan;
  /**
   * B3867：**两侧各自兜底成「木」再比相等 ⇒ 缺数据判「同气」+3**（B3863–B3866 同类）。
   * 这里同时给出 `ganElResolved`：未解析时不判生克/同气（七政恩星比和这类加分不再凭空出现）。
   */
  const dayGanElRaw = FIVE_ELEMENTS[dayGan];
  const yearGanElRaw = FIVE_ELEMENTS[yearGan];
  const dayGanEl = dayGanElRaw ?? "木";
  const yearGanEl = yearGanElRaw ?? "木";
  const ganElResolved = !!dayGanElRaw && !!yearGanElRaw;
  const yearZhiEl = FIVE_ELEMENTS[yearZhi] || "木";

  let score = 50;
  const notes: string[] = [];

  // 1. 流年天干与日主五行生克关系（恩用仇难）
  if (ELEMENT_GEN[yearGanEl] === dayGanEl) {
    score += 10; notes.push("流年天干生扶日主，七政恩星得力");
  } else if (ELEMENT_GEN[dayGanEl] === yearGanEl) {
    score += 5; notes.push("日主生流年天干，七政用星泄秀");
  } else if (ELEMENT_KE[yearGanEl] === dayGanEl) {
    score -= 10; notes.push("流年天干克日主，七政仇星当令");
  } else if (ELEMENT_KE[dayGanEl] === yearGanEl) {
    score -= 3; notes.push("日主克流年天干，七政难星受制");
  } else if (ganElResolved && yearGanEl === dayGanEl) {
    score += 3; notes.push("流年天干与日主同气，七政恩星比和");
  }

  // 2. 流年地支与日支关系（太岁位置）
  const dayZhi = baziChart.day.zhi;
  const clashMap: Record<string, string> = {
    "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥",
    "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳",
  };
  if (yearZhi === dayZhi) {
    score -= 5; notes.push("太岁临日支，七政伏吟主变动");
  } else if (clashMap[yearZhi] === dayZhi) {
    score -= 12; notes.push("太岁冲日支，七政岁破主不安");
  }

  // 3. 流年地支与年支关系（太岁与本命太岁）
  const natalYearZhi = baziChart.year.zhi;
  if (yearZhi === natalYearZhi) {
    score -= 3; notes.push("流年太岁与本命太岁同宫，七政返吟");
  } else if (clashMap[yearZhi] === natalYearZhi) {
    score -= 8; notes.push("流年冲本命太岁，七政岁破临命");
  }

  // 4. 流年地支五行与日主五行关系
  if (ELEMENT_GEN[yearZhiEl] === dayGanEl) {
    score += 8; notes.push("流年地支生扶日主，七政地气恩旺");
  } else if (ELEMENT_KE[yearZhiEl] === dayGanEl) {
    score -= 8; notes.push("流年地支克日主，七政地气仇克");
  }

  // 5. 十二长生状态（七政行年限度）
  const changsheng = getTwelveChangsheng(dayGan, yearZhi);
  const csBonus: Record<string, number> = {
    "长生": 6, "冠带": 5, "临官": 8, "帝旺": 10,
    "衰": -3, "病": -5, "死": -8, "墓": -4, "绝": -10,
  };
  const csDelta = csBonus[changsheng] || 0;
  score += csDelta;
  if (csDelta !== 0) notes.push(`七政行年${changsheng}度，${csDelta > 0 ? "星曜得力" : "星曜失势"}`);

  score = Math.max(0, Math.min(100, Math.round(score)));
  const notesStr = notes.length > 0 ? notes.join("；") : "七政四余年度平稳";
  return { score, notes: notesStr };
}

// ═══════════════════════════════════════════════════════
// 八字古籍断语检索
// ═══════════════════════════════════════════════════════

function findBaziYearlyPassages(
  yearGan: string, yearZhi: string,
  baziChart: BaziChart,
  shishenCombos: ShishenCombination[],
  shensha: LiunianShensha[],
): string[] {
  const dayGan = baziChart.day.gan;
  const tenGod = getTenGod(dayGan, yearGan);
  const features: string[] = [tenGod, yearGan, yearZhi];
  // 添加十神组合关键词
  for (const c of shishenCombos.slice(0, 3)) features.push(c.name);
  // 添加神煞关键词
  for (const s of shensha.slice(0, 3)) features.push(s.name);
  try {
    const passages = findRelevantPassages(features);
    return passages.slice(0, 3).map(p => p.text || "")
      .filter(Boolean);
  } catch {
    return [];
  }
}

// ═══════════════════════════════════════════════════════
// 紫微古籍断语检索
// ═══════════════════════════════════════════════════════

function findZiweiYearlyPassages(
  liunianName: string,
  daxianName: string,
  events: string[],
): string[] {
  const features: string[] = [liunianName, daxianName];
  for (const e of events.slice(0, 3)) {
    if (e.includes("四化")) features.push("四化");
    if (e.includes("煞")) features.push("煞星");
    if (e.includes("空宫")) features.push("空宫");
  }
  try {
    const passages = findRelevantPassages(features);
    return passages.slice(0, 2).map(p => p.text || "")
      .filter(Boolean);
  } catch {
    return [];
  }
}

// ═══════════════════════════════════════════════════════
// 铁板流年条文匹配
// ═══════════════════════════════════════════════════════

let annualTiebanClauses: TiebanClause[] | null = null;
function getAnnualTiebanClauses(): TiebanClause[] {
  if (!annualTiebanClauses) {
    try { annualTiebanClauses = getClausesByDomain("annual"); } catch { annualTiebanClauses = []; }
  }
  return annualTiebanClauses!;
}

/**
 * 铁板条文精确匹配
 * 1. 计算命主的太玄数
 * 2. 根据流年干支太玄数 + 命主太玄数定位条文
 * 3. 用精确ID查找（Map O(1)），不使用最近邻回退
 * 4. 如果精确ID不存在，输出“该年无对应铁板条文”而非伪匹配
 */
function matchTiebanClausePrecise(
  tiebanResult: TiebanResult | undefined,
  year: number,
  _age: number,
): PreciseClauseMatch {
  const clauses = getAnnualTiebanClauses();
  if (clauses.length === 0) {
    return { system: 'tieban', clauseId: null, clause: null, matchMethod: 'none', domain: '无', content: '条文库为空' };
  }

  // 以太玄总数 + 流年干支太玄数定位条文
  const base = tiebanResult?.taixuanTotal || 0;
  const yearIdx = ((year - 4) % 60 + 60) % 60;
  // 流年天干太玄数（甲己=9,乙庚=8,丙辛=7,丁壬=6,戊癸=5）
  const tianganTaixuan = [9,8,7,6,5,9,8,7,6,5][(year - 4) % 10] ?? 5;
  // 流年地支太玄数（子午=9,丑未=8,寅申=7,卯酉=6,辰戌=5,巳亥=4）
  const dizhiTaixuan = (((year - 4) % 12) % 6) + 4;
  const targetId = 8000 + ((base + yearIdx + tianganTaixuan + dizhiTaixuan) % 4000);

  // 精确查找（Map O(1)）
  const clauseMap = getTiebanClauseMap();
  const exact = clauseMap.get(targetId);

  if (exact) {
    return {
      system: 'tieban',
      clauseId: exact.id,
      clause: exact.clause,
      matchMethod: 'exact',
      domain: exact.domain,
      content: exact.clause.slice(0, 40),
    };
  }

  // 无精确匹配，不回退
  return {
    system: 'tieban',
    clauseId: null,
    clause: null,
    matchMethod: 'none',
    domain: 'annual',
    content: `该年无对应铁板条文(ID=${targetId})`,
  };
}

// ═══════════════════════════════════════════════════════
// 邵子流年条文匹配
// ═══════════════════════════════════════════════════════


/**
 * 邵子条文精确匹配
 *
 * 使用邵子引擎的 getShaoziYearly() 接口，
 * 基于原命局参数（shaoziBase）+ 流年干支太玄数，
 * 在流年条文区间内精确定位。
 */
function matchShaoziClausePrecise(
  shaoziResult: ShaoziResult | undefined,
  year: number,
  _age: number,
  birthYear: number,
): PreciseClauseMatch {
  if (!shaoziResult) {
    return { system: 'shaozi', clauseId: null, clause: null, matchMethod: 'none', domain: '无', content: '无邵子数据' };
  }

  const shaoziBase = shaoziResult.shaoziBase || 0;
  if (shaoziBase === 0) {
    return { system: 'shaozi', clauseId: null, clause: null, matchMethod: 'none', domain: '无', content: 'shaoziBase=0' };
  }

  // 调用邵子引擎的标准流年接口
  const yearlyResult = getShaoziYearly(shaoziBase, birthYear, year);

  if (yearlyResult.clause && yearlyResult.clauseId) {
    return {
      system: 'shaozi',
      clauseId: yearlyResult.clauseId,
      clause: yearlyResult.clause,
      matchMethod: yearlyResult.matchMethod === 'exact' ? 'exact' : 'none',
      domain: yearlyResult.subcategory,
      content: yearlyResult.clause.slice(0, 40),
    };
  }

  return {
    system: 'shaozi',
    clauseId: null,
    clause: null,
    matchMethod: 'none',
    domain: '后天运数',
    content: '该年无对应邵子条文',
  };
}

// ═══════════════════════════════════════════════════════
// 交叉验证
// ═══════════════════════════════════════════════════════

/**
 * 全系统交叉验证（R7）：八字/紫微/皇极必参与，铁板/邵子/大定/七政可选。
 * 参与系统数 ≥3 才给出总一致性；数据缺失的系统标记"无数据"而非 0 分。
 */
function calcCrossValidation(
  baziScore: number,
  ziweiScore: number,
  huangjiScore: number,
  tiebanClause: string | null | undefined,
  shaoziClause: string | null | undefined,
  extra?: {
    tiebanScore?: number;
    shaoziScore?: number;
    dadingScore?: number;
    qizhengScore?: number;
    dadingLevel?: string;
  },
): YearlyCrossValidation {
  const conflicts: string[] = [];

  // 方向判定: >60 positive, <40 negative, 40-60 neutral
  const dir = (s: number): "positive" | "negative" | "neutral" =>
    s >= 60 ? "positive" : s < 40 ? "negative" : "neutral";

  // 汇总参与系统（仅计入有实际数据的系统）
  const systems: { name: string; score: number }[] = [
    { name: "八字", score: baziScore },
    { name: "紫微", score: ziweiScore },
    { name: "皇极", score: huangjiScore },
  ];
  if (extra?.tiebanScore !== undefined) systems.push({ name: "铁板", score: extra.tiebanScore });
  if (extra?.shaoziScore !== undefined) systems.push({ name: "邵子", score: extra.shaoziScore });
  if (extra?.dadingScore !== undefined) systems.push({ name: "大定", score: extra.dadingScore });
  if (extra?.qizhengScore !== undefined) systems.push({ name: "七政", score: extra.qizhengScore });

  const dirs = systems.map((s) => ({ name: s.name, dir: dir(s.score), score: s.score }));
  const posCount = dirs.filter((d) => d.dir === "positive").length;
  const negCount = dirs.filter((d) => d.dir === "negative").length;
  const neutralCount = dirs.filter((d) => d.dir === "neutral").length;

  let systemAgreement: number;
  let consensusDirection: "positive" | "negative" | "neutral";
  const n = dirs.length;

  if (n >= 3) {
    if (posCount === n) {
      systemAgreement = 1.0;
      consensusDirection = "positive";
    } else if (negCount === n) {
      systemAgreement = 1.0;
      consensusDirection = "negative";
    } else if (posCount >= Math.ceil(n * 2 / 3) || negCount >= Math.ceil(n * 2 / 3)) {
      systemAgreement = 0.65;
      consensusDirection = posCount >= negCount ? "positive" : "negative";
      const minority = dirs.filter((d) => d.dir !== consensusDirection && d.dir !== "neutral");
      if (minority.length > 0) {
        conflicts.push(`${minority.map((m) => m.name).join("/")}与多数系统方向相悖`);
      }
    } else {
      systemAgreement = 0.3;
      consensusDirection = "neutral";
      conflicts.push(`${n}系统方向分歧，需综合研判`);
    }
  } else {
    systemAgreement = 0.3;
    consensusDirection = "neutral";
    conflicts.push("参与系统不足 3 个，一致性仅供参考");
  }

  // 八字vs紫微偏差过大
  if (Math.abs(baziScore - ziweiScore) > 25) {
    conflicts.push(`八字(${baziScore})与紫微(${ziweiScore})评分偏差显著`);
    systemAgreement = Math.max(0.1, systemAgreement - 0.2);
  }

  // 皇极与八字+紫微均值偏差
  const baziZiweiAvg = (baziScore + ziweiScore) / 2;
  if (Math.abs(huangjiScore - baziZiweiAvg) > 30) {
    conflicts.push(`皇极(${huangjiScore})与八字紫微均值(${Math.round(baziZiweiAvg)})偏差过大`);
    systemAgreement = Math.max(0.1, systemAgreement - 0.15);
  }

  // 铁板vs邵子条文领域一致性
  if (tiebanClause && shaoziClause) {
    // 简单检测关键词领域匹配
    const domainKeywords = ["财", "官", "婚", "病", "子", "寿", "迁", "学"];
    const tbDomain = domainKeywords.find((k) => tiebanClause.includes(k));
    const szDomain = domainKeywords.find((k) => shaoziClause.includes(k));
    if (tbDomain && szDomain && tbDomain !== szDomain) {
      conflicts.push(`铁板指向[${tbDomain}]而邵子指向[${szDomain}]，领域不一致`);
    }
  }

  // 大定与七政方向相悖时提示
  if (
    extra?.dadingScore !== undefined && extra?.qizhengScore !== undefined &&
    dir(extra.dadingScore) !== "neutral" && dir(extra.qizhengScore) !== "neutral" &&
    dir(extra.dadingScore) !== dir(extra.qizhengScore)
  ) {
    conflicts.push(`大定(${extra.dadingScore}${extra.dadingLevel ? `/${extra.dadingLevel}` : ""})与七政(${extra.qizhengScore})方向相悖`);
  }

  return {
    systemAgreement: Math.round(systemAgreement * 100) / 100,
    consensusDirection,
    conflicts,
  };
}

// ═══════════════════════════════════════════════════════
// 年度总结生成
// ═══════════════════════════════════════════════════════

function generateYearlySummary(
  age: number,
  overallScore: number,
  cv: YearlyCrossValidation,
  baziEvents: string[],
  ziweiEvents: string[],
): string {
  let summary = "";
  if (overallScore >= 75) summary = "运程昌隆，诸事顺遂";
  else if (overallScore >= 60) summary = "运势平顺，稳中向好";
  else if (overallScore >= 45) summary = "运势平淡，宜守不宜攻";
  else summary = "运势低迷，宜韬光养晦";

  if (cv.consensusDirection === "positive" && cv.systemAgreement >= 0.8) {
    summary += "，多系统共振向吉";
  } else if (cv.consensusDirection === "negative" && cv.systemAgreement >= 0.8) {
    summary += "，多系统共振向凶";
  } else if (cv.conflicts.length > 0) {
    summary += "，系统间存在分歧需综合研判";
  }

  if (baziEvents.length > 0 || ziweiEvents.length > 0) {
    const keyEvents = [...baziEvents.slice(0, 2), ...ziweiEvents.slice(0, 1)];
    summary += `。关键信号：${keyEvents.join("、")}`;
  }

  return summary;
}

// ═══════════════════════════════════════════════════════
// 大运级汇总与交叉验证
// ═══════════════════════════════════════════════════════

function buildDayunAnalyses(
  baziChart: BaziChart,
  baziScoring: BaziScoring | undefined,
  ziweiChart: ZiweiChart | undefined,
  yearlyAnalyses: YearlyAnalysis[],
  birthYear: number,
  dadingLevelByYear?: Map<number, string>,
): DayunAnalysis[] {
  const lucks = baziChart.majorLucks;
  if (!lucks || lucks.length === 0) return [];

  // 格局转换检测
  const dayunInfos = lucks.map(l => ({ ganzhi: l.ganzhi, age: l.age }));
  const allTransitions = detectPatternTransitions(baziChart, baziScoring, dayunInfos);

  const analyses: DayunAnalysis[] = [];

  for (let i = 0; i < lucks.length; i++) {
    const luck = lucks[i];
    const startAge = luck.age;
    const endAge = i + 1 < lucks.length ? lucks[i + 1].age - 1 : luck.age + 9;

    const years = yearlyAnalyses.filter((y) => y.age >= startAge && y.age <= endAge);
    const avgScore = years.length > 0
      ? Math.round(years.reduce((a, b) => a + b.overallScore, 0) / years.length)
      : 50;

    // 大运级交叉验证
    const dayunGZ = luck.ganzhi;
    const dayunGanEl = FIVE_ELEMENTS[dayunGZ[0]] || "木";
    const dayunZhiEl = FIVE_ELEMENTS[dayunGZ[1]] || "木";

    // 紫微大限
    const dxIdx = getDaxianIndexByAge(ziweiChart || ({ daxian: [], mingGong: 0, shenGong: 0, wuxingJu: 2, nayin: "", mingGanzhi: "", palaces: [], sihua: { lu: "", quan: "", ke: "", ji: "" }, score: 50 } as unknown as ZiweiChart), startAge);
    const dxPalace = ziweiChart?.daxian[dxIdx]
      ? ziweiChart.palaces[ziweiChart.daxian[dxIdx].palace]
      : undefined;
    const daxianName = dxPalace?.name || "无";

    // 皇极世运（取大运中点年）
    const midYear = birthYear + Math.round((startAge + endAge) / 2);
    let huangjiCycle = "未知";
    try {
      const wf = getWorldFortuneForYear(midYear);
      huangjiCycle = `${wf.hexagrams.huiGuaName}会·${wf.hexagrams.yunGuaName}运·${wf.hexagrams.shiGuaName}世`;
    } catch { /* skip */ }

    // 大运一致性
    const dayunDirection: "positive" | "negative" | "neutral" =
      avgScore >= 60 ? "positive" : avgScore < 40 ? "negative" : "neutral";

    // 紫微大限评分
    let daxianScore = 50;
    if (dxPalace) {
      daxianScore = calculatePalaceScoreBreakdown(dxPalace).finalScore;
    }
    const daxianDirection: "positive" | "negative" | "neutral" =
      daxianScore >= 60 ? "positive" : daxianScore < 40 ? "negative" : "neutral";

    // ── R7 全系统大运段取证：中点年铁板/邵子条文、七政行限、大定等级 ──
    const midAge = Math.round((startAge + endAge) / 2);
    const midYearAnalysis = yearlyAnalyses.find((y) => y.age === midAge);
    const tiebanClause = midYearAnalysis?.tiebanClause;
    const shaoziClause = midYearAnalysis?.shaoziClause;
    const qizhengTransit = midYearAnalysis?.qizhengNotes;
    const qizhengSegmentAvg = years.length > 0
      ? Math.round(years.reduce((a, b) => a + (b.qizhengScore ?? 50), 0) / years.length)
      : 50;
    const qizhengDirection: "positive" | "negative" | "neutral" =
      qizhengSegmentAvg >= 60 ? "positive" : qizhengSegmentAvg < 40 ? "negative" : "neutral";
    const dadingLevel = dadingLevelByYear?.get(midYear) || midYearAnalysis?.dadingLevel;
    const dadingDirection: "positive" | "negative" | "neutral" =
      dadingLevel === "吉" || dadingLevel === "小吉" ? "positive"
      : dadingLevel === "小凶" || dadingLevel === "凶" ? "negative" : "neutral";

    // 全系统方向一致性：一致对数 / 有效对数（非中性方向数 ≥3 才给强一致性）
    const sysDirs: { name: string; dir: "positive" | "negative" | "neutral" }[] = [
      { name: "八字", dir: dayunDirection },
      { name: "紫微", dir: daxianDirection },
      { name: "七政", dir: qizhengDirection },
    ];
    if (dadingDirection !== "neutral") sysDirs.push({ name: "大定", dir: dadingDirection });

    const conflicts: string[] = [];
    let agreement = 0.5;

    const pairs: [string, string][] = [];
    for (let a = 0; a < sysDirs.length; a++) {
      for (let b = a + 1; b < sysDirs.length; b++) {
        if (sysDirs[a].dir !== "neutral" && sysDirs[b].dir !== "neutral") {
          pairs.push([sysDirs[a].name, sysDirs[b].name]);
        }
      }
    }
    const activeDirs = sysDirs.filter((s) => s.dir !== "neutral");
    const sameCount = pairs.filter(([na, nb]) => {
      const da = sysDirs.find((s) => s.name === na)!.dir;
      const db = sysDirs.find((s) => s.name === nb)!.dir;
      return da === db;
    }).length;

    if (activeDirs.length >= 3) {
      agreement = pairs.length > 0 && sameCount / pairs.length >= 0.6 ? 0.85 : 0.45;
    } else if (activeDirs.length === 2) {
      agreement = pairs.length > 0 && sameCount === pairs.length ? 0.75 : 0.4;
    } else {
      conflicts.push("大运段有效方向不足，一致性仅供参考");
    }
    for (const [na, nb] of pairs) {
      const da = sysDirs.find((s) => s.name === na)!.dir;
      const db = sysDirs.find((s) => s.name === nb)!.dir;
      if (da !== db) {
        /** B5333：方向枚举 `positive/negative/neutral` 不进读者文案 */
        const DIR_CN: Record<string, string> = { positive: '吉', negative: '凶', neutral: '中性' };
        conflicts.push(`${na}(${DIR_CN[da] ?? da})与${nb}(${DIR_CN[db] ?? db})方向不一致`);
      }
    }

    // 大运总结
    let dayunSummary = "";
    if (avgScore >= 70) dayunSummary = `大运${dayunGZ}，运势昌隆，积极进取可获丰硕成果。`;
    else if (avgScore >= 55) dayunSummary = `大运${dayunGZ}，运势平稳，宜稳中求进。`;
    else if (avgScore >= 40) dayunSummary = `大运${dayunGZ}，运势偏弱，宜韬光养晦蓄力。`;
    else dayunSummary = `大运${dayunGZ}，运势低迷，宜守成不妄动。`;

    if (conflicts.length > 0) {
      dayunSummary += ` 注意：${conflicts[0]}`;
    }

    // 格局转换信息
    const dayunTransitions = allTransitions.filter(t => t.dayun === dayunGZ);
    if (dayunTransitions.length > 0) {
      for (const pt of dayunTransitions) {
        if (pt.transitionType !== '无变化') {
          dayunSummary += ` 格局${pt.transitionType}：${pt.impact.overall}。`;
        }
      }
    }

    // 上运/下运细分：天干主前5年、地支主后5年，各半运主管十神主政
    const halves = splitDayunHalves(dayunGZ, baziChart);
    dayunSummary += ` 上运（1-5年）天干${halves[0].gan}、${halves[0].dominantTenGod}主政；下运（6-10年）地支${halves[1].zhi}、${halves[1].dominantTenGod}主政。`;

    analyses.push({
      dayunName: dayunGZ,
      startAge,
      endAge,
      years,
      halves,
      dayunScore: avgScore,
      dayunSummary,
      crossValidation: {
        baziDayun: dayunGZ,
        ziweiDaxian: daxianName,
        huangjiCycle,
        tiebanClause: tiebanClause ?? undefined,
        shaoziClause: shaoziClause ?? undefined,
        dadingLevel: dadingLevel ?? undefined,
        qizhengTransit: qizhengTransit ?? undefined,
        agreement: Math.round(agreement * 100) / 100,
        conflicts,
      },
      patternTransitions: dayunTransitions.length > 0 ? dayunTransitions : undefined,
    });
  }

  return analyses;
}

// ═══════════════════════════════════════════════════════
// 紫微流月叠加计算
// ═══════════════════════════════════════════════════════

function calcMonthlyZiwei(
  ziweiChart: ZiweiChart | undefined,
  year: number,
  age: number,
): MonthlyZiwei[] {
  if (!ziweiChart) return [];

  const yearGZ = getYearGanzhi(year);
  const liunianGan = yearGZ[0];
  const liunianZhi = yearGZ[1];

  // 流年命宫
  const liunianLayer = calcLiunianMingGong(ziweiChart, liunianGan, liunianZhi);

  // 大限
  const daxianIdx = getDaxianIndexByAge(ziweiChart, age);
  const dx = ziweiChart.daxian[daxianIdx];
  const daxianPalace = dx ? ziweiChart.palaces[dx.palace] : undefined;
  const daxianScore = daxianPalace ? calculatePalaceScoreBreakdown(daxianPalace).finalScore : 50;

  const monthly: MonthlyZiwei[] = [];

  for (let m = 1; m <= 12; m++) {
    // 流月命宫
    const liuyueLayer = calcLiuyueMingGong(ziweiChart, liunianLayer.mingGong, m, liunianGan);
    const palace = ziweiChart.palaces[liuyueLayer.mingGong];

    const mainStars = palace?.mainStars ?? [];
    const brightness = palace?.brightness ?? "空宫";

    // 流月宫主星亮度评分
    let baseScore = 50;
    if (mainStars.length === 0) {
      baseScore = 40;
    } else {
      const brightnessBonus: Record<string, number> = {
        "庙": 25, "旺": 20, "得": 15, "利": 10, "平": 0, "不": -10, "陷": -18,
      };
      baseScore += brightnessBonus[brightness] ?? 0;
    }

    // 四化影响
    const sihua = palace?.sihua ?? [];
    let huaEffect = "无四化";
    let huaModifier = 0;
    if (sihua.length > 0) {
      const parts: string[] = [];
      if (sihua.includes("化禄")) { huaModifier += 12; parts.push("化禄·财禄丰盈"); }
      if (sihua.includes("化权")) { huaModifier += 8; parts.push("化权·权势提升"); }
      if (sihua.includes("化科")) { huaModifier += 6; parts.push("化科·名声显扬"); }
      if (sihua.includes("化忌")) { huaModifier -= 15; parts.push("化忌·阻碍变动"); }
      huaEffect = parts.join("，");
    }

    // 综合评分 = 流月宫主星亮度×0.6 + 大限宫叠加×0.4
    const rawScore = baseScore * 0.6 + daxianScore * 0.4 + huaModifier;
    const score = Math.max(0, Math.min(100, Math.round(rawScore)));

    let summary: string;
    if (score >= 75) summary = `${m}月运势旺盛，诸事顺遂宜积极`;
    else if (score >= 60) summary = `${m}月运势平顺，稳中求进`;
    else if (score >= 45) summary = `${m}月运势平淡，宜守成蓄力`;
    else summary = `${m}月运势低迷，宜韬光养晦`;

    monthly.push({
      month: m,
      palaceName: liuyueLayer.palaceName,
      mainStars,
      score,
      huaEffect,
      summary,
    });
  }

  return monthly;
}

// ═══════════════════════════════════════════════════════
// 交叉验证语义化
// ═══════════════════════════════════════════════════════

const ZIWEI_PALACE_DOMAIN: Record<string, keyof SemanticCrossValidation["domains"]> = {
  "财帛": "wealth", "田宅": "wealth",
  "官禄": "career", "事业": "career",
  "夫妻": "marriage",
  "疾厄": "health", "福德": "health",
};

const SHISHEN_DOMAIN: Record<string, keyof SemanticCrossValidation["domains"]> = {
  "正财": "wealth", "偏财": "wealth",
  "正官": "career", "七杀": "career",
  "正印": "career", "食神": "career",
  "伤官": "marriage", "比肩": "wealth", "劫财": "wealth",
};

function toSignal(score: number, threshold: number = 55): 'positive' | 'negative' | 'neutral' {
  return score >= threshold + 10 ? 'positive' : score < threshold - 10 ? 'negative' : 'neutral';
}

function calcSemanticCrossValidation(
  baziScore: number,
  ziweiScore: number,
  huangjiScore: number,
  shishenCombos: ShishenCombination[],
  ziweiLiunianName: string,
  huangjiHexagram: string,
  tiebanClause: string | null | undefined,
  shaoziClause: string | null | undefined,
): SemanticCrossValidation {
  // ── 财运 ──
  const wealthShishen = shishenCombos.filter(c =>
    c.domain.includes("财") || SHISHEN_DOMAIN[c.liunianShishen] === "wealth");
  const baziWealth = toSignal(
    wealthShishen.length > 0 ? 50 + wealthShishen.reduce((a, c) => a + c.score, 0) : baziScore
  );

  const ziweiWealth = ZIWEI_PALACE_DOMAIN[ziweiLiunianName] === "wealth"
    ? toSignal(ziweiScore) : toSignal(ziweiScore, 65);

  const huaWealthKeywords = ["财", "富", "贵", "禄"];
  const huangjiWealth = toSignal(
    huaWealthKeywords.some(k => huangjiHexagram.includes(k)) ? Math.min(80, huangjiScore + 10) : huangjiScore, 60
  );

  // ── 事业 ──
  const careerShishen = shishenCombos.filter(c =>
    c.domain.includes("事业") || c.domain.includes("官") || SHISHEN_DOMAIN[c.liunianShishen] === "career");
  const baziCareer = toSignal(
    careerShishen.length > 0 ? 50 + careerShishen.reduce((a, c) => a + c.score, 0) : baziScore
  );
  const ziweiCareer = ZIWEI_PALACE_DOMAIN[ziweiLiunianName] === "career"
    ? toSignal(ziweiScore) : toSignal(ziweiScore, 65);
  const huaCareerKeywords = ["官", "仕", "职", "权"];
  const huangjiCareer = toSignal(
    huaCareerKeywords.some(k => huangjiHexagram.includes(k)) ? Math.min(80, huangjiScore + 10) : huangjiScore, 60
  );

  // ── 婚姻 ──
  const marriageShishen = shishenCombos.filter(c =>
    c.domain.includes("婚") || SHISHEN_DOMAIN[c.liunianShishen] === "marriage");
  const baziMarriage = toSignal(
    marriageShishen.length > 0 ? 50 + marriageShishen.reduce((a, c) => a + c.score, 0) : baziScore
  );
  const ziweiMarriage = ZIWEI_PALACE_DOMAIN[ziweiLiunianName] === "marriage"
    ? toSignal(ziweiScore) : toSignal(ziweiScore, 65);
  const huaMarriageKeywords = ["婚", "配", "合", "缘"];
  const huangjiMarriage = toSignal(
    huaMarriageKeywords.some(k => huangjiHexagram.includes(k)) ? Math.min(80, huangjiScore + 10) : huangjiScore, 60
  );

  // ── 健康 ──
  const healthShishen = shishenCombos.filter(c =>
    c.domain.includes("健康") || c.domain.includes("病") || c.domain.includes("寿"));
  const baziHealth = toSignal(
    healthShishen.length > 0 ? 50 + healthShishen.reduce((a, c) => a + c.score, 0) : baziScore
  );
  const ziweiHealth = ZIWEI_PALACE_DOMAIN[ziweiLiunianName] === "health"
    ? toSignal(ziweiScore) : toSignal(ziweiScore, 65);
  const huaHealthKeywords = ["病", "疾", "寿", "安"];
  const huangjiHealth = toSignal(
    huaHealthKeywords.some(k => huangjiHexagram.includes(k)) ? Math.min(80, huangjiScore + 10) : huangjiScore, 60
  );

  // 铁板/邵子领域关键词
  const clauseDomainKw = (clause: string | undefined): Record<string, string> => {
    if (!clause) return {};
    const kw: Record<string, string> = {};
    if (/[财禄富贵田宅]/.test(clause)) kw.wealth = clause.slice(0, 10);
    if (/[官职权仕事业]/.test(clause)) kw.career = clause.slice(0, 10);
    if (/[婚配偶缘夫妻]/.test(clause)) kw.marriage = clause.slice(0, 10);
    if (/[病疾寿安康]/.test(clause)) kw.health = clause.slice(0, 10);
    return kw;
  };
  const tbKw = clauseDomainKw(tiebanClause ?? undefined);
  const szKw = clauseDomainKw(shaoziClause ?? undefined);

  function buildDomain(
    domain: string,
    baziSig: 'positive' | 'negative' | 'neutral',
    ziweiSig: 'positive' | 'negative' | 'neutral',
    huangjiSig: 'positive' | 'negative' | 'neutral',
    tbKey?: string, szKey?: string,
  ): DomainValidation {
    const signals = [baziSig, ziweiSig, huangjiSig];
    const posCount = signals.filter(s => s === 'positive').length;
    const negCount = signals.filter(s => s === 'negative').length;

    let agreement: 'strong' | 'moderate' | 'weak' | 'conflict';
    if (posCount === 3 || negCount === 3) agreement = 'strong';
    else if (posCount >= 2 || negCount >= 2) agreement = 'moderate';
    else if (posCount === 1 && negCount === 1) agreement = 'conflict';
    else agreement = 'weak';

    let consensus: string;
    if (agreement === 'strong' && posCount === 3) consensus = `${domain}运势多系统共振向吉，运势强劲`;
    else if (agreement === 'strong') consensus = `${domain}运势多系统共振向凶，需谨慎防范`;
    else if (agreement === 'moderate' && posCount >= 2) consensus = `${domain}运势偏吉，多数系统看好`;
    else if (agreement === 'moderate') consensus = `${domain}运势偏凶，多数系统警示`;
    else if (agreement === 'conflict') consensus = `${domain}运势吉凶分歧，需综合研判`;
    else consensus = `${domain}运势信号不明朗，宜观望`;

    if (tbKey) consensus += `。铁板：${tbKey}`;
    if (szKey) consensus += `。邵子：${szKey}`;

    return { domain, baziSignal: baziSig, ziweiSignal: ziweiSig, huangjiSignal: huangjiSig,
             tiebanSignal: tbKey, shaoziSignal: szKey, agreement, consensus };
  }

  const domains = {
    wealth:   buildDomain("财运",   baziWealth,   ziweiWealth,   huangjiWealth,   tbKw.wealth,   szKw.wealth),
    career:   buildDomain("事业",   baziCareer,   ziweiCareer,   huangjiCareer,   tbKw.career,   szKw.career),
    marriage: buildDomain("婚姻",   baziMarriage, ziweiMarriage, huangjiMarriage, tbKw.marriage, szKw.marriage),
    health:   buildDomain("健康",   baziHealth,   ziweiHealth,   huangjiHealth,   tbKw.health,   szKw.health),
  };

  const agreementScores = [domains.wealth, domains.career, domains.marriage, domains.health].map(d => {
    if (d.agreement === 'strong') return 1.0;
    if (d.agreement === 'moderate') return 0.7;
    if (d.agreement === 'weak') return 0.4;
    return 0.2;
  });
  const overallAgreement = Math.round((agreementScores.reduce((a, b) => a + b, 0) / 4) * 100) / 100;

  const conflicts: SemanticConflict[] = [];
  for (const [key, d] of Object.entries(domains) as [string, DomainValidation][]) {
    if (d.agreement === 'conflict') {
      const conflicting: string[] = [];
      if (d.baziSignal !== d.ziweiSignal) conflicting.push("八字/紫微");
      if (d.baziSignal !== d.huangjiSignal) conflicting.push("八字/皇极");
      if (d.ziweiSignal !== d.huangjiSignal) conflicting.push("紫微/皇极");
      conflicts.push({ domain: key, description: `${d.domain}领域系统间信号冲突`, systems: conflicting });
    }
  }

  return { domains, overallAgreement, conflicts };
}

// ═══════════════════════════════════════════════════════
// 事件预测概率化
// ═══════════════════════════════════════════════════════

function buildPredictedEvents(
  year: number,
  shishenCombos: ShishenCombination[],
  baziEvents: string[],
  ziweiEvents: string[],
  huangjiHexagram: string,
  huangjiScore: number,
  tiebanClause: string | null | undefined,
  shaoziClause: string | null | undefined,
  monthlyZiwei: MonthlyZiwei[],
): PredictedEvent[] {
  const allPredicted: PredictedEvent[] = [];
  const domainMap: Record<string, keyof SemanticCrossValidation["domains"]> = {
    "财运": "wealth", "事业": "career", "婚姻": "marriage", "健康": "health",
  };

  // 找到分数最高的月份作为时间窗口参考
  const topMonths = [...monthlyZiwei].sort((a, b) => b.score - a.score).slice(0, 3);
  const lowMonths  = [...monthlyZiwei].sort((a, b) => a.score - b.score).slice(0, 3);
  const lunarNames = ["", "正月", "二月", "三月", "四月", "五月", "六月",
                      "七月", "八月", "九月", "十月", "十一月", "十二月"];

  // 十神组合事件
  for (const c of shishenCombos.slice(0, 4)) {
    const domains = Object.keys(domainMap).filter(d => c.domain.includes(d));
    const targetDomain = domains[0] ?? c.domain;
    const numSystems = 1;
    const prob = Math.min(0.95, Math.max(0.15, 0.3 * numSystems + (c.score > 0 ? 0.05 : -0.05)));
    const severity: 'high' | 'medium' | 'low' =
      Math.abs(c.score) >= 7 ? 'high' : Math.abs(c.score) >= 4 ? 'medium' : 'low';
    const timingMonths = topMonths.length > 0
      ? `农历${lunarNames[topMonths[0].month]}至${lunarNames[topMonths[topMonths.length - 1].month]}`
      : "全年";
    allPredicted.push({
      type: c.name, domain: targetDomain, probability: prob, severity, timingWindow: timingMonths,
      evidence: [`流年${c.liunianShishen}遇原局${c.natalShishen}：${c.effect}`],
      systemSources: ["八字"],
    });
  }

  // 八字事件
  for (const e of baziEvents.slice(0, 2)) {
    const domains = Object.keys(domainMap).filter(d => e.includes(d));
    const targetDomain = domains[0] ?? "综合";
    allPredicted.push({
      type: e, domain: targetDomain, probability: 0.4, severity: 'medium', timingWindow: "全年",
      evidence: [e], systemSources: ["八字"],
    });
  }

  // 紫微事件
  for (const e of ziweiEvents.slice(0, 2)) {
    const domains = Object.keys(domainMap).filter(d => e.includes(d));
    let targetDomain = domains[0] ?? "综合";
    if (e.includes("财帛") || e.includes("财运")) targetDomain = "财运";
    else if (e.includes("官禄") || e.includes("事业")) targetDomain = "事业";
    else if (e.includes("夫妻")) targetDomain = "婚姻";
    allPredicted.push({
      type: e, domain: targetDomain, probability: 0.4, severity: 'medium', timingWindow: "全年",
      evidence: [e], systemSources: ["紫微"],
    });
  }

  // 皇极事件
  if (huangjiHexagram && huangjiHexagram !== "未知") {
    const prob = huangjiScore >= 65 ? 0.5 : huangjiScore < 40 ? 0.5 : 0.35;
    const sev: 'high' | 'medium' | 'low' = huangjiScore >= 70 ? 'high' : huangjiScore < 35 ? 'high' : 'medium';
    for (const d of ["财运", "事业", "婚姻", "健康"]) {
      allPredicted.push({
        type: `皇极值年卦·${d}`, domain: d, probability: prob * 0.7, severity: sev,
        timingWindow: "全年",
        evidence: [`值年卦：${huangjiHexagram}`], systemSources: ["皇极"],
      });
    }
  }

  // 铁板/邵子条文事件
  const clauseDomainKw: [RegExp, string][] = [
    [/[财禄富贵]/, "财运"], [/[官职权仕]/, "事业"],
    [/[婚配偶缘]/, "婚姻"], [/[病疾寿安]/, "健康"],
  ];
  if (tiebanClause) {
    for (const [re, d] of clauseDomainKw) {
      if (re.test(tiebanClause)) {
        allPredicted.push({
          type: `铁板条文·${d}`, domain: d, probability: 0.35, severity: 'medium',
          timingWindow: "全年", evidence: [`铁板#${tiebanClause.slice(0, 15)}`], systemSources: ["铁板"],
        });
        break;
      }
    }
  }
  if (shaoziClause) {
    for (const [re, d] of clauseDomainKw) {
      if (re.test(shaoziClause)) {
        allPredicted.push({
          type: `邵子条文·${d}`, domain: d, probability: 0.35, severity: 'medium',
          timingWindow: "全年", evidence: [`邵子#${shaoziClause.slice(0, 15)}`], systemSources: ["邵子"],
        });
        break;
      }
    }
  }

  // ── 按 (type, domain) 合并，计算概率 ──
  const merged: Map<string, PredictedEvent> = new Map();
  for (const e of allPredicted) {
    const key = `${e.type}_${e.domain}`;
    if (merged.has(key)) {
      const existing = merged.get(key)!;
      existing.evidence = [...new Set([...existing.evidence, ...e.evidence])];
      existing.systemSources = [...new Set([...existing.systemSources, ...e.systemSources])];
    } else {
      merged.set(key, { ...e });
    }
  }

  // 概率规则：1系统→30%，2系统→60%，3系统→85%，4+系统→95%
  for (const e of merged.values()) {
    const n = e.systemSources.length;
    if (n === 1) e.probability = Math.max(e.probability, 0.30);
    else if (n === 2) e.probability = Math.max(e.probability, 0.60);
    else if (n === 3) e.probability = Math.max(e.probability, 0.85);
    else if (n >= 4) e.probability = Math.max(e.probability, 0.95);
    e.probability = Math.round(e.probability * 100) / 100;
  }

  return [...merged.values()]
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 8);
}

// ═══════════════════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════════════════

/**
 * 百年大运流年批算 + 交叉验证
 *
 * @param birthData 出生数据
 * @param report 完整命盘报告
 * @param totalYears 计算总年数（默认100）
 * @returns LifecycleReport
 */
export function calculateLifecycle(
  birthData: BirthData,
  report: Partial<FullXMSYReport>,
  totalYears: number = 100,
): LifecycleReport {
  perfStart("[perf] 百年大运流年批算");

  const baziChart = report.astrometricData?.bazi;
  const baziScoring = report.baziScoring;
  const ziweiChart = report.ziweiChart;
  const huangjiResult = report.huangjiResult;
  const tiebanResult = report.tiebanResult;
  const shaoziResult = report.shaoziResult;

  // 如果huangjiResult的yearlyScores范围不够，需要补算
  // 当前calculateHuangji默认range=20（即targetYear±20=41年）
  // 百年需要birthYear到birthYear+100，所以我们需要手动补算
  const birthYear = birthData.year;

  // ── R7 大定数年度等级/评分映射（level → 分数：吉85/小吉70/平50/小凶35/凶25）──
  const DADING_LEVEL_SCORE: Record<string, number> = { "吉": 85, "小吉": 70, "平": 50, "小凶": 35, "凶": 25 };
  const dadingLevelByYear = new Map<number, string>();
  const dadingScoreByYear = new Map<number, number>();
  if (report.dadingResult?.flow) {
    for (const fy of report.dadingResult.flow) {
      if (typeof fy.year === "number" && fy.level) {
        dadingLevelByYear.set(fy.year, fy.level);
        dadingScoreByYear.set(fy.year, DADING_LEVEL_SCORE[fy.level] ?? 50);
      }
    }
  }

  // 扩展皇极逐年数据（如果不够100年）
  let extendedHuangji: HuangjiResult | undefined = huangjiResult;
  if (huangjiResult && huangjiResult.yearlyScores) {
    const minYear = birthYear;
    const maxYear = birthYear + totalYears;
    const existingYears = huangjiResult.yearlyScores;
    const existingMin = Math.min(...existingYears.map((y) => y.year));
    const existingMax = Math.max(...existingYears.map((y) => y.year));

    if (existingMin > minYear || existingMax < maxYear) {
      // 需要扩展——用huangjiResult作为基础，缺失年份后续在calcHuangjiYearly中会插值处理
      // 此处无需重新计算，插值逻辑已在 calcHuangjiYearly 中处理
    }
  }

  // ── 格局转换预计算 ──
  const patternTransitionMap = new Map<number, PatternTransition>();
  if (baziChart && baziScoring && baziChart.majorLucks) {
    const dayunInfos = baziChart.majorLucks.map(l => ({ ganzhi: l.ganzhi, age: l.age }));
    const allPt = detectPatternTransitions(baziChart, baziScoring, dayunInfos);
    for (const pt of allPt) {
      if (pt.transitionType !== '无变化') {
        patternTransitionMap.set(pt.age, pt);
      }
    }
  }

  // ── 逐年计算 ──
  const yearlyAnalyses: YearlyAnalysis[] = [];
  let prevScore = 50;
  let prevDayunGZ: string | undefined;

  for (let age = 0; age <= totalYears; age++) {
    const year = birthYear + age;

    // 1. 八字
    let baziDayun: string | undefined;
    let baziScore = 50;
    let baziYongshenMatch = false;
    let baziEvents: string[] = [];
    const baziLiunian = getYearGanzhi(year);
    const yearGan = baziLiunian[0];
    const yearZhi = baziLiunian[1];

    // 新增分析变量（默认值）
    let liunianShishenCombos: ShishenCombination[] = [];
    let liunianShensha: LiunianShensha[] = [];
    let dynYongshen: DynamicYongshen = { originalYongshen: [], dayunYongshen: "", changed: false, reason: "无大运数据" };
    let dayunTrans: DayunTransition | undefined;

    if (baziChart) {
      const dayun = findCurrentDayun(baziChart, age);
      baziDayun = dayun?.ganzhi;
      const bzResult = calcBaziYearlyScore(baziChart, baziScoring, year, age);
      baziScore = bzResult.score;
      baziYongshenMatch = bzResult.yongshenMatch;
      baziEvents = bzResult.events;

      // ── 新增：十神组合 + 流年神煞 + 动态用神 ──
      liunianShishenCombos = analyzeShishenCombinations(yearGan, baziChart);
      liunianShensha = calcLiunianShensha(yearZhi, baziChart);
      dynYongshen = calcDynamicYongshen(baziChart, baziScoring?.xiElements || [], baziDayun);
      if (prevDayunGZ !== undefined && prevDayunGZ !== baziDayun) {
        dayunTrans = detectDayunTransition(baziChart, age, prevDayunGZ, baziDayun, year);
      }
    }

    // 2. 紫微
    const zwResult = calcZiweiYearly(ziweiChart, age, year);
    const ziweiDaxian = zwResult.daxianName;
    const ziweiLiunian = zwResult.liunianName;
    const ziweiScore = zwResult.score;
    const ziweiEvents = zwResult.events;

    // 3. 皇极
    const hjResult = calcHuangjiYearly(extendedHuangji, birthYear, year);
    const huangjiHexagram = hjResult.hexagram;
    const huangjiScore = hjResult.score;

    // 4. 铁板
    const tbResult = matchTiebanClausePrecise(tiebanResult, year, age);

    // 5. 邵子（基于原命局参数 + 流年干支太玄数）
    const szResult = matchShaoziClausePrecise(shaoziResult, year, age, birthYear);

    // 5b. 七政四余年度评分
    const qzResult = calcQizhengYearlyScore(year, birthData, baziChart, report);
    const qizhengScore = qzResult.score;
    const qizhengNotes = qzResult.notes;

    // 5c. 铁板/邵子评分（从条文匹配结果生成）
    const tiebanScoreVal = tbResult.clause
      ? Math.round((tbResult.matchMethod === 'exact' ? 0.7 : 0.4) * 80 + 20)
      : 50;
    const shaoziScoreVal = szResult.clause
      ? Math.round((szResult.matchMethod === 'exact' ? 0.7 : 0.4) * 80 + 20)
      : 50;

    // 6. 交叉验证（R7：全系统聚合，无数据的系统不参与而非 0 分）
    const cv = calcCrossValidation(
      baziScore, ziweiScore, huangjiScore,
      tbResult.clause, szResult.clause,
      {
        tiebanScore: tiebanScoreVal,
        shaoziScore: shaoziScoreVal,
        dadingScore: dadingScoreByYear.get(year),
        qizhengScore,
        dadingLevel: dadingLevelByYear.get(year),
      },
    );

    // 7. 综合评分（加权：八字28% + 紫微24% + 皇极20% + 七政18% + 交叉验证奖惩）
    const crossValidationBonus = cv.systemAgreement >= 0.8 ? 5 : cv.systemAgreement < 0.4 ? -5 : 0;
    const overallScore = Math.max(0, Math.min(100, Math.round(
      baziScore * 0.28 + ziweiScore * 0.24 + huangjiScore * 0.20 + qizhengScore * 0.18 +
      crossValidationBonus
    )));

    // 8. 趋势判定
    const delta = overallScore - prevScore;
    let overallTrend: "rising" | "stable" | "declining";
    if (delta > 5) overallTrend = "rising";
    else if (delta < -5) overallTrend = "declining";
    else overallTrend = "stable";

    // 9. 详细事件与增强年度总结
    const detailedEvts = buildDetailedEvents(age, year, liunianShishenCombos, liunianShensha, baziEvents);
    const summary = generateEnhancedSummary(age, overallScore, cv, liunianShishenCombos, liunianShensha, dynYongshen, detailedEvts, dayunTrans);

    // 10. 紫微流月叠加
    const monthlyZw = calcMonthlyZiwei(ziweiChart, year, age);

    // 10b. 皇极月度卦历（12个月值月卦）
    const monthlyHj = calculateMonthlyHexagrams(year, birthData).months;

    // 10c. 月度综合评分（从紫微流月提取）
    const monthlyScores: number[] = monthlyZw
      ? monthlyZw.map(m => m.score)
      : Array(12).fill(50);

    // 11. 语义化交叉验证
    const semanticCv = calcSemanticCrossValidation(
      baziScore, ziweiScore, huangjiScore,
      liunianShishenCombos, ziweiLiunian, huangjiHexagram,
      tbResult.clause, szResult.clause,
    );

    // 12. 概率化事件预测
    const predictedEvts = buildPredictedEvents(
      year, liunianShishenCombos, baziEvents, ziweiEvents,
      huangjiHexagram, huangjiScore,
      tbResult.clause, szResult.clause, monthlyZw,
    );

    // ── 新增：增强八字流年（完整十神+刑冲合害）──
    let enhancedBazi: EnhancedBaziLiunian | undefined;
    if (baziChart) {
      enhancedBazi = computeEnhancedBaziLiunian(baziChart, yearGan, yearZhi);
    }

    // ── 新增：太岁规则分析（三命通会）──
    let taisuiResult: TaisuiResult | undefined;
    if (baziChart && baziDayun) {
      taisuiResult = analyzeTaisui(baziChart.day, baziLiunian, baziDayun, baziChart);
    }

    // ── 新增：八字流月分析（12个月）──
    let liuyueResult: LiuyueAnalysis[] | undefined;
    try {
      if (baziChart) {
        liuyueResult = analyzeLiuyue(baziChart, year, baziDayun || "");
      }
    } catch { /* 流月分析异常时静默跳过 */ }

    // ── 新增：八字古籍断语检索 ──
    const baziPassages = baziChart
      ? findBaziYearlyPassages(yearGan, yearZhi, baziChart, liunianShishenCombos, liunianShensha)
      : [];

    // ── 新增：紫微古籍断语检索 ──
    const ziweiPassages = findZiweiYearlyPassages(ziweiLiunian, ziweiDaxian || "", ziweiEvents);

    yearlyAnalyses.push({
      age, year,
      baziDayun, baziLiunian, baziScore, baziYongshenMatch, baziEvents,
      ziweiDaxian, ziweiLiunian, ziweiScore, ziweiEvents,
      huangjiHexagram, huangjiScore,
      tiebanClauseId: tbResult.clauseId ?? undefined, tiebanClause: tbResult.clause ?? undefined,
      shaoziClauseId: szResult.clauseId ?? undefined, shaoziClause: szResult.clause ?? undefined,
      tiebanPrecise: tbResult, shaoziPrecise: szResult,
      patternTransition: patternTransitionMap.get(age),
      crossValidation: cv, overallScore, overallTrend, summary,
      shishenCombinations: liunianShishenCombos,
      liunianShensha: liunianShensha,
      dynamicYongshen: dynYongshen,
      dayunTransition: dayunTrans,
      detailedEvents: detailedEvts,
      monthlyZiwei: monthlyZw,
      monthlyHuangji: monthlyHj,
      semanticCrossValidation: semanticCv,
      predictedEvents: predictedEvts,
      enhancedBazi,
      taisuiResult,
      liuyue: liuyueResult,
      qizhengScore,
      qizhengNotes,
      baziPassages: baziPassages.length > 0 ? baziPassages : undefined,
      ziweiPassages: ziweiPassages.length > 0 ? ziweiPassages : undefined,
      monthlyScores,
      tiebanScore: tiebanScoreVal,
      shaoziScore: shaoziScoreVal,
      dadingScore: dadingScoreByYear.get(year),
      dadingLevel: dadingLevelByYear.get(year),
    });

    prevScore = overallScore;
    prevDayunGZ = baziDayun;
  }

  // ── 大运级汇总 ──
  const dayunAnalyses = baziChart
    ? buildDayunAnalyses(baziChart, baziScoring, ziweiChart, yearlyAnalyses, birthYear, dadingLevelByYear)
    : [];

  // ── 峰值/谷底/转折年份 ──
  const sorted = [...yearlyAnalyses].sort((a, b) => b.overallScore - a.overallScore);
  const peakYears = sorted.slice(0, 5);
  const troughYears = sorted.slice(-5).reverse();

  const turningPoints: YearlyAnalysis[] = [];
  for (let i = 1; i < yearlyAnalyses.length; i++) {
    const delta = Math.abs(yearlyAnalyses[i].overallScore - yearlyAnalyses[i - 1].overallScore);
    if (delta > 15) turningPoints.push(yearlyAnalyses[i]);
  }

  perfEnd("[perf] 百年大运流年批算");

  return {
    totalYears,
    dayunAnalyses,
    yearlyAnalyses,
    peakYears,
    troughYears,
    turningPoints,
  };
}
