/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 择日引擎 — 黄历择日 + 个人用神择日
 * 实现：12建除、28宿值日、天干地支吉凶、个人化择日
 */

import { TIANGAN, BRANCHES, CLASH_MAP } from "./constants.ts";
import { FIVE_ELEMENTS, get60Ganzhi, findGanzhiIndex } from "./bazi/ganzhi.ts";
import {
  solarToLunarAccurate,
  getLeapMonth as getLeapMonthAccurate,
  getLunarMonthDays as getLunarMonthDaysAccurate,
  getLeapMonthDays as getLeapMonthDaysAccurate,
  getLunarYearDays as getLunarYearDaysAccurate,
} from "./utils/lunar_calendar.ts";
import { recommendHoursForEvent } from "./date_selection/event_hours";
import { resolveFamilyMembers, familyDayConflicts, type FamilyMemberInput, type FamilyDayFit } from './family_members.ts';

// ============ Types ============

export type EventType =
  | "marriage" | "business_open" | "moving" | "travel" | "construction"
  | "burial" | "study" | "medical" | "contract" | "decoration"
  | "wedding_dress" | "haircut" | "planting" | "trading" | "prayer"
  | "meeting" | "engagement" | "bed_setup" | "naming" | "lawsuit";

export interface DateSelectionInput {
  startDate: Date;
  endDate: Date;
  eventType: EventType;
  personalBazi?: {
    yearGan: string;
    yearZhi: string;
    dayGan: string;
    dayZhi: string;
    yongShen: string[];
  };
  /**
   * B4504 —— **多家庭成员**（用户要求：择日/风水支持家人的八字或属相）。
   * 第一版只产 `familyFit` **提示**，**不参与 `score`**（权重与裁决规则需产品裁定）。
   */
  familyMembers?: FamilyMemberInput[];
  /** 当年太岁支（可选；给了才判值/冲太岁） */
  taiSuiZhi?: string;
}

export interface DateResult {
  date: Date;
  lunarDate: string;
  ganZhi: { year: string; month: string; day: string };
  jianChu: string;
  mansion28: string;
  score: number;
  suitable: string[];
  avoid: string[];
  personalMatch: number;
  analysis: string;
  /** 推荐时辰（含事件时段约束，12时辰全量，时段外为0分） */
  hourRecommendations: { branch: string; hour: string; timeRange: string; score: number; reason?: string }[];
  /** B4504：全家属相/年支冲煞提示（advisory，**不改 score**） */
  familyFit?: FamilyDayFit;
}

// ============ 事件类型中文映射 ============

const EVENT_LABELS: Record<EventType, string> = {
  marriage: "嫁娶", business_open: "开市", moving: "搬家", travel: "出行",
  construction: "动土", burial: "安葬", study: "入学", medical: "就医",
  contract: "签约", decoration: "装修", wedding_dress: "裁衣", haircut: "理发",
  planting: "栽种", trading: "交易", prayer: "祭祀", meeting: "会友",
  engagement: "订婚", bed_setup: "安床", naming: "命名", lawsuit: "诉讼",
};

/** 事件中文标签 → 时辰规则键（未登记走默认 6-18 时） */
function hourRuleKey(label: string): string {
  const RULE_KEY: Record<string, string> = {
    开市: "开业", 搬家: "搬迁",
  };
  return RULE_KEY[label] ?? label;
}

// ============ 12建除 ============

const JIANCHU = ["建", "除", "满", "平", "定", "执", "破", "危", "成", "收", "开", "闭"];

const JIANCHU_RULES: Record<string, { suitable: string[]; avoid: string[]; baseScore: number }> = {
  建: { suitable: ["祭祀", "出行", "祈福"], avoid: ["动土", "开仓", "嫁娶"], baseScore: 65 },
  除: { suitable: ["就医", "治病", "沐浴", "扫舍"], avoid: ["嫁娶", "开市", "搬家"], baseScore: 55 },
  满: { suitable: ["祈福", "祭祀", "求嗣"], avoid: ["开市", "动土"], baseScore: 60 },
  平: { suitable: ["修缮", "涂泥", "安门"], avoid: ["开渠", "嫁娶"], baseScore: 55 },
  定: { suitable: ["嫁娶", "开市", "交易", "签约"], avoid: ["出行", "搬家"], baseScore: 75 },
  执: { suitable: ["建造", "动土", "修造"], avoid: ["搬家", "开仓"], baseScore: 60 },
  破: { suitable: ["破屋", "拆卸"], avoid: ["嫁娶", "开市", "搬家", "动土", "出行"], baseScore: 15 },
  危: { suitable: ["安床", "祭祀"], avoid: ["登高", "出行", "嫁娶"], baseScore: 40 },
  成: { suitable: ["开市", "嫁娶", "签约", "交易", "入学"], avoid: ["诉讼", "安葬"], baseScore: 80 },
  收: { suitable: ["收获", "纳财", "交易"], avoid: ["安葬", "开市"], baseScore: 55 },
  开: { suitable: ["交易", "开市", "嫁娶", "出行"], avoid: ["安葬", "破土"], baseScore: 75 },
  闭: { suitable: ["修筑", "补垣", "塞穴"], avoid: ["开市", "出行", "嫁娶"], baseScore: 35 },
};

