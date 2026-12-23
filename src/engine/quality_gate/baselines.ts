/**
 * 质检层模块三：统计基线（常量分位带起步）
 *
 * 评分分布/条文触发率的历史分位带，偏离仅产 info/warning 提示（不判死刑）。
 * 常量取自现有测试基线与审计现值；后续可改为持久化统计滚动更新。
 */

import type { FengshuiReport } from '../fengshui/types';
import type { QualityIssue } from './types';

/** 阴宅综合评分历史分位带（超出仅提示，可能是极端地形而非 bug） */
export const YIN_OVERALL_SCORE_BAND: [number, number] = [20, 98];

/** 单穴五维评分分位带 */
export const XUE_DIM_SCORE_BAND: [number, number] = [10, 100];

/** 条文证据触发条数分位带（引擎限幅逻辑下的经验带） */
export const PASSAGE_EVIDENCE_COUNT_BAND: [number, number] = [0, 300];

/** 条文净调整分位带（引擎限幅 ±20，超出即引擎限幅失效） */
export const PASSAGE_ADJUSTMENT_BAND: [number, number] = [-20, 20];

/** 阴宅报告统计基线检查 */
export function runYinBaselines(report: FengshuiReport): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const push = (id: string, severity: QualityIssue['severity'], message: string) =>
    issues.push({ id, module: 'baseline', severity, message });

  const overall = report.overallScore ?? report.results?.[0]?.score;
  if (typeof overall === 'number') {
    const [lo, hi] = YIN_OVERALL_SCORE_BAND;
    if (overall < lo || overall > hi) {
      push('yin.baseline.overallScore', 'info', `综合评分 ${overall} 超出历史分位带 [${lo},${hi}]`);
    }
  }

  const evidences = report.passageEvidence ?? [];
  const [eLo, eHi] = PASSAGE_EVIDENCE_COUNT_BAND;
  if (evidences.length < eLo || evidences.length > eHi) {
    push('yin.baseline.evidenceCount', 'warning', `条文证据 ${evidences.length} 条超出分位带 [${eLo},${eHi}]`);
  }

  const adj = report.passageScoreAdjustment;
  if (typeof adj === 'number') {
    const [aLo, aHi] = PASSAGE_ADJUSTMENT_BAND;
    if (adj < aLo || adj > aHi) {
      // 限幅 ±20 是引擎硬约束，超出属实现缺陷而非统计偏离
      push('yin.baseline.passageAdjustment', 'error', `条文净调整 ${adj} 超出引擎限幅 [${aLo},${aHi}]`);
    }
  }

  return issues;
}
