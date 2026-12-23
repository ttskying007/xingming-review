/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 每日/每周运势推送引擎
 *
 * 基于紫微斗数流日系统（calcTransit）和飞星四化（calcLiuriFlyingStar），
 * 生成每日运势摘要、各维度评分及幸运属性。
 */

import type { ZiweiChart } from "./ziwei/ziwei_engine.ts";
import {
  calcTransit,
  getDayGanzhi,
  getLiuyueGan,
  type TransitParams,
  type TransitResult,
} from "./ziwei/ziwei_transit.ts";
import {
  calcLiuriFlyingStar,
  type FlyingStarLayer,
} from "./ziwei/ziwei_flying_star.ts";
import { PALACE_NAMES, PALACE_INDEX } from "./ziwei/ziwei_palace_config.ts";

// ============================================================================
// 类型定义
// ============================================================================

export type FortuneRating = "大吉" | "中吉" | "小吉" | "平" | "小凶" | "中凶" | "大凶";

export interface DailyFortune {
  date: Date;
  overall: FortuneRating;
  career: FortuneRating;
  wealth: FortuneRating;
  love: FortuneRating;
  health: FortuneRating;

  luckyColor: string;
  luckyDirection: string;
  luckyNumber: number;
  avoidDirection: string;

  summary: string;
  advice: string;

  /** B1096 诚实化（红线 5）：summary/advice/lucky* 为模板采样，须明示 */
  simulated?: boolean;
  disclaimer?: string;

  liuriMingGong?: string;
  liuriFlyingStar?: string;
  dailyBranch?: string;
  taiSuiRelation?: string;
}

export interface WeeklyFortune {
  weekStart: Date;
  weekEnd: Date;
  overall: FortuneRating;
  dailyBreakdown: DailyFortune[];
  weeklySummary: string;
  weeklyAdvice: string;
  bestDay: number;
  worstDay: number;
}

// ============================================================================
// 常量
// ============================================================================

const TIANGAN_LIST = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const DIZHI_LIST = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

const WEEKDAY_NAMES = ["日", "一", "二", "三", "四", "五", "六"];

/** 运势评级对应数值（用于加权平均后转换回评级） */
const RATING_VALUES: Record<FortuneRating, number> = {
  "大吉": 6, "中吉": 5, "小吉": 4, "平": 3, "小凶": 2, "中凶": 1, "大凶": 0,
};
const RATING_LABELS: FortuneRating[] = ["大凶", "中凶", "小凶", "平", "小吉", "中吉", "大吉"];

/** 幸运色池（按五行分组） */
const LUCKY_COLORS_BY_ELEMENT: Record<string, string[]> = {
  "木": ["绿色", "青色", "翠绿"],
  "火": ["红色", "紫色", "粉红"],
  "土": ["黄色", "棕色", "米色"],
  "金": ["白色", "银色", "金色"],
  "水": ["黑色", "蓝色", "深蓝"],
};
const ALL_COLORS = Object.values(LUCKY_COLORS_BY_ELEMENT).flat();

/** 方位池（按地支） */
const DIRECTION_MAP: Record<string, string> = {
  "子": "北方", "丑": "东北偏北", "寅": "东北偏东", "卯": "东方",
  "辰": "东南偏东", "巳": "东南偏南", "午": "南方", "未": "西南偏南",
  "申": "西南偏西", "酉": "西方", "戌": "西北偏西", "亥": "西北偏北",
};

/** 维度→对应宫位名 */
const DIMENSION_PALACE: Record<string, string> = {
  career: "官禄",
  wealth: "财帛",
  love: "夫妻",
  health: "疾厄",
};

// ============================================================================
// 辅助函数
// ============================================================================

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/** 由公历年份推算年干支 */
function getYearGanzhi(year: number): { gan: string; zhi: string } {
  const ganIdx = mod(year - 4, 10);
  const zhiIdx = mod(year - 4, 12);
  return { gan: TIANGAN_LIST[ganIdx], zhi: DIZHI_LIST[zhiIdx] };
}

/**
 * 简化版阳历→农历近似
 * 返回 { lunarMonth (1-12), lunarDay (1-30), lunarYear }
 *
 * 算法：以当年立春（约2月4日）为农历新年分界点近似推算，
 * 每月约29.53天，仅供运势引擎使用，非精确历法。
 */
