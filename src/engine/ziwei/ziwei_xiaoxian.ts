/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数小限推算引擎
 *
 * 小限推算规则（《紫微斗数全书》安小限诀，批次62 原文修正——旧实现误从命宫起）：
 * 「不论阴阳男俱顺数，不论阴阳女俱逆数。寅午戌人起辰宫，申子辰人自戌宫，
 *   巳酉丑人起未宫，亥卯未人起丑宫。」
 * - 起限宫按年支三合组：寅午戌→辰、申子辰→戌、巳酉丑→未、亥卯未→丑
 * - 虚岁1岁在起限宫，每年移一宫；男命地支顺行，女命地支逆行
 */

import type { ZiweiChart, ZiweiPalace } from "./ziwei_engine.ts";
import {
  BRIGHTNESS_SCORES, AUX_STAR_SCORES, SHA_STAR_SCORES, SIHUA_SCORES,
} from "./ziwei_stars.ts";
import { getPalaceGan, getSihuaFromGan } from "./ziwei_flying_star.ts";

// ============================================================================
// 接口定义
// ============================================================================

export interface XiaoxianResult {
  age: number;           // 虚岁
  palaceIndex: number;   // 小限所在宫位索引（地支宫 0-11）
  palaceName: string;    // 宫位名称（事项宫）
  mainStars: string[];   // 该宫主星
  auxStars: string[];    // 辅星
  evilStars: string[];   // 煞星
  reading: string;       // 小限批断
  /** 小限宫干（五虎遁法推算） */
  palaceGan?: string;
  /** 小限宫干四化（禄权科忌） */
  palaceGanSihua?: { lu: string; quan: string; ke: string; ji: string };
}

// 地支索引（局部辅助，避免跨模块耦合）
const DIZHI_XIAOXIAN: Record<string, number> = {
  "子": 0, "丑": 1, "寅": 2, "卯": 3, "辰": 4, "巳": 5,
  "午": 6, "未": 7, "申": 8, "酉": 9, "戌": 10, "亥": 11,
};

// ============================================================================
// 内联宫位评分（避免与 ziwei_scoring.ts 循环依赖）
// ============================================================================

/** B3978：小限内联评分里亮度未解析的宫位数（与 ziwei_scoring 的 brightnessResolved 同口径），供自证/探针 */
export const xiaoxianBrightnessSkips: string[] = [];

function inlinePalaceScore(palace: ZiweiPalace): number {
  // B3978：亮度未解析 ⇒ 基础分取中性 40 但登记，倍率取 1.0（B3971 在 ziwei_scoring 已修，
  // 这里是一份**内联副本**，同族必须同步——B3922/B3923「修一处漏一处」的教训）
  const brightnessResolved = Object.prototype.hasOwnProperty.call(BRIGHTNESS_SCORES, palace.brightness);
  if (!brightnessResolved && !xiaoxianBrightnessSkips.includes(palace.brightness || '(空)')) {
    xiaoxianBrightnessSkips.push(palace.brightness || '(空)');
  }
  const baseScore = brightnessResolved ? BRIGHTNESS_SCORES[palace.brightness] : 40;
  let auxBonus = 0;
  for (const star of palace.auxStars) {
    auxBonus += AUX_STAR_SCORES[star] ?? 0;
  }
  let shaPenalty = 0;
  for (const star of palace.shaStars) {
    shaPenalty += SHA_STAR_SCORES[star] ?? 0;
  }
  let sihuaBonus = 0;
  for (const hua of palace.sihua) {
    sihuaBonus += SIHUA_SCORES[hua] ?? 0;
  }
  const MULTIPLIER: Record<string, number> = {
    "庙": 1.00, "旺": 0.95, "得": 0.88, "利": 0.80, "平": 0.70, "不": 0.55, "陷": 0.40, "空宫": 0.65,
  };
  const multiplier = brightnessResolved ? MULTIPLIER[palace.brightness] : 1.0;
  const rawScore = baseScore + auxBonus + shaPenalty + sihuaBonus;
  return Math.max(0, Math.min(100, Math.round(rawScore * multiplier)));
}

// ============================================================================
// 辅助函数
// ============================================================================

/** 取模运算，保证结果为非负数 */
function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/**
 * 根据小限所在宫位的星曜组合，生成简要批断文本
 */
function generateXiaoxianReading(
  palace: ZiweiPalace,
  age: number,
  score: number,
): string {
  const stars = [...palace.mainStars, ...palace.auxStars];
  const shaStars = palace.shaStars;
  const parts: string[] = [];

  parts.push(`虚岁${age}岁，小限行${palace.name}宫（${palace.dizhi}）`);

  if (palace.mainStars.length === 0) {
    parts.push("空宫无主星，借对宫星曜论断，运势较不稳定");
  } else {
    parts.push(`主星${palace.mainStars.join("、")}坐守`);
  }

  if (score >= 70) {
    parts.push("星曜组合吉利，此年运势顺遂");
  } else if (score >= 50) {
    parts.push("星曜组合平稳，此年运势中等");
  } else {
    parts.push("星曜组合偏弱，此年需多加谨慎");
  }

  if (shaStars.length > 0) {
    parts.push(`煞星${shaStars.join("、")}同宫，需防突发变故`);
  }

  if (palace.sihua.length > 0) {
    parts.push(`四化${palace.sihua.join("、")}入宫，增添变化`);
  }

  if (stars.length > 0 && score >= 65) {
    parts.push("宜积极进取，把握机遇");
  } else if (score < 45) {
    parts.push("宜守成稳重，不宜冒进");
  }

  return parts.join("。") + "。";
}

// ============================================================================
// 小限推算主函数
// ============================================================================

