/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数命盘评分引擎
 * 基于：主星庙旺利陷 + 辅星加分 - 煞星扣分 + 四化修正 × 庙陷系数
 * 综合评分：命宫×0.3 + 身宫×0.15 + 财帛×0.15 + 官禄×0.15 + 其他×0.25
 */

import type { ZiweiPalace, ZiweiChart } from "./ziwei_engine.ts";
import {
  BRIGHTNESS_SCORES, AUX_STAR_SCORES, SHA_STAR_SCORES, SIHUA_SCORES,
} from "./ziwei_stars.ts";
import { MISC_STAR_SCORES } from "./ziwei_misc_stars.ts";
import { getCurrentXiaoxian } from "./ziwei_xiaoxian.ts";
import { getGusuiReading } from "./ziwei_gusui_readings.ts";
import type { ZiweiMode } from "./ziwei_mode_config.ts";
import { getZiweiModeConfig } from "./ziwei_mode_config.ts";

// ============================================================================
// 7级亮度系数（最终评分乘数）
// 庙旺星曜正面加成放大，陷落星曜负面扣分放大
// ============================================================================
const BRIGHTNESS_MULTIPLIER: Record<string, number> = {
  "庙": 1.00,
  "旺": 0.95,
  "得": 0.88,
  "利": 0.80,
  "平": 0.70,
  "不": 0.55,
  "陷": 0.40,
  "空宫": 0.65,
};

// ============================================================================
// 评分明细接口
// ============================================================================

export interface PalaceScoreBreakdown {
  palaceName: string;         // 事项宫名
  dizhi: string;              // 地支
  baseScore: number;          // 主星基础分（庙旺利陷）
  auxBonus: number;           // 辅星加总分
  shaPenalty: number;         // 煞星扣总分
  miscBonus: number;          // 杂曜加总分（吉曜加分-凶曜扣分）
  sihuaBonus: number;         // 四化修正总分
  multiplier: number;         // 庙陷系数
  finalScore: number;         // 最终得分(0-100)
  /** B3971：宫位亮度未解析（基础分按中性 40、倍率按 1.0，不参与亮度评级） */
  brightnessResolved?: boolean;
  mainStars: string[];        // 主星列表
  detail: string[];           // 评分明细描述
}

export interface ChartScoreBreakdown {
  totalScore: number;                    // 综合评分
  palaceScores: PalaceScoreBreakdown[];   // 各宫评分明细
  weightedScores: {                       // 加权评分
    name: string;
    score: number;
    weight: number;
    contribution: number;
  }[];
  /** 模式评分调整（仅当传入模式时填充） */
  modeAdjustment?: {
    mode: string;
    baseScore: number;
    modeBonus: number;
    adjustedScore: number;
    weights: Record<string, number>;
  };
}

// ============================================================================
// 单宫评分
// ============================================================================

/**
 * 计算单个宫位的评分
 *
 * 评分公式：
 *   基础分 = 主星庙旺利陷分值（庙80/旺70/利60/平50/闲35/陷30/空宫40）
 *   辅星加分 = Σ 各辅星分值
 *   煞星扣分 = Σ 各煞星分值（负数）
 *   杂曜修正 = Σ 各杂曜分值（吉曜加分-凶曜扣分）
 *   四化修正 = Σ 各四化分值（化禄+20/化权+15/化科+10/化忌-20）
 *   最终分 = (基础分 + 辅星加分 + 煞星扣分 + 杂曜修正 + 四化修正) × 庙陷系数
 *
 * @param palace 宫位数据
 * @returns 0-100 分值
 */
export function calculatePalaceScore(palace: ZiweiPalace): number {
  const breakdown = calculatePalaceScoreBreakdown(palace);
  return breakdown.finalScore;
}

/**
 * 计算单个宫位的评分明细
 */
