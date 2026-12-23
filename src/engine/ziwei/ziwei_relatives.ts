/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数六亲推断模块
 * 基于紫微命盘分析父亲、母亲、配偶、子女、兄弟的运势与关系
 *
 * 增强版：5档评分 + 三方四正检查 + 煞星夹照分析 + 四化飞入分析
 *
 * ★B329 勘误（实锤修复）：旧版空宫判定数组误用繁体「天機」——引擎星名
 * 体系全简体（ziwei_stars.ts），导致天机单星坐宫永不触发「弱势单星视同
 * 空宫」降分（base 50 而非 35）。已改简体。
 *
 * 语料锚：空宫降分机制对应《紫微斗数全书》「命无正曜，夭折孤贫」概念
 * （ziwei_doushu_quanshu.txt 实锚；本书注家已驳「夭折孤贫」过重，故本模块
 * 弱化为降分而非凶断）。其余评分权重（亮度加分/四化分/辅吉8/煞-10/夹照
 * -15单-5/三方土辅+3上限12/太阴母宫+15）为自研 developer_note 口径，
 * 无古籍明文逐项锚，测试锁定实测值防漂移。
 */

import type { ZiweiChart, ZiweiPalace } from "./ziwei_engine.ts";
import { getPalaceByName } from "./ziwei_engine.ts";
import { BRIGHTNESS_TABLE, SIHUA_SCORES } from "./ziwei_stars.ts";
import { getSanFangSiZheng, getDuiGong } from "./ziwei_palace_config.ts";

// ============================================================================
// 接口定义
// ============================================================================

export interface RelativeAnalysis {
  palace: number;       // 对应宫位索引
  mainStar: string;     // 主星名称（空宫则为"无主星"）
  analysis: string;     // 推断分析文本
  score: number;        // 评分（-100 ~ 100）
}

export interface ZiweiRelativesResult {
  father: RelativeAnalysis;
  mother: RelativeAnalysis;
  spouse: RelativeAnalysis;
  children: RelativeAnalysis;
  siblings: RelativeAnalysis;
}

// ============================================================================
// 煞星与吉星常量
// ============================================================================

const SHA_STARS = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"];
const POSITIVE_AUX = ["文昌", "文曲", "左辅", "右弼", "天魁", "天钺", "禄存"];
const SIHUA_NAMES = ["化禄", "化权", "化科", "化忌"];

// ============================================================================
// 内部辅助函数
// ============================================================================

/** 获取宫位主星名称（取第一颗，空宫返回"无主星"） */
function getMainStarName(palace: ZiweiPalace): string {
  return palace.mainStars.length > 0 ? palace.mainStars[0] : "无主星";
}

/** 获取宫位所有主星名称 */
function getAllMainStarNames(palace: ZiweiPalace): string {
  return palace.mainStars.length > 0 ? palace.mainStars.join("、") : "无主星";
}

/** 计算宫位主星亮度加分 */
function getBrightnessBonus(palace: ZiweiPalace): number {
  if (palace.mainStars.length === 0) return 0;
  const star = palace.mainStars[0];
  const brightness = BRIGHTNESS_TABLE[star]?.[palace.index];
  if (!brightness) return 0;
  const bonusMap: Record<string, number> = {
    "庙": 30, "旺": 25, "得": 18, "利": 12, "平": 5, "不": -5, "陷": -15,
  };
  return bonusMap[brightness] ?? 0;
}

/** 计算四化加分 */
function getSihuaBonus(palace: ZiweiPalace): number {
  let bonus = 0;
  for (const hua of palace.sihua) {
    bonus += SIHUA_SCORES[hua] ?? 0;
  }
  return bonus;
}

/** 计算煞星扣分 */
function getShaPenalty(palace: ZiweiPalace): number {
  return palace.shaStars.length * -10;
}

