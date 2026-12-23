/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数流运推算系统
 *
 * 实现流年、流月、流日、流时四层宫位推算：
 * 1. 流年宫：以流年地支为基准，按太岁法推算流年命宫
 * 2. 流月宫：从流年命宫起正月，顺数到流月
 * 3. 流日宫：从流月命宫起初一，顺数到流日
 * 4. 流时宫：从流日命宫起子时，顺数到流时
 *
 * 三重叠加：本命宫 + 大限宫 + 流年宫 三层叠加判断吉凶
 * 各层飞星四化的叠加效应由 ziwei_flying_star.ts 模块提供
 */

import type { ZiweiChart } from "./ziwei_engine.ts";
import { TIANGAN } from "./ziwei_palace_config.ts";
import { TIANGAN_INDEX, DIZHI_INDEX, GAN_YINYANG } from "./ziwei_stars.ts";
import { BOSHI_START, BOSHI_STARS, SUIQIAN_STARS, JIANGXING_START, LIUNIAN_JIANGQIAN_STARS } from "./ziwei_misc_stars.ts";
import { calcLiuLiuYangTuo } from "./ziwei_liuliuyangtuo.ts";
import { calcLiuChangQu, calcLiuLuanXi } from "./ziwei_liuchangqu.ts";
import {
  calcMultiLevelFlyingStar,
  getPalaceGan,
  type MultiLevelFlyingStar,
  type PalaceHuaInfluence,
  getPalaceHuaInfluence,
} from "./ziwei_flying_star.ts";

// ============================================================================
// 接口定义
// ============================================================================

/** 流运参数 */
export interface TransitParams {
  /** 流年天干（如"甲"） */
  liunianGan: string;
  /** 流年地支（如"子"） */
  liunianZhi: string;
  /** 农历月份 (1-12) */
  lunarMonth: number;
  /** 农历日数 (1-30) */
  lunarDay: number;
  /** 时辰索引 (0-11, 0=子时) */
  hour: number;
  /** 公历日期（可选，用于自动推算日干支/时干支） */
  solarDate?: Date;
  /** 盘主性别（可选，用于流年博士十二神顺逆；缺省不排布流年博士） */
  gender?: "male" | "female";
}

/** 单层流运结果 */
export interface TransitLayer {
  level: "liunian" | "liuyue" | "liuri" | "liushi";
  mingGong: number;     // 该层命宫索引
  palaceName: string;   // 该层命宫对应的事项宫名
  dizhi: string;        // 该层命宫地支
  sourceGan: string;    // 该层起飞天干
}

/** 三重叠加分析 */
export interface TripleOverlay {
  natalPalace: number;      // 本命宫
  daxianPalace: number;     // 大限宫
  transitPalace: number;    // 流运宫
  natalPalaceName: string;
  daxianPalaceName: string;
  transitPalaceName: string;
  /** 三宫星曜汇集 */
  combinedStars: {
    main: string[];
    aux: string[];
    sha: string[];
    sihua: string[];
  };
  /** 叠加吉凶判断 */
  assessment: "auspicious" | "neutral" | "inauspicious";
  description: string;
}

/** 流运综合结果 */
export interface TransitResult {
  liunian: TransitLayer;
  liuyue: TransitLayer;
  liuri: TransitLayer;
  liushi: TransitLayer;
  /** 流年三重叠加 */
  liunianOverlay: TripleOverlay;
  /** 流月三重叠加 */
  liuyueOverlay: TripleOverlay;
  /** 多层飞星四化 */
  flyingStar: MultiLevelFlyingStar;
  /** 流年流曜组（B582/B583 补全：流禄/羊/陀 B116 + 流昌/曲/魁/钺 B582 + 流鸾/喜/马 B585） */
  liunianLiuYao: {
    liuLu: number; liuYang: number; liuTuo: number;
    /** B3912：年干未解析时为 `null`（不再兜 5/9/1/7 把星摆到编出来的宫位） */
    liuChang: number | null; liuQu: number | null; liuKui: number | null; liuYue: number | null;
    // B3972：流鸾/喜/马在年支未解析时为 null（与 liuChang/liuQu/… 同一契约）
    liuLuan: number | null; liuXi: number | null; liuMa: number | null;
  };
  /** 命宫四化影响 */
  mingGongHuaInfluence: PalaceHuaInfluence;
  /** 流年博士十二神排布（B1286：星名→宫位索引；提供 gender 时才产出） */
  liunianBoshi?: Record<string, number>;
  /** 流年岁前十二星排布（B1287：星名→宫位索引，流年支起岁建顺行） */
  liunianSuiqian?: Record<string, number>;
  /** 流年将前十二星排布（B1289：星名→宫位索引，流年支三合局旺支起将星顺行） */
  liunianJiangqian?: Record<string, number>;
  /** 流运综合摘要 */
  summary: string;
}

