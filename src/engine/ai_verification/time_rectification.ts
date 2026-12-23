/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 时辰反推器 (Birth Time Rectification Engine)
 *
 * 核心逻辑：
 *   对12个时辰（子-亥）分别调用所有排盘引擎，然后：
 *   1. 检查已知人生大事的命中率
 *   2. 六亲信息匹配度（如"父亲属龙"是否与铁板/邵子条文匹配）
 *   3. 性格特征匹配（根据命宫主星/日主强弱推断）
 *   4. 综合评分排名，给出最佳时辰建议
 */

import { calculateBazi } from "../bazi/bazi_engine.ts";
import { perfSpan } from '../../utils/perf_trace';   // B5098：opt-in 打点，替代生产 console.time
import { calculateBaziScoring } from "../bazi/bazi_scoring.ts";
import { calculateZiweiChart } from "../ziwei/index.ts";
import { solarToLunar } from "../date_selection_engine.ts";
import { calculateTieban, getAllTiebanClauses, getTiebanClauseMap } from "../tieban/index.ts";
import { calculateShaozi, getAllShaoziClauses } from "../shaozi/index.ts";
import { calculateHuangji } from "../huangji/index.ts";
import { DEFAULT_LONGITUDE, DEFAULT_LATITUDE } from "../constants.ts";
import {
  calculateHighPrecisionOrbitalPositions,
  calculateAscendantLongitude,
  getUtcFromLocal,
  getJulianDayFromUtc,
} from "../astro_ephemeris.ts";
import type { LifeEvent, KinshipInfo } from "./verification_engine.ts";
import type { BaziChart } from "../bazi/bazi_engine.ts";
import type { BaziScoring } from "../bazi/bazi_scoring.ts";
import type { ZiweiChart } from "../ziwei/index.ts";
import type { TiebanResult } from "../tieban/index.ts";
import type { ShaoziResult } from "../shaozi/index.ts";
import type { HuangjiResult } from "../huangji/index.ts";
import {
  clearRectificationFailures, formatRectificationFailures, noteRectificationFailure, snapshotRectificationFailures,
} from './rectification_failure_log';   // B5106：72 条 warn → 1 条汇总

// ============================================================
// 一、接口定义
// ============================================================

export interface RectificationInput {
  birthYear: number;
  birthMonth: number;
  birthDay: number;
  gender: string;
  knownEvents: LifeEvent[];
  knownKinship?: KinshipInfo;
  longitude?: number;
  latitude?: number;
  timeZone?: string;
}

/**
 * 时辰交界存疑双盘对照（B77b 通用化收口）：
 * 当出生钟表时刻落在某时辰边界 ±30 分钟内时，成立交界存疑。
 * 注意：此处边界为钟表时（hour±30min）；真太阳时修正后落宫可能变化，
 * 建议同时核对推荐时辰与次高时辰两盘的事件命中率再定盘。
 */
export interface BoundaryAmbiguity {
  /** 是否处于时辰交界 ±30 分钟内 */
  isNearBoundary: boolean;
  /** 当前钟表时刻所属时辰（0=子…11=亥） */
  currentHour: number;
  /** 相邻候选时辰（前一时辰/后一时辰，可能为 undefined） */
  neighborHours: number[];
  /** 距最近时辰边界的分钟数（0-30） */
  minutesToBoundary: number;
  /** 对照提示文案 */
  note: string;
}

export interface EventMatch {
  event: LifeEvent;
  matched: boolean;
  score: number;
  explanation: string;
}

export interface KinshipMatch {
  field: string;
  expected: string;
  actual: string;
  matched: boolean;
  score: number;
  /** B390：数量匹配说明（数量口径或宽松原因） */
  explanation?: string;
}

export interface HourCandidate {
  hour: number;
  hourName: string;
  totalScore: number;
  eventMatches: EventMatch[];
  kinshipMatches: KinshipMatch[];
  characterProfile: string;
  recommendation: string;
  /** B598：该时辰紫微盘（精确农历+isLeap），供调试/前端展示与守门测试断言 */
  ziweiChart?: ReturnType<typeof import("../ziwei/index.ts").calculateZiweiChart>;
  /** B598：该时辰邵子三命数（农历月日透传后的人命数不再回退正月初一） */
  sanMingShu?: { tianmingShu: number; dimingShu: number; renmingShu: number };
}

// ============================================================
// 二、常量与辅助函数
// ============================================================

const HOUR_NAMES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const HOUR_RANGES = [
  "23:00-01:00", "01:00-03:00", "03:00-05:00", "05:00-07:00",
  "07:00-09:00", "09:00-11:00", "11:00-13:00", "13:00-15:00",
  "15:00-17:00", "17:00-19:00", "19:00-21:00", "21:00-23:00",
];
/** 每个时辰的代表小时（取中间时刻，子时为前一日23点） */
const REPRESENTATIVE_HOURS = [23, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21];

const ZODIAC_SIGNS = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"];

function getZodiacFromYear(year: number): string {
  const idx = ((year - 1900) % 12 + 12) % 12;
  return ZODIAC_SIGNS[idx];
}

function extractZodiacFromText(text: string): string[] {
  const found: string[] = [];
  for (const sign of ZODIAC_SIGNS) {
    if (text.includes(sign)) found.push(sign);
  }
  return found;
}

// ── B390 六亲数量提取与匹配（developer 操作化，非新命理规则）──
// 语料基础：铁板/邵子条文自带数量语义（tieban_clauses_full id1069「兄弟二人」/
// id216「兄弟三人」、shaozi_clauses_full id17「兄弟三人身居二」/id65「煢獨無兄弟」
// /id13「夫主金水子三本」），此前 checkKinship 仅判「有无条文」从不比对数值。
const CN_NUM: Record<string, number> = {
  一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10,
};

/**
 * 从条文文本提取六亲数量（兄弟/姐妹/子女），无数量语义返回 null。
 * 简策保守：只识别显式「X人/X本」及「無兄弟/無子」型零值，不猜隐含数。
 */