/** 计算辅星加分 */
function getAuxBonus(palace: ZiweiPalace): number {
  let bonus = 0;
  for (const star of palace.auxStars) {
    if (POSITIVE_AUX.includes(star)) bonus += 8;
  }
  return bonus;
}

/** 生成四化描述 */
function describeSihua(palace: ZiweiPalace): string {
  if (palace.sihua.length === 0) return "无四化";
  return palace.sihua.join("、");
}

/** 综合评分（限制在-100~100区间） */
function clampScore(score: number): number {
  return Math.max(-100, Math.min(100, score));
}

// ============================================================================
// 三方四正增强分析
// ============================================================================

/** 获取三方四正宫位中的煞星列表 */
function getShaStarsInSanFangSiZheng(chart: ZiweiChart, palaceIndex: number): string[] {
  const indices = getSanFangSiZheng(palaceIndex);
  const shaList: string[] = [];
  for (const idx of indices) {
    const p = chart.palaces[idx];
    if (p) {
      for (const star of p.shaStars) {
        if (SHA_STARS.includes(star)) shaList.push(star);
      }
    }
  }
  return shaList;
}

/** 获取三方四正宫位中的吉辅星列表 */
function getPositiveAuxInSanFangSiZheng(chart: ZiweiChart, palaceIndex: number): string[] {
  const indices = getSanFangSiZheng(palaceIndex);
  const auxList: string[] = [];
  for (const idx of indices) {
    const p = chart.palaces[idx];
    if (p) {
      for (const star of p.auxStars) {
        if (POSITIVE_AUX.includes(star)) auxList.push(star);
      }
    }
  }
  return auxList;
}

/** 获取三方四正中的四化飞入情况 */
function getSihuaInSanFangSiZheng(chart: ZiweiChart, palaceIndex: number): string[] {
  const indices = getSanFangSiZheng(palaceIndex);
  const huaList: string[] = [];
  for (const idx of indices) {
    const p = chart.palaces[idx];
    if (p) {
      for (const hua of p.sihua) {
        if (SIHUA_NAMES.includes(hua)) huaList.push(hua);
      }
    }
  }
  return huaList;
}

// ============================================================================
// 煞星夹照分析（检查左右邻宫是否有煞星夹）
// ============================================================================

/** 获取左邻宫和右邻宫的煞星 */
function getJiaZhaoSha(chart: ZiweiChart, palaceIndex: number): { leftSha: string[]; rightSha: string[] } {
  const leftIdx = (palaceIndex - 1 + 12) % 12;
  const rightIdx = (palaceIndex + 1) % 12;
  const leftPalace = chart.palaces[leftIdx];
  const rightPalace = chart.palaces[rightIdx];
  const leftSha = leftPalace ? leftPalace.shaStars.filter(s => SHA_STARS.includes(s)) : [];
  const rightSha = rightPalace ? rightPalace.shaStars.filter(s => SHA_STARS.includes(s)) : [];
  return { leftSha, rightSha };
}

/** 煞星夹照扣分 */
function getJiaZhaoPenalty(chart: ZiweiChart, palaceIndex: number): number {
  const { leftSha, rightSha } = getJiaZhaoSha(chart, palaceIndex);
  // 两侧都有煞星夹 → 额外扣分
  if (leftSha.length > 0 && rightSha.length > 0) return -15;
  // 单侧有煞 → 轻微扣分
  if (leftSha.length > 0 || rightSha.length > 0) return -5;
  return 0;
}

/** 生成煞星夹照描述文本 */
function describeJiaZhao(chart: ZiweiChart, palaceIndex: number): string {
  const { leftSha, rightSha } = getJiaZhaoSha(chart, palaceIndex);
  if (leftSha.length > 0 && rightSha.length > 0) {
    return `，左右邻宫${leftSha.join("、")}与${rightSha.join("、")}夹照，煞气较重`;
  }
  if (leftSha.length > 0) {
    return `，左邻宫有${leftSha.join("、")}照`;
  }
  if (rightSha.length > 0) {
    return `，右邻宫有${rightSha.join("、")}照`;
  }
  return "";
}

