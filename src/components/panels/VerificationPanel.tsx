/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 验证面板：交叉验证矩阵 + AI验证报告 + 矛盾点列表 + 时辰反推 + 诊断流程
 */

import React, { useMemo } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Compass,
  Stethoscope,
  ChevronRight,
} from "lucide-react";
import { Card, CardContent } from "../ui/card.tsx";
import type { FullXMSYReport } from "../../engine/types.ts";
import type { QualityReport } from "../../engine/quality_gate/types.ts";
import { normalizeConfidence01, formatConfidencePct } from '../../utils/display_labels';   // B5347

interface VerificationPanelProps {
  report: FullXMSYReport;
  isDeep: boolean;
  /** W3 本地规则质检报告（useAnalysis 异步产出，可为空） */
  qualityReport?: QualityReport | null;
}

// ============================================================================
// 交叉验证矩阵热力图
// ============================================================================

const SYSTEM_NAMES = ["星命", "紫微", "八字", "神数", "皇极"];

function CrossValidationMatrix({ report }: { report: FullXMSYReport }) {
  const hasSystem = [
    !!report.astrometricData,
    !!report.ziweiChart,
    !!report.astrometricData?.bazi,
    !!(report.tiebanResult || report.shaoziResult),
    !!report.huangjiResult,
  ];

  // 计算系统间一致度（简化：基于分数接近度）
  const scores = [
    report.rawScoreSummary?.finalScore ?? 50,
    report.ziweiChart?.score ?? 50,
    report.baziScoring?.score ?? 50,
    Math.max(report.tiebanResult?.score ?? 0, report.shaoziResult?.score ?? 0) || 50,
    report.huangjiResult?.score ?? 50,
  ];

  const getConsistency = (i: number, j: number): number => {
    if (i === j) return 1;
    if (!hasSystem[i] || !hasSystem[j]) return 0;
    const diff = Math.abs(scores[i] - scores[j]);
    if (diff <= 5) return 1;
    if (diff <= 15) return 0.7;
    if (diff <= 25) return 0.4;
    return 0.2;
  };

  const CELL_SIZE = 44;

  return (
    <div className="overflow-x-auto custom-scrollbar">
      <svg viewBox={`0 0 ${CELL_SIZE * 6 + 10} ${CELL_SIZE * 6 + 10}`} width="100%" style={{ maxWidth: 320 }}>
        {/* 列标签 */}
        {SYSTEM_NAMES.map((name, j) => (
          <text
            key={`col-${j}`}
            x={CELL_SIZE * (j + 1) + CELL_SIZE / 2 + 5}
            y={CELL_SIZE / 2 + 3}
            textAnchor="middle"
            fill="#a0a0b0"
            fontSize={11}
            fontFamily="sans-serif"
          >
            {name}
          </text>
        ))}

        {/* 行标签 + 矩阵格子 */}
        {SYSTEM_NAMES.map((rowName, i) => (
          <g key={`row-${i}`}>
            <text
              x={CELL_SIZE / 2 + 5}
              y={CELL_SIZE * (i + 1) + CELL_SIZE / 2 + 3}
              textAnchor="middle"
              fill="#a0a0b0"
              fontSize={11}
              fontFamily="sans-serif"
            >
              {rowName}
            </text>
            {SYSTEM_NAMES.map((_, j) => {
              const consistency = getConsistency(i, j);
              let color = "rgba(255,255,255,0.04)";
              let textColor = "#555570";
              if (i === j && hasSystem[i]) {
                color = "rgba(81,207,102,0.15)";
                textColor = "#51cf66";
              } else if (hasSystem[i] && hasSystem[j]) {
                if (consistency >= 0.8) {
                  color = "rgba(81,207,102,0.12)";
                  textColor = "#51cf66";
                } else if (consistency >= 0.5) {
                  color = "rgba(255,215,0,0.1)";
                  textColor = "#ffd700";
                } else {
                  color = "rgba(255,107,107,0.1)";
                  textColor = "#ff6b6b";
                }
              }
              return (
                <g key={`cell-${i}-${j}`}>
                  <rect
                    x={CELL_SIZE * (j + 1) + 5}
                    y={CELL_SIZE * (i + 1) + 5}
                    width={CELL_SIZE - 4}
                    height={CELL_SIZE - 4}
                    rx={4}
                    fill={color}
                    stroke="rgba(255,255,255,0.04)"
                    strokeWidth={0.5}
                  />
                  {i !== j && hasSystem[i] && hasSystem[j] && (
                    <text
                      x={CELL_SIZE * (j + 1) + CELL_SIZE / 2 + 3}
                      y={CELL_SIZE * (i + 1) + CELL_SIZE / 2 + 8}
                      textAnchor="middle"
                      fill={textColor}
                      fontSize={10}
                      fontFamily="monospace"
                    >
                      {(consistency * 100).toFixed(0)}%
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded bg-emerald-500/40" /> 一致
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded bg-amber-500/40" /> 偏差
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded bg-red-500/40" /> 冲突
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// 矛盾点列表（增强版：去重 + 系统对详情 + 可折叠）
// ============================================================================

function ConflictList({ report }: { report: FullXMSYReport }) {
  const rawConflicts = report.conflictAuditLogs || [];

  // 计算每条冲突的严重程度
  const conflictsWithSeverity = rawConflicts.map(c => {
    const severity: "high" | "medium" | "low" =
      c.resolutionType === "OPPOSE" || (normalizeConfidence01(c.originalConfidence) ?? 0) - (normalizeConfidence01(c.newConfidence) ?? 0) > 0.2
        ? "high"
        : c.resolutionType === "MITIGATE"
          ? "medium"
          : "low";
    return { ...c, severity };
  });

  // 去重：相同 patternId + systemA + systemB 的只保留一条，优先保留 high 级别
  const uniqueConflicts = conflictsWithSeverity.reduce((acc, c) => {
    const key = `${c.patternId}_${c.systemA || ''}_${c.systemB || ''}`;
    const existing = acc.find(x => `${x.patternId}_${x.systemA || ''}_${x.systemB || ''}` === key);
    if (!existing || (c.severity === 'high' && existing.severity !== 'high')) {
      return [...acc.filter(x => `${x.patternId}_${x.systemA || ''}_${x.systemB || ''}` !== key), c];
    }
    return acc;
  }, [] as typeof conflictsWithSeverity);

  if (uniqueConflicts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-slate-500 gap-2">
        <CheckCircle2 className="w-6 h-6 text-emerald-400" />
        <p className="text-[11px]">无矛盾记录</p>
      </div>
    );
  }

  const colors: Record<"high" | "medium" | "low", { text: string; bg: string; border: string }> = {
    high: { text: "#ff6b6b", bg: "rgba(255,107,107,0.06)", border: "rgba(255,107,107,0.2)" },
    medium: { text: "#ffd700", bg: "rgba(255,215,0,0.05)", border: "rgba(255,215,0,0.15)" },
    low: { text: "#888899", bg: "rgba(136,136,153,0.04)", border: "rgba(136,136,153,0.12)" },
  };

  const severityLabels: Record<"high" | "medium" | "low", string> = {
    high: "严重",
    medium: "中等",
    low: "轻微",
  };

  return (
    <div className="flex flex-col gap-1.5 max-h-[280px] overflow-y-auto custom-scrollbar">
      {uniqueConflicts.map((c, i) => {
        return (
          <div
            key={c.patternId + '_' + i}
            className="rounded-lg border p-2.5"
            style={{
              backgroundColor: colors[c.severity].bg,
              borderColor: colors[c.severity].border,
            }}
          >
            {/* 头部：系统A vs 系统B + 严重度徽章 */}
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] font-bold text-slate-300 truncate">
                  {c.systemA || '系统A'} vs {c.systemB || '系统B'}
                </span>
                {c.aspect && (
                  <span className="text-[11px] text-slate-500 font-mono shrink-0">[{c.aspect}]</span>
                )}
              </div>
              <span
                className="text-[11px] font-bold px-1.5 py-0.5 rounded shrink-0"
                style={{ color: colors[c.severity].text, backgroundColor: `${colors[c.severity].text}15` }}
              >
                {severityLabels[c.severity]}
              </span>
            </div>

            {/* 格局ID */}
            <div className="text-[11px] font-mono text-slate-500 mb-1">{c.patternId}</div>

            {/* 可折叠详情区 */}
            <details className="mb-1">
              <summary className="text-[11px] text-slate-500 cursor-pointer hover:text-slate-400 select-none">
                查看详情
              </summary>
              <div className="mt-1 flex flex-col gap-1 text-[10px] text-slate-400 leading-relaxed pl-2 border-l border-slate-800">
                {c.evidenceA && (
                  <div>
                    <span className="text-slate-500">{c.systemA || '系统A'}认为: </span>
                    {c.evidenceA}
                  </div>
                )}
                {c.evidenceB && (
                  <div>
                    <span className="text-slate-500">{c.systemB || '系统B'}认为: </span>
                    {c.evidenceB}
                  </div>
                )}
                {c.reasoning && (
                  <div>
                    <span className="text-slate-500">矛盾原因: </span>
                    {c.reasoning}
                  </div>
                )}
                {c.resolutionMessage && (
                  <div>
                    <span className="text-slate-500">处置建议: </span>
                    {c.resolutionMessage}
                  </div>
                )}
              </div>
            </details>

            {/* 分值与置信度 */}
            <div className="flex items-center gap-3 text-[11px] font-mono text-slate-600">
              <span>
                分值：{c.originalScore} →{" "}
                <span style={{ color: c.newScore > c.originalScore ? "#51cf66" : "#ff6b6b" }}>
                  {c.newScore}
                </span>
              </span>
              <span>
                置信：{formatConfidencePct(c.originalConfidence)} →{" "}
                <span style={{ color: c.newConfidence > c.originalConfidence ? "#51cf66" : "#ff6b6b" }}>
                  {formatConfidencePct(c.newConfidence)}
                </span>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// 时辰反推工具
// ============================================================================

function TimeRectification({ report }: { report: FullXMSYReport }) {
  const rectReport = report.rectificationReport;
  const birthDateTime = report.inputData?.birthDateTime;
  const candidates = rectReport?.candidates || [];

  return (
    <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
      <CardContent className="flex flex-col gap-2">
      <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
        <Compass className="w-3.5 h-3.5 text-indigo-400" />
        时辰反推工具
      </h4>

      {rectReport ? (
        <div className="flex flex-col gap-3">
          {/* 反推结果摘要 */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <div className="text-center p-2 rounded bg-slate-950/40 border border-slate-900/60">
              <div className="text-[11px] text-slate-500">原始吻合率</div>
              {/* B4496：无回测样本时吻合率未测，不许显示 0% */}
              <div className="text-sm font-bold text-slate-300 font-mono" data-testid="rect_original_score">
                {rectReport.originalScore === null ? "未测" : `${(rectReport.originalScore * 100).toFixed(0)}%`}
              </div>
            </div>
            <div className="text-center p-2 rounded bg-slate-950/40 border border-slate-900/60">
              <div className="text-[11px] text-slate-500">最佳吻合率</div>
              <div className="text-sm font-bold text-emerald-400 font-mono" data-testid="rect_best_score">
                {rectReport.bestScore === null ? "未测" : `${(rectReport.bestScore * 100).toFixed(0)}%`}
              </div>
            </div>
            <div className="text-center p-2 rounded bg-slate-950/40 border border-slate-900/60">
              <div className="text-[11px] text-slate-500">偏差（分钟）</div>
              <div className="text-sm font-bold text-amber-400 font-mono">
                {rectReport.bestTimeOffset > 0 ? "+" : ""}{rectReport.bestTimeOffset}
              </div>
            </div>
            <div className="text-center p-2 rounded bg-slate-950/40 border border-slate-900/60">
              <div className="text-[11px] text-slate-500">结论性</div>
              <div className={`text-sm font-bold font-mono ${rectReport.isConclusive ? "text-emerald-400" : "text-amber-400"}`}>
                {rectReport.isConclusive ? "已定" : "存疑"}
              </div>
            </div>
          </div>

          {/* 候选时间柱状图 */}
          {candidates.length > 0 && (
            <div>
              <div className="text-[10px] text-slate-500 mb-1.5">
                候选时间匹配度（{candidates.length} 个候选）
              </div>
              <div className="flex items-end gap-1" style={{ height: 80 }}>
                {/* trunc-ok: 柱状图按宽度上限取前 13 个候选（标题已给「N 个候选」总数） */}
                {candidates.slice(0, 13).map((c, i) => {
                  const maxScore = Math.max(...candidates.map((c) => c.overallScore));
                  const barH = maxScore > 0 ? (c.overallScore / maxScore) * 70 : 0;
                  const isBest = c.offsetMinutes === rectReport.bestTimeOffset;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                      <div className="text-[11px] font-mono" style={{ color: isBest ? "#51cf66" : "#555570" }}>
                        {(() => { const score = Math.round(c.overallScore * 100); return score > 0 ? `${Math.max(0, score - 8)}-${score}` : '0'; })()}
                      </div>
                      <div
                        className="w-full rounded-t"
                        style={{
                          height: barH,
                          backgroundColor: isBest ? "#51cf66" : "#4a9eff",
                          opacity: isBest ? 1 : 0.5,
                        }}
                      />
                      <div className="text-[11px] text-slate-500 font-mono">
                        {c.offsetMinutes > 0 ? "+" : ""}{c.offsetMinutes}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {rectReport.verdictReason && (
            <div className="text-[11px] text-slate-400 leading-relaxed p-2 rounded bg-slate-950/40 border border-slate-900/60">
              <span className="text-amber-400 font-semibold">判定理由：</span>
              {rectReport.verdictReason}
            </div>
          )}
          {rectReport.advice && (
            <div className="text-[11px] text-emerald-300 leading-relaxed p-2 rounded bg-emerald-950/10 border border-emerald-900/30">
              <span className="text-emerald-400 font-semibold">建议：</span>
              {rectReport.advice}
            </div>
          )}
          {(rectReport as any)?.derivationSteps && (
            <div className="mt-2 p-2 bg-[#0a0a1a] rounded border border-slate-700/40">
              <div className="text-[10px] font-bold text-slate-400 mb-1">🔍 推算过程</div>
              {((rectReport as any).derivationSteps as string[]).map((step: string, i: number) => (
                <div key={i} className="text-[10px] text-slate-500 pl-2 border-l border-slate-600/30 mb-0.5">
                  {i+1}. {step}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-[11px] text-slate-500 italic">
            尚未启动时辰反推。在左侧输入表单中填写已知大事，系统将自动校准时辰；或在输入表单中填写父母/配偶生肖，系统将以六亲反推考刻。
          </p>
          <div className="text-[10px] text-slate-600">
            当前时辰：{birthDateTime?.replace("T", " ") || "—"}
          </div>
          {report.tiebanResult?.kaoKe && report.tiebanResult.kaoKe.method === "六亲反推法" && (
            <div className="mt-1 p-2 rounded bg-slate-950/40 border border-slate-900/60">
              <div className="text-[11px] font-bold text-emerald-400 mb-1">
                六亲逆向 · 考刻法二
              </div>
              <div className="text-[10px] text-slate-400">
                刻数 <span className="font-mono text-amber-400">{report.tiebanResult.kaoKe.keNumber}</span>
                {" · "}{report.tiebanResult.kaoKe.method}
                {" · "}
                <span className={report.tiebanResult.kaoKe.verified ? "text-emerald-400" : "text-slate-500"}>
                  {report.tiebanResult.kaoKe.verified ? "已核验" : "待核验"}
                </span>
              </div>
              <div className="flex flex-wrap gap-1 mt-1">
                {([
                  ["父", report.tiebanResult.kaoKe.kinshipMatch.father],
                  ["母", report.tiebanResult.kaoKe.kinshipMatch.mother],
                  ["配偶", report.tiebanResult.kaoKe.kinshipMatch.spouse],
                ] as const).map(([label, matched]) => (
                  <span
                    key={label}
                    className={`text-[11px] px-1.5 py-0.5 rounded border ${
                      matched
                        ? "bg-emerald-950/30 text-emerald-400 border-emerald-800/40"
                        : "bg-slate-900/40 text-slate-500 border-slate-800"
                    }`}
                  >
                    {label}·{matched ? "已匹配" : "未输入或未匹配"}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                基于六亲属相反推时辰（考刻法二）已生效，可配合已知大事校准交叉验证
              </p>
            </div>
          )}
        </div>
      )}
    </CardContent>
    </Card>
  );
}

// ============================================================================
// 问题诊断流程
// ============================================================================

function DiagnosticFlow({ report }: { report: FullXMSYReport }) {
  const diagnosis = report.diagnosis;
  const scores = diagnosis?.scores;

  const steps = [
    {
      title: "时辰准确性",
      icon: <Compass className="w-3.5 h-3.5" />,
      score: scores?.birth_time_confidence ?? null,
      suggestion: "如置信度低于50%，建议使用时辰反推工具校正",
    },
    {
      title: "命盘稳定性",
      icon: <ShieldCheck className="w-3.5 h-3.5" />,
      score: scores?.chart_stability ?? null,
      suggestion: "检查命宫交界、宿度边界是否过于敏感",
    },
    {
      title: "算法置信度",
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      score: scores?.algorithm_confidence ?? null,
      suggestion: "尝试切换四余算法或宿表系统进行对比",
    },
    {
      title: "规则覆盖率",
      icon: <AlertCircle className="w-3.5 h-3.5" />,
      score: scores?.rule_coverage ?? null,
      suggestion: "规则不足时部分领域将无法判定",
    },
    {
      title: "事件映射质量",
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
      score: scores?.event_mapping_quality ?? null,
      suggestion: "检查已知大事输入是否准确",
    },
  ];

  return (
    <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
      <CardContent className="flex flex-col gap-2">
      <h4 className="text-xs font-bold text-slate-300 mb-3 flex items-center gap-1.5">
        <Stethoscope className="w-3.5 h-3.5 text-rose-400" />
        问题诊断流程
      </h4>

      <div className="flex flex-col gap-2">
        {steps.map((step, i) => {
          const score = step.score;   // B4495：0–100 或 null（未测）
          let status = "good";
          let color = "#51cf66";
          if (score === null) {
            status = "unknown";
            color = "#94a3b8";
          } else if (score < 50) {
            status = "critical";
            color = "#ff6b6b";
          } else if (score < 70) {
            status = "warning";
            color = "#ffd700";
          }

          return (
            <div key={i} className="flex items-start gap-2.5">
              {/* 步骤序号 */}
              <div
                className="flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-mono shrink-0 mt-0.5"
                style={{ backgroundColor: `${color}20`, color, border: `1px solid ${color}40` }}
              >
                {i + 1}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span style={{ color }}>{step.icon}</span>
                    <span className="text-[11px] font-semibold text-slate-300">{step.title}</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold" style={{ color }} data-testid={`diag_score_${i}`}>
                    {score === null ? "未测" : `${Math.round(score)}%`}
                  </span>
                </div>
                {/* 进度条 */}
                <div className="w-full bg-slate-950 rounded-full h-1 mt-1 overflow-hidden">
                  <div
                    className="h-1 rounded-full transition-all"
                    style={{ width: `${score === null ? 0 : Math.max(0, Math.min(100, score))}%`, backgroundColor: color }}
                  />
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">{step.suggestion}</p>
              </div>

              {i < steps.length - 1 && (
                <ChevronRight className="w-3 h-3 text-slate-700 mt-2 shrink-0" />
              )}
            </div>
          );
        })}
      </div>

      {/* 诊断结论 */}
      {diagnosis && (
        <div className="mt-3 pt-2 border-t border-[#1a1a3e]">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] text-slate-500">诊断结论：</span>
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded border"
              style={{
                color: diagnosis.status.includes("HIGH") ? "#51cf66" : diagnosis.status.includes("LOW") ? "#ff6b6b" : "#ffd700",
                borderColor: "rgba(255,255,255,0.1)",
                backgroundColor: "rgba(255,255,255,0.03)",
              }}
            >
              {diagnosis.status}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">{diagnosis.mainReason}</p>
          {diagnosis.recommendedAction && diagnosis.recommendedAction.length > 0 && (
            <div className="mt-1.5">
              <span className="text-[10px] text-slate-500">建议操作：</span>
              <ul className="text-[10px] text-slate-400 list-disc pl-4 mt-0.5">
                {diagnosis.recommendedAction.slice(0, 3).map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
                {/* B4823：建议操作只列前 3 条 —— 必须明说还有更多 */}
                {diagnosis.recommendedAction.length > 3 && (
                  <li className="text-slate-500 italic" data-testid="verify_action_more">
                    …另有 {diagnosis.recommendedAction.length - 3} 条（共 {diagnosis.recommendedAction.length} 条）
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}
    </CardContent>
    </Card>
  );
}

// ============================================================================
// AI 验证报告区
// ============================================================================

function AiReportSection({ report }: { report: FullXMSYReport }) {
  const backtest = report.backtest;
  const synthesis = report.synthesisJudgement;

  return (
    <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
      <CardContent className="flex flex-col gap-2">
      <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
        AI 验证报告
      </h4>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-2">
        {backtest && (
          <>
            <div className="text-center p-2 rounded bg-slate-950/40 border border-slate-900/60">
              <div className="text-[11px] text-slate-500" title="规则解释度：叙述能否被十神/大运解释；不是预测准确率">规则解释度（非准确率）</div>
              <div className="text-sm font-bold font-mono text-emerald-400">
                {backtest.overallExplanationAccuracy !== null
                  ? `${(backtest.overallExplanationAccuracy * 100).toFixed(0)}%`
                  : "—"}
              </div>
            </div>
            <div className="text-center p-2 rounded bg-slate-950/40 border border-slate-900/60">
              <div className="text-[11px] text-slate-500" title="启发式系数（由解释度映射），未经独立留验；不是准确率">校准系数（启发式）</div>
              <div className="text-sm font-bold font-mono text-amber-400">
                {backtest.calibrationFactor.toFixed(2)}
              </div>
            </div>
            <div className="text-center p-2 rounded bg-slate-950/40 border border-slate-900/60">
              <div className="text-[11px] text-slate-500">时间锁定</div>
              <div className="text-sm font-bold font-mono text-sky-400">
                {backtest.timeLockRating || "—"}
              </div>
            </div>
          </>
        )}
      </div>

      {backtest?.backtestResults && backtest.backtestResults.length > 0 ? (
        <div className="flex flex-col gap-1 max-h-[180px] overflow-y-auto custom-scrollbar">
          {backtest.backtestResults.map((node, i) => (
            <div
              key={i}
              className="flex items-start justify-between gap-2 p-1.5 rounded bg-slate-950/40 border border-slate-900/60"
            >
              <div className="flex-1 min-w-0">
                <span className="text-[10px] text-slate-300 font-bold">{node.year}年：</span>
                <span className="text-[10px] text-slate-400">{node.description}</span>
                <p className="text-[11px] text-slate-600 mt-0.5">{node.critique}</p>
              </div>
              <span
                className={`text-[11px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                  node.isExplained ? "bg-emerald-950/30 text-emerald-400" : "bg-red-950/30 text-red-400"
                }`}
              >
                {node.isExplained ? node.explainedRank : "×"}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-slate-500 italic">
          {synthesis
            ? `综合判定：${synthesis.verdictGrade}级，置信度 ${synthesis.confidenceScore == null ? '未给出' : `${synthesis.confidenceScore}%`}`
            : "尚未提供已知大事进行回测验证"}
        </p>
      )}

      {backtest?.feedbackCritique && (
        <div className="mt-2 p-2 rounded bg-slate-950/40 border border-slate-900/60 text-[11px] text-slate-400 leading-relaxed">
          {backtest.feedbackCritique}
        </div>
      )}
    </CardContent>
    </Card>
  );
}

// ============================================================================
// 主组件
// ============================================================================

export default function VerificationPanel({ report, isDeep, qualityReport }: VerificationPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      {/* 顶部标题 */}
      <div className="border-b border-[#1a1a3e] pb-2">
        <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          交叉验证与诊断
        </h3>
        <p className="text-[11px] text-slate-500 mt-0.5">
          五大系统一致度矩阵 · 矛盾审计 · 时辰反推 · 问题诊断
        </p>
      </div>

      {/* W3 本地规则质检（零 LLM：系统内一致性/交叉规则/置信度基线） */}
      {qualityReport && (
        <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-2">
          <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
            <ShieldCheck className={`w-3.5 h-3.5 ${qualityReport.passed ? "text-emerald-400" : "text-red-400"}`} />
            本地规则质检 {qualityReport.passed ? "通过" : "未通过"} · 质量分 {qualityReport.score}
            <span className="text-[10px] text-slate-500 font-normal">
              错误{qualityReport.counts.error} / 警告{qualityReport.counts.warning} / 提示{qualityReport.counts.info}
            </span>
          </h4>
          {qualityReport.issues.length === 0 ? (
            <p className="text-[11px] text-emerald-400/80">全部断言与交叉校验通过</p>
          ) : (
            <ul className="space-y-1">
              {qualityReport.issues.map(i => (
                <li
                  key={i.id}
                  className={`text-[11px] flex items-start gap-1 ${
                    i.severity === "error" ? "text-red-300" : i.severity === "warning" ? "text-amber-300" : "text-slate-400"
                  }`}
                >
                  {i.severity === "error"
                    ? <AlertCircle className="w-3 h-3 mt-0.5 shrink-0" />
                    : i.severity === "warning"
                      ? <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                      : <CheckCircle2 className="w-3 h-3 mt-0.5 shrink-0" />}
                  <span><span className="opacity-60">[{i.module}]</span> {i.message}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
        </Card>
      )}

      {/* 第一行：交叉验证矩阵 + 矛盾点列表 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-2">
          <h4 className="text-xs font-bold text-slate-300 mb-2">交叉验证矩阵</h4>
          <CrossValidationMatrix report={report} />
        </CardContent>
        </Card>

        <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-2">
          <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            矛盾点列表
          </h4>
          <ConflictList report={report} />
        </CardContent>
        </Card>
      </div>

      {/* 第二行：AI验证报告 */}
      <AiReportSection report={report} />

      {/* 第三行：时辰反推 + 诊断流程 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <TimeRectification report={report} />
        <DiagnosticFlow report={report} />
      </div>

      {/* 深度模式：报告门控详情 */}
      {isDeep && report.reportGates && (
        <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-2">
          <h4 className="text-xs font-bold text-slate-300 mb-2">报告门控状态</h4>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-[10px]">
            {[
              { key: "历史回测", val: report.reportGates.canShowHistoricalFit },
              { key: "大限推演", val: report.reportGates.canShowMajorLimit },
              { key: "流年事件", val: report.reportGates.canShowAnnualEvents },
              { key: "月限峰值", val: report.reportGates.canShowMonthlyPeak },
              { key: "深度解读", val: report.reportGates.canShowDetailedReading },
              { key: "严格判定", val: report.reportGates.canShowStrictXmsyJudgement },
              { key: "辅助推演", val: report.reportGates.canShowAuxiliaryReading },
              { key: "实验期限", val: report.reportGates.canShowExperimentalPeriodReading },
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between p-1.5 rounded bg-slate-950/40 border border-slate-900/60">
                <span className="text-slate-500">{item.key}</span>
                <span className={item.val ? "text-emerald-400" : "text-red-400"}>
                  {item.val ? "✓ 通过" : "✗ 阻断"}
                </span>
              </div>
            ))}
          </div>
          {report.reportGates.reasonCodes && report.reportGates.reasonCodes.length > 0 && (
            <div className="mt-2 p-2 rounded bg-slate-950/40 border border-slate-900/60">
              <div className="text-[10px] text-slate-500 mb-1">阻断原因码：</div>
              <div className="flex flex-wrap gap-1">
                {report.reportGates.reasonCodes.map((code, i) => (
                  <span key={i} className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-red-950/30 text-red-400 border border-red-900/30">
                    {code}
                  </span>
                ))}
              </div>
            </div>
          )}
          {report.reportGates.userMessage && (
            <div className="mt-2 text-[11px] text-slate-400 p-2 rounded bg-slate-950/40 border border-slate-900/60">
              {report.reportGates.userMessage}
            </div>
          )}
        </CardContent>
        </Card>
      )}
    </div>
  );
}