// ============ 28宿 ============

const MANSION28 = [
  "角", "亢", "氐", "房", "心", "尾", "箕",
  "斗", "牛", "女", "虚", "危", "室", "壁",
  "奎", "娄", "胃", "昴", "毕", "觜", "参",
  "井", "鬼", "柳", "星", "张", "翼", "轸",
];

// 28宿吉凶属性 (吉=1, 凶=-1, 平=0)
const MANSION28_LUCK: Record<string, number> = {
  角: 1, 亢: -1, 氐: 1, 房: 1, 心: -1, 尾: 1, 箕: 1,
  斗: 1, 牛: -1, 女: -1, 虚: -1, 危: -1, 室: 1, 壁: 1,
  奎: 1, 娄: 1, 胃: 1, 昴: -1, 毕: 1, 觜: -1, 参: 1,
  井: 1, 鬼: -1, 柳: -1, 星: -1, 张: 1, 翼: -1, 轸: 1,
};

// 28宿对应事项吉凶
const MANSION28_EVENT: Record<string, { good: string[]; bad: string[] }> = {
  角: { good: ["嫁娶", "出行", "开市"], bad: ["安葬"] },
  亢: { good: ["祭祀"], bad: ["嫁娶", "开市"] },
  氐: { good: ["嫁娶", "动土", "出行"], bad: ["安葬"] },
  房: { good: ["嫁娶", "祭祀", "祈福"], bad: [] },
  心: { good: ["祭祀"], bad: ["嫁娶", "出行"] },
  尾: { good: ["嫁娶", "开市", "交易"], bad: [] },
  箕: { good: ["嫁娶", "出行", "交易"], bad: [] },
  斗: { good: ["开市", "交易", "纳财"], bad: ["安葬"] },
  牛: { good: ["祭祀"], bad: ["嫁娶", "出行"] },
  女: { good: ["祭祀"], bad: ["嫁娶", "动土"] },
  虚: { good: ["祭祀"], bad: ["嫁娶", "开市"] },
  危: { good: ["安床", "祭祀"], bad: ["出行", "嫁娶"] },
  室: { good: ["嫁娶", "开市", "动土"], bad: [] },
  壁: { good: ["嫁娶", "修造", "动土"], bad: [] },
  奎: { good: ["嫁娶", "出行", "开市"], bad: ["安葬"] },
  娄: { good: ["嫁娶", "祭祀", "开市"], bad: [] },
  胃: { good: ["嫁娶", "祭祀", "交易"], bad: [] },
  昴: { good: ["祭祀"], bad: ["嫁娶", "出行"] },
  毕: { good: ["嫁娶", "祈福", "交易"], bad: [] },
  觜: { good: ["祭祀"], bad: ["嫁娶", "开市"] },
  参: { good: ["嫁娶", "出行", "交易"], bad: [] },
  井: { good: ["嫁娶", "交易", "开市"], bad: [] },
  鬼: { good: ["祭祀", "安葬"], bad: ["嫁娶", "开市"] },
  柳: { good: ["祭祀"], bad: ["嫁娶", "开市", "动土"] },
  星: { good: ["祭祀"], bad: ["嫁娶", "出行"] },
  张: { good: ["嫁娶", "祭祀", "交易"], bad: [] },
  翼: { good: ["祭祀"], bad: ["嫁娶", "出行", "开市"] },
  轸: { good: ["嫁娶", "出行", "交易", "开市"], bad: [] },
};

// ============ 天德/月德/天赦/天愿/月破/四废 ============