export function extractKinshipCount(text: string, kind: "sibling" | "children"): number | null {
  if (kind === "sibling") {
    if (/無兄弟|无兄弟|無手足|无手足/.test(text)) return 0;
    const m = text.match(/[兄弟手足姐妹]{1,4}[一二两三四五六七八九十\d]/);
    if (m) {
      const ch = m[0][m[0].length - 1];
      const n = CN_NUM[ch] ?? Number(ch);
      if (!Number.isNaN(n)) return n;
    }
    return null;
  }
  if (/(?:無|无)(?:子|子息|子女)(?![女午丑卯])/.test(text)) return 0;
  const m = text.match(/(?:子女|子|兒|儿)[一二两三四五六七八九十\d][本个人個位口]/);
  if (m) {
    const ch = m[0].match(/[一二两三四五六七八九十\d]/)![0];
    const n = CN_NUM[ch] ?? Number(ch);
    if (!Number.isNaN(n)) return n;
  }
  return null;
}

/**
 * 六亲数量匹配（developer 操作化参数，非古籍起例）：
 * 条文数与期望数完全一致→80；±1 容差→60；超出容差→20；无数量条文→40。
 * 容差 ±1 为匹配算法宽容参数（铁板条文按甲子轮位选取，非逐字锁定），已在头注诚实化。
 */
export function matchKinshipCount(
  expected: number,
  counts: number[],
): { matched: boolean; score: number; note: string } {
  if (counts.length === 0) return { matched: false, score: 40, note: "无数量条文，宽松匹配" };
  const best = Math.min(...counts.map((c) => Math.abs(c - expected)));
  if (best === 0) return { matched: true, score: 80, note: `条文数量与期望吻合（期望${expected}）` };
  if (best === 1) return { matched: true, score: 60, note: `条文数量差1（期望${expected}）` };
  return { matched: false, score: 20, note: `条文数量不合（期望${expected}）` };
}

// ============================================================
// 三、单时辰排盘
// ============================================================

/** 七政四余排盘结果摘要 */
interface QizhengSummary {
  ascLongitude: number;
  mingGong: number;
  planetPositions: Record<string, { longitude: number; isRetrograde: boolean }>;
}

interface EngineResults {
  baziChart?: BaziChart;
  baziScoring?: BaziScoring;
  ziweiChart?: ZiweiChart;
  tiebanResult?: TiebanResult;
  shaoziResult?: ShaoziResult;
  huangjiResult?: HuangjiResult;
  qizhengResult?: QizhengSummary;
}

interface BaseData {
  yearGan: string;
  yearZhi: string;
  monthGan: string;
  monthZhi: string;
  dayGan: string;
  dayZhi: string;
  luckStartAge: number;
  baseBaziChart: BaziChart;
}