// ============================================================================
// 四化飞入增强分析
// ============================================================================

/** 生成四化飞入分析文本 */
function describeSihuaFeiRu(palace: ZiweiPalace): string {
  if (palace.sihua.length === 0) return "";
  const parts: string[] = [];
  for (const hua of palace.sihua) {
    switch (hua) {
      case "化禄": parts.push("化禄飞入主财运亨通"); break;
      case "化权": parts.push("化权飞入主权势增强"); break;
      case "化科": parts.push("化科飞入主名声佳"); break;
      case "化忌": parts.push("化忌飞入主有不顺"); break;
    }
  }
  return parts.length > 0 ? `，${parts.join("，")}` : "";
}

// ============================================================================
// 5档评分文本生成（极旺/旺/中/弱/极弱）
// ============================================================================

/** 根据评分档位生成个性化描述 */
function getScoreTier(
  score: number,
  relativeName: string,
  positiveDesc: string,
  goodDesc: string,
  middleDesc: string,
  weakDesc: string,
  veryWeakDesc: string,
): string {
  if (score >= 80) return positiveDesc;
  if (score >= 60) return goodDesc;
  if (score >= 40) return middleDesc;
  if (score >= 20) return weakDesc;
  return veryWeakDesc;
}

// ============================================================================
// 六亲推断主函数（增强版）
// ============================================================================

/**
 * 分析单个六亲宫位的完整信息
 */
function analyzeRelativePalace(
  chart: ZiweiChart,
  palaceName: string,
  relativeName: string,
  extraBonus: number = 0,
  extraBonusDesc: string = "",
): { score: number; analysis: string; palace: ZiweiPalace } {
  const palace = getPalaceByName(chart, palaceName) ?? chart.palaces[0];

  // 基础评分：空宫时降至35，避免基础分50偏高
  // 空宫条件：无主星，或仅有天机/天同（弱势单星视同空宫，需借对宫星曜判断）
  const isEmptyPalace = palace.mainStars.length === 0
    || (palace.mainStars.length === 1 && ['天机', '天同'].includes(palace.mainStars[0])); // B329 修复：旧「天機」繁体永不命中
  const baseScore = isEmptyPalace ? 35 : 50;
  const brightnessBonus = getBrightnessBonus(palace);
  const sihuaBonus = getSihuaBonus(palace);
  const auxBonus = getAuxBonus(palace);
  const shaPenalty = getShaPenalty(palace);

  // 三方四正加分
  const sanfangSha = getShaStarsInSanFangSiZheng(chart, palace.index);
  const sanfangAux = getPositiveAuxInSanFangSiZheng(chart, palace.index);
  const sanfangSihua = getSihuaInSanFangSiZheng(chart, palace.index);
  const sanfangShaPenalty = sanfangSha.length > 2 ? -8 : (sanfangSha.length > 0 ? -3 : 0);
  const sanfangAuxBonus = Math.min(sanfangAux.length * 3, 12);

  // 煞星夹照扣分
  const jiazhaoPenalty = getJiaZhaoPenalty(chart, palace.index);

  const totalScore = clampScore(
    baseScore + brightnessBonus + sihuaBonus + auxBonus + shaPenalty
    + extraBonus + sanfangShaPenalty + sanfangAuxBonus + jiazhaoPenalty
  );

  // 构建分析文本
  const mainStarDesc = getAllMainStarNames(palace);
  const brightnessDesc = palace.brightness && palace.brightness !== "空宫" ? `（${palace.brightness}）` : "";
  const sihuaDesc = describeSihua(palace);
  const sihuaFeiRuDesc = describeSihuaFeiRu(palace);
  const jiazhaoDesc = describeJiaZhao(chart, palace.index);

  // 三方四正补充
  const sanfangDesc = sanfangAux.length > 0
    ? `。三方四正有${sanfangAux.join("、")}拱照`
    : "";
  const sanfangShaDesc = sanfangSha.length > 0
    ? `，${sanfangSha.length > 2 ? "煞星较多" : "有煞星"}（${sanfangSha.join("、")}）冲破`
    : "";
  const sanfangHuaDesc = sanfangSihua.filter(h => h !== "化忌").length > 0
    ? `，三方${sanfangSihua.filter(h => h !== "化忌").join("、")}飞入增吉`
    : "";

  // 5档个性化断语
  const tierText = getScoreTier(
    totalScore, relativeName,
    `${relativeName}运势极旺，与${relativeName}关系极为和睦，得${relativeName}大力庇护，感情深厚`,
    `${relativeName}运势佳，与${relativeName}关系和睦，得${relativeName}关爱与支持`,
    `${relativeName}运势中等，与${relativeName}关系平淡，需用心经营`,
    `${relativeName}运势较弱，与${relativeName}缘分偏浅，沟通有隔阂`,
    `${relativeName}运势极弱，与${relativeName}缘分甚浅，需自力更生，少依赖${relativeName}`,
  );

  const analysis = `${palaceName}主星${mainStarDesc}${brightnessDesc}，${sihuaDesc}${sihuaFeiRuDesc}${extraBonusDesc}${jiazhaoDesc}${sanfangDesc}${sanfangShaDesc}${sanfangHuaDesc}。${tierText}`;

  return { score: totalScore, analysis, palace };
}

