/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 置信度融合模型：多系统评分加权融合算法
 *
 * 融合策略：
 * 1. 基础分数：各系统独立评分（0-100）
 * 2. 权重调整：根据领域动态调整权重
 * 3. 一致性加成：系统间一致时提升置信度
 * 4. 冲突惩罚：系统间冲突时降低置信度
 * 5. 证据强度：条文数量、交叉命中次数等
 */

import {
  SYSTEM_WEIGHTS,
  DEFAULT_FUSION_CONFIG,
} from "./config.ts";

// ============================================================
// 类型声明
// ============================================================

/** 融合配置参数 */
export interface FusionConfig {
  weights: Record<string, number>;           // 系统权重
  consistencyBonus: number;                  // 一致性加成系数（默认0.1）
  conflictPenalty: number;                   // 冲突惩罚系数（默认0.15）
  evidenceWeight: number;                    // 证据强度权重（默认0.05）
  maxConsistencyBonus: number;               // 最高一致性加成分数
  maxConflictPenalty: number;                // 最高冲突惩罚扣分
  consistencyThresholdLow: number;           // 低一致性阈值
  consistencyThresholdHigh: number;          // 高一致性阈值
  conflictThresholdSevere: number;           // 严重冲突阈值
  conflictThresholdModerate: number;         // 中等冲突阈值
}

/** 共识统计分析 */
export interface ConsensusStats {
  highScores: string[];                        // 高分系统（>=70）
  lowScores: string[];                         // 低分系统（<=40）
  maxDeviation: number;                        // 最大极差
  stdDeviation: number;                        // 标准差
  pairwiseMatch: Record<string, Record<string, boolean>>; // 成对匹配
  unanimous: boolean;                          // 是否完全一致
}

/** 融合详情（用于调试和解释） */
export interface FusionDetails {
  baseWeightedScore: number;                   // 基础加权分数
  consistencyAdjustment: number;               // 一致性调整
  conflictAdjustment: number;                  // 冲突调整
  evidenceAdjustment: number;                  // 证据调整
  finalScore: number;                          // 最终分数
  confidence: number;                          // 置信度
  breakdown: string[];                         // 详细说明
}

/** 融合计算结果 */
export interface FusionResult {
  fusedScore: number;             // 融合后评分（0-100）
  confidence: number;             // 置信度（0-1）
  details: FusionDetails;         // 融合详情
  consensusStats: ConsensusStats; // 共识统计
}

// ============================================================
// 核心算法
// ============================================================

/**
 * 计算共识统计数据
 */
export function calculateConsensusStats(
  scores: Record<string, number>,
): ConsensusStats {
  const entries = Object.entries(scores);
  const values = entries.map(([, s]) => s);
  
  if (values.length === 0) {
    return {
      highScores: [],
      lowScores: [],
      maxDeviation: 0,
      stdDeviation: 0,
      pairwiseMatch: {},
      unanimous: false,
    };
  }

  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const max = Math.max(...values);
  const min = Math.min(...values);
  
  // 标准差
  const variance = values.reduce((sum, s) => sum + (s - avg) ** 2, 0) / values.length;
  const stdDev = Math.sqrt(variance);

  // 高分/低分系统
  const highScores = entries.filter(([, s]) => s >= 70).map(([sys]) => sys);
  const lowScores = entries.filter(([, s]) => s <= 40).map(([sys]) => sys);

  // 成对匹配分析（容差 ±15 分视为匹配）
  const pairwiseMatch: Record<string, Record<string, boolean>> = {};
  for (const [sysA] of entries) {
    pairwiseMatch[sysA] = {};
    for (const [sysB] of entries) {
      if (sysA !== sysB) {
        const scoreDiff = Math.abs(scores[sysA] - scores[sysB]);
        pairwiseMatch[sysA][sysB] = scoreDiff <= 15;
      }
    }
  }

  // 是否完全一致（所有系统得分极差 ≤ 10）
  const unanimous = (max - min) <= 10;

  return {
    highScores,
    lowScores,
    maxDeviation: max - min,
    stdDeviation: Math.round(stdDev * 100) / 100,
    pairwiseMatch,
    unanimous,
  };
}

