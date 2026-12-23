/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 联合分析器：多引擎协同推理与综合报告生成
 *
 * 基于插件注册表和置信度融合模型，实现五系统（七政×八字×紫微×铁板×邵子）
 * 的联合推理、冲突仲裁、证据整合与可视化报告输出。
 */

import type { PluginRegistry, PluginInstance, ScheduleOptions } from "./plugin_registry.ts";
import { logger } from '../../utils/logger';   // B5217：控制台输出统一走 logger（src console 棘轮归零）
import { schedulePlugins, getDomainWeights } from "./plugin_registry.ts";
import type { VerificationResult, VerificationInput } from "./adapters.ts";
import { fuseConfidence, calculateConsensusStats, calculateEvidenceStrength, explainFusion } from "./confidence_fusion.ts";
import type { FusionResult, ConsensusStats } from "./confidence_fusion.ts";

// ============================================================
// 类型声明
// ============================================================

/** 联合分析配置 */
export interface JointAnalysisConfig {
  domain: string;                // 目标领域
  scheduleOptions: ScheduleOptions;
  fusionConfigOverrides?: any;   // 融合配置覆盖
  enableDebug?: boolean;         // 启用调试输出
  enableConsistencyCheck?: boolean;  // 启用一致性校验
}

/** 分析证据摘要 */
export interface AnalysisEvidence {
  pluginId: string;
  pluginName: string;
  score: number;                 // 评分 0-100
  confidence: number;            // 置信度 0-1
  verdict: string;               // 结论
  evidenceCount: number;         // 证据数量
  keyEvidence: string[];         // 关键证据（前3条）
}

/** 冲突仲裁结果 */
export interface ConflictArbitration {
  hasConflict: boolean;
  conflictType: "directional" | "magnitude" | "none";
  highScorers: string[];         // 高分系统（>=70）
  lowScorers: string[];          // 低分系统（<=40）
  resolution: string;            // 仲裁建议
}

/** 联合分析结果 */
export interface JointAnalysisResult {
  domain: string;
  fusedScore: number;            // 融合后评分
  confidence: number;            // 置信度
  consensusStats: ConsensusStats;
  fusionResult: FusionResult;
  evidenceList: AnalysisEvidence[];
  conflictArbitration: ConflictArbitration;
  consensus: string;             // 共识结论
  executionTime: number;         // 执行耗时（ms）
  debugInfo?: string;            // 调试信息
}

// ============================================================
// 联合分析引擎
// ============================================================

/**
 * 执行联合分析
 */
export async function executeJointAnalysis(
  registry: PluginRegistry,
  config: JointAnalysisConfig,
  input: VerificationInput,
): Promise<JointAnalysisResult> {
  const startTime = performance.now();

  // 1. 调度插件
  const plugins = schedulePlugins(registry, config.scheduleOptions);

  if (config.enableDebug) {
    logger.debug('joint_analysis', `[联合分析] 领域: ${config.domain}, 调度到 ${plugins.length} 个插件:`,
      plugins.map(p => p.metadata.name).join(", "));
  }

  // 2. 获取领域权重
  const domainWeights = getDomainWeights(registry, config.domain);

  // 3. 并发执行各插件验证
  const verificationPromises = plugins.map(async (plugin) => {
    const timeout = plugin.config.options?.timeout || 5000;
    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`插件 ${plugin.metadata.id} 执行超时 (${timeout}ms)`)), timeout)
      );
      const result = await Promise.race([
        plugin.verify(config.domain, input),
        timeoutPromise,
      ]);
      return { plugin, result, success: true, error: null };
    } catch (error) {
      console.warn(`[联合分析] 插件 ${plugin.metadata.id} 执行失败:`, error);
      return { plugin, result: null, success: false, error };
    }
  });

  const results = await Promise.all(verificationPromises);
  const successfulResults = results.filter(r => r.success && r.result !== null);

  if (config.enableDebug) {
    logger.debug('joint_analysis', `[联合分析] 成功: ${successfulResults.length}/${plugins.length}`);
  }

  // 4. 构建证据列表
  const evidenceList: AnalysisEvidence[] = successfulResults.map(({ plugin, result }) => {
    const verification = result as VerificationResult;
    return {
      pluginId: plugin.metadata.id,
      pluginName: plugin.metadata.name,
      score: verification.score,
      confidence: verification.confidence,
      verdict: verification.verdict,
      evidenceCount: verification.evidence.length,
      keyEvidence: verification.evidence.slice(0, 3).map(e => e.description),
    };
  });

  // 5. 计算各系统评分
  const scores: Record<string, number> = {};
  for (const { plugin, result } of successfulResults) {
    const verification = result as VerificationResult;
    scores[plugin.metadata.id] = verification.score;
  }

  // 6. 置信度融合
  const consensusStats = calculateConsensusStats(scores);
  const evidenceStrength = calculateEvidenceStrength(successfulResults.length, 5);
  const fusionResult = fuseConfidence(
    scores,
    consensusStats,
    evidenceStrength,
    config.fusionConfigOverrides,
  );

  // 7. 冲突仲裁
  const conflictArbitration = arbitrateConflicts(consensusStats, scores, successfulResults);

  // 8. 生成共识结论
  const consensus = buildConsensusConclusion(
    config.domain,
    fusionResult,
    conflictArbitration,
    evidenceList,
  );

  // 9. 调试信息
  let debugInfo: string | undefined;
  if (config.enableDebug) {
    debugInfo = explainFusion(fusionResult);
  }

  // 10. 计算执行耗时
  const executionTime = Math.round(performance.now() - startTime);

  return {
    domain: config.domain,
    fusedScore: fusionResult.fusedScore,
    confidence: fusionResult.confidence,
    consensusStats,
    fusionResult,
    evidenceList,
    conflictArbitration,
    consensus,
    executionTime,
    debugInfo,
  };
}