// ============================================================================
// 辅助函数
// ============================================================================

const TIANGAN_LIST = TIANGAN;
const DIZHI_LIST = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/**
 * 日干支推算：基于已知基准日（1900-01-31 = 甲子日）的60甲子循环
 *
 * @param date 公历日期（Date对象）
 * @returns 日干支 { gan, zhi }
 */
export function getDayGanzhi(date: Date): { gan: string; zhi: string } {
  // 基准日：1949年10月1日 = 甲子日（B555 修复：旧锚「1900-01-31=甲子」差 20 天——
  // 三点互洽权威：①开国大典 1949-10-01=甲子；②《命理探原》1864-07-18=甲申
  // （b426 对拍，与①相距 31120 天≡40，甲子-40=甲申 ✓）；③2000-01-01=戊午（甲子+54 ✓）。
  const baseDate = Date.UTC(1949, 9, 1);
  const targetDate = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((targetDate - baseDate) / (1000 * 60 * 60 * 24));
  // 甲子日对应索引0，所以偏移量 = diffDays（含基准日本身为第0天）
  const idx = mod(diffDays, 60);
  return {
    gan: TIANGAN_LIST[mod(idx, 10)],
    zhi: DIZHI_LIST[mod(idx, 12)],
  };
}

/**
 * 时干支推算：五鼠遁时法，由日干+时辰推算
 *
 * 五鼠遁时法：
 *   甲己日起甲子时，乙庚日起丙子时，丙辛日起戊子时，
 *   丁壬日起庚子时，戊癸日起壬子时
 *
 * @param dayGan 日干（如"甲"）
 * @param hourIndex 时辰索引(0-11, 0=子时)
 * @returns 时干支 { gan, zhi }
 */
export function getHourGanzhi(dayGan: string, hourIndex: number): { gan: string; zhi: string } {
  const wushuDunStart: Record<string, number> = {
    "甲": 0, "己": 0,  // 甲子时
    "乙": 2, "庚": 2,  // 丙子时
    "丙": 4, "辛": 4,  // 戊子时
    "丁": 6, "壬": 6,  // 庚子时
    "戊": 8, "癸": 8,  // 壬子时
  };
  const startGanIdx = wushuDunStart[dayGan] ?? 0;
  const ganIdx = mod(startGanIdx + hourIndex, 10);
  const zhiIdx = mod(hourIndex, 12);
  return {
    gan: TIANGAN_LIST[ganIdx],
    zhi: DIZHI_LIST[zhiIdx],
  };
}

/**
 * 获取流年天干地支的索引
 */
function getLiunianGanZhi(gan: string, zhi: string): { ganIdx: number; zhiIdx: number } {
  // B3986：干支未解析 ⇒ 报错（旧写法兜 0：流年干支被当成甲子）
  const ganIdx = TIANGAN_INDEX[gan];
  const zhiIdx = DIZHI_INDEX[zhi];
  if (ganIdx === undefined || zhiIdx === undefined) {
    throw new Error(`流年干支解析失败：干「${String(gan)}」支「${String(zhi)}」不在十干十二支表内`);
  }
  return { ganIdx, zhiIdx };
}

/**
 * 获取流月天干
 * 五虎遁月法：年干→正月寅宫天干，顺推到流月
 *
 * 甲己年→丙寅(正月), 乙庚年→戊寅, 丙辛年→庚寅, 丁壬年→壬寅, 戊癸年→甲寅
 */