function approxLunarDate(solarDate: Date): { lunarYear: number; lunarMonth: number; lunarDay: number } {
  const year = solarDate.getFullYear();
  // 近似：农历新年约在1月29日~2月12日之间，取2月4日（立春）为中点
  const lunarNewYearApprox = new Date(year, 1, 4); // Feb 4
  let effectiveYear = year;
  let baseDate = lunarNewYearApprox;

  if (solarDate < lunarNewYearApprox) {
    effectiveYear = year - 1;
    baseDate = new Date(effectiveYear, 1, 4);
  }

  const diffMs = solarDate.getTime() - baseDate.getTime();
  const diffDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));

  const lunarMonth = Math.min(12, Math.floor(diffDays / 29.53) + 1);
  const lunarDay = Math.min(30, (diffDays % 30) + 1);

  return { lunarYear: effectiveYear, lunarMonth, lunarDay };
}

/** 由评分数值转为评级 */
function valueToRating(value: number): FortuneRating {
  const clamped = Math.max(0, Math.min(6, Math.round(value)));
  return RATING_LABELS[clamped];
}

/** 获取日干对应的五行 */
function dayGanElement(gan: string): string {
  const map: Record<string, string> = {
    "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土",
    "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水",
  };
  return map[gan] || "土";
}

/** 获取日支对应的方位 */
function dayZhiDirection(zhi: string): string {
  return DIRECTION_MAP[zhi] || "中央";
}

/** 简易哈希：基于日期生成伪随机种子 */
function dateHash(date: Date): number {
  const d = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  return ((d * 2654435761) >>> 0) % 1000;
}

// ============================================================================
// 核心评分算法
// ============================================================================

/**
 * 计算某维度的运势评分
 *
 * @param chart 本命盘
 * @param transitResult 流运推算结果
 * @param liuriLayer 流日四化层
 * @param dimension 维度名（career/wealth/love/health）
 * @param dayGanzhi 日干支
 */
function calculateDimensionScore(
  chart: ZiweiChart,
  transitResult: TransitResult,
  liuriLayer: FlyingStarLayer,
  dimension: string,
  dayGanzhi: { gan: string; zhi: string },
): number {
  const palaceName = DIMENSION_PALACE[dimension];
  if (!palaceName) return 3; // 默认"平"

  const palaceIdx = PALACE_INDEX[palaceName]; // 事项宫序号 (0-11)
  if (palaceIdx === undefined) return 3;

  // 该维度在本命盘中的宫位索引
  const chartPalaceIdx = mod(chart.mingGong + palaceIdx, 12);
  const palace = chart.palaces[chartPalaceIdx];

  let score = 3.0; // 基准 = "平"

  // --- 1. 流日命宫与该宫位的关系 (±1.5) ---
  const liuriMingGong = transitResult.liuri.mingGong;
  const distance = mod(liuriMingGong - chartPalaceIdx, 12);
  if (distance === 0) {
    // 流日命宫正好落在该宫 → 大吉
    score += 1.5;
  } else if (distance === 4 || distance === 8) {
    // 三合位 → 中吉
    score += 0.8;
  } else if (distance === 6) {
    // 对宫 → 小吉
    score += 0.3;
  } else if (distance === 3 || distance === 9) {
    // 四正冲 → 小凶
    score -= 0.5;
  }

  // --- 2. 流日四化与该宫位星曜的交互 (±2.0) ---
  const huaTypes = ["化禄", "化权", "化科", "化忌"] as const;
  for (const hua of huaTypes) {
    const entry = liuriLayer.palaceMap[hua];
    if (entry.palace === chartPalaceIdx) {
      if (hua === "化禄") score += 1.2;
      else if (hua === "化权") score += 0.6;
      else if (hua === "化科") score += 0.8;
      else if (hua === "化忌") score -= 1.5;
    }
  }

  // --- 3. 流月叠加评估 (±0.5) ---
  if (transitResult.liuyueOverlay.assessment === "auspicious") {
    score += 0.4;
  } else if (transitResult.liuyueOverlay.assessment === "inauspicious") {
    score -= 0.4;
  }

  // --- 4. 本命宫星曜品质加成 (±0.5) ---
  const mainStarCount = palace.mainStars.length;
  const shaStarCount = palace.shaStars.length;
  if (mainStarCount >= 2 && shaStarCount === 0) {
    score += 0.3;
  } else if (shaStarCount >= 2 && mainStarCount === 0) {
    score -= 0.3;
  }

  // --- 5. 日干支与该宫的微妙影响（增加变化性）(±0.3) ---
  const ganYinYang = TIANGAN_LIST.indexOf(dayGanzhi.gan) % 2 === 0 ? "阳" : "阴";
  const palaceDizhiIdx = mod(chartPalaceIdx, 12);
  const palaceYinYang = palaceDizhiIdx % 2 === 0 ? "阳" : "阴";
  if (ganYinYang === palaceYinYang) {
    score += 0.15; // 阴阳同气略吉
  } else {
    score -= 0.1;
  }

  return Math.max(0, Math.min(6, score));
}