// 天德日 (按月支查日干)
const TIANDE_MAP: Record<string, string[]> = {
  寅: ["丁"], 卯: ["申"], 辰: ["壬"], 巳: ["辛"],
  午: ["亥"], 未: ["甲"], 申: ["癸"], 酉: ["寅"],
  戌: ["丙"], 亥: ["乙"], 子: ["巳"], 丑: ["庚"],
};

// 月德日 (按月支查日干)
const YUEDE_MAP: Record<string, string[]> = {
  寅: ["丙"], 卯: ["甲"], 辰: ["壬"], 巳: ["庚"],
  午: ["丙"], 未: ["甲"], 申: ["壬"], 酉: ["庚"],
  戌: ["丙"], 亥: ["甲"], 子: ["壬"], 丑: ["庚"],
};

// 杨公忌日 (农历日期，共13日)
const YANGGONG_TABOO = [
  { m: 1, d: 13 }, { m: 2, d: 11 }, { m: 3, d: 9 }, { m: 4, d: 7 },
  { m: 5, d: 5 }, { m: 6, d: 3 }, { m: 7, d: 1 }, { m: 7, d: 29 },
  { m: 8, d: 27 }, { m: 9, d: 25 }, { m: 10, d: 23 }, { m: 11, d: 21 },
  { m: 12, d: 19 },
];

// ============ 农历近似计算 ============

export interface LunarDate {
  year: number;
  month: number;
  day: number;
  isLeap: boolean;
}

// 农历月名
const LUNAR_MONTH_NAMES = [
  "", "正月", "二月", "三月", "四月", "五月", "六月",
  "七月", "八月", "九月", "十月", "冬月", "腊月",
];

// 农历日名
function lunarDayName(d: number): string {
  const DIGIT_NAMES = ["", "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
    "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
    "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十"];
  return DIGIT_NAMES[d] || `${d}`;
}

/**
 * 公历转农历（精确查表法，基于标准lunarInfo数据表）
 * 适用于1900-2109年，精度满足命理推算要求
 */
export function solarToLunar(date: Date): LunarDate {
  const result = solarToLunarAccurate(date);
  return {
    year: result.year,
    month: result.month,
    day: result.day,
    isLeap: result.isLeap,
  };
}

function isLunarLeapYear(year: number): boolean {
  return getLeapMonthAccurate(year) > 0;
}

function getLeapMonth(year: number): number {
  return getLeapMonthAccurate(year);
}

function getLunarMonthDays(year: number, month: number): number {
  return getLunarMonthDaysAccurate(year, month);
}

function formatLunarDate(ld: LunarDate): string {
  const prefix = ld.isLeap ? "闰" : "";
  return `${prefix}${LUNAR_MONTH_NAMES[ld.month]}${lunarDayName(ld.day)}`;
}

// ============ 干支日期计算 ============

/** 计算年干支（以立春为界近似用公历年） */
export function yearGanZhi(year: number): string {
  const idx = (year - 4) % 60;
  return get60Ganzhi(idx);
}

/**
 * 计算月干支（基于年干和月份；`month` 按**农历月**，正月=1）
 *
 * B4552 —— **月干偏一位（有明确的五虎遁口诀可证）**：
 * 现式 `(yearGanIdx * 2 + month) % 10`，取 甲年正月（yearGanIdx=0, month=1）⇒ index 1 = **乙**；
 * 而五虎遁「**甲己之年丙作首**」要求 **丙**(2) ⇒ 正确式应为 `(yearGanIdx * 2 + month + 1) % 10`
 * （乙庚⇒戊(4)、丙辛⇒庚(6)、丁壬⇒壬(8)、戊癸⇒甲(0) 全部对得上）。
 *
 * 为什么没改：本文件是**遗留链**（`selectDates()` 在 `src/` 无调用方，见 B4545 注释），
 * 改动会同时改数万条测试期望；且真正的月干在 `bazi` 引擎（`ganzhi.ts`）里按节气精确计算，不受此影响。
 * **若将来把 `selectDates` 接回 UI，必须同时修**：①月干 +1；②月支改节气月建；③建除同步（B4545）。
 */
function monthGanZhi(year: number, month: number): string {
  const yearGanIdx = ((year - 4) % 10 + 10) % 10;
  const monthGanIdx = (yearGanIdx * 2 + month) % 10;   // ⚠ 偏一位，见上（未改，遗留链）
  const monthZhiIdx = (month + 1) % 12; // 正月=寅(2)
  return TIANGAN[monthGanIdx] + BRANCHES[monthZhiIdx];
}