/**
 * 计算小限序列
 *
 * @param chart 紫微斗数命盘
 * @param startAge 起始虚岁（≥1）
 * @param endAge 终止虚岁（≤120）
 * @returns 小限结果数组
 */
export function calculateXiaoxian(
  chart: ZiweiChart,
  startAge: number = 1,
  endAge: number = 100,
): XiaoxianResult[] {
  const results: XiaoxianResult[] = [];

  // 钳制范围（clamp）
  const safeStart = Math.max(1, startAge);
  const safeEnd = Math.min(120, endAge);

  // 获取年干用于五虎遁宫干推算
  // B3960: 年干缺失 => 空串（不再用甲；getPalaceGan 空串返回空宫干，小限宫干四化自然为空）
  const yearGan = chart.yearGanzhi?.[0] || chart.mingGanzhi?.[0] || "";

  // 判断顺逆行：男命顺行，女命逆行
  // 优先从 chart.gender 读取；若缺失则回退到大限方向推断
  const isForward = chart.gender
    ? chart.gender === 'male'
    : chart.daxian.length >= 2
      ? (chart.daxian[1].palace === mod(chart.daxian[0].palace + 1, 12))
      : true;

  // 起限宫：按年支三合组（《全书》安小限诀，批次62 原文修正）
  const yearZhi = chart.yearGanzhi ? chart.yearGanzhi.slice(-1) : "子";
  const GROUP_OF_ZHI = [0, 3, 2, 1, 0, 3, 2, 1, 0, 3, 2, 1]; // 子申辰→0巳酉丑→1寅午戌→2亥卯未→3
  const XIAOXIAN_START_BY_GROUP = [10, 7, 4, 1]; // 申子辰→戌(10) 巳酉丑→未(7) 寅午戌→辰(4) 亥卯未→丑(1)
  // B3986：年支→三合组→起限宫 两级查表，任一级缺项即报错（旧写法两级都兜 0/10）
  const zhiOrder = DIZHI_XIAOXIAN[yearZhi];
  const groupIdx = zhiOrder === undefined ? undefined : GROUP_OF_ZHI[zhiOrder];
  const startPalaceRaw = groupIdx === undefined ? undefined : XIAOXIAN_START_BY_GROUP[groupIdx];
  if (startPalaceRaw === undefined) {
    throw new Error(`小限起限宫计算失败：年支「${String(yearZhi)}」不在小限三合组表内`);
  }
  const startPalace = startPalaceRaw;

  for (let age = safeStart; age <= safeEnd; age++) {
    // 虚岁1岁在起限宫，每年移一宫（男顺女逆，地支方向）
    const offset = age - 1;
    const palaceIdx = isForward
      ? mod(startPalace + offset, 12)
      : mod(startPalace - offset, 12);

    const palace = chart.palaces[palaceIdx];
    if (!palace) continue;

    const score = inlinePalaceScore(palace);

    // 计算小限宫干（五虎遁法：从年干起寅宫，顺推至小限所在宫位）
    const palaceGan = getPalaceGan(yearGan, palaceIdx);
    // 计算小限宫干四化
    const palaceGanSihua = getSihuaFromGan(palaceGan, chart.sihuaVersion);

    results.push({
      age,
      palaceIndex: palaceIdx,
      palaceName: palace.name,
      mainStars: [...palace.mainStars],
      auxStars: [...palace.auxStars],
      evilStars: [...palace.shaStars],
      reading: generateXiaoxianReading(palace, age, score),
      palaceGan,
      palaceGanSihua,
    });
  }

  return results;
}

/**
 * 获取当前虚岁年龄的小限信息
 *
 * @param chart 紫微斗数命盘
 * @param currentAge 当前虚岁年龄
 * @returns 小限结果
 */
export function getCurrentXiaoxian(
  chart: ZiweiChart,
  currentAge: number,
): XiaoxianResult {
  const results = calculateXiaoxian(chart, currentAge, currentAge);
  if (results.length === 0) {
    // 兜底：返回命宫信息
    const palace = chart.palaces[chart.mingGong];
    return {
      age: currentAge,
      palaceIndex: chart.mingGong,
      palaceName: palace?.name ?? "命宫",
      mainStars: palace ? [...palace.mainStars] : [],
      auxStars: palace ? [...palace.auxStars] : [],
      evilStars: palace ? [...palace.shaStars] : [],
      reading: `虚岁${currentAge}岁，小限行${palace?.name ?? "命宫"}宫。`,
    };
  }
  return results[0];
}

/**
 * 获取指定年龄范围内的小限概览（按宫位分组汇总）
 *
 * @param chart 紫微斗数命盘
 * @param startAge 起始虚岁
 * @param endAge 终止虚岁
 * @returns 按宫位分组的小限概览
 */
export function getXiaoxianOverview(
  chart: ZiweiChart,
  startAge: number = 1,
  endAge: number = 100,
): { palaceName: string; ages: number[]; avgScore: number }[] {
  const xiaoxian = calculateXiaoxian(chart, startAge, endAge);

  // 按宫位分组
  const grouped = new Map<string, number[]>();
  for (const xx of xiaoxian) {
    const ages = grouped.get(xx.palaceName) ?? [];
    ages.push(xx.age);
    grouped.set(xx.palaceName, ages);
  }

  // 计算每宫平均评分
  const result: { palaceName: string; ages: number[]; avgScore: number }[] = [];
  for (const [palaceName, ages] of grouped) {
    const palace = chart.palaces.find((p) => p.name === palaceName);
    const score = palace ? inlinePalaceScore(palace) : 50;
    result.push({
      palaceName,
      ages,
      avgScore: score,
    });
  }

  return result;
}