// ============================================================================
// 文本生成
// ============================================================================

const SUMMARY_TEMPLATES: Record<string, string[]> = {
  "大吉": [
    "今日星象大吉，诸事顺遂，贵人运旺盛，把握机遇可事半功倍。",
    "吉星高照，运势如虹，行动力强，适合积极开拓新领域。",
    "天时地利人和齐聚，今日宜大胆行动，好运自然来。",
  ],
  "中吉": [
    "运势良好，努力付出可见回报，适合稳步推进重要计划。",
    "吉象明显，做事有贵人暗中相助，宜主动出击。",
    "星象偏吉，头脑清晰判断力强，利于决策和谈判。",
  ],
  "小吉": [
    "运势平稳偏吉，小有所获，宜处理日常事务和维护关系。",
    "星象尚可，脚踏实地行事，避免冒进可保安稳。",
    "整体平顺，适合蓄势待发，做好手头之事。",
  ],
  "平": [
    "运势平稳，无大吉大凶，宜守不宜攻，做好本分即可。",
    "星象平和，波澜不大，适合思考和规划而非行动。",
    "平平淡淡的一天，保持平常心，顺势而为。",
  ],
  "小凶": [
    "运势略低，行事需谨慎，避免冲动决策，以静制动为宜。",
    "星象偏弱，易遇小阻碍，不宜开展新计划，守成为上。",
    "今日运势欠佳，注意控制情绪，凡事三思而后行。",
  ],
  "中凶": [
    "运势低迷，诸事不顺，宜韬光养晦，避免重大决定。",
    "凶象显现，口舌是非较多，谨言慎行为上策。",
    "星象不利，易受外力干扰，保持低调可减少损失。",
  ],
  "大凶": [
    "运势极弱，万事不宜，今日宜静不宜动，修身养性为上。",
    "凶星当头，诸事暂缓为佳，切勿强行推进以免损失。",
    "天时不利，守静待变，避免一切重要决策和冒险行为。",
  ],
};

const DIMENSION_ADVICE: Record<string, Record<string, string[]>> = {
  career: {
    "吉": ["事业上适合主动出击，洽谈合作、争取晋升皆宜。领导赏识，同事配合，工作效率倍增。", "今日职场运势强劲，展现才华的好时机，提案汇报容易获得认可。"],
    "平": ["事业上宜稳扎稳打，按部就班完成既定任务，不宜贸然求变。", "工作中保持专注，避免分心，今日适合处理细节性事务。"],
    "凶": ["事业上需谨慎行事，避免与上司同事产生冲突，低调做事为宜。", "不宜在今日做重大职业决策或签署合同，缓一缓更稳妥。"],
  },
  wealth: {
    "吉": ["财运亨通，正财偏财皆有进账之象，可适当把握投资机会。", "今日利于理财规划，收入渠道拓宽，量入为出可积累财富。"],
    "平": ["财运平淡，收支基本持平，不建议大额消费或投机行为。", "理财宜保守，量入为出，做好日常开销管理即可。"],
    "凶": ["财运不佳，须防破财之象，避免借贷和高风险投资。", "今日不宜购物消费或签订合同，注意保管财物防意外损失。"],
  },
  love: {
    "吉": ["感情运势大好，单身者桃花旺盛，已有伴侣者感情升温甜蜜。", "今日适合表达心意、约会见面，感情上会有美好的回应。"],
    "平": ["感情平稳，无太大波澜，适合日常相处和沟通，增进了解。", "今日感情运一般，保持真诚沟通即可，不必刻意追求浪漫。"],
    "凶": ["感情上易有摩擦争吵，需多包容理解，避免翻旧账或钻牛角尖。", "今日不宜表白或处理感情纠纷，冷静期更适合自我反思。"],
  },
  health: {
    "吉": ["身体状态良好，精力充沛，适合运动锻炼和户外活动。", "健康状况佳，适合制定养生计划，调理饮食可事半功倍。"],
    "平": ["健康状况一般，注意作息规律，避免过度劳累。", "身体无大碍但需防小疾，饮食清淡、保证睡眠为上。"],
    "凶": ["健康运偏弱，易感疲劳或旧疾复发，注意休息和饮食卫生。", "今日不宜剧烈运动或熬夜，保持充足睡眠和放松心态。"],
  },
};