export function getLiuyueGan(liunianGan: string, lunarMonth: number): string {
  const wuhuDunStart: Record<string, number> = {
    "甲": 2, "己": 2, "乙": 4, "庚": 4,
    "丙": 6, "辛": 6, "丁": 8, "壬": 8,
    "戊": 0, "癸": 0,
  };
  const startIdx = wuhuDunStart[liunianGan] ?? 0;
  const monthOffset = mod(lunarMonth - 1, 12);
  const ganIdx = mod(startIdx + monthOffset, 10);
  return TIANGAN[ganIdx];
}

// ============================================================================
// 流年命宫推算
// ============================================================================

/**
 * 计算流年命宫
 *
 * 太岁法（B463 修复，权威：《紫微斗数全书》流年批法通行口径 + sng-mia 流年教学全表
 * 「太岁（当年地支）所在的宫位会成为流年命宫：子年子宫、丑年丑宫…亥年亥宫」）：
 *   流年命宫 = 流年太岁支所坐之宫（palaces[i].dizhi === DIZHI[i] 固定，故 = 流年支索引）
 *
 * 旧公式「本命命宫 + 流年支索引 - 生年支索引」系把命宫虚拟为生年支宫的错位法，
 * 一般情形（命宫 ≠ 生年支宫）永远不等于太岁宫（探针 B463：子年生命宫寅，午流年
 * 引擎=申、太岁宫=午，全支 MISMATCH），已废弃。
 *
 * @param chart 本命盘
 * @param liunianGan 流年天干
 * @param liunianZhi 流年地支
 */
export function calcLiunianMingGong(
  chart: ZiweiChart,
  liunianGan: string,
  liunianZhi: string,
): TransitLayer {
  const { ganIdx, zhiIdx } = getLiunianGanZhi(liunianGan, liunianZhi);
  void ganIdx;

  // 太岁法（B463）：流年命宫 = 流年支所坐宫（宫位地支固定 DIZHI[i]）
  const liunianMingGong = mod(zhiIdx, 12);

  const palace = chart.palaces[liunianMingGong];
  return {
    level: "liunian",
    mingGong: liunianMingGong,
    palaceName: palace?.name || "未知",
    dizhi: palace?.dizhi || "未知",
    sourceGan: liunianGan,
  };
}

// ============================================================================
// 流月命宫推算
// ============================================================================

/**
 * 计算流月命宫
 *
 * 方法：从流年命宫起正月，顺数到流月
 *
 * @param liunianMingGong 流年命宫索引
 * @param lunarMonth 农历月份(1-12)
 * @param liunianGan 流年天干
 */
export function calcLiuyueMingGong(
  chart: ZiweiChart,
  liunianMingGong: number,
  lunarMonth: number,
  liunianGan: string,
): TransitLayer {
  // 《紫微斗数全书》安斗君诀（批次63 原文修正）：「于流年太岁宫起正月逆至
  // 本生月，又从本生月起子顺数至本生时安斗君」——斗君 = 流年太岁宫
  // -（本命月-1）+ 本命时辰；流月 m 月命宫 = 斗君宫 +（m-1）。
  // 旧实现从流年命宫直接 +（月-1）顺行，未用本命月/时，与原文不符。
  // 本命月/时缺失时（旧缓存盘）回退旧口径（等价于生月正月、生时子时）。
  const birthMonth = chart.birthLunarMonth ?? 1;
  const birthHour = chart.birthHourIdx ?? 0;
  const douJun = mod(liunianMingGong - (birthMonth - 1) + birthHour, 12);
  const liuyueMingGong = mod(douJun + lunarMonth - 1, 12);
  const liuyueGan = getLiuyueGan(liunianGan, lunarMonth);

  const palace = chart.palaces[liuyueMingGong];
  return {
    level: "liuyue",
    mingGong: liuyueMingGong,
    palaceName: palace?.name || "未知",
    dizhi: palace?.dizhi || "未知",
    sourceGan: liuyueGan,
  };
}

// ============================================================================
// 流日命宫推算
// ============================================================================

/**
 * 计算流日命宫
 *
 * 方法：从流月命宫起初一，顺数到流日
 *
 * @param chart 命盘
 * @param liuyueMingGong 流月命宫索引
 * @param lunarDay 农历日数(1-30)
 * @param dayGan 日干（可选，用于填充 sourceGan）
 */