export function calculatePalaceScoreBreakdown(palace: ZiweiPalace): PalaceScoreBreakdown {
  const detail: string[] = [];

  // 1. 主星基础分（庙旺利陷）
  // B3971：亮度未解析（含初始化时的空串）⇒ 不再静默当「平 40 分」；
  // 基础分取 40 保持中性，但**记入 detail 与 unresolvedBrightness** 供调用方/面板扣除。
  const brightnessResolved = Object.prototype.hasOwnProperty.call(BRIGHTNESS_SCORES, palace.brightness);
  const baseScore = brightnessResolved ? BRIGHTNESS_SCORES[palace.brightness] : 40;
  if (!brightnessResolved) {
    detail.push(`宫位亮度「${palace.brightness || '(空)'}」未解析，基础分不计入评级`);
  }
  if (palace.mainStars.length > 0) {
    detail.push(`${palace.mainStars.join("+")}(${palace.brightness})基础分${baseScore}`);
  } else {
    detail.push(`空宫基础分${baseScore}`);
  }

  // 2. 辅星加分
  let auxBonus = 0;
  for (const star of palace.auxStars) {
    const score = AUX_STAR_SCORES[star] ?? 0;
    auxBonus += score;
    if (score !== 0) {
      detail.push(`+${star}:${score}`);
    }
  }

  // 3. 煞星扣分
  let shaPenalty = 0;
  for (const star of palace.shaStars) {
    const score = SHA_STAR_SCORES[star] ?? 0;
    shaPenalty += score;
    if (score !== 0) {
      detail.push(`${star}:${score}`);
    }
  }

  // 3.5 杂曜修正
  let miscBonus = 0;
  for (const star of palace.miscStars) {
    const score = MISC_STAR_SCORES[star] ?? 0;
    miscBonus += score;
    if (score !== 0) {
      detail.push(`${score > 0 ? '+' : ''}${star}:${score}`);
    }
  }

  // 4. 四化修正
  let sihuaBonus = 0;
  for (const hua of palace.sihua) {
    const score = SIHUA_SCORES[hua] ?? 0;
    sihuaBonus += score;
    if (score !== 0) {
      detail.push(`+${hua}:${score}`);
    }
  }

  // 5. 庙陷系数
  // B3971：亮度未解析 ⇒ 不打折（1.0），不再用 0.75 静默归入「平」那一档
  const multiplier = brightnessResolved ? BRIGHTNESS_MULTIPLIER[palace.brightness] : 1.0;

  // 6. 综合计算
  const rawScore = baseScore + auxBonus + shaPenalty + miscBonus + sihuaBonus;
  const finalScore = Math.max(0, Math.min(100, Math.round(rawScore * multiplier)));

  return {
    palaceName: palace.name,
    dizhi: palace.dizhi,
    baseScore,
    auxBonus,
    shaPenalty,
    miscBonus,
    sihuaBonus,
    multiplier,
    finalScore,
    brightnessResolved,
    mainStars: [...palace.mainStars],
    detail,
  };
}

// ============================================================================
// 综合评分
// ============================================================================

/**
 * 计算命盘综合评分（支持模式权重调整）
 *
 * @param chart 紫微斗数命盘
 * @param mode  可选排盘模式，传入时按模式权重调整评分
 * @returns 0-100 综合分值
 */
export function calculateOverallScore(chart: ZiweiChart, mode?: ZiweiMode): number {
  const breakdown = calculateOverallScoreBreakdown(chart, mode);
  return breakdown.totalScore;
}

/**
 * 计算命盘综合评分明细（支持模式权重调整）
 */
export function calculateOverallScoreBreakdown(chart: ZiweiChart, mode?: ZiweiMode): ChartScoreBreakdown {
  // 计算所有宫位评分
  const palaceScores = chart.palaces.map((p) => calculatePalaceScoreBreakdown(p));

  // 关键宫位评分
  const mingScore = palaceScores[chart.mingGong]?.finalScore ?? 50;
  const shenScore = palaceScores[chart.shenGong]?.finalScore ?? 50;

  // 查找财帛宫和官禄宫
  const caiboIdx = chart.palaces.findIndex((p) => p.name === "财帛");
  const guanluoIdx = chart.palaces.findIndex((p) => p.name === "官禄");
  const caiboScore = caiboIdx >= 0 ? (palaceScores[caiboIdx]?.finalScore ?? 50) : 50;
  const guanluoScore = guanluoIdx >= 0 ? (palaceScores[guanluoIdx]?.finalScore ?? 50) : 50;

  // 收集已参与加权的宫位索引
  const usedIndices = new Set<number>();
  usedIndices.add(chart.mingGong);
  usedIndices.add(chart.shenGong);
  if (caiboIdx >= 0) usedIndices.add(caiboIdx);
  if (guanluoIdx >= 0) usedIndices.add(guanluoIdx);

  // 其他宫位平均分
  const otherScores: number[] = [];
  for (let i = 0; i < 12; i++) {
    if (!usedIndices.has(i)) {
      otherScores.push(palaceScores[i]?.finalScore ?? 50);
    }
  }
  const otherAvg = otherScores.length > 0
    ? otherScores.reduce((a, b) => a + b, 0) / otherScores.length
    : 50;

  // 加权计算
  const weightedScores = [
    { name: "命宫", score: mingScore, weight: 0.30, contribution: mingScore * 0.30 },
    { name: "身宫", score: shenScore, weight: 0.15, contribution: shenScore * 0.15 },
    { name: "财帛", score: caiboScore, weight: 0.15, contribution: caiboScore * 0.15 },
    { name: "官禄", score: guanluoScore, weight: 0.15, contribution: guanluoScore * 0.15 },
    { name: "其他宫", score: Math.round(otherAvg), weight: 0.25, contribution: otherAvg * 0.25 },
  ];

  const totalScore = Math.round(
    Math.max(0, Math.min(100, weightedScores.reduce((sum, w) => sum + w.contribution, 0)))
  );

  // 模式权重调整
  const modeConfig = mode ? getZiweiModeConfig(mode) : null;
  let modeAdjustment: ChartScoreBreakdown["modeAdjustment"] = undefined;
  let finalTotal = totalScore;

  if (modeConfig) {
    const w = modeConfig.scoringWeights;
    // 将各维度权重归一化（总和100）
    const totalWeight = w.flyingStar + w.pattern + w.brightness + w.sanfangsizheng + w.jiazhao;
    if (totalWeight > 0) {
      // 四化权重：四化吉星多加分，四化凶星多扣分
      const sihuaScore = palaceScores.reduce((sum, ps) => sum + ps.sihuaBonus, 0);
      const sihuaNorm = Math.max(0, Math.min(100, 50 + sihuaScore)); // 50为中性基准
      // 亮度权重：主星平均亮度分
      const avgBrightness = palaceScores.reduce((sum, ps) => sum + ps.baseScore, 0) / Math.max(1, palaceScores.length);
      // 辅星权重（proxy for 三方四正和夹照）
      const auxScore = palaceScores.reduce((sum, ps) => sum + ps.auxBonus, 0);
      const auxNorm = Math.max(0, Math.min(100, 50 + auxScore * 2));
      // 综合各维度归一化得分
      const weightedDim =
        (w.flyingStar * sihuaNorm +
          w.pattern * avgBrightness +
          w.brightness * avgBrightness +
          w.sanfangsizheng * auxNorm +
          w.jiazhao * auxNorm) / totalWeight;
      // 与基础分混合（70%基础 + 30%模式维度）
      finalTotal = Math.round(totalScore * 0.7 + weightedDim * 0.3);
      finalTotal = Math.max(0, Math.min(100, finalTotal));
      modeAdjustment = {
        mode: modeConfig.mode,
        baseScore: totalScore,
        modeBonus: finalTotal - totalScore,
        adjustedScore: finalTotal,
        weights: { ...w },
      };
    }
  }

  // 注意：古籍条文接线不在 scoring 层做——ziwei_scoring 静态引入
  // ziwei_classic_link 会改变 chunk 模块执行顺序，暴露
  // ziwei_borrow_star ↔ ziwei_engine 的潜在循环依赖（生产包 TDZ 崩溃）。
  // 接线改在 ZiweiPanel 组装层完成（面板已单独计算 classicResult）。
  return {
    totalScore: finalTotal,
    palaceScores,
    weightedScores,
    modeAdjustment,
  };
}

