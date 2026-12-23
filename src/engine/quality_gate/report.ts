/**
 * 质检层模块四：QualityReport 聚合与挂钩入口
 *
 * - runYinQualityGate：阴宅侧入口（assertions + cross_checks + baselines），
 *   对 effectiveReport（含手动覆盖）同样适用；纯同步计算，调用方用
 *   setTimeout/yieldToUI 惯例异步化即可（断言级计算量 <1ms，无需开 Worker——
 *   决策记录：蓝图原文"异步执行(Worker)"意在不阻塞 UI，此处以更轻的
 *   任务让出实现同一目标，避免为微量计算付 Worker 启动与克隆成本）。
 * - runXmsyQualityGate：命理侧入口，复用 ai_verification.runVerification 骨架，
 *   将 VerificationResult 映射为统一 QualityReport。
 */

import type { FengshuiReport } from '../fengshui/types';
import type { DEMGrid } from '../fengshui/yin/terrain';
import type { YinOverrideMap } from '../fengshui/yin/manual_merge';
import type { FullXMSYReport } from '../types';
import { runVerification } from '../ai_verification/verification_engine';
import { runYinAssertions } from './assertions';
import { runYinCrossChecks } from './cross_checks';
import { runYinBaselines } from './baselines';
import { assembleQualityReport, type QualityIssue, type QualityReport } from './types';

export type { QualityIssue, QualityReport } from './types';

export interface YinQualityGateOptions {
  dem?: DEMGrid | null;
  overrides?: YinOverrideMap;
}

/** 阴宅报告质检入口（纯函数；report 为 null 时返回 null 便于挂钩处直接透传） */
export function runYinQualityGate(
  report: FengshuiReport | null,
  options: YinQualityGateOptions = {},
): QualityReport | null {
  if (!report) return null;
  const issues: QualityIssue[] = [
    ...runYinAssertions(report),
    ...runYinCrossChecks({ report, dem: options.dem, overrides: options.overrides }),
    ...runYinBaselines(report),
  ];
  return assembleQualityReport('fengshui-yin', issues);
}

/** 命理全量报告质检入口：复用 runVerification（系统内检查+交叉规则+冲突检测） */
export function runXmsyQualityGate(report: FullXMSYReport | null): QualityReport | null {
  if (!report) return null;
  const vr = runVerification({ localResults: report, birthData: report.inputData });

  const issues: QualityIssue[] = [];
  // 系统内一致性分数低于 60 视为 warning，低于 40 视为 error
  for (const [name, score] of Object.entries(vr.systemScores)) {
    if (score < 40) {
      issues.push({ id: `xmsy.system.${name}`, module: 'assertion', severity: 'error', message: `${name}系统内部一致性 ${score} 分（<40）` });
    } else if (score < 60) {
      issues.push({ id: `xmsy.system.${name}`, module: 'assertion', severity: 'warning', message: `${name}系统内部一致性 ${score} 分（<60）` });
    }
  }
  // 交叉验证不一致项
  for (const c of vr.crossValidation) {
    if (!c.consistent) {
      issues.push({
        id: `xmsy.cross.${c.systemA}-${c.systemB}.${c.aspect}`,
        module: 'cross_check',
        severity: c.confidence < 0.4 ? 'warning' : 'info',
        message: `[${c.systemA}↔${c.systemB}] ${c.aspect}: ${c.detail}`,
      });
    }
  }
  // 冲突条目按严重级映射
  for (const cf of vr.conflicts) {
    issues.push({
      id: `xmsy.conflict.${cf.systems.join('-')}.${cf.aspect}`,
      module: 'cross_check',
      severity: cf.severity === 'high' ? 'error' : cf.severity === 'medium' ? 'warning' : 'info',
      message: `[${cf.systems.join('/')}] ${cf.aspect}: ${cf.possibleCause}`,
    });
  }
  // 总置信度作为统计基线项
  if (vr.overallConfidence < 55) {
    issues.push({ id: 'xmsy.baseline.confidence', module: 'baseline', severity: 'warning', message: `多系统综合置信度 ${vr.overallConfidence}（<55）` });
  }

  return assembleQualityReport('xmsy', issues);
}

/** 可读文本摘要（面板折叠段/日志用） */
export function formatQualityReport(r: QualityReport): string {
  const lines: string[] = [];
  lines.push(`质检${r.passed ? '通过' : '未通过'} · 质量分 ${r.score} · 错误${r.counts.error}/警告${r.counts.warning}/提示${r.counts.info}`);
  for (const i of r.issues) {
    const tag = i.severity === 'error' ? '✗' : i.severity === 'warning' ? '⚠' : 'ℹ';
    lines.push(`${tag} [${i.module}] ${i.message}`);
  }
  return lines.join('\n');
}