export function calcLiuriMingGong(
  chart: ZiweiChart,
  liuyueMingGong: number,
  lunarDay: number,
  dayGan?: string,
): TransitLayer {
  const dayOffset = mod(lunarDay - 1, 12);
  const liuriMingGong = mod(liuyueMingGong + dayOffset, 12);

  const palace = chart.palaces[liuriMingGong];
  return {
    level: "liuri",
    mingGong: liuriMingGong,
    palaceName: palace?.name || "未知",
    dizhi: palace?.dizhi || "未知",
    sourceGan: dayGan || "",
  };
}

// ============================================================================
// 流时命宫推算
// ============================================================================

/**
 * 计算流时命宫
 *
 * 方法：从流日命宫起子时，顺数到流时
 *
 * @param chart 命盘
 * @param liuriMingGong 流日命宫索引
 * @param hour 时辰索引(0-11)
 * @param hourGan 时干（可选，用于填充 sourceGan）
 */
export function calcLiushiMingGong(
  chart: ZiweiChart,
  liuriMingGong: number,
  hour: number,
  hourGan?: string,
): TransitLayer {
  const liushiMingGong = mod(liuriMingGong + hour, 12);

  const palace = chart.palaces[liushiMingGong];
  return {
    level: "liushi",
    mingGong: liushiMingGong,
    palaceName: palace?.name || "未知",
    dizhi: palace?.dizhi || "未知",
    sourceGan: hourGan || "",
  };
}

// ============================================================================
// 三重叠加分析
// ============================================================================

/**
 * 计算三重叠加（本命 + 大限 + 流运）
 *
 * 三宫星曜汇集，判断吉凶：
 * - 三宫主星皆庙旺且无煞 → 大吉
 * - 两吉一凶 → 小吉
 * - 一吉两凶 → 小凶
 * - 三宫皆陷或有化忌 → 大凶
 *
 * @param chart 本命盘
 * @param daxianIndex 大限序号
 * @param transitPalace 流运命宫索引
 * @param transitLevel 流运层级名称
 */
export function calcTripleOverlay(
  chart: ZiweiChart,
  daxianIndex: number,
  transitPalace: number,
  transitLevel: string,
): TripleOverlay {
  const natalPalace = chart.mingGong;
  const daxianEntry = chart.daxian[daxianIndex];
  const daxianPalace = daxianEntry?.palace ?? natalPalace;

  // 汇集三宫星曜
  const combinedStars = {
    main: [] as string[],
    aux: [] as string[],
    sha: [] as string[],
    sihua: [] as string[],
  };

  const palaceIndices = [natalPalace, daxianPalace, transitPalace];
  for (const idx of palaceIndices) {
    const p = chart.palaces[idx];
    if (p) {
      combinedStars.main.push(...p.mainStars);
      combinedStars.aux.push(...p.auxStars);
      combinedStars.sha.push(...p.shaStars);
      combinedStars.sihua.push(...p.sihua);
    }
  }

  // 去重
  combinedStars.main = [...new Set(combinedStars.main)];
  combinedStars.aux = [...new Set(combinedStars.aux)];
  combinedStars.sha = [...new Set(combinedStars.sha)];
  combinedStars.sihua = [...new Set(combinedStars.sihua)];

  // 判断吉凶
  const hasLu = combinedStars.sihua.includes("化禄");
  const hasQuan = combinedStars.sihua.includes("化权");
  const hasKe = combinedStars.sihua.includes("化科");
  const hasJi = combinedStars.sihua.includes("化忌");
  const auspiciousCount = (hasLu ? 1 : 0) + (hasQuan ? 1 : 0) + (hasKe ? 1 : 0);
  const shaCount = combinedStars.sha.length;

  let assessment: "auspicious" | "neutral" | "inauspicious";
  let description: string;

  if (hasJi && shaCount >= 3) {
    assessment = "inauspicious";
    description = `${transitLevel}三重叠加：化忌+${shaCount}煞星汇聚，大凶之象，诸事不宜`;
  } else if (hasJi && auspiciousCount === 0) {
    assessment = "inauspicious";
    description = `${transitLevel}三重叠加：化忌临门，无吉化解，此期间运势低迷`;
  } else if (auspiciousCount >= 2 && shaCount <= 1) {
    assessment = "auspicious";
    description = `${transitLevel}三重叠加：${auspiciousCount}吉化拱照，煞星轻微，大吉之象，宜积极进取`;
  } else if (auspiciousCount >= 1 && !hasJi) {
    assessment = "auspicious";
    description = `${transitLevel}三重叠加：有吉化拱照，运势平顺向好`;
  } else if (hasJi && auspiciousCount >= 1) {
    assessment = "neutral";
    description = `${transitLevel}三重叠加：吉凶并见，${auspiciousCount}吉化解${hasJi ? "化忌" : ""}，吉凶参半`;
  } else {
    assessment = "neutral";
    description = `${transitLevel}三重叠加：无明显吉凶征兆，运势平稳`;
  }

  return {
    natalPalace,
    daxianPalace,
    transitPalace,
    natalPalaceName: chart.palaces[natalPalace]?.name || "未知",
    daxianPalaceName: chart.palaces[daxianPalace]?.name || "未知",
    transitPalaceName: chart.palaces[transitPalace]?.name || "未知",
    combinedStars,
    assessment,
    // B4：大限主导、流年次之——大运定调阶段大势，流年在框架内增强/减弱吉凶（不超越大限定调）
    description: `${description}。本命${chart.palaces[natalPalace]?.name || "未知"}宫为体，大限${chart.palaces[daxianPalace]?.name || "未知"}宫为用定调阶段大势，流年${chart.palaces[transitPalace]?.name || "未知"}宫在此框架内增减吉凶，其能量不超越大限。`,
  };
}

