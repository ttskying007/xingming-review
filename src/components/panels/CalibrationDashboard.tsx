/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Maximize2, Wand2 } from "lucide-react";
import { FullXMSYReport } from "../../engine/types.ts";
import { gradeBadge, confidenceText } from './synthesis_grade_badge';
import { formatDiagnosisStatus } from '../../utils/display_labels';   // B5348

interface CalibrationDashboardProps {
  report: FullXMSYReport;
  /** 需求7：定盘修正一键应用（叠加 bestTimeOffset 后全量重算，联动所有输出面） */
  onApplyCorrection?: () => boolean;
}

export default function CalibrationDashboard({ report, onApplyCorrection }: CalibrationDashboardProps) {
  const rr = report.rectificationReport;
  const canApply = !!onApplyCorrection && !!rr && rr.isConclusive && !!rr.bestTimeOffset;
  const [applied, setApplied] = React.useState(false);
  // 需求 7：新报告到达（全量重算完成）后复位 applied，按钮可再次使用（标签与行为一致）
  React.useEffect(() => {
    setApplied(false);
  }, [report]);
  return (
    <>
      {/* Calibration & Synthesis Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="calibration_synthesis_dashboard">
        {/* 1. Backtest fit rate */}
        <div className="bg-[#0c0f20] border border-[#222540] rounded-xl p-5 flex flex-col justify-between">
          {report.reportGates?.canShowHistoricalFit ? (
            <div>
              <div className="flex justify-between items-start border-b border-slate-900 pb-2 mb-3">
                <div>
                  <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-sans">流年大事经历回测吻合率</span>
                  <p className="text-[10px] text-slate-500 mt-0.5">校订命盘行干大限之精密度契合指标</p>
                </div>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-emerald-950/30 text-emerald-400">
                  解释度: {((report.backtest?.overallExplanationAccuracy ?? 0) * 100).toFixed(0)}%
                </span>
              </div>
              <div className="flex flex-col gap-2 font-mono text-[11px] text-slate-400 max-h-[120px] overflow-y-auto pr-1">
                {(!report.backtest?.backtestResults || report.backtest?.backtestResults?.length === 0) ? (
                  <p className="text-slate-500 italic text-center py-4 font-sans text-xs">暂无提供已知大事件或未引发流年吉凶匹配。</p>
                ) : (
                  report.backtest?.backtestResults?.map((node: any, i: number) => (
                    <div key={i} className="flex justify-between items-start p-1.5 rounded bg-slate-950/40 border border-slate-900 hover:bg-slate-900/40">
                      <div>
                        <span className="text-slate-300 font-bold">{node.year}年:</span> {node.description}
                        <div className="text-[10px] text-slate-500 font-sans mt-0.5">{node.critique}</div>
                      </div>
                      <div className="text-right shrink-0 pl-2">
                        <span className={`text-[10px] font-sans font-bold px-1.5 py-px rounded ${node.isExplained ? "bg-emerald-950 text-emerald-400" : "bg-[#180808] text-rose-400"}`}>
                          {node.isExplained ? `等第: ${node.explainedRank}` : "不吻合"}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-0.5">系数: {node.confidenceAdjustFactor}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-center h-full">
              <div className="font-bold text-amber-300 mb-2">历史回测暂不可评估</div>
              <p className="text-[11px] text-slate-400 mb-2">已核验《星命易学》规则不足，当前不能判断历史事件是否与命盘吻合。</p>
              {report.diagnosis?.recommendedAction && (
                <ul className="list-disc pl-4 text-[10px] text-slate-500">
                  {report.diagnosis.recommendedAction.map((x: string, idx: number) => <li key={idx}>{x}</li>)}
                </ul>
              )}
            </div>
          )}
          {report.diagnosis && (
            <div className="mt-3 p-3 bg-slate-900/50 rounded border border-slate-700/50 text-[11px] text-slate-300">
              <div className="font-bold text-amber-300 mb-1">诊断状态：{formatDiagnosisStatus(report.diagnosis.status)}</div>
              <div className="mb-2">{report.diagnosis.mainReason}</div>
            </div>
          )}
          <div className="text-[10px] text-slate-500 font-sans border-t border-slate-900/60 pt-2 mt-2 leading-relaxed">
            {report.reportGates?.canShowStrictXmsyJudgement ? (
              <div>已通过已核验证据、大限、流年、历史回测形成证据链，可进行谨慎流年参考。</div>
            ) : (
              <div>当前未形成完整证据链，系统不进行未来事件权值校正。</div>
            )}
          </div>
          {report.backtest?.timeLockRating && (
            <div className="mt-3 pt-2 border-t border-slate-900/60 text-[11px] font-sans flex flex-col gap-1">
              <div className="flex justify-between items-center text-[10px] text-slate-400">
                <span>定盘合度评级(Rating)</span>
                <span className={`font-bold px-1.5 py-0.5 rounded ${
                  report.backtest.timeLockRating === "极度精准" ? "bg-emerald-950 text-emerald-400" :
                  report.backtest.timeLockRating === "基本拟合" ? "bg-indigo-950 text-indigo-400" :
                  report.backtest.timeLockRating === "存在偏差" ? "bg-amber-950 text-amber-400" :
                  "bg-[#200a0a] text-rose-400 animate-pulse"
                }`}>{report.backtest.timeLockRating}</span>
              </div>
              {report.backtest.rectificationCritique && (
                <p className="text-[10px] text-slate-400 leading-relaxed italic bg-black/30 p-2 rounded border border-slate-900 mt-1">校勘考评: {report.backtest.rectificationCritique}</p>
              )}
            </div>
          )}

          {/* 需求7：定盘修正一键应用 —— 叠加 bestTimeOffset 后重算，验证/K线/百年批算/综合报告/导出/报告模式全部联动 */}
          {canApply && (
            <div className="mt-3 p-3 rounded-lg border border-amber-500/25 bg-amber-500/[0.04]">
              <div className="flex items-start gap-2">
                <Wand2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-amber-300">
                    定盘修正可用：调整 {rr.bestTimeOffset > 0 ? "+" : ""}{rr.bestTimeOffset} 分钟
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                    应用后将按修正后时间全量重算，验证 / 人生K线 / 百年批算 / 综合报告 / 导出报告 / 报告模式同步更新。
                  </p>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono">
                    {/* B4496：无回测样本时吻合率未测（此前恒 0 → 显示"评分 0 → 0"） */}
                    评分 {rr.originalScore === null ? "未测" : rr.originalScore.toFixed(2)} → {rr.bestScore === null ? "未测" : rr.bestScore.toFixed(2)}｜{rr.bestMansionSystem} / {rr.bestSiyuAlgorithm}
                  </div>
                  {applied ? (
                    <span className="inline-block mt-2 text-[10px] font-bold text-emerald-400">✓ 已应用，重算中…</span>
                  ) : (
                    <button
                      onClick={() => { if (onApplyCorrection?.()) setApplied(true); }}
                      className="mt-2 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-amber-500/90 hover:bg-amber-400 text-black transition-colors"
                    >
                      应用定盘修正并全量重算
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 2. Synthesis Judgement */}
        {report.synthesisJudgement ? (
          <div className="glass-card glow-border rounded-xl p-5 flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start border-b border-slate-900 pb-2 mb-3">
                <div>
                  <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-sans">五步证据综合考评</span>
                  <p className="text-[10px] text-slate-500 mt-0.5">三元九事格局、行限身用五重检验综合定论</p>
                </div>
                {/* B4491：'未定'（无回测样本）必须走**中性**样式，不许落进危险色 */}
                <span className={`text-sm font-bold px-3 py-1 rounded ${gradeBadge(report.synthesisJudgement.verdictGrade).cls} font-mono`} data-testid="synthesis_grade_badge">
                  {gradeBadge(report.synthesisJudgement.verdictGrade).text}
                </span>
              </div>
              <div className="flex flex-col gap-2 font-sans text-xs">
                <div>
                  <span className="text-[10px] text-slate-500 font-bold">考评证据总述 (Synthesis Evidence):</span>
                  <p className="text-slate-300 mt-1 leading-relaxed bg-slate-950/40 p-2.5 rounded border border-slate-900">{report.synthesisJudgement.evidenceSummary}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 font-bold">吉凶化解/行运趋避建议 (Action Guidance):</span>
                  <p className="text-amber-200/95 mt-1 leading-relaxed bg-amber-500/[0.02] p-2.5 rounded border border-amber-950/20 italic">" {report.synthesisJudgement.suggestedAction} "</p>
                </div>
              </div>
            </div>
            <div className="text-[10px] text-amber-500/80 font-mono flex justify-between border-t border-slate-900/60 pt-2 mt-2">
              <span data-testid="synthesis_confidence">考评推论置信度: {confidenceText(report.synthesisJudgement.confidenceScore)}</span>
              <span>《星命易学·卷一》: 将宫命以定三元</span>
            </div>
          </div>
        ) : (
          <div className="glass-card glow-border rounded-xl p-5 min-h-[180px] flex items-center justify-center text-xs text-slate-500 italic font-sans">暂无综合考评数据</div>
        )}
      </div>

      {/* Stat Indicators */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="stat_indicators">
        <div className="glass-card glow-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="block text-[10px] text-slate-500 font-sans font-medium uppercase tracking-wider">本命度躔 & 宿主</span>
            <span className="text-lg font-bold text-slate-200 font-sans block mt-1">{report.astrometricData?.mingDuName}宿 {report.astrometricData?.stars ? "" : `(${report.astrometricData?.mingDuRuler || "未知"})`}</span>
            <span className="text-[10px] text-slate-400 block font-mono mt-0.5">宫主星: {report.astrometricData?.mingGongRuler || "未知"}</span>
          </div>
          <div className="bg-indigo-950/40 p-2 rounded border border-indigo-900/30 text-amber-500 font-bold text-xs">体</div>
        </div>
        <div className="glass-card glow-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="block text-[10px] text-slate-500 font-sans font-medium uppercase tracking-wider">身宫太阴所驻</span>
            <span className="text-lg font-bold text-slate-200 font-sans block mt-1">{report.astrometricData?.shenGongName} [{report.astrometricData?.shenDuName || "未知"}]</span>
            <span className="text-[10px] text-slate-400 block font-mono mt-0.5">身度主: {report.astrometricData?.shenDuRuler || "未知"}</span>
          </div>
          <div className="bg-indigo-950/40 p-2 rounded border border-indigo-900/30 text-indigo-400 font-bold text-xs">度</div>
        </div>
        <div className="glass-card glow-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="block text-[10px] text-slate-500 font-sans font-medium uppercase tracking-wider">命星盘稳定性分数</span>
            <span className="text-2xl font-bold font-mono text-amber-500 block mt-0.5">{report.stability?.stabilityScore ?? 100}%</span>
            <span className="text-[11px] text-slate-500 block mt-0.5">在±15度偏差区间命身变化界限</span>
          </div>
          <div className="bg-indigo-950/40 p-2 rounded border border-indigo-900/30"><Maximize2 className="w-5 h-5 text-slate-400" /></div>
        </div>
      </div>
    </>
  );
}