function pickTemplate<T>(arr: T[], seed: number): T {
  return arr[mod(seed, arr.length)];
}

function generateSummary(rating: FortuneRating, seed: number): string {
  const templates = SUMMARY_TEMPLATES[rating] || SUMMARY_TEMPLATES["平"];
  return pickTemplate(templates, seed);
}

function generateDimensionAdvice(dimension: string, rating: FortuneRating, seed: number): string {
  const group = rating === "大吉" || rating === "中吉" || rating === "小吉"
    ? "吉"
    : rating === "平"
      ? "平"
      : "凶";
  const templates = DIMENSION_ADVICE[dimension]?.[group] || ["保持平常心，顺其自然。"];
  return pickTemplate(templates, seed);
}

function generateAdvice(
  overall: FortuneRating,
  career: FortuneRating,
  wealth: FortuneRating,
  love: FortuneRating,
  health: FortuneRating,
  seed: number,
): string {
  const parts: string[] = [];
  const dims: [string, FortuneRating][] = [
    ["career", career], ["wealth", wealth], ["love", love], ["health", health],
  ];
  // 取最需要关注的维度（评分最低或最高）
  const sorted = [...dims].sort((a, b) => RATING_VALUES[a[1]] - RATING_VALUES[b[1]]);
  const weakest = sorted[0];
  const strongest = sorted[sorted.length - 1];

  const weakLabel: Record<string, string> = { career: "事业", wealth: "财运", love: "感情", health: "健康" };

  parts.push(generateDimensionAdvice(strongest[0], strongest[1], seed));
  if (RATING_VALUES[weakest[1]] <= 2) {
    parts.push(`特别注意：${weakLabel[weakest[0]] || weakest[0]}方面需多加留意。${generateDimensionAdvice(weakest[0], weakest[1], seed + 7)}`);
  }

  return parts.join(" ");
}

// ============================================================================
// 幸运属性生成
// ============================================================================

function generateLuckyAttributes(
  dayGanzhi: { gan: string; zhi: string },
  seed: number,
): { luckyColor: string; luckyDirection: string; luckyNumber: number; avoidDirection: string } {
  const element = dayGanElement(dayGanzhi.gan);
  const colors = LUCKY_COLORS_BY_ELEMENT[element] || ALL_COLORS;
  const luckyColor = colors[mod(seed, colors.length)];

  const luckyDirection = dayZhiDirection(dayGanzhi.zhi);

  // 幸运数字：1-9，基于日期种子
  const luckyNumber = (mod(seed * 7 + 3, 9)) + 1;

  // 凶方：与吉方对冲
  const zhiIdx = DIZHI_LIST.indexOf(dayGanzhi.zhi);
  const oppositeZhi = DIZHI_LIST[mod(zhiIdx + 6, 12)];
  const avoidDirection = dayZhiDirection(oppositeZhi);

  return { luckyColor, luckyDirection, luckyNumber, avoidDirection };
}

// ============================================================================
// 核心导出函数
// ============================================================================

/**
 * 计算每日运势
 *
 * @param chart 本命盘数据（ZiweiChart）
 * @param date 目标日期
 * @param birthYear 出生年份（用于计算虚岁年龄）
 */