// ============================================================================
// 流运综合推算
// ============================================================================

/**
 * 根据年龄获取当前大限序号
 */
export function getDaxianIndexByAge(chart: ZiweiChart, age: number): number {
  for (let i = 0; i < chart.daxian.length; i++) {
    const d = chart.daxian[i];
    if (age >= d.startAge && age <= d.endAge) {
      return i;
    }
  }
  return 0;
}

/**
 * 流运综合推算主函数
 *
 * @param chart 本命盘
 * @param params 流运参数
 * @param age 当前年龄（用于确定大限）
 */
export function calcTransit(
  chart: ZiweiChart,
  params: TransitParams,
  age: number,
): TransitResult {
  const { liunianGan, liunianZhi, lunarMonth, lunarDay, hour } = params;

  // 1. 计算日干支和时干支（若提供了公历日期则自动推算）
  const dayGanzhi = params.solarDate ? getDayGanzhi(params.solarDate) : null;
  const dayGan = dayGanzhi?.gan ?? "";
  const hourGanzhi = dayGan ? getHourGanzhi(dayGan, hour) : null;
  const hourGan = hourGanzhi?.gan ?? "";

  // 2. 计算四层流运命宫
  const liunian = calcLiunianMingGong(chart, liunianGan, liunianZhi);
  const liuyue = calcLiuyueMingGong(chart, liunian.mingGong, lunarMonth, liunianGan);
  const liuri = calcLiuriMingGong(chart, liuyue.mingGong, lunarDay, dayGan);
  const liushi = calcLiushiMingGong(chart, liuri.mingGong, hour, hourGan);

  // 3. 确定大限
  const daxianIndex = getDaxianIndexByAge(chart, age);

  // 4. 计算三重叠加
  const liunianOverlay = calcTripleOverlay(chart, daxianIndex, liunian.mingGong, "流年");
  const liuyueOverlay = calcTripleOverlay(chart, daxianIndex, liuyue.mingGong, "流月");

  // 5. 计算多层飞星四化（含流日/流时）
  const liuyueGan = getLiuyueGan(liunianGan, lunarMonth);
  const flyingStar = calcMultiLevelFlyingStar(chart, daxianIndex, liunianGan, liuyueGan, dayGan || undefined, hourGan || undefined);

  // 5. 流年流曜组（B116 流禄/羊/陀 + B582 流昌/曲/魁/钺 + B585 流鸾/喜/马）
  const liuYangTuo = calcLiuLiuYangTuo(liunianGan);
  const liuChangQu = calcLiuChangQu(liunianGan);
  const liuLuanXi = calcLiuLuanXi(liunianZhi);

  // 6. 命宫四化影响
  const mingGongHuaInfluence = getPalaceHuaInfluence(chart, flyingStar, chart.mingGong);

  // 6.5 流年博士十二神（B1286：通行《全书·安博士十二神》同法，流年干禄存起博士，
  // 阳男阴女顺行、阴男阳女逆行——即 B231 本命层算法以流年干替换生年干重排）
  let liunianBoshi: Record<string, number> | undefined;
  if (params.gender) {
    liunianBoshi = calcLiuNianBoshi(liunianGan, params.gender);
  }
  // 流年岁前十二星（B1287：《全书》卷二安流年岁前诸星诀同法，流年支起岁建顺行；
  // iztro v2.6.1 getYearly12 律互证——B581 体例）
  const liunianSuiqian = calcLiuNianSuiqian(liunianZhi);
  // 流年将前十二星（B1289 更正 B1287 台账误述：将前按**流年支**三合局旺支起将星
  // 顺行，非「流年同位不变」——本命层以生年支起，流年层须以流年支重排）
  const liunianJiangqian = calcLiuNianJiangqian(liunianZhi);

  // 7. 生成综合摘要
  const auspiciousCount = [liunianOverlay, liuyueOverlay].filter(
    (o) => o.assessment === "auspicious"
  ).length;
  const inauspiciousCount = [liunianOverlay, liuyueOverlay].filter(
    (o) => o.assessment === "inauspicious"
  ).length;

  let summary: string;
  if (inauspiciousCount > auspiciousCount) {
    summary = `流运偏凶：流年${liunianOverlay.assessment === "inauspicious" ? "凶" : "平"}，流月${liuyueOverlay.assessment === "inauspicious" ? "凶" : "平"}。${flyingStar.summary}`;
  } else if (auspiciousCount > inauspiciousCount) {
    summary = `流运偏吉：流年${liunianOverlay.assessment === "auspicious" ? "吉" : "平"}，流月${liuyueOverlay.assessment === "auspicious" ? "吉" : "平"}。${flyingStar.summary}`;
  } else {
    summary = `流运平稳：流年${liunianOverlay.assessment === "auspicious" ? "吉" : liunianOverlay.assessment === "inauspicious" ? "凶" : "平"}，流月${liuyueOverlay.assessment === "auspicious" ? "吉" : liuyueOverlay.assessment === "inauspicious" ? "凶" : "平"}。${flyingStar.summary}`;
  }

  return {
    liunian,
    liuyue,
    liuri,
    liushi,
    liunianOverlay,
    liuyueOverlay,
    flyingStar,
    liunianLiuYao: {
      liuLu: liuYangTuo.liuLu,
      liuYang: liuYangTuo.liuYang,
      liuTuo: liuYangTuo.liuTuo,
      liuChang: liuChangQu.liuChang,
      liuQu: liuChangQu.liuQu,
      liuKui: liuChangQu.liuKui,
      liuYue: liuChangQu.liuYue,
      liuLuan: liuLuanXi.liuLuan,
      liuXi: liuLuanXi.liuXi,
      liuMa: liuLuanXi.liuMa,
    },
    mingGongHuaInfluence,
    liunianBoshi,
    liunianSuiqian,
    liunianJiangqian,
    summary,
  };
}