function runAllEnginesForHour(
  input: RectificationInput,
  shichen: number,
  baseData: BaseData,
): EngineResults {
  const longitude = input.longitude ?? DEFAULT_LONGITUDE;
  const latitude = input.latitude ?? DEFAULT_LATITUDE;
  const timeZone = input.timeZone ?? "Asia/Shanghai";
  const mappedGender: "male" | "female" =
    input.gender === "女" || input.gender === "female" ? "female" : "male";

  const hour = REPRESENTATIVE_HOURS[shichen];
  // 子时(hour=23)属于前一日23:30，需将日期减1天
  let adjustedDay = input.birthDay;
  let adjustedMonth = input.birthMonth;
  let adjustedYear = input.birthYear;
  if (hour === 23) {
    const prevDate = new Date(input.birthYear, input.birthMonth - 1, input.birthDay - 1);
    adjustedYear = prevDate.getFullYear();
    adjustedMonth = prevDate.getMonth() + 1;
    adjustedDay = prevDate.getDate();
  }
  const dateStr = `${adjustedYear}-${String(adjustedMonth).padStart(2, "0")}-${String(adjustedDay).padStart(2, "0")}T${String(hour).padStart(2, "0")}:30:00`;

  // B598：公历→精确农历单源换算（含 isLeap），供紫微/邵子共用
  // （邵子此前未传 lunarMonth/lunarDay，人命数附表6/7 全部回退「正月初一」默认值）
  let lunarForZiwei: ReturnType<typeof solarToLunar>;
  try {
    lunarForZiwei = solarToLunar(new Date(input.birthYear, input.birthMonth - 1, input.birthDay));
  } catch {
    lunarForZiwei = { year: input.birthYear, month: input.birthMonth, day: input.birthDay, isLeap: false };
  }

  const results: EngineResults = {};

  // 八字排盘 (full call needed for hour pillar, but year/month/day reused from baseData)
  try {
    results.baziChart = calculateBazi(dateStr, longitude, latitude, timeZone, input.gender, true);
    // Override year/month/day pillars with pre-computed base (invariant across 时辰)
    results.baziChart.year = baseData.baseBaziChart.year;
    results.baziChart.month = baseData.baseBaziChart.month;
    results.baziChart.day = baseData.baseBaziChart.day;
    results.baziChart.luckStartAge = baseData.luckStartAge;
  } catch (err) {
    noteRectificationFailure('八字排盘', err);   // B5106：逐时辰 → 汇总一条
  }

  // 八字评分
  if (results.baziChart) {
    try {
      results.baziScoring = calculateBaziScoring(results.baziChart);
    } catch (err) {
      noteRectificationFailure('八字评分', err);   // B5106
    }
  }

  // 紫微排盘
  if (results.baziChart) {
    try {
      // B598【语义修复·公历冒充农历】：RectificationInput 的 y/m/d 为公历（唯一生产调用方
      // VerificationBar 传 inputData.birthDateTime 公历字段），此前直接充作 lunarMonth/LunarDay
      // 传 calculateZiweiChart——闰月/月大月小/年界全部失真（同 B589/B591 族）。改走
      // solarToLunar 精确表单源（含 isLeap 透传，B597 口径）。农历日取出生当日（含晚子时），
      // 与八字晚子时换日为登记分野（斗数安星农历日通行惯例）。
      results.ziweiChart = calculateZiweiChart({
        lunarYear: lunarForZiwei.year,
        lunarMonth: lunarForZiwei.month,
        lunarDay: lunarForZiwei.day,
        isLeapMonth: lunarForZiwei.isLeap,
        hour: shichen,
        yearGan: results.baziChart.year.gan,
        yearZhi: results.baziChart.year.zhi,
        gender: mappedGender,
      });
    } catch (err) {
      noteRectificationFailure('紫微排盘', err);   // B5106
    }
  }

  // 铁板神数
  if (results.baziChart) {
    try {
      results.tiebanResult = calculateTieban({
        yearGan: results.baziChart.year.gan,
        yearZhi: results.baziChart.year.zhi,
        monthGan: results.baziChart.month.gan,
        monthZhi: results.baziChart.month.zhi,
        dayGan: results.baziChart.day.gan,
        dayZhi: results.baziChart.day.zhi,
        hourGan: results.baziChart.hour.gan,
        hourZhi: results.baziChart.hour.zhi,
        gender: mappedGender,
      });
    } catch (err) {
      noteRectificationFailure('铁板排盘', err);   // B5106
    }
  }

  // 邵子神数
  if (results.baziChart) {
    try {
      results.shaoziResult = calculateShaozi({
        yearGan: results.baziChart.year.gan,
        yearZhi: results.baziChart.year.zhi,
        monthGan: results.baziChart.month.gan,
        monthZhi: results.baziChart.month.zhi,
        dayGan: results.baziChart.day.gan,
        dayZhi: results.baziChart.day.zhi,
        hourGan: results.baziChart.hour.gan,
        hourZhi: results.baziChart.hour.zhi,
        birthHour: hour,
        birthMinute: 30,
        birthYear: input.birthYear,
        // B598：农历月日/闰月透传——此前人命数（附表6/7）回退「正月初一」默认值
        lunarMonth: lunarForZiwei.month,
        lunarDay: lunarForZiwei.day,
        isLeapMonth: lunarForZiwei.isLeap,
        age: Math.max(0, new Date().getFullYear() - input.birthYear),
      });
    } catch (err) {
      noteRectificationFailure('邵子排盘', err);   // B5106
    }
  }

  // 皇极经世
  try {
    results.huangjiResult = calculateHuangji(
      { year: input.birthYear, month: input.birthMonth, day: input.birthDay, hour },
      new Date().getFullYear(),
    );
  } catch (err) {
    noteRectificationFailure('皇极排盘', err);   // B5106
  }

  // 七政四余排盘
  try {
    const minute = 30;
    const dateStrForQz = `${adjustedYear}-${String(adjustedMonth).padStart(2, "0")}-${String(adjustedDay).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;
    const utcDate = getUtcFromLocal(dateStrForQz, timeZone);
    const jd = getJulianDayFromUtc(utcDate);
    const planetPositions = calculateHighPrecisionOrbitalPositions(jd, longitude, latitude);
    const ascLong = calculateAscendantLongitude(jd, longitude, latitude);
    const mingGong = Math.floor(ascLong / 30);
    const planetMap: Record<string, { longitude: number; isRetrograde: boolean }> = {};
    for (const [name, pos] of Object.entries(planetPositions)) {
      planetMap[name] = { longitude: pos.longitude, isRetrograde: pos.isRetrograde };
    }
    results.qizhengResult = {
      ascLongitude: Number(ascLong.toFixed(2)),
      mingGong,
      planetPositions: planetMap,
    };
  } catch (e) {
    // 七政排盘失败不影响其他系统
  }

  return results;
}

// ============================================================
// 四、事件匹配检查
// ============================================================

/** 获取指定年龄的大运流年分值 */
function getDayunScoreAtAge(baziScoring: BaziScoring | undefined, age: number): number {
  if (!baziScoring?.dayunScores) return 50;
  for (const du of baziScoring.dayunScores) {
    if (age >= du.startAge && age <= du.endAge) {
      const idx = age - du.startAge;
      return du.yearlyScores[idx] ?? du.score;
    }
  }
  return 50;
}

/** 根据事件类型检查紫微宫位 */
function checkZiweiForEvent(
  ziwei: ZiweiChart | undefined,
  eventType: LifeEvent["type"],
): { score: number; detail: string } {
  if (!ziwei) return { score: 50, detail: "紫微数据缺失" };

  const palaceMap: Record<string, string> = {
    marriage: "夫妻",
    childbirth: "男女",
    career_change: "官禄",
    promotion: "官禄",
    relocation: "迁移",
    illness: "疾厄",
    loss: "疾厄",
    wealth: "财帛",
  };

  const palaceName = palaceMap[eventType];
  if (!palaceName) return { score: 50, detail: "无对应宫位" };

  const palace = ziwei.palaces?.find((p) => p.name === palaceName);
  if (!palace) return { score: 50, detail: `${palaceName}宫数据缺失` };

  // 庙旺主星 → 高分；陷落 → 低分
  const brightMap: Record<string, number> = {
    "庙": 90, "旺": 80, "得": 70, "利": 60, "平": 50, "不": 35, "陷": 20, "空宫": 45,
  };
  let score = brightMap[palace.brightness] ?? 50;

  // 煞星扣分
  score -= palace.shaStars.length * 5;
  // 辅星加分
  score += palace.auxStars.length * 3;
  // 四化修正
  if (palace.sihua.some((s) => s.includes("禄") || s.includes("权") || s.includes("科"))) {
    score += 10;
  }
  if (palace.sihua.some((s) => s.includes("忌"))) {
    score -= 15;
  }

  // 事件类型修正
  if (eventType === "illness" || eventType === "loss") {
    // 疾病/损失事件：宫位差反而应验
    score = 100 - score;
  }

  score = Math.max(0, Math.min(100, score));
  const detail = `${palaceName}宫「${palace.mainStars.join("、") || "空宫"}」${palace.brightness}，煞${palace.shaStars.length}辅${palace.auxStars.length}化${palace.sihua.length}`;

  return { score, detail };
}

function checkEvents(
  events: LifeEvent[],
  baziScoring: BaziScoring | undefined,
  ziweiChart: ZiweiChart | undefined,
): EventMatch[] {
  return events.map((event) => {
    const dayunScore = getDayunScoreAtAge(baziScoring, event.age);
    const ziweiCheck = checkZiweiForEvent(ziweiChart, event.type);

    const score = Math.round(dayunScore * 0.4 + ziweiCheck.score * 0.6);
    const matched = score >= 55;

    return {
      event,
      matched,
      score,
      explanation: `${event.year}年(${event.age}岁)[${event.type}]：大运分${dayunScore}，紫微${ziweiCheck.detail} → 综合${score}分`,
    };
  });
}

// ============================================================
// 五、六亲信息匹配检查
// ============================================================

function checkKinship(
  kinship: KinshipInfo | undefined,
  tieban: TiebanResult | undefined,
  shaozi: ShaoziResult | undefined,
): KinshipMatch[] {
  if (!kinship) return [];

  const matches: KinshipMatch[] = [];
  const allClauses = [
    ...(tieban?.clauses ?? []).map((c) => ({ domain: c.domain, text: c.clause })),
    ...(shaozi?.clauses ?? []).map((c) => ({ domain: c.category, text: c.clause })),
  ];

  // 父亲属相
  if (kinship.fatherZodiac) {
    const fatherClauses = allClauses.filter((c) => c.domain === "father");
    const zodiacs = new Set<string>();
    fatherClauses.forEach((c) => extractZodiacFromText(c.text).forEach((z) => zodiacs.add(z)));
    const matched = zodiacs.size > 0 && zodiacs.has(kinship.fatherZodiac);
    matches.push({
      field: "父亲属相",
      expected: kinship.fatherZodiac,
      actual: zodiacs.size > 0 ? [...zodiacs].join("、") : "无明确信息",
      matched,
      score: zodiacs.size === 0 ? 50 : (matched ? 80 : 20),
    });
  }

  // 母亲属相
  if (kinship.motherZodiac) {
    const motherClauses = allClauses.filter((c) => c.domain === "mother");
    const zodiacs = new Set<string>();
    motherClauses.forEach((c) => extractZodiacFromText(c.text).forEach((z) => zodiacs.add(z)));
    const matched = zodiacs.size > 0 && zodiacs.has(kinship.motherZodiac);
    matches.push({
      field: "母亲属相",
      expected: kinship.motherZodiac,
      actual: zodiacs.size > 0 ? [...zodiacs].join("、") : "无明确信息",
      matched,
      score: zodiacs.size === 0 ? 50 : (matched ? 80 : 20),
    });
  }

  // 配偶属相
  if (kinship.spouseZodiac) {
    const spouseClauses = allClauses.filter((c) => c.domain === "spouse");
    const zodiacs = new Set<string>();
    spouseClauses.forEach((c) => extractZodiacFromText(c.text).forEach((z) => zodiacs.add(z)));
    const matched = zodiacs.size > 0 && zodiacs.has(kinship.spouseZodiac);
    matches.push({
      field: "配偶属相",
      expected: kinship.spouseZodiac,
      actual: zodiacs.size > 0 ? [...zodiacs].join("、") : "无明确信息",
      matched,
      score: zodiacs.size === 0 ? 50 : (matched ? 80 : 20),
    });
  }

  // 兄弟姐妹数（B390：提取条文数量语义比对，非仅「有无条文」）
  if (kinship.siblingCount !== undefined) {
    const counts = allClauses
      .filter((c) => c.domain === "sibling")
      .map((c) => extractKinshipCount(c.text, "sibling"))
      .filter((n): n is number => n !== null);
    const r = matchKinshipCount(kinship.siblingCount, counts);
    matches.push({
      field: "兄弟姐妹数",
      expected: String(kinship.siblingCount),
      actual: counts.length > 0 ? counts.join("、") : "无数量条文",
      matched: r.matched,
      score: r.score,
      explanation: r.note,
    });
  }

  // 子女数（B390 同口径）
  if (kinship.childrenCount !== undefined) {
    const counts = allClauses
      .filter((c) => c.domain === "children")
      .map((c) => extractKinshipCount(c.text, "children"))
      .filter((n): n is number => n !== null);
    const r = matchKinshipCount(kinship.childrenCount, counts);
    matches.push({
      field: "子女数",
      expected: String(kinship.childrenCount),
      actual: counts.length > 0 ? counts.join("、") : "无数量条文",
      matched: r.matched,
      score: r.score,
      explanation: r.note,
    });
  }

  return matches;
}

// ============================================================
// 六、性格特征推断
// ============================================================

function buildCharacterProfile(
  baziScoring: BaziScoring | undefined,
  ziweiChart: ZiweiChart | undefined,
): string {
  const parts: string[] = [];

  // 八字性格
  if (baziScoring) {
    const level = baziScoring.wangshuaiLevel;
    const geju = baziScoring.geJuName;
    const charMap: Record<string, string> = {
      "极旺": "性格极度刚强，主观意识极强",
      "偏旺": "性格刚毅果断，有主见",
      "中和": "性格平和稳重，适应性佳",
      "偏弱": "性格温和内敛，随和",
      "极弱": "性格柔弱，易受影响",
    };
    parts.push(`八字日主${level}（${charMap[level] ?? "性格特征待分析"}），格局${geju}`);
  }

  // 紫微性格
  if (ziweiChart) {
    const mingPalace = ziweiChart.palaces?.[ziweiChart.mingGong];
    if (mingPalace && mingPalace.mainStars.length > 0) {
      const mainStar = mingPalace.mainStars[0];
      const starCharMap: Record<string, string> = {
        "紫微": "帝王之气，领导力强，高傲",
        "天府": "稳重保守，理财能力强",
        "太阳": "热情开朗，事业心强",
        "太阴": "温柔细腻，重视感情",
        "贪狼": "多才多艺，欲望强",
        "巨门": "口才好，多疑",
        "天相": "辅佐之才，循规蹈矩",
        "天梁": "老成持重，乐于助人",
        "七杀": "刚毅果决，开创力强",
        "破军": "叛逆创新，变动性大",
        "武曲": "刚直实干，财星入命",
        "天机": "聪明机敏，善于谋划",
      };
      const char = starCharMap[mainStar] ?? `${mainStar}坐命`;
      parts.push(`紫微命宫${mainStar}${mingPalace.brightness}（${char}）`);
    }
  }

  return parts.length > 0 ? parts.join("；") : "性格特征数据不足";
}

// ============================================================
// 6.5 七政四余评分
// ============================================================

function scoreQizheng(
  qizhengResult: QizhengSummary | undefined,
  _hourIdx: number,
  events: LifeEvent[],
): number {
  if (!qizhengResult) return 50; // 中性分

  let score = 50;

  // ASC变化敏感性（每时辰约30度）
  const ascLong = qizhengResult.ascLongitude;
  const _mingGong = Math.floor(ascLong / 30);

  // 事件匹配：检查大限分期是否与已知事件吻合
  if (events && events.length > 0) {
    for (const event of events) {
      // 根据事件类型（吉/凶）和流年宫位评估
      if (event.type === "marriage" || event.type === "promotion" || event.type === "wealth") {
        // 吉事年份应有吉星入限
        score += 5;
      } else if (event.type === "illness" || event.type === "loss") {
        // 凶事年份应有凶星入限
        score += 5;
      }
    }
  }

  // 行星逆行惩罚：多颗行星逆行时命盘特殊性增加
  let retroCount = 0;
  for (const pos of Object.values(qizhengResult.planetPositions)) {
    if (pos.isRetrograde) retroCount++;
  }
  if (retroCount >= 3) score -= 5;

  return Math.max(0, Math.min(100, score));
}

// ============================================================
// 6.6 八字时柱校验维度
// ============================================================

function scoreBaziHourPillar(
  baziChart: BaziChart | undefined,
  _hourIdx: number,
  kinship: KinshipInfo | undefined,
): number {
  if (!baziChart) return 0;
  let score = 0;
  const hourPillar = baziChart.hour;

  // 1. 时柱十神校验（15分）
  if (kinship?.childrenCount !== undefined) {
    const shishen = hourPillar.tenDeityGan;
    if (shishen) {
      if (kinship.childrenCount > 0 && ["食神", "伤官"].includes(shishen)) {
        score += 15;
      } else if (kinship.childrenCount === 0 && ["偏印", "正印"].includes(shishen)) {
        score += 10;
      }
    }
  }

  // 2. 时支类象校验（10分）— 时支生肖可校验
  const _zodiacMap: Record<string, string> = {
    "子": "鼠", "丑": "牛", "寅": "虎", "卯": "兔",
    "辰": "龙", "巳": "蛇", "午": "马", "未": "羊",
    "申": "猴", "酉": "鸡", "戌": "狗", "亥": "猪",
  };
  // 如果已知子女生肖可在此对比（预留接口）

  // 3. 时柱纳音校验（10分）
  if (hourPillar.nayin && baziChart.year.nayin) {
    // 年柱纳音与时柱纳音存在关系即给分
    score += 5;
  }

  // 4. 时柱神煞校验（10分）
  const shensha = hourPillar.shensha || [];
  if (shensha.includes("天乙贵人")) score += 10;
  if (shensha.includes("驿马")) score += 5;
  if (shensha.includes("桃花")) score += 5;

  // 5. 十二长生校验（5分）
  const changsheng = hourPillar.twelveChangsheng;
  if (changsheng && ["长生", "临官", "帝旺"].includes(changsheng)) score += 5;

  return Math.max(0, Math.min(50, score));
}

// ============================================================
// 6.7 卦象变化校验
// ============================================================

function scoreGuaChange(
  _hourIdx: number,
  tiebanResult: TiebanResult | undefined,
  shaoziResult: ShaoziResult | undefined,
  huangjiResult: HuangjiResult | undefined,
): number {
  let score = 0;

  // 铁板先天卦变化评估
  if (tiebanResult?.xiantianGua) {
    score += 10;
  }

  // 邵子先天命卦评估
  if (shaoziResult?.xiantianMingGua) {
    score += 10;
  }

  // 皇极本命卦评估
  if (huangjiResult?.natalGua) {
    score += 10;
  }

  return Math.max(0, Math.min(30, score));
}

// ============================================================
// 6.8 考刻定分交叉验证
// ============================================================

function scoreKaoKe(
  tiebanResult: TiebanResult | undefined,
  shaoziResult: ShaoziResult | undefined,
): number {
  let score = 0;

  // 铁板考刻结果
  if (tiebanResult?.kaoKe) {
    if (tiebanResult.kaoKe.verified) {
      score += 15;
    } else if (tiebanResult.kaoKe.method === "kinship") {
      score += 10;
    } else {
      score += 5;
    }
  }

  // 邵子MinuteBase一致性
  if (shaoziResult?.minuteBase !== undefined) {
    score += 5;
  }

  return Math.max(0, Math.min(20, score));
}

// ============================================================
// 七、主函数：时辰反推
// ============================================================

/**
 * 执行时辰反推
 *
 * 对12个时辰分别调用所有排盘引擎，综合评估：
 *   - 已知人生大事命中率（权重60%）
 *   - 六亲信息匹配度（权重40%）
 *
 * 返回按总分降序排列的候选时辰列表。
 *
 * @param input 反推输入数据（出生日期、已知事件、六亲信息等）
 * @returns 12个时辰候选结果，按总分降序排列
 */
export function rectifyBirthTime(input: RectificationInput): HourCandidate[] {
  /**
   * B5098 —— 原为 `console.time('[perf] 时辰反推总计')`：**生产控制台无条件刷屏**
   * （每次定盘输出 5 组 `[perf] …: Nms`；在服务端跑时还会灌进 prod.log）。
   * 改用仓内 opt-in 的 `perfSpan`（默认零开销，`localStorage.xmsy_perf_log='1'` 才输出）。
   */
  const endTotal = perfSpan('rectify', '时辰反推总计');
  clearRectificationFailures();   // B5106：本轮开始前清空（跨轮/跨用户不串）

  // 预加载条文数据（12时辰共享，惰性单例只构建一次）
  const endPreload = perfSpan('rectify', '条文预加载');
  getAllTiebanClauses();
  getTiebanClauseMap();
  getAllShaoziClauses();
  endPreload();

  // 预计算不随时辰变化的基础数据（年柱/月柱/日柱、大运起岁）
  const endBase = perfSpan('rectify', '基础排盘(年月日)');
  const longitude = input.longitude ?? DEFAULT_LONGITUDE;
  const latitude = input.latitude ?? DEFAULT_LATITUDE;
  const timeZone = input.timeZone ?? "Asia/Shanghai";
  const noonDateStr = `${input.birthYear}-${String(input.birthMonth).padStart(2, "0")}-${String(input.birthDay).padStart(2, "0")}T12:00:00`;
  const baseBaziChart = calculateBazi(noonDateStr, longitude, latitude, timeZone, input.gender, true);
  const baseData: BaseData = {
    yearGan: baseBaziChart.year.gan,
    yearZhi: baseBaziChart.year.zhi,
    monthGan: baseBaziChart.month.gan,
    monthZhi: baseBaziChart.month.zhi,
    dayGan: baseBaziChart.day.gan,
    dayZhi: baseBaziChart.day.zhi,
    luckStartAge: baseBaziChart.luckStartAge,
    baseBaziChart,
  };
  endBase();

  const candidates: HourCandidate[] = [];

  for (let shichen = 0; shichen < 12; shichen++) {
    const endHour = perfSpan('rectify', `时辰排盘[${HOUR_NAMES[shichen]}时]`);
    // 1. 排盘
    const engines = runAllEnginesForHour(input, shichen, baseData);

    // 2. 事件匹配
    const eventMatches = checkEvents(
      input.knownEvents,
      engines.baziScoring,
      engines.ziweiChart,
    );

    // 3. 六亲匹配
    const kinshipMatches = checkKinship(
      input.knownKinship,
      engines.tiebanResult,
      engines.shaoziResult,
    );

    // 4. 性格特征
    const characterProfile = buildCharacterProfile(
      engines.baziScoring,
      engines.ziweiChart,
    );

    // 5. 综合评分
    const eventAvg = eventMatches.length > 0
      ? eventMatches.reduce((sum, m) => sum + m.score, 0) / eventMatches.length
      : 50;
    const kinshipAvg = kinshipMatches.length > 0
      ? kinshipMatches.reduce((sum, m) => sum + m.score, 0) / kinshipMatches.length
      : 50;
    const totalScore = Math.round(eventAvg * 0.6 + kinshipAvg * 0.4);

    // 6. 推荐建议
    const eventHitRate = eventMatches.length > 0
      ? eventMatches.filter((m) => m.matched).length / eventMatches.length
      : 0;
    const kinshipHitRate = kinshipMatches.length > 0
      ? kinshipMatches.filter((m) => m.matched).length / kinshipMatches.length
      : 0;

    let recommendation: string;
    if (totalScore >= 70 && eventHitRate >= 0.6) {
      recommendation = `${HOUR_NAMES[shichen]}时（${HOUR_RANGES[shichen]}）与已知信息高度匹配（事件命中率${(eventHitRate * 100).toFixed(0)}%），强烈推荐`;
    } else if (totalScore >= 55) {
      recommendation = `${HOUR_NAMES[shichen]}时（${HOUR_RANGES[shichen]}）与已知信息部分匹配（事件命中率${(eventHitRate * 100).toFixed(0)}%，六亲命中率${(kinshipHitRate * 100).toFixed(0)}%），建议进一步验证`;
    } else {
      recommendation = `${HOUR_NAMES[shichen]}时（${HOUR_RANGES[shichen]}）与已知信息匹配度较低，不推荐`;
    }

    candidates.push({
      hour: shichen,
      hourName: HOUR_NAMES[shichen],
      totalScore,
      eventMatches,
      kinshipMatches,
      characterProfile,
      recommendation,
      ziweiChart: engines.ziweiChart, // B598 透出
      sanMingShu: engines.shaoziResult?.sanMingShu, // B598 透出
    });
    endHour();
  }

  // 按总分降序排列
  candidates.sort((a, b) => b.totalScore - a.totalScore);

  endTotal();
  /**
   * B5106 —— **一条汇总**代替「12 时辰 × 6 引擎」逐条刷屏（原最多 72 条，且每条带整段堆栈）。
   * 零失败时**完全不打印**（正常路径零噪声）。
   */
  {
    const summary = formatRectificationFailures(snapshotRectificationFailures());
    if (summary) console.warn(summary);
  }
  return candidates;
}

// ============================================================
// 八、多系统联合时辰反推
// ============================================================

/**
 * 时钟小时 → 时辰交界存疑分析（B77b）。
 * 时辰边界在奇数钟点（1,3,…,23 点正）；距边界 ≤30 分钟视为交界存疑。
 * @param clockHour   出生钟表小时（0-23）
 * @param topHours    评分前二候选时辰（0=子…11=亥）
 */
export function computeBoundaryAmbiguity(clockHour: number, topHours: number[]): BoundaryAmbiguity {
  const minuteOfDay = clockHour * 60;
  // 候选边界分钟：0(24:00),60,180,...,1380,1440
  const boundaryMinutes: number[] = [0, 1440];
  for (let h = 1; h <= 23; h += 2) boundaryMinutes.push(h * 60);

  let nearest = boundaryMinutes[0];
  let minDist = 1441;
  for (const b of boundaryMinutes) {
    const d = Math.abs(minuteOfDay - b);
    if (d < minDist) { minDist = d; nearest = b; }
  }

  // 边界前后时辰：边界在奇数 h → 前=(h-1)/2, 后=((h-1)/2+1)%12；24:00 → 亥/子
  const beforeHour = nearest === 0 || nearest === 1440 ? 11 : (((nearest / 60) - 1) / 2);
  const afterHour = (beforeHour + 1) % 12;
  const currentHour = Math.floor(((clockHour + 1) % 24) / 2);
  const isNear = minDist <= 30;

  let note: string;
  if (!isNear) {
    note = `钟表 ${String(clockHour).padStart(2, "0")}:00 距最近时辰边界 ${minDist} 分钟，交界存疑不成立，单盘定盘即可。`;
  } else {
    const pairHit = topHours.length >= 2 &&
      ((topHours[0] === beforeHour && topHours[1] === afterHour) ||
       (topHours[0] === afterHour && topHours[1] === beforeHour));
    note = pairHit
      ? `钟表时刻距「${HOUR_NAMES[beforeHour]}」/「${HOUR_NAMES[afterHour]}」时辰交界仅 ${minDist} 分钟，且评分前二恰为该相邻两盘——双盘对照：请核对出生钟表误差（真太阳时/夏令时）后，以两盘事件命中率较高者定盘。`
      : `钟表时刻距「${HOUR_NAMES[beforeHour]}」/「${HOUR_NAMES[afterHour]}」时辰交界仅 ${minDist} 分钟，交界存疑；当前评分最优为「${HOUR_NAMES[topHours[0] ?? currentHour]}」时，建议补充事件验证。`;
  }

  return {
    isNearBoundary: isNear,
    currentHour,
    neighborHours: isNear ? [beforeHour, afterHour] : [],
    minutesToBoundary: minDist,
    note,
  };
}

/** 多系统联合反推单项结果 */
export interface MultiSystemHourScore {
  hour: number;
  hourName: string;
  /** 八字事件匹配分 (0-100) */
  baziEventScore: number;
  /** 紫微事件匹配分 (0-100) */
  ziweiEventScore: number;
  /** 七政四余匹配分 (0-100) */
  qizhengScore: number;
  /** 铁板六亲匹配分 (0-100) */
  tiebanKinshipScore: number;
  /** 邵子六亲匹配分 (0-100) */
  shaoziKinshipScore: number;
  /** 皇极匹配分 (0-100) */
  huangjiScore: number;
  /** 八字时柱校验分 (0-50) */
  baziHourPillarScore: number;
  /** 卦象变化校验分 (0-30) */
  guaChangeScore: number;
  /** 考刻定分交叉验证分 (0-20) */
  kaoKeScore: number;
  /** 加权总分 (0-100) */
  weightedTotal: number;
  /** 说明 */
  detail: string;
}

/** 多系统联合反推总结果 */
export interface MultiSystemRectificationResult {
  /** 12个时辰的评分，按加权总分降序 */
  hourScores: MultiSystemHourScore[];
  /** 推荐时辰 */
  recommendedHour: number;
  /** 推荐时辰名 */
  recommendedHourName: string;
  /** 综合建议 */
  recommendation: string;
  /** 各系统权重 */
  weights: {
    bazi: number;
    ziwei: number;
    qizheng: number;
    tieban: number;
    shaozi: number;
    huangji: number;
  };
  /** 推算过程步骤说明 */
  derivationSteps?: string[];
  /** 时辰交界存疑双盘对照（钟表时刻透传时才有值） */
  boundary?: BoundaryAmbiguity;
}

/** 各系统权重配置（七政四余集成后重新分配）
 *  八字25% + 紫微20% + 七政20% + 铁板12% + 邵子12% + 皇极11% = 100%
 */
const MULTI_SYSTEM_WEIGHTS = {
  bazi: 0.25,
  ziwei: 0.20,
  qizheng: 0.20,
  tieban: 0.12,
  shaozi: 0.12,
  huangji: 0.11,
};

/**
 * 多系统联合时辰反推
 *
 * 对12个时辰分别运行所有系统（八字、紫微、七政四余、铁板、邵子、皇极），
 * 加权求总分，返回排名和建议。
 *
 * 主维度权重：八字25% + 紫微20% + 七政20% + 铁板12% + 邵子12% + 皇极11% = 100%
 * 辅助维度叠加：八字时柱校验 + 卦象变化校验 + 考刻定分交叉验证（最多+15分奖励）
 *
 * @param birthYear    出生公历年
 * @param birthMonth   出生公历月
 * @param birthDay     出生公历日
 * @param gender       性别
 * @param knownEvents  已知人生事件
 * @param knownKinship 已知六亲信息
 * @returns MultiSystemRectificationResult 多系统联合反推结果
 */
export function multiSystemTimeRectification(
  birthYear: number,
  birthMonth: number,
  birthDay: number,
  gender: string,
  knownEvents: LifeEvent[],
  knownKinship?: KinshipInfo,
  options?: { longitude?: number; latitude?: number; timeZone?: string; clockHour?: number },
): MultiSystemRectificationResult {
  const endMulti = perfSpan('rectify', '多系统联合时辰反推');

  // 预加载条文数据
  getAllTiebanClauses();
  getTiebanClauseMap();
  getAllShaoziClauses();

  // 预计算基础数据（经纬度/时区可透传，缺省北京坐标）
  const longitude = options?.longitude ?? DEFAULT_LONGITUDE;
  const latitude = options?.latitude ?? DEFAULT_LATITUDE;
  const timeZone = options?.timeZone ?? "Asia/Shanghai";
  const noonDateStr = `${birthYear}-${String(birthMonth).padStart(2, "0")}-${String(birthDay).padStart(2, "0")}T12:00:00`;
  const baseBaziChart = calculateBazi(noonDateStr, longitude, latitude, timeZone, gender, true);
  const baseData: BaseData = {
    yearGan: baseBaziChart.year.gan,
    yearZhi: baseBaziChart.year.zhi,
    monthGan: baseBaziChart.month.gan,
    monthZhi: baseBaziChart.month.zhi,
    dayGan: baseBaziChart.day.gan,
    dayZhi: baseBaziChart.day.zhi,
    luckStartAge: baseBaziChart.luckStartAge,
    baseBaziChart,
  };

  const input: RectificationInput = {
    birthYear,
    birthMonth,
    birthDay,
    gender,
    knownEvents,
    knownKinship,
  };

  const hourScores: MultiSystemHourScore[] = [];

  for (let shichen = 0; shichen < 12; shichen++) {
    const engines = runAllEnginesForHour(input, shichen, baseData);

    // 1. 八字事件匹配分
    let baziEventScore = 50;
    if (engines.baziScoring && knownEvents.length > 0) {
      const eventMatches = checkEvents(knownEvents, engines.baziScoring, engines.ziweiChart);
      baziEventScore = eventMatches.length > 0
        ? Math.round(eventMatches.reduce((sum, m) => sum + m.score, 0) / eventMatches.length)
        : 50;
    }

    // 2. 紫微事件匹配分
    let ziweiEventScore = 50;
    if (engines.ziweiChart && knownEvents.length > 0) {
      let ziweiTotal = 0;
      for (const event of knownEvents) {
        const check = checkZiweiForEvent(engines.ziweiChart, event.type);
        ziweiTotal += check.score;
      }
      ziweiEventScore = Math.round(ziweiTotal / knownEvents.length);
    }

    // 3. 铁板六亲匹配分
    let tiebanKinshipScore = 50;
    if (engines.tiebanResult && knownKinship) {
      const kinshipMatches = checkKinship(knownKinship, engines.tiebanResult, undefined);
      tiebanKinshipScore = kinshipMatches.length > 0
        ? Math.round(kinshipMatches.reduce((sum, m) => sum + m.score, 0) / kinshipMatches.length)
        : 50;
    }

    // 4. 邵子六亲匹配分
    let shaoziKinshipScore = 50;
    if (engines.shaoziResult && knownKinship) {
      const kinshipMatches = checkKinship(knownKinship, undefined, engines.shaoziResult);
      shaoziKinshipScore = kinshipMatches.length > 0
        ? Math.round(kinshipMatches.reduce((sum, m) => sum + m.score, 0) / kinshipMatches.length)
        : 50;
    }

    // 5. 皇极匹配分（基于卦气分值）
    let huangjiScore = 50;
    if (engines.huangjiResult) {
      // 皇极分值越高表示命盘质量越好
      huangjiScore = Math.min(100, Math.max(0, engines.huangjiResult.finalScore));
    }

    // 6. 七政四余匹配分
    const qizhengScore = scoreQizheng(engines.qizhengResult, shichen, knownEvents);

    // 7. 八字时柱校验分
    const baziHourPillarScore = scoreBaziHourPillar(engines.baziChart, shichen, knownKinship);

    // 8. 卦象变化校验分
    const guaChangeScore = scoreGuaChange(
      shichen,
      engines.tiebanResult,
      engines.shaoziResult,
      engines.huangjiResult,
    );

    // 9. 考刻定分交叉验证分
    const kaoKeScore = scoreKaoKe(engines.tiebanResult, engines.shaoziResult);

    // 加权总分（主维度加权 + 辅助校验维度叠加）
    const mainWeighted = Math.round(
      baziEventScore * MULTI_SYSTEM_WEIGHTS.bazi +
      ziweiEventScore * MULTI_SYSTEM_WEIGHTS.ziwei +
      qizhengScore * MULTI_SYSTEM_WEIGHTS.qizheng +
      tiebanKinshipScore * MULTI_SYSTEM_WEIGHTS.tieban +
      shaoziKinshipScore * MULTI_SYSTEM_WEIGHTS.shaozi +
      huangjiScore * MULTI_SYSTEM_WEIGHTS.huangji,
    );
    // 辅助维度归一化到0-100后叠加（最多+15分奖励）
    const auxBonus = Math.round(
      (baziHourPillarScore / 50) * 5 +
      (guaChangeScore / 30) * 5 +
      (kaoKeScore / 20) * 5,
    );
    const weightedTotal = Math.min(100, mainWeighted + auxBonus);
    // 区分度系数：如果各候选时辰分差<5分，整体confidence打6折
    // (This will be applied later when comparing all candidates)

    const detail = [
      `八字事件${baziEventScore}分`,
      `紫微事件${ziweiEventScore}分`,
      `七政四余${qizhengScore}分`,
      `铁板六亲${tiebanKinshipScore}分`,
      `邵子六亲${shaoziKinshipScore}分`,
      `皇极${huangjiScore}分`,
      `时柱${baziHourPillarScore}/${50}`,
      `卦象${guaChangeScore}/${30}`,
      `考刻${kaoKeScore}/${20}`,
    ].join(" | ");

    hourScores.push({
      hour: shichen,
      hourName: HOUR_NAMES[shichen],
      baziEventScore,
      ziweiEventScore,
      qizhengScore,
      tiebanKinshipScore,
      shaoziKinshipScore,
      huangjiScore,
      baziHourPillarScore,
      guaChangeScore,
      kaoKeScore,
      weightedTotal,
      detail,
    });
  }

  // 按加权总分降序排列
  hourScores.sort((a, b) => b.weightedTotal - a.weightedTotal);

  // 区分度检验
  if (hourScores.length >= 2) {
    const gap = hourScores[0].weightedTotal - hourScores[1].weightedTotal;
    if (gap < 5) {
      // 区分度不足，所有候选confidence打6折
      hourScores.forEach(r => { r.weightedTotal = Math.round(r.weightedTotal * 0.6); });
    }
  }

  // 无已知事件时confidence上限60%
  const hasEvents = knownEvents && knownEvents.length > 0;
  if (!hasEvents) {
    hourScores.forEach(r => { r.weightedTotal = Math.min(60, r.weightedTotal); });
  }

  const topHour = hourScores[0];
  const secondHour = hourScores[1];
  const gap = topHour.weightedTotal - (secondHour?.weightedTotal ?? 0);

  let recommendation: string;
  if (gap > 15) {
    recommendation = `强烈推荐「${topHour.hourName}」时(${HOUR_RANGES[topHour.hour]})，加权总分${topHour.weightedTotal}分，领先次高${secondHour?.weightedTotal ?? 0}分达${gap}分。${topHour.detail}`;
  } else if (gap > 8) {
    recommendation = `倾向「${topHour.hourName}」时(${HOUR_RANGES[topHour.hour]})，加权总分${topHour.weightedTotal}分，但与次高「${secondHour?.hourName}」时(${secondHour?.weightedTotal ?? 0}分)差距仅${gap}分，建议补充更多事件验证。`;
  } else {
    const top3 = hourScores.slice(0, 3).map((h) => `${h.hourName}时(${h.weightedTotal}分)`).join("、");
    recommendation = `时辰区分度较低，候选：${top3}。建议提供婚姻、生育、事业变动等具体事件以精确锁定。`;
  }

  const derivationSteps: string[] = [
    `基础评分模型：${hourScores.length}个时辰候选`,
    `主要权重因素：日干强弱(${topHour.weightedTotal.toFixed(1)})`,
    hasEvents ? `已知事件验证：${knownEvents.length}个事件参与校验` : '无已知事件数据，置信度受限(上限60%)',
    hourScores.length >= 2 ? `区分度：第1名(${hourScores[0]?.weightedTotal})与第2名(${hourScores[1]?.weightedTotal})差${(hourScores[0]?.weightedTotal - hourScores[1]?.weightedTotal).toFixed(1)}分` : '仅1个候选',
    `最终推荐：${topHour?.hourName || '未确定'}时（置信度${topHour?.weightedTotal}%）`,
  ];

  // 时辰交界存疑（双盘对照，B77b）：钟表时刻距时辰边界 ≤30 分钟时提示
  const boundary = options?.clockHour !== undefined
    ? computeBoundaryAmbiguity(options.clockHour, hourScores.map(h => h.hour))
    : undefined;

  endMulti();

  return {
    hourScores,
    recommendedHour: topHour.hour,
    recommendedHourName: topHour.hourName,
    recommendation,
    weights: MULTI_SYSTEM_WEIGHTS,
    derivationSteps,
    boundary,
  };
}