export function calculateDailyFortune(
  chart: ZiweiChart,
  date: Date,
  birthYear?: number,
): DailyFortune {
  // B556：流年干支用立春 2/4 近似界 effectiveYear（与本引擎同一近似框架）；
  // B590 升级：农历月/日改用精确历表 solarToLunarAccurate（1900-2100 含闰月，
  // B589 runner 同款）——原 approxLunarDate 29.53 天估算与真实农历可差 1-2 天，
  // 流日命宫（月宫+日−1）与流月命宫随日错位；流年干支立春界保持 B556 锁定口径不变。
  // 闰月当月按 iztro dateLeapAddition 同构口径（闰后15天归下月，B588 分野）。
  const lunarApprox = approxLunarDate(date); // 立春界 effectiveYear（B556 口径保留）
  const lunarExact = solarToLunarAccurate(date);
  const lunarMonth = lunarExact.isLeap && lunarExact.day > 15
    ? Math.min(12, lunarExact.month + 1)
    : lunarExact.month;
  const lunar = {
    lunarYear: lunarApprox.lunarYear,
    lunarMonth,
    lunarDay: lunarExact.day,
  };
  const yearGanzhi = getYearGanzhi(lunar.lunarYear);
  const dayGanzhi = getDayGanzhi(date);

  // 计算年龄（虚岁 ≈ 当前年 - 出生年 + 1）
  const age = birthYear ? date.getFullYear() - birthYear + 1 : 30;

  // 构建流运参数
  const transitParams: TransitParams = {
    liunianGan: yearGanzhi.gan,
    liunianZhi: yearGanzhi.zhi,
    lunarMonth: lunar.lunarMonth,
    lunarDay: lunar.lunarDay,
    hour: 6, // 默认午时（午时=6）
    solarDate: date,
  };

  // 调用流运推算
  const transitResult = calcTransit(chart, transitParams, age);

  // 流日四化
  const liuriLayer = calcLiuriFlyingStar(chart, dayGanzhi.gan);

  // 各维度评分
  const careerScore = calculateDimensionScore(chart, transitResult, liuriLayer, "career", dayGanzhi);
  const wealthScore = calculateDimensionScore(chart, transitResult, liuriLayer, "wealth", dayGanzhi);
  const loveScore = calculateDimensionScore(chart, transitResult, liuriLayer, "love", dayGanzhi);
  const healthScore = calculateDimensionScore(chart, transitResult, liuriLayer, "health", dayGanzhi);

  // 综合 = 加权平均（事业30% + 财运25% + 感情25% + 健康20%）
  const overallScore = careerScore * 0.30 + wealthScore * 0.25 + loveScore * 0.25 + healthScore * 0.20;

  const career = valueToRating(careerScore);
  const wealth = valueToRating(wealthScore);
  const love = valueToRating(loveScore);
  const health = valueToRating(healthScore);
  const overall = valueToRating(overallScore);

  // 文本生成
  const seed = dateHash(date);
  const summary = generateSummary(overall, seed);
  const advice = generateAdvice(overall, career, wealth, love, health, seed);

  // 幸运属性
  const lucky = generateLuckyAttributes(dayGanzhi, seed);

  // 流日信息
  const liuriMingGongName = transitResult.liuri.palaceName || chart.palaces[transitResult.liuri.mingGong]?.name;
  const liuriFlyingStarDesc = `化禄→${liuriLayer.palaceMap["化禄"].star}(${liuriLayer.palaceMap["化禄"].palaceName})，化忌→${liuriLayer.palaceMap["化忌"].star}(${liuriLayer.palaceMap["化忌"].palaceName})`;
  const dailyBranch = `${dayGanzhi.gan}${dayGanzhi.zhi}`;

  // 太岁关系
  const natalZhi = chart.yearGanzhi ? chart.yearGanzhi[1] : "";
  const currentZhi = yearGanzhi.zhi;
  let taiSuiRelation = "无特殊关系";
  if (natalZhi === currentZhi) taiSuiRelation = "值太岁（伏吟）";
  else if (DIZHI_LIST[mod(DIZHI_LIST.indexOf(natalZhi) + 6, 12)] === currentZhi) taiSuiRelation = "冲太岁";
  else if (DIZHI_LIST[mod(DIZHI_LIST.indexOf(natalZhi) + 4, 12)] === currentZhi) taiSuiRelation = "刑太岁";
  else if (DIZHI_LIST[mod(DIZHI_LIST.indexOf(natalZhi) + 3, 12)] === currentZhi) taiSuiRelation = "害太岁";

  return {
    date,
    overall,
    career,
    wealth,
    love,
    health,
    ...lucky,
    summary,
    advice,
    // B1096 诚实化（红线 5）：summary/advice 为按日 hash 模板采样、lucky* 为
    // hash 轮换，非命理推演结果——须明示模拟性质（面板渲染 disclaimer）
    simulated: true,
    disclaimer:
      "每日运势评分为流日星曜维度的经验加权；今日总结/建议文案与幸运色/吉方/幸运数为模板轮换采样，仅供娱乐参考，非命理推演结果。",
    liuriMingGong: liuriMingGongName,
    liuriFlyingStar: liuriFlyingStarDesc,
    dailyBranch,
    taiSuiRelation,
  };
}