// ============================================================
// 冲突仲裁
// ============================================================

/**
 * 冲突检测与仲裁
 */
function arbitrateConflicts(
  consensusStats: ConsensusStats,
  scores: Record<string, number>,
  results: Array<{ plugin: PluginInstance; result: VerificationResult | null; success: boolean; error: any }>,
): ConflictArbitration {
  const highScorers = consensusStats.highScores;
  const lowScorers = consensusStats.lowScores;

  let hasConflict = false;
  let conflictType: "directional" | "magnitude" | "none" = "none";
  let resolution = "";

  // 方向性冲突：高分 >= 70 且低分 <= 40
  if (highScorers.length > 0 && lowScorers.length > 0) {
    hasConflict = true;
    conflictType = "directional";
    resolution = `检测到方向性矛盾：${highScorers.join("/")}判定为吉，${lowScorers.join("/")}判定为凶。建议：(1) 引入人工复核；(2) 检查输入数据准确性；(3) 参考一致性矩阵判断哪些系统可能存在异常。`;
  }
  // 量级冲突：极差 > 30
  else if (consensusStats.maxDeviation > 30) {
    hasConflict = true;
    conflictType = "magnitude";
    const maxSys = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
    const minSys = Object.entries(scores).sort((a, b) => a[1] - b[1])[0];
    resolution = `系统间评分差异较大（极差 ${consensusStats.maxDeviation}）。最高分: ${maxSys[0]}(${maxSys[1]}), 最低分: ${minSys[0]}(${minSys[1]}). 建议加权融合结果，并关注低分系统的反馈。`;
  }
  // 无冲突
  else {
    resolution = "各系统评分较为一致，无显著冲突。";
  }

  return {
    hasConflict,
    conflictType,
    highScorers,
    lowScorers,
    resolution,
  };
}

// ============================================================
// 共识结论生成
// ============================================================

/**
 * 生成五系统共识结论
 */
function buildConsensusConclusion(
  domain: string,
  fusionResult: FusionResult,
  arbitration: ConflictArbitration,
  evidenceList: AnalysisEvidence[],
): string {
  const { fusedScore, confidence } = fusionResult;
  const activePlugins = evidenceList.length;

  // 等级评定
  let level: string;
  if (fusedScore >= 80) level = "极吉";
  else if (fusedScore >= 70) level = "上吉";
  else if (fusedScore >= 60) level = "中吉";
  else if (fusedScore >= 50) level = "平稳";
  else if (fusedScore >= 40) level = "偏弱";
  else level = "需谨慎";

  // 基础结论
  let conclusion = `五系统联合分析「${domain}」：综合评分 ${fusedScore}/100（${level}），置信度 ${(confidence * 100).toFixed(0)}%。`;

  // 补充关键信息
  if (activePlugins >= 4) {
    conclusion += `参与系统 ${activePlugins} 个`;
    if (fusionResult.consensusStats.unanimous) {
      conclusion += "，五系统完全一致";
    } else if (fusionResult.consensusStats.maxDeviation <= 15) {
      conclusion += "，系统间高度一致";
    }
    conclusion += "。";
  }

  // 冲突提示
  if (arbitration.hasConflict) {
    conclusion += `⚠️ 存在${arbitration.conflictType === "directional" ? "方向性" : "量级"}矛盾：`;
    if (arbitration.highScorers.length > 0) {
      conclusion += `${arbitration.highScorers.join("/")}偏吉；`;
    }
    if (arbitration.lowScorers.length > 0) {
      conclusion += `${arbitration.lowScorers.join("/")}偏凶；`;
    }
    conclusion += "建议结合现实综合判断。";
  }

  // 执行效率
  if (fusionResult.details.baseWeightedScore > 0) {
    conclusion += `（基础加权分 ${fusionResult.details.baseWeightedScore.toFixed(1)}）`;
  }

  return conclusion;
}