/**
 * 分析紫微命盘六亲关系（增强版：5档评分+三方四正+煞星夹照+四化飞入）
 *
 * @param chart 紫微斗数命盘
 * @returns 六亲推断结果（父亲/母亲/配偶/子女/兄弟）
 */
export function analyzeZiweiRelatives(chart: ZiweiChart): ZiweiRelativesResult {
  // === 父亲：父母宫 ===
  const fatherResult = analyzeRelativePalace(chart, "父母", "父亲");

  // === 母亲：父母宫 + 太阴星加分 ===
  const motherPalace = getPalaceByName(chart, "父母") ?? chart.palaces[0];
  const taiyinBonus = motherPalace.mainStars.includes("太阴") ? 15 : 0; // 太阴为主星，检查mainStars即可
  const taiyinDesc = taiyinBonus > 0 ? "，太阴星入宫增吉" : "";
  const motherResult = analyzeRelativePalace(chart, "父母", "母亲", taiyinBonus, taiyinDesc);

  // === 配偶：夫妻宫 ===
  const spouseResult = analyzeRelativePalace(chart, "夫妻", "配偶");

  // === 子女：子女宫 ===
  const childrenResult = analyzeRelativePalace(chart, "子女", "子女");

  // === 兄弟：兄弟宫 ===
  const siblingsResult = analyzeRelativePalace(chart, "兄弟", "兄弟姐妹");

  return {
    father: {
      palace: fatherResult.palace.index,
      mainStar: getMainStarName(fatherResult.palace),
      analysis: fatherResult.analysis,
      score: fatherResult.score,
    },
    mother: {
      palace: motherResult.palace.index,
      mainStar: getMainStarName(motherResult.palace),
      analysis: motherResult.analysis,
      score: motherResult.score,
    },
    spouse: {
      palace: spouseResult.palace.index,
      mainStar: getMainStarName(spouseResult.palace),
      analysis: spouseResult.analysis,
      score: spouseResult.score,
    },
    children: {
      palace: childrenResult.palace.index,
      mainStar: getMainStarName(childrenResult.palace),
      analysis: childrenResult.analysis,
      score: childrenResult.score,
    },
    siblings: {
      palace: siblingsResult.palace.index,
      mainStar: getMainStarName(siblingsResult.palace),
      analysis: siblingsResult.analysis,
      score: siblingsResult.score,
    },
  };
}