/**
 * 计算每周运势
 *
 * @param chart 本命盘
 * @param weekStart 本周一（Date）
 * @param birthYear 出生年份
 */
export function calculateWeeklyFortune(
  chart: ZiweiChart,
  weekStart: Date,
  birthYear?: number,
): WeeklyFortune {
  const dailyBreakdown: DailyFortune[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    dailyBreakdown.push(calculateDailyFortune(chart, d, birthYear));
  }

  // 综合运势 = 7天平均
  const avgScore = dailyBreakdown.reduce((sum, d) => sum + RATING_VALUES[d.overall], 0) / 7;
  const overall = valueToRating(avgScore);

  // 最佳/最差日
  let bestDay = 0;
  let worstDay = 0;
  for (let i = 1; i < 7; i++) {
    if (RATING_VALUES[dailyBreakdown[i].overall] > RATING_VALUES[dailyBreakdown[bestDay].overall]) bestDay = i;
    if (RATING_VALUES[dailyBreakdown[i].overall] < RATING_VALUES[dailyBreakdown[worstDay].overall]) worstDay = i;
  }

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);

  // 周摘要
  const bestDayName = `周${WEEKDAY_NAMES[dailyBreakdown[bestDay].date.getDay()]}`;
  const worstDayName = `周${WEEKDAY_NAMES[dailyBreakdown[worstDay].date.getDay()]}`;
  const weeklySummary = `本周综合运势${overall}。最佳日为${bestDayName}（${dailyBreakdown[bestDay].overall}），最弱日为${worstDayName}（${dailyBreakdown[worstDay].overall}）。${dailyBreakdown[bestDay].summary}`;

  const weeklyAdvice = `把握${bestDayName}的好运势推进重要事项，${worstDayName}宜低调守成。本周整体${RATING_VALUES[overall] >= 4 ? "积极向上，可适度开拓" : RATING_VALUES[overall] >= 3 ? "平稳过渡，稳扎稳打" : "需多防范，谨慎行事"}。`;

  return {
    weekStart,
    weekEnd,
    overall,
    dailyBreakdown,
    weeklySummary,
    weeklyAdvice,
    bestDay,
    worstDay,
  };
}

/**
 * 获取本周一
 */
export function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

// ============================================================================
// 八字大运流年运势桥接 (Bazi Dayun-Liunian Fortune Bridge)
// Task #307
// ============================================================================

import type { BaziChart } from "./bazi/bazi_engine.ts";
import type { BaziScoring } from "./bazi/bazi_scoring.ts";
import { solarToLunarAccurate } from "./utils/lunar_calendar.ts";
import {
  generateFullDayunReport,
  type BaziDayunFullReport,
  type NatalAnalysis,
  type DayunDetailEnhanced,
  type YearlyOverviewEnhanced,
  type ClassicalCitation,
} from "./bazi/bazi_dayun_full_report.ts";

