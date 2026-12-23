/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 时辰敏感性分析器 (Bazi Hour Sensitivity Analyzer)
 *
 * 对12个时辰分别运行八字排盘、评分、格局、用神引擎，
 * 综合对比不同时辰下的命盘差异，评估时辰准确性。
 *
 * 核心逻辑：
 *   1. 对12个时辰分别调用 calculateBazi 获取排盘
 *   2. 对每个时辰调用 calculateBaziScoring 获取评分
 *   3. 对每个时辰调用 detectBaziPatterns 获取格局
 *   4. 对每个时辰调用 analyzeYongShen 获取用神
 *   5. 如果有已知事件，对比每个时辰下的大运流年与事件的匹配度
 *   6. 计算每个时辰的综合匹配分
 *   7. 评估时辰确定性
 */

import {
  calculateBazi,
  type BaziChart,
} from "./bazi_engine.ts";
import {
  calculateBaziScoring,
  type BaziScoring,
} from "./bazi_scoring.ts";
import {
  detectBaziPatterns,
  type DetectedBaziPattern,
} from "./bazi_patterns.ts";
import {
  analyzeYongShen,
  type YongShenAnalysis,
} from "./bazi_yongshen.ts";
import { DEFAULT_LONGITUDE, DEFAULT_LATITUDE } from "../constants.ts";

// ============================================================
// 一、接口定义
// ============================================================

/** 已知人生事件（用于时辰匹配度评估） */
export interface KnownEventForHour {
  year: number;
  age: number;
  type: string;
  description: string;
  /** 事件吉凶方向（用户主观判断）: "吉" | "凶" | "平" */
  direction?: "吉" | "凶" | "平";
}

/** 已知六亲信息 */
export interface KnownKinshipForHour {
  fatherZodiac?: string;
  motherZodiac?: string;
  spouseZodiac?: string;
  siblingCount?: number;
  childrenCount?: number;
}

/** 单个时辰的对比数据 */
export interface HourComparison {
  /** 时辰编号 0=子, 1=丑, ... 11=亥 */
  hour: number;
  /** 时辰名称 */
  hourName: string;
  /** 时辰范围 */
  hourRange: string;
  /** 该时辰的四柱 */
  pillars: string;
  /** 格局名 */
  pattern: string;
  /** 用神 */
  yongshen: string;
  /** 五维评分总分 */
  score: number;
  /** 旺衰等级 */
  wangshuaiLevel: string;
  /** 大运序列 */
  dayunSequence: string[];
  /** 与已知事件的匹配度 (0-100) */
  eventMatchScore: number;
  /** 关键差异（与其他时辰的关键差异） */
  keyDifferences: string[];
  /** 激活的格局列表 */
  detectedPatterns: DetectedBaziPattern[];
  /** 用神分析详情 */
  yongshenAnalysis?: YongShenAnalysis;
}

/** 时辰敏感性分析总结果 */
export interface HourSensitivityResult {
  /** 出生数据 */
  birthData: {
    year: number;
    month: number;
    day: number;
    hour: number;
    gender: string;
  };
  /** 当前时辰 (0-11) */
  currentHour: number;
  /** 当前四柱 "甲子 丙子 戊寅 丁巳" */
  currentPillars: string;

  /** 12个时辰的对比 */
  hourComparisons: HourComparison[];

  /** 时辰确定性评估 */
  certainty: "high" | "medium" | "low";
  /** 确定性评分 (0-100) */
  certaintyScore: number;
  /** 确定性理由 */
  reason: string;

  /** 推荐时辰 */
  recommendedHour: number;
  /** 推荐时辰名 */
  recommendedHourName: string;
  /** 建议 */
  recommendation: string;
}

// ============================================================
// 二、常量
// ============================================================

const HOUR_NAMES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const HOUR_RANGES = [
  "23:00-01:00", "01:00-03:00", "03:00-05:00", "05:00-07:00",
  "07:00-09:00", "09:00-11:00", "11:00-13:00", "13:00-15:00",
  "15:00-17:00", "17:00-19:00", "19:00-21:00", "21:00-23:00",
];
/** 每个时辰的代表小时（取中间时刻） */
const REPRESENTATIVE_HOURS = [0, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21];

const ZODIAC_SIGNS = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"];