/**
 * 计算证据强度（0-1）
 * 
 * @param evidenceCount 证据数量（条文数、交叉命中数等）
 * @param maxEvidence 最大预期证据数量
 */
export function calculateEvidenceStrength(
  evidenceCount: number,
  maxEvidence: number = 10,
): number {
  return Math.min(1, evidenceCount / maxEvidence);
}

/**
 * 多系统置信度融合算法
 * 
 * @param scores 各系统评分 Map<systemName, score(0-100)>
 * @param agreement 系统间一致性统计
 * @param evidenceStrength 证据强度（0-1）
 * @param config 融合配置
 * @returns 融合后分数和置信度
 */
export function fuseConfidence(
  scores: Record<string, number>,
  consensusStats?: ConsensusStats,
  evidenceStrength: number = 0.5,
  configOverrides?: Partial<FusionConfig>,
): FusionResult {
  const config: FusionConfig = {
    ...DEFAULT_FUSION_CONFIG,
    ...configOverrides,
    weights: configOverrides?.weights || SYSTEM_WEIGHTS,
  };

  const stats = consensusStats || calculateConsensusStats(scores);
  const entries = Object.entries(scores);
  
  // 过滤有效系统（有权重的）
  const validEntries = entries.filter(([sys]) => config.weights[sys]);

  if (validEntries.length === 0) {
    return {
      fusedScore: 0,
      confidence: 0,
      details: {
        baseWeightedScore: 0,
        consistencyAdjustment: 0,
        conflictAdjustment: 0,
        evidenceAdjustment: 0,
        finalScore: 0,
        confidence: 0,
        breakdown: ["无有效系统参与融合"],
      },
      consensusStats: stats,
    };
  }

  // 1. 加权基础分
  let weightedSum = 0;
  let totalWeight = 0;
  const weightBreakdown: string[] = [];

  for (const [sys, score] of validEntries) {
    const weight = config.weights[sys] || 0;
    weightedSum += score * weight;
    totalWeight += weight;
    weightBreakdown.push(`${sys}: ${score.toFixed(0)} × ${weight.toFixed(2)} = ${(score * weight).toFixed(1)}`);
  }

  const baseWeightedScore = totalWeight > 0 ? weightedSum / totalWeight : 0;

  // 2. 一致性加成
  let consistencyAdj = 0;
  if (stats.unanimous || stats.maxDeviation <= config.consistencyThresholdLow) {
    consistencyAdj = config.maxConsistencyBonus;
  } else if (stats.maxDeviation <= config.consistencyThresholdHigh) {
    consistencyAdj = config.maxConsistencyBonus * 0.5;
  }
  
  const consistencyBreakdown = stats.unanimous 
    ? "五系统完全一致，获得满分加成"
    : stats.maxDeviation <= config.consistencyThresholdLow
      ? "五系统高度一致（极差≤15），获得满分加成"
      : stats.maxDeviation <= config.consistencyThresholdHigh
        ? "五系统较一致（极差≤30），获得半数加成"
        : "五系统一致性不足，无加成";

  // 3. 冲突惩罚
  let conflictAdj = 0;
  if (stats.maxDeviation >= config.conflictThresholdSevere || stats.lowScores.length >= 2) {
    conflictAdj = -config.maxConflictPenalty;
  } else if (stats.lowScores.length >= 1) {
    conflictAdj = -config.maxConflictPenalty * 0.4;
  }

  const conflictBreakdown = stats.maxDeviation >= config.conflictThresholdSevere
    ? "存在严重冲突（极差≥50），施加最大惩罚"
    : stats.lowScores.length >= 2
      ? "多个系统低分（≥2个），施加最大惩罚"
      : stats.lowScores.length >= 1
        ? "存在低分系统，施加中等惩罚"
        : "无严重冲突，无惩罚";

  // 4. 证据调整
  const evidenceAdjustment = evidenceStrength * config.evidenceWeight * config.maxConsistencyBonus;

  // 5. 最终分数（夹逼到 0-100）
  const finalScore = Math.max(0, Math.min(100, 
    baseWeightedScore + consistencyAdj + conflictAdj + evidenceAdjustment
  ));

  // 6. 置信度计算
  const confidence = calculateConfidenceFromStats(stats, scores);

  // 7. 生成说明文本
  const breakdown = [
    `基础加权分: ${baseWeightedScore.toFixed(2)}`,
    ...weightBreakdown,
    `一致性调整: ${consistencyAdj.toFixed(1)} (${consistencyBreakdown})`,
    `冲突调整: ${conflictAdj.toFixed(1)} (${conflictBreakdown})`,
    `证据调整: ${evidenceAdjustment.toFixed(1)} (强度=${evidenceStrength.toFixed(2)})`,
    `最终分数: ${finalScore.toFixed(2)}`,
    `置信度: ${confidence.toFixed(2)}`,
  ];

  return {
    fusedScore: Math.round(finalScore),
    confidence: Math.round(confidence * 100) / 100,
    details: {
      baseWeightedScore: Math.round(baseWeightedScore * 100) / 100,
      consistencyAdjustment: Math.round(consistencyAdj * 100) / 100,
      conflictAdjustment: Math.round(conflictAdj * 100) / 100,
      evidenceAdjustment: Math.round(evidenceAdjustment * 100) / 100,
      finalScore: Math.round(finalScore * 100) / 100,
      confidence: Math.round(confidence * 100) / 100,
      breakdown,
    },
    consensusStats: stats,
  };
}