/** 计算日干支（基于已知基准日推算） */
export function dayGanZhi(date: Date): string {
  // 基准：2000年1月1日 = 甲子日（六十甲子第0位）→ 实际为戊午日
  // 更精确基准：2000-01-01 实际是 甲午日 → index=30
  // 使用：1900-01-01 为 甲戌日 → index=10
  const base = new Date(1900, 0, 1);
  const diff = Math.floor((date.getTime() - base.getTime()) / 86400000);
  const idx = ((diff % 60) + 60 + 10) % 60; // 1900-01-01 是甲戌(10)
  return get60Ganzhi(idx);
}

/** 获取月支索引 */
function monthZhiIndex(month: number): number {
  return (month + 1) % 12;
}

// ============ 12建除计算 ============

/**
 * B4545 —— **遗留口径提示（勿当作现行判据）**：
 *
 * 本文件的 `calcJianChu()` 用**农历月**作月建（`(lunarMonth+1)%12`），是"贴近立春分界"的**近似**；
 * 而 UI 实际使用的**11 流派链**（`date_selection/jianchu.ts`）走的是**节气月建**
 * （`solarMonthJianOf()`：太阳黄经 30° 分界）。
 *
 * 现状：`selectDates()` 在 `src/` 里**没有调用方**（仅测试与历史 API 使用），所以两条口径并存但**不影响用户**。
 * 若将来把 `selectDates` 接回 UI，**必须**先改成节气月建，否则会在交节前后 1–2 周出现建除错位
 * （与 `monthGanZhi()` 同一问题：它也按农历月取月柱）。
 */
function calcJianChu(date: Date, lunarDate: LunarDate): string {
  const monthZhiIdx = monthZhiIndex(lunarDate.month);
  const dayGZ = dayGanZhi(date);
  const dayZhiIdx = BRANCHES.indexOf(dayGZ[1]);
  // 建除 = (日支 - 月支) mod 12
  const jianChuIdx = ((dayZhiIdx - monthZhiIdx) % 12 + 12) % 12;
  return JIANCHU[jianChuIdx];
}

// ============ 28宿计算 ============

function calcMansion28(date: Date): string {
  // 基准：2000年1月1日 = 虚宿
  const base = new Date(2000, 0, 1);
  const diff = Math.floor((date.getTime() - base.getTime()) / 86400000);
  // 虚宿在28宿中排第10位
  const idx = ((diff + 10) % 28 + 28) % 28;
  return MANSION28[idx];
}

// ============ 吉凶评分 ============

function calcScore(
  jianChu: string,
  mansion: string,
  dayGZ: string,
  lunarDate: LunarDate,
  monthZhi: string,
  eventType: EventType,
): { score: number; suitable: string[]; avoid: string[]; analysis: string } {
  const eventLabel = EVENT_LABELS[eventType];
  const jianchuRule = JIANCHU_RULES[jianChu];
  let score = jianchuRule.baseScore;
  const suitable = [...jianchuRule.suitable];
  const avoid = [...jianchuRule.avoid];
  const analysisParts: string[] = [];

  // 12建除分析
  analysisParts.push(`【${jianChu}日】`);
  if (jianchuRule.suitable.includes(eventLabel)) {
    score += 15;
    analysisParts.push(`${jianChu}日宜${eventLabel}，加吉`);
  }
  if (jianchuRule.avoid.includes(eventLabel)) {
    score -= 20;
    analysisParts.push(`${jianChu}日忌${eventLabel}，减分`);
  }

  // 28宿吉凶
  const mansionLuck = MANSION28_LUCK[mansion] ?? 0;
  if (mansionLuck > 0) {
    score += 10;
    analysisParts.push(`${mansion}宿为吉，加分`);
  } else if (mansionLuck < 0) {
    score -= 10;
    analysisParts.push(`${mansion}宿为凶，减分`);
  }

  // 28宿对应事项
  const mansionEvent = MANSION28_EVENT[mansion];
  if (mansionEvent?.good.includes(eventLabel)) {
    score += 10;
    analysisParts.push(`${mansion}宿利${eventLabel}`);
  }
  if (mansionEvent?.bad.includes(eventLabel)) {
    score -= 10;
    analysisParts.push(`${mansion}宿不利${eventLabel}`);
  }

  // 天德/月德
  const dayGan = dayGZ[0];
  const tiandeGans = TIANDE_MAP[monthZhi] || [];
  const yuedeGans = YUEDE_MAP[monthZhi] || [];

  if (tiandeGans.includes(dayGan)) {
    score += 20;
    analysisParts.push("天德日，大吉");
    suitable.push("诸事皆宜");
  }
  if (yuedeGans.includes(dayGan)) {
    score += 15;
    analysisParts.push("月德日，吉");
    suitable.push("祈福");
  }

  // 杨公忌日
  const isYanggong = YANGGONG_TABOO.some(
    (t) => t.m === lunarDate.month && t.d === lunarDate.day,
  );
  if (isYanggong) {
    score -= 30;
    analysisParts.push("杨公忌日，大凶");
    avoid.push("诸事不宜");
  }

  // 月破日（日支冲月支）
  const dayZhi = dayGZ[1];
  const monthClash = CLASH_MAP[monthZhi];
  if (dayZhi === monthClash) {
    score -= 25;
    analysisParts.push("月破日，大凶");
    avoid.push("诸事不宜");
  }

  // 四废日（春庚申辛酉/夏壬子癸亥/秋甲寅乙卯/冬丙午丁巳）
  const isFeiRi = checkSiFei(dayGZ, lunarDate.month);
  if (isFeiRi) {
    score -= 20;
    analysisParts.push("四废日，凶");
    avoid.push("大事勿用");
  }

  // 合并事件特定宜忌
  if (!suitable.includes(eventLabel) && score >= 60) {
    suitable.push(eventLabel);
  }
  if (score < 40 && !avoid.includes(eventLabel)) {
    avoid.push(eventLabel);
  }

  // 分数归一化 0-100
  score = Math.max(0, Math.min(100, score));

  return { score, suitable: [...new Set(suitable)], avoid: [...new Set(avoid)], analysis: analysisParts.join("；") };
}