// ============================================================
// 批量联合分析
// ============================================================

/**
 * 对多个领域批量执行联合分析
 */
/**
 * 批量联合分析（无 UI 入口；批量属脚本/运维能力）。
 *
 * @unwired 已知未接线（B4852）：面板按当前报告单次调用 `executeJointAnalysis`；批量入口未接。
 */
export async function executeBatchJointAnalysis(
  registry: PluginRegistry,
  domains: string[],
  input: VerificationInput,
  scheduleOptions?: Partial<ScheduleOptions>,
): Promise<Record<string, JointAnalysisResult>> {
  const results: Record<string, JointAnalysisResult> = {};

  const defaultScheduleOptions: ScheduleOptions = {
    strategy: "weighted",
    minConfidence: 0.3,
    timeout: 5000,
    ...scheduleOptions,
  };

  for (const domain of domains) {
    const config: JointAnalysisConfig = {
      domain,
      scheduleOptions: defaultScheduleOptions,
      enableDebug: false,
      enableConsistencyCheck: true,
    };

    try {
      results[domain] = await executeJointAnalysis(registry, config, input);
    } catch (error) {
      console.error(`[联合分析] 领域 ${domain} 执行失败:`, error);
      // 生成失败占位结果
      results[domain] = {
        domain,
        fusedScore: 0,
        confidence: 0,
        consensusStats: {
          highScores: [],
          lowScores: [],
          maxDeviation: 0,
          stdDeviation: 0,
          pairwiseMatch: {},
          unanimous: false,
        },
        fusionResult: {
          fusedScore: 0,
          confidence: 0,
          details: {
            baseWeightedScore: 0,
            consistencyAdjustment: 0,
            conflictAdjustment: 0,
            evidenceAdjustment: 0,
            finalScore: 0,
            confidence: 0,
            breakdown: ["领域执行失败"],
          },
          consensusStats: {
            highScores: [],
            lowScores: [],
            maxDeviation: 0,
            stdDeviation: 0,
            pairwiseMatch: {},
            unanimous: false,
          },
        },
        evidenceList: [],
        conflictArbitration: {
          hasConflict: false,
          conflictType: "none",
          highScorers: [],
          lowScorers: [],
          resolution: "执行失败，无法仲裁。",
        },
        consensus: `${domain}领域联合分析失败。`,
        executionTime: 0,
      };
    }
  }

  return results;
}

// ============================================================
// 辅助工具
// ============================================================

/**
 * 格式化联合分析报告（用于控制台输出或日志）
 */
/**
 * 把联合分析结果格式化成 Markdown。
 *
 * @unwired 已知未接线（B4851）：报告/导出用自己的排版（`report_section_content`），这条无读者。
 */
export function formatJointAnalysisReport(result: JointAnalysisResult): string {
  const lines = [
    "═══════════════════════════════════════════════════════",
    `  五系统联合分析报告 - ${result.domain}`,
    "═══════════════════════════════════════════════════════",
    "",
    `综合评分: ${result.fusedScore} / 100`,
    `置信度: ${(result.confidence * 100).toFixed(2)}%`,
    `参与系统: ${result.evidenceList.length}`,
    `执行耗时: ${result.executionTime} ms`,
    "",
    "--- 系统贡献明细 ---",
  ];

  for (const evidence of result.evidenceList) {
    lines.push(`  ${evidence.pluginName} (${evidence.pluginId}):`);
    lines.push(`    评分: ${evidence.score}/100`);
    lines.push(`    置信度: ${(evidence.confidence * 100).toFixed(0)}%`);
    lines.push(`    证据数: ${evidence.evidenceCount}`);
    lines.push(`    结论: ${evidence.verdict}`);
    if (evidence.keyEvidence.length > 0) {
      lines.push(`    关键证据:`);
      for (const ev of evidence.keyEvidence) {
        lines.push(`      • ${ev}`);
      }
    }
    lines.push("");
  }

  lines.push("--- 冲突仲裁 ---");
  lines.push(`  存在冲突: ${result.conflictArbitration.hasConflict ? "是" : "否"}`);
  if (result.conflictArbitration.hasConflict) {
    lines.push(`  冲突类型: ${result.conflictArbitration.conflictType}`);
    lines.push(`  高分系统: ${result.conflictArbitration.highScorers.join(", ") || "无"}`);
    lines.push(`  低分系统: ${result.conflictArbitration.lowScorers.join(", ") || "无"}`);
  }
  lines.push(`  仲裁建议: ${result.conflictArbitration.resolution}`);
  lines.push("");

  lines.push("--- 共识结论 ---");
  lines.push(`  ${result.consensus}`);
  lines.push("");

  if (result.debugInfo) {
    lines.push("--- 调试信息 ---");
    lines.push(result.debugInfo);
    lines.push("");
  }

  lines.push("═══════════════════════════════════════════════════════");

  return lines.join("\n");
}
