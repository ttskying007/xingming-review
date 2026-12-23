/**
 * 本地规则质检层（阶段4 W3，零 LLM）— 共享类型
 *
 * 四模块：assertions（结构/数值域断言）/ cross_checks（跨模块一致性）/
 * baselines（统计基线分位带）/ report（QualityReport 聚合与挂钩入口）。
 */

/** 质检问题严重级：error=硬矛盾 / warning=可疑 / info=偏离基线提示 */
export type QualitySeverity = 'error' | 'warning' | 'info';

export type QualityModule = 'assertion' | 'cross_check' | 'baseline';

export interface QualityIssue {
  /** 稳定检查项 id（如 yin.facing.range），供测试与去重 */
  id: string;
  module: QualityModule;
  severity: QualitySeverity;
  message: string;
}

export interface QualityReport {
  generatedAt: string;
  /** 质检对象：阴宅风水报告 / 命理全量报告 */
  target: 'fengshui-yin' | 'xmsy';
  /** 无 error 即通过 */
  passed: boolean;
  /** 质量分 0-100：100 - 15×error - 5×warning - 1×info，下限 0 */
  score: number;
  issues: QualityIssue[];
  counts: { error: number; warning: number; info: number };
}

/** 由 issues 聚合出 QualityReport（纯函数，供各入口复用） */
export function assembleQualityReport(
  target: QualityReport['target'],
  issues: QualityIssue[],
): QualityReport {
  const counts = {
    error: issues.filter(i => i.severity === 'error').length,
    warning: issues.filter(i => i.severity === 'warning').length,
    info: issues.filter(i => i.severity === 'info').length,
  };
  return {
    generatedAt: new Date().toISOString(),
    target,
    passed: counts.error === 0,
    score: Math.max(0, 100 - counts.error * 15 - counts.warning * 5 - counts.info),
    issues,
    counts,
  };
}