/** 四废日检查 */
function checkSiFei(dayGZ: string, lunarMonth: number): boolean {
  const g = dayGZ[0];
  const z = dayGZ[1];
  // 春(2,3,4月) 庚申 辛酉
  if ([2, 3, 4].includes(lunarMonth)) {
    if ((g === "庚" && z === "申") || (g === "辛" && z === "酉")) return true;
  }
  // 夏(5,6,7月) 壬子 癸亥
  if ([5, 6, 7].includes(lunarMonth)) {
    if ((g === "壬" && z === "子") || (g === "癸" && z === "亥")) return true;
  }
  // 秋(8,9,10月) 甲寅 乙卯
  if ([8, 9, 10].includes(lunarMonth)) {
    if ((g === "甲" && z === "寅") || (g === "乙" && z === "卯")) return true;
  }
  // 冬(11,12,1月) 丙午 丁巳
  if ([11, 12, 1].includes(lunarMonth)) {
    if ((g === "丙" && z === "午") || (g === "丁" && z === "巳")) return true;
  }
  return false;
}

// ============ 个人化择日评分 ============

function calcPersonalMatch(
  dayGZ: string,
  bazi: DateSelectionInput["personalBazi"],
): number {
  if (!bazi) return 0;

  let score = 50; // 基础分
  const dayGan = dayGZ[0];
  const dayZhi = dayGZ[1];
  const dayGanElement = FIVE_ELEMENTS[dayGan as keyof typeof FIVE_ELEMENTS] || "";
  const dayZhiElement = FIVE_ELEMENTS[dayZhi as keyof typeof FIVE_ELEMENTS] || "";

  // 用神匹配
  for (const ys of bazi.yongShen) {
    if (dayGanElement === ys) score += 15;
    if (dayZhiElement === ys) score += 10;
  }

  // 冲年柱
  const yearZhiClash = CLASH_MAP[bazi.yearZhi] || "";
  if (dayZhi === yearZhiClash) score -= 20;

  // 冲日柱
  const dayPillarClash = CLASH_MAP[bazi.dayZhi] || "";
  if (dayZhi === dayPillarClash) score -= 25;

  // 天克地冲
  const yearGanElement = FIVE_ELEMENTS[bazi.yearGan as keyof typeof FIVE_ELEMENTS] || "";
  const dayGanElement2 = FIVE_ELEMENTS[bazi.dayGan as keyof typeof FIVE_ELEMENTS] || "";
  if (isKe(dayGanElement, yearGanElement)) score -= 10;
  if (isKe(dayGanElement, dayGanElement2)) score -= 10;

  // 12长生位评分（简化）
  const changShengScore = calcChangSheng(dayZhi, bazi.dayGan);
  score += changShengScore;

  return Math.max(0, Math.min(100, score));
}