// ============================================================================
// 流年博士十二神（B1286）
// ============================================================================

/**
 * 流年博士十二神排布（B1286 数据完整性补全）
 *
 * 依据：通行《紫微斗数全书·安博士十二神》——博士从流年禄存宫起（BOSHI_START），
 * 依「博士力士青龙续，小耗将军及奏书，蜚廉喜神病符录，天耗伏兵至宫府」星序轮排；
 * 阳男阴女顺行、阴男阳女逆行。与 B231 本命层（ziwei_engine.ts L592-602）同法，
 * 仅将生年干替换为流年干（流年太岁入卦换曜）。
 *
 * @param liunianGan 流年天干
 * @param gender 盘主性别（定顺逆）
 * @returns 星名 → 宫位索引（0=子…11=亥）映射
 */
export function calcLiuNianBoshi(
  liunianGan: string,
  gender: "male" | "female",
): Record<string, number> {
  // B3978：流年干缺表 ⇒ 显式报错（旧写法兜 11=亥位：12 颗博士星会整组错位）
  const start = BOSHI_START[liunianGan];
  if (start === undefined) {
    throw new Error(`流年博士十二神计算失败：流年干「${String(liunianGan)}」不在十干表内`);
  }
  const forward =
    (GAN_YINYANG[liunianGan] === "阳" && gender === "male") ||
    (GAN_YINYANG[liunianGan] === "阴" && gender === "female");
  const out: Record<string, number> = {};
  for (let i = 0; i < BOSHI_STARS.length; i++) {
    out[BOSHI_STARS[i]] = forward ? mod(start + i, 12) : mod(start - i, 12);
  }
  return out;
}