// ============================================================
// 三、辅助函数
// ============================================================

/** 将BaziChart的四柱格式化为字符串 */
function formatPillars(chart: BaziChart): string {
  return `${chart.year.ganzhi} ${chart.month.ganzhi} ${chart.day.ganzhi} ${chart.hour.ganzhi}`;
}

/** 根据时辰编号构造日期时间字符串 */
function buildDateStr(
  year: number, month: number, day: number, shichen: number,
): string {
  const hour = REPRESENTATIVE_HOURS[shichen];
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:30:00`;
}

/** 获取指定年龄的大运流年分值 */
function getDayunScoreAtAge(scoring: BaziScoring, age: number): number {
  if (!scoring.dayunScores || scoring.dayunScores.length === 0) return 50;
  for (const du of scoring.dayunScores) {
    if (age >= du.startAge && age <= du.endAge) {
      const idx = age - du.startAge;
      return du.yearlyScores[idx] ?? du.score;
    }
  }
  return 50;
}

/** 根据事件方向和大运分值计算匹配度 */
function calculateEventMatchScore(
  scoring: BaziScoring,
  events: KnownEventForHour[],
): number {
  if (events.length === 0) return 50; // 无事件时返回中性分

  let totalMatch = 0;
  for (const event of events) {
    const dayunScore = getDayunScoreAtAge(scoring, event.age);
    // 事件方向与分值匹配度
    if (event.direction === "吉") {
      // 吉事：大运分越高越匹配
      totalMatch += Math.min(100, dayunScore * 1.2);
    } else if (event.direction === "凶") {
      // 凶事：大运分越低越匹配（低分应验凶事）
      totalMatch += Math.min(100, (100 - dayunScore) * 1.2);
    } else {
      // 无方向：按分值离中性(50)的距离打分
      totalMatch += 50 + Math.abs(dayunScore - 50) * 0.5;
    }
  }
  return Math.round(totalMatch / events.length);
}

/** 从12个时辰结果中提取关键差异 */
function extractKeyDifferences(
  shichen: number,
  allScores: number[],
  allPatterns: string[],
  allYongshen: string[],
  allWangshuai: string[],
): string[] {
  const diffs: string[] = [];
  const myScore = allScores[shichen];
  const myPattern = allPatterns[shichen];
  const myYongshen = allYongshen[shichen];
  const myWangshuai = allWangshuai[shichen];

  // 1. 评分差异：与均值的偏差
  const avg = allScores.reduce((a, b) => a + b, 0) / allScores.length;
  const deviation = myScore - avg;
  if (Math.abs(deviation) > 10) {
    diffs.push(`评分${deviation > 0 ? "高于" : "低于"}均值${Math.abs(deviation).toFixed(1)}分`);
  }

  // 2. 格局独特性
  const patternCount: Record<string, number> = {};
  for (const p of allPatterns) {
    patternCount[p] = (patternCount[p] || 0) + 1;
  }
  if (patternCount[myPattern] <= 2) {
    diffs.push(`格局「${myPattern}」仅${patternCount[myPattern]}个时辰出现`);
  }

  // 3. 用神差异
  const yongshenCount: Record<string, number> = {};
  for (const y of allYongshen) {
    yongshenCount[y] = (yongshenCount[y] || 0) + 1;
  }
  if (yongshenCount[myYongshen] <= 2) {
    diffs.push(`用神「${myYongshen}」仅${yongshenCount[myYongshen]}个时辰取此`);
  }

  // 4. 旺衰等级差异
  const wsCount: Record<string, number> = {};
  for (const w of allWangshuai) {
    wsCount[w] = (wsCount[w] || 0) + 1;
  }
  if (wsCount[myWangshuai] <= 2) {
    diffs.push(`旺衰「${myWangshuai}」仅${wsCount[myWangshuai]}个时辰为此等级`);
  }

  return diffs;
}

// ============================================================
// 四、主函数：时辰敏感性分析
// ============================================================

/**
 * 分析时辰敏感性
 *
 * 对12个时辰分别运行八字全套引擎（排盘/评分/格局/用神），
 * 综合对比各时辰的命盘差异，评估当前时辰的确定性。
 *
 * @param birthYear  出生公历年
 * @param birthMonth 出生公历月
 * @param birthDay   出生公历日
 * @param hour       当前时辰编号 (0=子, 1=丑, ... 11=亥)
 * @param gender     性别 "男" | "女"
 * @param knownEvents  已知人生事件（可选，用于匹配度评估）
 * @param knownKinship 已知六亲信息（可选，目前预留）
 * @param longitude  经度（可选，默认杭州）
 * @param latitude   纬度（可选，默认杭州）
 * @returns HourSensitivityResult 时辰敏感性分析结果
 */
export function analyzeHourSensitivity(
  birthYear: number,
  birthMonth: number,
  birthDay: number,
  hour: number,
  gender: string,
  knownEvents?: KnownEventForHour[],
  knownKinship?: KnownKinshipForHour,
  longitude?: number,
  latitude?: number,
): HourSensitivityResult {
  const lng = longitude ?? DEFAULT_LONGITUDE;
  const lat = latitude ?? DEFAULT_LATITUDE;
  const tz = "Asia/Shanghai";
  const events = knownEvents ?? [];
  void knownKinship; // 预留：后续可扩展六亲匹配

  // ── 1. 对12个时辰分别排盘 ──
  interface HourEngineData {
    chart: BaziChart;
    scoring: BaziScoring;
    patterns: DetectedBaziPattern[];
    yongshen: YongShenAnalysis;
  }

  const hourData: (HourEngineData | null)[] = [];

  for (let shichen = 0; shichen < 12; shichen++) {
    try {
      const dateStr = buildDateStr(birthYear, birthMonth, birthDay, shichen);
      // B3485：12 时辰批量排盘只需结构对比（四柱/十神/格局/用神），跳过 887 条 enriched 断语
      const chart = calculateBazi(dateStr, lng, lat, tz, gender, true, { skipAncientReadings: true });
      const scoring = calculateBaziScoring(chart);
      const patterns = detectBaziPatterns(chart, scoring);
      const yongshen = analyzeYongShen(chart, scoring);

      hourData.push({ chart, scoring, patterns, yongshen });
    } catch (err) {
      console.warn(`时辰敏感性分析[${HOUR_NAMES[shichen]}时] 排盘失败:`, err);
      hourData.push(null);
    }
  }

  // ── 2. 构建比较数据 ──
  const allScores: number[] = [];
  const allPatterns: string[] = [];
  const allYongshen: string[] = [];
  const allWangshuai: string[] = [];

  const comparisons: HourComparison[] = [];

  for (let shichen = 0; shichen < 12; shichen++) {
    const data = hourData[shichen];
    if (!data) {
      allScores.push(0);
      allPatterns.push("排盘失败");
      allYongshen.push("未知");
      allWangshuai.push("未知");
      comparisons.push({
        hour: shichen,
        hourName: HOUR_NAMES[shichen],
        hourRange: HOUR_RANGES[shichen],
        pillars: "排盘失败",
        pattern: "排盘失败",
        yongshen: "未知",
        score: 0,
        wangshuaiLevel: "未知",
        dayunSequence: [],
        eventMatchScore: 0,
        keyDifferences: [],
        detectedPatterns: [],
      });
      continue;
    }

    const { chart, scoring, patterns, yongshen } = data;
    const pillars = formatPillars(chart);
    const patternName = scoring.geJuName ||
      (patterns.length > 0 ? patterns[0].patternName : "普通格");
    const yongshenName = yongshen.primaryYongShen || "未定";
    const wsLevel = scoring.wangshuaiLevel;

    allScores.push(scoring.pillarSum);
    allPatterns.push(patternName);
    allYongshen.push(yongshenName);
    allWangshuai.push(wsLevel);

    const dayunSeq = chart.majorLucks.map((l) => l.ganzhi);
    const eventMatch = calculateEventMatchScore(scoring, events);

    comparisons.push({
      hour: shichen,
      hourName: HOUR_NAMES[shichen],
      hourRange: HOUR_RANGES[shichen],
      pillars,
      pattern: patternName,
      yongshen: yongshenName,
      score: scoring.pillarSum,
      wangshuaiLevel: wsLevel,
      dayunSequence: dayunSeq,
      eventMatchScore: eventMatch,
      keyDifferences: [], // 后续填充
      detectedPatterns: patterns,
      yongshenAnalysis: yongshen,
    });
  }

  // ── 3. 提取关键差异 ──
  for (let shichen = 0; shichen < 12; shichen++) {
    comparisons[shichen].keyDifferences = extractKeyDifferences(
      shichen, allScores, allPatterns, allYongshen, allWangshuai,
    );
  }

  // ── 4. 综合评分排序 ──
  // 综合分 = 五维总分 * 0.3 + 事件匹配分 * 0.7（有事件时）
  // 综合分 = 五维总分（无事件时）
  const hasEvents = events.length > 0;
  const compositeScores = comparisons.map((c) => {
    if (hasEvents) {
      return Math.round(c.score * 0.3 + c.eventMatchScore * 0.7);
    }
    return c.score;
  });

  // 找最高分和次高分
  const sortedIndices = compositeScores
    .map((score, idx) => ({ score, idx }))
    .sort((a, b) => b.score - a.score);

  const topScore = sortedIndices[0]?.score ?? 0;
  const secondScore = sortedIndices[1]?.score ?? 0;
  const topHourIdx = sortedIndices[0]?.idx ?? hour;
  const gap = topScore - secondScore;

  // ── 5. 评估确定性 ──
  let certainty: "high" | "medium" | "low";
  let certaintyScore: number;
  let reason: string;

  if (gap > 20) {
    certainty = "high";
    certaintyScore = Math.min(100, 60 + gap);
    reason = `最佳时辰「${HOUR_NAMES[topHourIdx]}」综合分${topScore}，领先次高分${secondScore}达${gap}分，时辰确定性高`;
  } else if (gap >= 10) {
    certainty = "medium";
    certaintyScore = Math.min(90, 40 + gap);
    reason = `最佳时辰「${HOUR_NAMES[topHourIdx]}」综合分${topScore}，领先次高分${secondScore}仅${gap}分，时辰确定性中等`;
  } else {
    certainty = "low";
    certaintyScore = Math.max(10, gap * 3);
    reason = `最佳时辰「${HOUR_NAMES[topHourIdx]}」综合分${topScore}与次高分${secondScore}差距仅${gap}分，时辰确定性低，建议提供更多已知事件`;
  }

  // 当前时辰是否就是推荐时辰
  const currentIsTop = topHourIdx === hour;
  if (!currentIsTop && certainty === "high") {
    reason += `。当前时辰「${HOUR_NAMES[hour]}」与推荐时辰「${HOUR_NAMES[topHourIdx]}」不同，建议核实时辰`;
  }

  // ── 6. 生成建议 ──
  let recommendation: string;
  if (certainty === "high" && currentIsTop) {
    recommendation = `当前时辰「${HOUR_NAMES[hour]}」(${HOUR_RANGES[hour]})与系统分析高度一致，时辰可信度高。`;
  } else if (certainty === "high") {
    recommendation = `系统推荐时辰「${HOUR_NAMES[topHourIdx]}」(${HOUR_RANGES[topHourIdx]})，与当前时辰「${HOUR_NAMES[hour]}」不同。建议以推荐时辰重新排盘验证。`;
  } else if (certainty === "medium") {
    recommendation = `系统倾向时辰「${HOUR_NAMES[topHourIdx]}」(${HOUR_RANGES[topHourIdx]})，但确定性中等。建议补充更多已知事件以提高准确性。`;
  } else {
    const top3 = sortedIndices.slice(0, 3).map((s) =>
      `${HOUR_NAMES[s.idx]}时(${s.score}分)`,
    ).join("、");
    recommendation = `时辰区分度较低，候选时辰：${top3}。建议提供婚姻、生育、事业变动等具体事件以精确锁定。`;
  }

  // 当前时辰四柱
  const currentData = hourData[hour];
  const currentPillars = currentData
    ? formatPillars(currentData.chart)
    : "排盘失败";

  return {
    birthData: { year: birthYear, month: birthMonth, day: birthDay, hour, gender },
    currentHour: hour,
    currentPillars,
    hourComparisons: comparisons,
    certainty,
    certaintyScore,
    reason,
    recommendedHour: topHourIdx,
    recommendedHourName: HOUR_NAMES[topHourIdx],
    recommendation,
  };
}