/** 八字大运运势报告 */
export interface BaziFortuneReport {
  /** 本命格局分析 */
  natalAnalysis: NatalAnalysis;
  /** 当前所处大运 */
  currentDayun?: DayunDetailEnhanced;
  /** 当前年份流年预测 */
  currentYearForecast?: YearlyOverviewEnhanced;
  /** 大运运势摘要列表 */
  dayunSummary: {
    ganzhi: string;
    startAge: number;
    endAge: number;
    score: number;
    yongshenMatch: string;
    summary: string;
  }[];
  /** 全局古籍引用 */
  classicalCitations: ClassicalCitation[];
  /** 综合总评 */
  overallAssessment: string;
  /** 完整报告 */
  fullReport: BaziDayunFullReport;
}

/**
 * 计算八字大运流年运势报告
 *
 * 基于八字排盘和评分数据，生成完整的运势推算链路：
 * 本命格局 → 十神分布 → 神煞冲克 → 大运十年总势 → 逐年流年 → 古籍引用 → 反吟伏吟 → 流年大运交互
 *
 * @param baziChart 八字排盘数据
 * @param baziScoring 八字评分数据
 * @param currentYear 当前年份（默认取系统当前年）
 * @returns BaziFortuneReport
 *
 * @unwired 已知未接线（B4856）：本函数**唯一的调用方是 `getBaziAnnualBrief()`**（同样零引用），
 * 而它内部会**重算整套 `dayunDetails`** —— 报告主链（`dayunFullReport` / `lifecycleReport`）已算过一遍。
 * 若将来需要"当前年快照"，应**从已有报告取字段**，而不是再调本函数重算。
 */
export function calculateBaziFortune(
  baziChart: BaziChart,
  baziScoring: BaziScoring,
  currentYear?: number,
): BaziFortuneReport {
  const year = currentYear ?? new Date().getFullYear();

  // 生成完整报告
  const fullReport = generateFullDayunReport(baziChart, baziScoring);

  // 定位当前大运
  let currentDayun: DayunDetailEnhanced | undefined;
  const birthYear = baziChart.majorLucks.length > 0
    ? baziChart.majorLucks[0].startYear - baziChart.majorLucks[0].age
    : year - 30;
  const currentAge = year - birthYear + 1;

  for (const dy of fullReport.dayunDetails) {
    if (currentAge >= dy.startAge && currentAge <= dy.endAge) {
      currentDayun = dy;
      break;
    }
  }

  // 定位当前流年
  let currentYearForecast: YearlyOverviewEnhanced | undefined;
  if (currentDayun) {
    currentYearForecast = currentDayun.enhancedYearly.find(y => y.year === year);
  }

  // 大运摘要列表
  const dayunSummary = fullReport.dayunDetails.map(dy => ({
    ganzhi: dy.dayunGanZhi,
    startAge: dy.startAge,
    endAge: dy.endAge,
    score: dy.score,
    yongshenMatch: dy.yongshenMatch,
    summary: dy.summary,
  }));

  return {
    natalAnalysis: fullReport.natalAnalysis,
    currentDayun,
    currentYearForecast,
    dayunSummary,
    classicalCitations: fullReport.classicalCitations,
    overallAssessment: fullReport.overallAssessment,
    fullReport,
  };
}

/**
 * 获取八字流年简要运势
 *
 * 轻量级接口：仅返回当前年份的运势摘要和评分
 *
 * @unwired 已知未接线（B4856）：**"轻量"是名义上的** —— 内部 `calculateBaziFortune()` 会重算
 * 整套 `dayunDetails`（`dayunFullReport` 已算过），一次调用约几十 ms 且结果与主链重复。
 * 当前年份的四域（事业/财运/感情/健康）在 `HistoricalYearItem` 的同构卡
 * （`ComprehensiveReportPanel` 的 `KeyYearDetailCard`）里已有展示位。
 * 真要"当前年快照"，正确做法是**从已有报告取字段**。
 */
export function getBaziAnnualBrief(
  baziChart: BaziChart,
  baziScoring: BaziScoring,
  currentYear?: number,
): { year: number; score: number; summary: string; career: string; wealth: string; love: string; health: string } | null {
  const report = calculateBaziFortune(baziChart, baziScoring, currentYear);
  if (!report.currentYearForecast) return null;

  const f = report.currentYearForecast;
  return {
    year: f.year,
    score: f.score,
    summary: f.summary,
    career: f.domainAnalysis.career,
    wealth: f.domainAnalysis.wealth,
    love: f.domainAnalysis.love,
    health: f.domainAnalysis.health,
  };
}