/** 五行相克判断 */
function isKe(a: string, b: string): boolean {
  const KE_MAP: Record<string, string> = {
    木: "土", 土: "水", 水: "火", 火: "金", 金: "木",
  };
  return KE_MAP[a] === b;
}

/** 12长生位简化评分 */
function calcChangSheng(dayZhi: string, dayGan: string): number {
  // 简化：根据日干五行的长生位计算
  const CHANGSHENG_ORDER = ["长生", "沐浴", "冠带", "临官", "帝旺", "衰", "病", "死", "墓", "绝", "胎", "养"];
  const SCORES = [15, 5, 10, 15, 20, -5, -10, -15, -5, -20, 5, 10];

  // 五行长生起始地支索引
  const ELEMENT_START: Record<string, number> = {
    木: 6,  // 亥
    火: 2,  // 寅
    土: 2,  // 寅（同火）
    金: 8,  // 巳（实际为巳中的长生）
    水: 8,  // 申（实际为申中的长生）
  };

  const element = FIVE_ELEMENTS[dayGan as keyof typeof FIVE_ELEMENTS] || "木";
  const startIdx = ELEMENT_START[element] ?? 0;
  const zhiIdx = BRANCHES.indexOf(dayZhi);
  const pos = ((zhiIdx - startIdx) % 12 + 12) % 12;

  return SCORES[pos] ?? 0;
}

// ============ 主函数 ============

export function selectDates(input: DateSelectionInput): DateResult[] {
  const { startDate, endDate, eventType, personalBazi, taiSuiZhi } = input;
  // B4504：成员只解析一次（每人最多 8 位）；解析不出的记进 skipped，不猜
  const family = resolveFamilyMembers(input.familyMembers);

  // 验证日期范围
  const maxRange = 90 * 86400000; // 90天
  if (endDate.getTime() - startDate.getTime() > maxRange) {
    throw new Error("日期范围不能超过90天");
  }
  if (endDate.getTime() < startDate.getTime()) {
    throw new Error("结束日期不能早于开始日期");
  }

  const results: DateResult[] = [];
  const current = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const end = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());

  while (current <= end) {
    const lunarDate = solarToLunar(current);
    const yGZ = yearGanZhi(current.getFullYear());
    const mGZ = monthGanZhi(current.getFullYear(), lunarDate.month);
    const dGZ = dayGanZhi(current);
    const monthZhi = BRANCHES[monthZhiIndex(lunarDate.month)];
    const jianChu = calcJianChu(current, lunarDate);
    const mansion = calcMansion28(current);

    const { score, suitable, avoid, analysis } = calcScore(
      jianChu, mansion, dGZ, lunarDate, monthZhi, eventType,
    );

    const personalMatch = calcPersonalMatch(dGZ, personalBazi);

    // 推荐时辰（复用共享评分：十二时辰神煞 + 事件时段约束 + 日干时干生克）
    const hourRecommendations = recommendHoursForEvent(
      dGZ[0], hourRuleKey(EVENT_LABELS[eventType]),
      {
        personalBazi: personalBazi ? { yongShen: personalBazi.yongShen } : undefined,
        includeZero: true,
      },
    ).map(({ branch, hour, timeRange, score, reason }) => ({ branch, hour, timeRange, score, reason }));

    results.push({
      date: new Date(current),
      lunarDate: formatLunarDate(lunarDate),
      ganZhi: { year: yGZ, month: mGZ, day: dGZ },
      jianChu,
      mansion28: mansion,
      score,
      suitable,
      avoid,
      personalMatch,
      analysis,
      hourRecommendations,
      // B4504：只加提示，`score` 一行不改
      // B4580：解析失败的成员也要出现（否则用户以为"择日没算我家人"）
      ...((family.members.length || family.skipped.length)
        ? { familyFit: familyDayConflicts(dGZ, family.members, taiSuiZhi, family.skipped) }
        : {}),
    });

    current.setDate(current.getDate() + 1);
  }

  return results;
}

/** 获取事件类型列表 */
/**
 * 择日事件类型清单。
 *
 * @unwired 已知未接线（B4847）：面板用 `EVENT_ALIASES`（B4549 的同源词表）自行列项，
 * 本函数无读者。
 */
export function getEventTypes(): { value: EventType; label: string }[] {
  return Object.entries(EVENT_LABELS).map(([value, label]) => ({
    value: value as EventType,
    label,
  }));
}