// ============================================================================
// 评分等级判定
// ============================================================================

/**
 * 根据分值判定命盘等级
 */
export function getScoreLevel(score: number): {
  level: string;
  description: string;
} {
  if (score >= 85) {
    return { level: "上上", description: "格局极佳，星曜庙旺，四化吉星汇聚" };
  } else if (score >= 75) {
    return { level: "上", description: "格局优良，主星得地，辅星拱照" };
  } else if (score >= 65) {
    return { level: "中上", description: "格局尚可，主星得位，略有瑕疵" };
  } else if (score >= 55) {
    return { level: "中", description: "格局平平，吉凶参半" };
  } else if (score >= 45) {
    return { level: "中下", description: "格局偏弱，煞星较重或主星落陷" };
  } else if (score >= 35) {
    return { level: "下", description: "格局不佳，主星落陷，煞星汇聚" };
  } else {
    return { level: "下下", description: "格局极差，多星落陷，煞忌重重" };
  }
}

/**
 * 计算小限对当年运势的影响评分
 *
 * @param chart 紫微斗数命盘
 * @param currentAge 当前虚岁年龄
 * @returns 小限评分（0-100）
 */
export function calculateXiaoxianScore(chart: ZiweiChart, currentAge: number): {
  xiaoxianScore: number;
  palaceScore: number;
  palaceName: string;
  gusuiReadings: string[];
} {
  const xiaoxian = getCurrentXiaoxian(chart, currentAge);
  const palace = chart.palaces[xiaoxian.palaceIndex];
  const palaceScore = palace ? calculatePalaceScore(palace) : 50;

  // 小限评分 = 宫位评分 × 0.7 + 星曜数量加成 × 0.3
  const starCount = palace
    ? palace.mainStars.length + palace.auxStars.length
    : 0;
  const starBonus = Math.min(30, starCount * 5);
  const xiaoxianScore = Math.round(palaceScore * 0.7 + starBonus * 0.3);

  // 获取骨髓赋断语作为补充
  const stars = palace
    ? [...palace.mainStars, ...palace.auxStars]
    : [];
  const gusuiResults = getGusuiReading(xiaoxian.palaceName, stars);
  const gusuiReadings = gusuiResults.map((r) => r.modernInterpretation);

  return {
    xiaoxianScore: Math.max(0, Math.min(100, xiaoxianScore)),
    palaceScore,
    palaceName: xiaoxian.palaceName,
    gusuiReadings,
  };
}

/**
 * 为命盘填充评分并返回带评分的命盘（支持模式权重调整）
 */
export function calculateChartWithScore(chart: ZiweiChart, mode?: ZiweiMode): ZiweiChart {
  const score = calculateOverallScore(chart, mode ?? chart.mode);
  return { ...chart, score };
}