/**
 * 流年岁前十二星排布（B1287 数据完整性补全）
 *
 * 依据：《紫微斗数全书》卷二安流年岁前诸星诀（B232 三源互证口径）——
 * 「太岁一年一替换，岁前首先是晦气，丧门贯索及官符，小耗大耗龙德继，
 * 白虎天德连吊客，病符居后须当记」；岁建在流年支本位顺行。
 * 与本命层（ziwei_engine.ts 岁前段）同法，仅将生年支替换为流年支
 * （iztro v2.6.1 getYearly12 同律）。
 *
 * @param liunianZhi 流年地支
 * @returns 星名 → 宫位索引（0=子…11=亥）映射
 */
export function calcLiuNianSuiqian(liunianZhi: string): Record<string, number> {
  // B3986：流年支缺表 ⇒ 报错（旧写法兜 0：岁前十二神全从子位起）
  const start = DIZHI_INDEX[liunianZhi];
  if (start === undefined) throw new Error(`流年岁前十二神安位失败：地支「${String(liunianZhi)}」不在十二支表内`);
  const out: Record<string, number> = {};
  SUIQIAN_STARS.forEach((s, i) => {
    out[s] = mod(start + i, 12);
  });
  return out;
}

/**
 * 流年将前十二星排布（B1289 数据完整性补全）
 *
 * 依据：通行《紫微斗数全书》安流年将前诸星——将星起流年支三合局旺支
 * （申子辰→子，巳酉丑→酉，寅午戌→午，亥卯未→卯）顺行；与本命层
 * （ziwei_engine.ts 将前段，生年支起）同法，仅将生年支替换为流年支。
 *
 * @param liunianZhi 流年地支
 * @returns 星名 → 宫位索引（0=子…11=亥）映射
 */
export function calcLiuNianJiangqian(liunianZhi: string): Record<string, number> {
  // B3986：同上（将前十二神）
  const zhiIdx = DIZHI_INDEX[liunianZhi];
  if (zhiIdx === undefined) throw new Error(`流年将前十二神安位失败：地支「${String(liunianZhi)}」不在十二支表内`);
  const start = JIANGXING_START[mod(zhiIdx, 4)];
  if (start === undefined) throw new Error(`流年将前十二神安位失败：三合组 ${mod(zhiIdx, 4)} 不在将星起宫表内`);
  const out: Record<string, number> = {};
  LIUNIAN_JIANGQIAN_STARS.forEach((s, i) => {
    out[s] = mod(start + i, 12);
  });
  return out;
}

// ============================================================================
// 流运星曜查询辅助
// ============================================================================

/**
 * 获取某层流运命宫的所有星曜
 */
export function getTransitPalaceStars(chart: ZiweiChart, transitPalace: number): {
  main: string[];
  aux: string[];
  sha: string[];
  sihua: string[];
  brightness: string;
} {
  const palace = chart.palaces[transitPalace];
  if (!palace) {
    return { main: [], aux: [], sha: [], sihua: [], brightness: "空宫" };
  }
  return {
    main: [...palace.mainStars],
    aux: [...palace.auxStars],
    sha: [...palace.shaStars],
    sihua: [...palace.sihua],
    brightness: palace.brightness,
  };
}

/**
 * 获取流年命宫的宫干
 */
export function getTransitPalaceGan(chart: ZiweiChart, liunianGan: string, palaceIndex: number): string {
  return getPalaceGan(liunianGan, palaceIndex);
}
