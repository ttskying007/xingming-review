/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 底栏：AI验证状态 | 交叉验证摘要 | 矛盾警告数量
 */

import React from "react";
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from "lucide-react";
import type { FullXMSYReport } from "../../engine/types.ts";
import { Button } from "../ui/button.tsx";
import { normalizeConfidence01 } from '../../utils/display_labels';   // B5347

interface BottomBarProps {
  report: FullXMSYReport | null;
  loading: boolean;
  aiLoading: boolean;
  onJumpToVerification: () => void;
}

export default function BottomBar({
  report,
  loading,
  aiLoading,
  onJumpToVerification,
}: BottomBarProps) {
  // AI 验证状态
  let aiStatus: {
    icon: React.ReactNode;
    text: string;
    color: string;
  } = {
    icon: <XCircle className="w-3.5 h-3.5" />,
    text: "AI验证未启动",
    color: "#555570",
  };

  // B1065：推算耗时（服务端 _perf 分段计时；本地引擎模式无 _perf 诚实隐藏）
  const perf = (report as { _perf?: { compileMs?: number; cache?: string } } | null)?._perf;

  if (loading) {
    aiStatus = {
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />,
      text: "星盘计算中…",
      color: "#ffd700",
    };
  } else if (aiLoading) {
    aiStatus = {
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />,
      text: "AI 验证中…",
      color: "#ffd700",
    };
  } else if (report?.backtest) {
    const accuracy = report.backtest.overallExplanationAccuracy;
    if (accuracy !== null && accuracy >= 0.7) {
      aiStatus = {
        icon: <CheckCircle2 className="w-3.5 h-3.5" />,
        text: "AI 验证完成",
        color: "#51cf66",
      };
    } else {
      aiStatus = {
        icon: <AlertTriangle className="w-3.5 h-3.5" />,
        text: "AI 验证有偏差",
        color: "#ffd700",
      };
    }
  }

  // 交叉验证摘要
  /**
   * B5636 —— **不许把"没有回测样本"显示成"置信 0%"**（P0：页脚自曝 0%，等于告诉用户报告不可信）。
   *
   * 引擎在无样本时如实给 `confidenceScore: null` + `verdictGrade: '未定'`（B4482 已修），
   * 但这里 `?? 0` 又把 null 变回 0 —— **诚实值被展示层改写**。
   * 现在：null ⇒ 只写"未定级 · 无回测样本"，不出现百分比。
   */
  const crossSummary = report?.synthesisJudgement
    ? (report.synthesisJudgement.confidenceScore === null || report.synthesisJudgement.confidenceScore === undefined
      ? `${report.synthesisJudgement.verdictGrade}级 · 无回测样本（不给置信度）`
      : `${report.synthesisJudgement.verdictGrade}级 · 置信 ${report.synthesisJudgement.confidenceScore}%`)
    : report
      ? "待综合判定"
      : "无数据";

  // 矛盾警告数量
  const conflictLogs = report?.conflictAuditLogs?.filter(
    (c) => c.resolutionType === "OPPOSE" || c.resolutionType === "MITIGATE",
  ) ?? [];
  const conflictCount = conflictLogs.length;

  const severeLogs = conflictLogs.filter(
    (c) => (normalizeConfidence01(c.originalConfidence) ?? 0) - (normalizeConfidence01(c.newConfidence) ?? 0) > 0.2 || c.resolutionType === "OPPOSE",
  );
  const severeConflict = severeLogs.length;

  return (
    <footer
      className="flex items-center justify-between gap-4 px-4 py-2 border-t border-theme bg-theme-elevated text-xs"
      style={{ minHeight: "40px" }}
    >
      {/* 左：AI验证状态 */}
      <div className="flex items-center gap-2">
        <span style={{ color: aiStatus.color }} className="flex items-center gap-1">
          {aiStatus.icon}
        </span>
        <span className="text-slate-400 font-sans">{aiStatus.text}</span>
      </div>

      {/* B1065：推算耗时（缓存命中/实测） */}
      {perf?.compileMs != null && (
        <div className="hidden lg:flex items-center gap-1 text-slate-500 font-mono">
          <span className="text-slate-600">推算:</span>
          <span className={perf.compileMs > 10000 ? 'text-amber-400' : 'text-slate-300'}>
            {(perf.compileMs / 1000).toFixed(1)}s{perf.cache === 'hit' ? '·缓存' : ''}
          </span>
        </div>
      )}

      {/* 中：交叉验证摘要 */}
      <div className="hidden md:flex items-center gap-2 text-slate-500 font-mono">
        <span className="text-slate-600">交叉验证:</span>
        <span className="text-slate-300">{crossSummary}</span>
      </div>

      {/* 右：矛盾警告 */}
      <Button
        variant="outline"
        size="sm"
        onClick={onJumpToVerification}
        disabled={!report}
      >
        {conflictCount > 0 ? (
          <AlertTriangle
            className={`w-3.5 h-3.5 ${severeConflict > 0 ? "text-red-400" : "text-amber-400"}`}
          />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
        )}
        <span className="text-slate-400 font-sans">
          冲突 {conflictCount} 条{severeConflict > 0 ? `（其中高影响 ${severeConflict} 条）` : ""}
        </span>
      </Button>
    </footer>
  );
}