/**
 * 从共识统计和各系统分数计算置信度
 */
function calculateConfidenceFromStats(
  stats: ConsensusStats,
  scores: Record<string, number>,
): number {
  const entries = Object.entries(scores);
  const validCount = entries.filter(([sys]) => sys in scores).length;
  
  if (validCount < 2) return 0.3; // 数据不足

  // 基础置信度：基于一致性
  let baseConfidence = 0.5;

  // 因子1：极差影响（极差越小，置信度越高）
  const deviationFactor = Math.max(0, 1 - stats.maxDeviation / 100);
  baseConfidence += deviationFactor * 0.3;

  // 因子2：标准差影响（标准差越小，置信度越高）
  const stdDevFactor = Math.max(0, 1 - stats.stdDeviation / 50);
  baseConfidence += stdDevFactor * 0.15;

  // 因子3： unanimous 加成
  if (stats.unanimous) {
    baseConfidence += 0.1;
  }

  // 因子4：高分系统比例
  const highScoreRatio = stats.highScores.length / validCount;
  baseConfidence += highScoreRatio * 0.1;

  // 因子5：低分系统惩罚
  const lowScoreRatio = stats.lowScores.length / validCount;
  baseConfidence -= lowScoreRatio * 0.15;

  // 夹逼到 0-1
  return Math.max(0, Math.min(1, baseConfidence));
}

/**
 * 生成融合解释文本（用于报告展示）
 */
export function explainFusion(result: FusionResult): string {
  const lines = [
    "=== 多系统置信度融合解释 ===",
    "",
    `融合评分: ${result.fusedScore.toFixed(1)} / 100`,
    `置信度: ${result.confidence.toFixed(2)}`,
    "",
    "--- 系统贡献 ---",
  ];

  // 添加各系统分数
  lines.push(`参与系统: ${Object.keys(result.consensusStats.highScores.length > 0 ? { high: result.consensusStats.highScores } : {}).join(", ") || "未知"}`);

  lines.push("", "--- 统计信息 ---");
  lines.push(`平均极差: ${result.consensusStats.maxDeviation.toFixed(1)}`);
  lines.push(`标准差: ${result.consensusStats.stdDeviation.toFixed(2)}`);
  lines.push(`高分系统(≥70): ${result.consensusStats.highScores.join(", ") || "无"}`);
  lines.push(`低分系统(≤40): ${result.consensusStats.lowScores.join(", ") || "无"}`);
  lines.push(`完全一致: ${result.consensusStats.unanimous ? "是" : "否"}`);

  lines.push("", "--- 融合分解 ---");
  for (const line of result.details.breakdown) {
    lines.push(`  • ${line}`);
  }

  return lines.join("\n");
}
