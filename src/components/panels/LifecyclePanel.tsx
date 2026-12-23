/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * LifecyclePanel - enhanced with inline yearly details
 */

import React, { useState } from "react";
import type { FullXMSYReport } from "../../engine/types.ts";
import type {
  LifecycleReport,
  DayunAnalysis,
  YearlyAnalysis,
} from "../../engine/lifecycle_engine.ts";
import { useTimeFlowSelector } from "../../hooks/useTimeFlowSelector.ts";
import TimeFlowSelector from "./TimeFlowSelector.tsx";

interface LifecyclePanelProps {
  report: FullXMSYReport;
  birthYear?: number;
  isDeep: boolean;
}

const scoreColor = (s: number) =>
  s >= 75 ? "text-emerald-400" : s >= 55 ? "text-amber-400" : s >= 40 ? "text-orange-400" : "text-rose-400";

const trendIcon = (t: string) => (t === "rising" ? "\u{1F4C8}" : t === "declining" ? "\u{1F4C9}" : "\u27A1\uFE0F");

const agreementBar = (pct: number) => {
  const w = `${Math.round(pct * 100)}%`;
  const color = pct >= 0.7 ? "bg-emerald-500" : pct >= 0.4 ? "bg-amber-500" : "bg-rose-500";
  return (
    <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
      <div className={`h-full ${color} rounded-full transition-all`} style={{ width: w }} />
    </div>
  );
};

function StarRating({ level }: { level: number }) {
  const filled = Math.min(5, Math.max(0, Math.round(level * 5)));
  const empty = 5 - filled;
  return (
    <span className="text-[11px] font-mono">
      <span className="text-amber-400">{"\u2605".repeat(filled)}</span>
      <span className="text-slate-700">{"\u2605".repeat(empty)}</span>
    </span>
  );
}

export default function LifecyclePanel({ report, birthYear, isDeep }: LifecyclePanelProps) {
  const lc: LifecycleReport | undefined = report?.lifecycleReport;
  const [expandedDayun, setExpandedDayun] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState<YearlyAnalysis | null>(null);

  const timeFlowHook = useTimeFlowSelector();

  if (!lc) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-2">
        <span className="text-3xl opacity-30">{"\u{1F52E}"}</span>
        <p className="text-xs">{"\u6682\u65E0\u5927\u8FD0\u6D41\u5E74\u6279\u7B97\u6570\u636E\uFF0C\u8BF7\u5148\u89E6\u53D1\u5B8C\u6574\u5206\u6790\u3002"}</p>
      </div>
    );
  }

  const { totalYears: totalYearsRaw, dayunAnalyses: dayunRaw, peakYears: peakYearsRaw, troughYears: troughYearsRaw, turningPoints: turningRaw } = lc;
  /** B5359：部分/旧报告的 lifecycle 可能缺数组，按空处理 */
  const peakYears = Array.isArray(peakYearsRaw) ? peakYearsRaw : [];
  const troughYears = Array.isArray(troughYearsRaw) ? troughYearsRaw : [];
  const dayunAnalyses = Array.isArray(dayunRaw) ? dayunRaw : [];
  const turningPoints = Array.isArray(turningRaw) ? turningRaw : [];
  const totalYears = typeof totalYearsRaw === 'number' ? totalYearsRaw : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-amber-300 font-sans tracking-wide">
            {"\u{1F52E}"} {"\u767E\u5E74\u5927\u8FD0\u6D41\u5E74\u6279\u7B97"}
          </h2>
          <p className="text-[10px] text-slate-500 mt-0.5">
            {"\u6DB5\u76D6"} {totalYears} {"\u5E74"} {"\u00B7"} {dayunAnalyses.length} {"\u6B65\u5927\u8FD0"} {"\u00B7"} {"\u516B\u5B57\u00D7\u7D2B\u5FAE\u00D7\u7687\u6781\u00D7\u94C1\u677F\u00D7\u90B5\u5B50\u00D7\u5927\u5B9A\u00D7\u4E03\u653F \u4E03\u7CFB\u7EDF\u4EA4\u53C9\u9A8C\u8BC1"}
          </p>
        </div>
        {birthYear && (
          <span className="text-[11px] text-slate-500 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded font-mono">
            {"\u8D77\u59CB"}: {birthYear}{"\u5E74"}
          </span>
        )}
      </div>

      {/* 时间粒度切换控件 */}
      <div className="glass-card glow-border rounded p-2">
        <TimeFlowSelector
          hook={timeFlowHook}
          dayunList={dayunAnalyses.map((dy, idx) => ({
            label: `${dy.dayunName} (${dy.startAge}-${dy.endAge}岁)`,
            index: idx,
          }))}
          yearRange={
            birthYear
              ? { start: birthYear, end: birthYear + totalYears - 1 }
              : undefined
          }
        />
      </div>

      {/* trunc-ok: 三张 SummaryCard 已用 `count={...}` 在卡片上**大字显示总数**（B4802），
          下方 items 只是前 3 个样例 —— 用户看得到"共 N 个"，不属静默截断 */}
      <div className="grid grid-cols-3 gap-2">
        <SummaryCard label={"\u{1F3D4}\uFE0F \u9AD8\u5CF0\u5E74\u4EFD"} count={peakYears.length} items={peakYears.slice(0, 3).map((y) => `${y.age}\u5C81(${y.overallScore}\u5206)`)} />
        <SummaryCard label={"\u{1F30A} \u4F4E\u8C37\u5E74\u4EFD"} count={troughYears.length} items={troughYears.slice(0, 3).map((y) => `${y.age}\u5C81(${y.overallScore}\u5206)`)} />
        <SummaryCard label={"\u{1F504} \u8F6C\u6298\u5E74\u4EFD"} count={turningPoints.length} items={turningPoints.slice(0, 3).map((y) => `${y.age}\u5C81`)} />
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-[11px] font-bold text-slate-300 font-sans border-b border-slate-900 pb-1">
          {"\u5927\u8FD0\u9010\u6B65\u89E3\u6790"}
        </h3>
        {dayunAnalyses.map((dy, idx) => {
          const isExpanded = expandedDayun === idx;
          return (
            <div key={idx}>
              <DayunBlock
                dy={dy}
                birthYear={birthYear}
                isDeep={isDeep}
                expanded={isExpanded}
                onToggle={() => setExpandedDayun(isExpanded ? null : idx)}
                onSelectYear={setSelectedYear}
                selectedYear={selectedYear}
              />
            </div>
          );
        })}
      </div>

      {selectedYear && (
        <YearDetailPanel y={selectedYear} birthYear={birthYear} onClose={() => setSelectedYear(null)} />
      )}
    </div>
  );
}

function SummaryCard({ label, count, items }: { label: string; count: number; items: string[] }) {
  return (
    <div className="glass-card glow-border rounded p-2.5 flex flex-col gap-1">
      <span className="text-[10px] font-bold text-slate-300">{label}</span>
      <span className="text-lg font-bold font-mono text-amber-400">{count}</span>
      {items.length > 0 && (
        <div className="text-[11px] text-slate-500 font-mono leading-relaxed">{items.join(" \u00B7 ")}</div>
      )}
    </div>
  );
}

function DayunBlock({
  dy, birthYear, isDeep, expanded, onToggle, onSelectYear, selectedYear,
}: {
  dy: DayunAnalysis;
  birthYear?: number;
  isDeep: boolean;
  expanded: boolean;
  onToggle: () => void;
  onSelectYear: (y: YearlyAnalysis) => void;
  selectedYear: YearlyAnalysis | null;
}) {
  const crossVal = dy.crossValidation;
  return (
    <div className="glass-card glow-border rounded overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-slate-900/40 transition-all"
      >
        <div className="flex items-center gap-2">
          <span className={`text-xs font-bold font-mono ${scoreColor(dy.dayunScore)}`}>{dy.dayunScore}{"\u5206"}</span>
          <span className="text-[11px] font-bold text-slate-200">{dy.dayunName}</span>
          <span className="text-[11px] text-slate-500 font-mono">
            {dy.startAge}-{dy.endAge}{"\u5C81"}
            {birthYear && ` (${birthYear + dy.startAge}-${birthYear + dy.endAge})`}
          </span>
        </div>
        <span className="text-[10px] text-slate-500">{expanded ? "\u25BC" : "\u25B6"}</span>
      </button>

      {expanded && (
        <div className="px-3 pb-3 flex flex-col gap-2 border-t border-slate-900/60 pt-2">
          <div className="flex items-center gap-2 text-[10px]">
            <span className="text-slate-500 shrink-0">{"\u7CFB\u7EDF\u4E00\u81F4\u6027"}:</span>
            {agreementBar(crossVal.agreement)}
            <span className="text-slate-400 font-mono shrink-0">{Math.round(crossVal.agreement * 100)}%</span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px] font-mono text-slate-500">
            <span className="bg-slate-900 px-1.5 py-0.5 rounded">{"\u516B\u5B57"}: {crossVal.baziDayun}</span>
            <span className="bg-slate-900 px-1.5 py-0.5 rounded">{"\u7D2B\u5FAE"}: {crossVal.ziweiDaxian}</span>
            <span className="bg-slate-900 px-1.5 py-0.5 rounded">{"\u7687\u6781"}: {crossVal.huangjiCycle}</span>
            {crossVal.tiebanClause && (
              <span className="bg-slate-900 px-1.5 py-0.5 rounded">{"\u94C1\u677F"}: {crossVal.tiebanClause.slice(0, 16)}{crossVal.tiebanClause.length > 16 ? "\u2026" : ""}</span>
            )}
            {crossVal.shaoziClause && (
              <span className="bg-slate-900 px-1.5 py-0.5 rounded">{"\u90B5\u5B50"}: {crossVal.shaoziClause.slice(0, 16)}{crossVal.shaoziClause.length > 16 ? "\u2026" : ""}</span>
            )}
            {crossVal.dadingLevel && (
              <span className="bg-slate-900 px-1.5 py-0.5 rounded">{"\u5927\u5B9A"}: {crossVal.dadingLevel}</span>
            )}
            {crossVal.qizhengTransit && (
              <span className="bg-slate-900 px-1.5 py-0.5 rounded">{"\u4E03\u653F"}: {crossVal.qizhengTransit.slice(0, 16)}{crossVal.qizhengTransit.length > 16 ? "\u2026" : ""}</span>
            )}
          </div>
          {crossVal.conflicts.length > 0 && (
            <div className="text-[11px] text-rose-400 bg-rose-950/30 border border-rose-900/30 rounded px-2 py-1">
              {"\u26A0\uFE0F"} {crossVal.conflicts.join("; ")}
            </div>
          )}
          <p className="text-[10px] text-slate-400 leading-relaxed">{dy.dayunSummary}</p>

          {dy.years.length > 0 && (
            <div className="flex flex-col gap-1 mt-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                {"\u25BC"} {"\u6D41\u5E74\u8BE6\u6279"} ({dy.years.length}{"\u5E74"})
              </span>
              <div className="flex flex-col gap-0.5 max-h-[480px] overflow-y-auto custom-scrollbar pr-0.5">
                {dy.years.map((y) => {
                  const isSelected = selectedYear?.age === y.age;
                  return (
                    <React.Fragment key={y.age}>
                      <YearlyInlineRow
                        y={y}
                        birthYear={birthYear}
                        expanded={isSelected}
                        onToggle={() => onSelectYear(isSelected ? (null as unknown as YearlyAnalysis) : y)}
                      />
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 text-[11px] mt-1 pt-1 border-t border-slate-900/40 flex-wrap">
            <span className="text-slate-500">{"\u4EA4\u53C9\u9A8C\u8BC1"}:</span>
            <span className="text-indigo-400">{"\u516B\u5B57"}<StarRating level={crossVal.agreement} /></span>
            <span className="text-teal-400">{"\u7D2B\u5FAE"}<StarRating level={crossVal.agreement} /></span>
            <span className="text-violet-400">{"\u7687\u6781"}<StarRating level={crossVal.agreement * 0.9} /></span>
            {crossVal.tiebanClause && <span className="text-amber-400">{"\u94C1\u677F"}<StarRating level={crossVal.agreement * 0.85} /></span>}
            {crossVal.shaoziClause && <span className="text-emerald-400">{"\u90B5\u5B50"}<StarRating level={crossVal.agreement * 0.85} /></span>}
            {crossVal.dadingLevel && <span className="text-pink-400">{"\u5927\u5B9A"}<StarRating level={crossVal.agreement * 0.8} /></span>}
            {crossVal.qizhengTransit && <span className="text-cyan-400">{"\u4E03\u653F"}<StarRating level={crossVal.agreement * 0.85} /></span>}
          </div>
        </div>
      )}
    </div>
  );
}

function YearlyInlineRow({ y, birthYear, expanded, onToggle }: {
  y: YearlyAnalysis;
  birthYear?: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const cv = y.crossValidation;
  // B4802：十神组合只拼前 2 个 —— 超出必须以「+N」自曝（行内预览同族 B4747）
  const shishenAll = (y.shishenCombinations || []).filter(s => s && s.name);
  const shishenText = shishenAll.slice(0, 2).map(s => s.name).join("+")
    + (shishenAll.length > 2 ? ` +${shishenAll.length - 2}` : "");
  const shishenNames = shishenText || "—";
  return (
    <div className={`rounded border transition-all ${expanded ? "border-amber-800/40 bg-slate-950/80" : "border-slate-900/40 bg-slate-950/40 hover:bg-slate-950/60"}`}>
      <button type="button" onClick={onToggle} className="w-full flex items-center gap-2 px-2 py-1.5 text-[11px] cursor-pointer">
        <span className="text-slate-500 font-mono w-10 shrink-0">{birthYear ? `${birthYear + y.age}` : `${y.age}\u5C81`}</span>
        <span className="text-amber-300 font-mono font-bold w-10 shrink-0">{y.baziLiunian}</span>
        <span className="text-slate-400 w-20 shrink-0 truncate">{shishenNames}</span>
        <span className={`font-bold font-mono w-8 text-right ${scoreColor(y.overallScore)}`}>{y.overallScore}</span>
        <span className="text-slate-600 w-4">{trendIcon(y.overallTrend)}</span>
        <span className="flex-1 text-slate-500 truncate text-left ml-1">{y.summary}</span>
        <span className="text-slate-600 shrink-0">{expanded ? "\u25BC" : "\u25B6"}</span>
      </button>

      {expanded && (
        <div className="px-2 pb-2 flex flex-col gap-1.5 border-t border-slate-900/40 pt-1.5 animate-fade-in">
          {y.shishenCombinations && y.shishenCombinations.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {y.shishenCombinations.map((sc, i) => (
                <span key={i} className={`text-[11px] px-1.5 py-0.5 rounded-full border ${sc.score > 0 ? "border-emerald-900/40 bg-emerald-950/20 text-emerald-400" : sc.score < 0 ? "border-rose-900/40 bg-rose-950/20 text-rose-400" : "border-slate-800 bg-slate-900/40 text-slate-500"}`}>
                  {sc.name} {sc.score > 0 ? "+" : ""}{sc.score}
                </span>
              ))}
            </div>
          )}

          {y.liunianShensha && y.liunianShensha.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {y.liunianShensha.map((ss, i) => (
                <span key={i} className={`text-[11px] px-1 py-0.5 rounded ${ss.type === "auspicious" ? "bg-emerald-950/30 text-emerald-500" : ss.type === "inauspicious" ? "bg-rose-950/30 text-rose-500" : "bg-slate-900/40 text-slate-500"}`}>
                  {ss.name}
                </span>
              ))}
            </div>
          )}

          <div className="grid grid-cols-3 md:grid-cols-6 gap-1.5 text-[11px] font-mono">
            <SubScore label={"\u516B\u5B57"} score={y.baziScore} extra={y.baziLiunian} match={y.baziYongshenMatch} />
            <SubScore label={"\u7D2B\u5FAE"} score={y.ziweiScore} extra={y.ziweiLiunian} />
            <SubScore label={"\u7687\u6781"} score={y.huangjiScore} extra={y.huangjiHexagram} />
            <SubScore label={"\u94C1\u677F"} score={y.tiebanScore} extra={y.tiebanClauseId ? `#${y.tiebanClauseId}` : undefined} />
            <SubScore label={"\u90B5\u5B50"} score={y.shaoziScore} extra={y.shaoziClauseId ? `#${y.shaoziClauseId}` : undefined} />
            <SubScore label={"\u5927\u5B9A"} score={y.dadingScore} extra={y.dadingLevel} />
          </div>

          {/* 七政四余年度卡片 */}
          {y.qizhengScore !== undefined && (
            <div className="bg-slate-950/60 rounded px-2 py-1.5 border border-indigo-900/30 text-[11px]">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-indigo-400 font-bold">{"\u4E03\u653F\u56DB\u4F59"}</span>
                <span className={`font-bold font-mono ${scoreColor(y.qizhengScore)}`}>{y.qizhengScore}{"\u5206"}</span>
              </div>
              {y.qizhengNotes && <p className="text-slate-500 text-[11px] leading-relaxed">{y.qizhengNotes}</p>}
            </div>
          )}

          {/* 太岁规则（B932 显示补建：analyzeTaisui 结果此前计算但无组件消费） */}
          {y.taisuiResult && y.taisuiResult.rules.length > 0 && (
            <div className="bg-slate-950/60 rounded px-2 py-1.5 border border-rose-900/30 text-[11px]">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-rose-400 font-bold">太岁规则</span>
                <span className={`font-bold font-mono ${y.taisuiResult.totalEffect >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {y.taisuiResult.totalEffect >= 0 ? '+' : ''}{y.taisuiResult.totalEffect}
                </span>
              </div>
              {y.taisuiResult.summary && <p className="text-slate-500 text-[11px] leading-relaxed mb-0.5">{y.taisuiResult.summary}</p>}
              <div className="flex flex-col gap-0.5">
                {y.taisuiResult.rules.map((r, i) => (
                  <span key={`ts${i}`} className="text-slate-400" title={`${r.description}\n出处：${r.source}`}>
                    <span className={r.effect === '吉' ? 'text-emerald-400 font-bold' : r.effect === '凶' ? 'text-rose-400 font-bold' : 'text-slate-400 font-bold'}>
                      {r.effect}
                    </span>
                    {' '}{r.name}
                    <span className="text-slate-600">{r.severity >= 0 ? '+' : ''}{r.severity}</span>
                    {r.condition && <span className="text-slate-600">（{r.condition}）</span>}
                  </span>
                ))}
              </div>
            </div>
          )}

          {(y.baziEvents.length > 0 || y.ziweiEvents.length > 0) && (
            <div className="text-[11px] flex flex-col gap-0.5">
              {y.baziEvents.map((e, i) => (
                <span key={`b${i}`} className="text-slate-400"><span className="text-indigo-400 font-bold">{"\u516B\u5B57"}:</span> {e}</span>
              ))}
              {y.ziweiEvents.map((e, i) => (
                <span key={`z${i}`} className="text-slate-400"><span className="text-teal-400 font-bold">{"\u7D2B\u5FAE"}:</span> {e}</span>
              ))}
            </div>
          )}

          {/* 古籍原文断语 */}
          {(y.baziPassages || y.ziweiPassages) && (
            <div className="text-[11px] flex flex-col gap-0.5 bg-amber-950/10 p-1.5 rounded border border-amber-900/20">
              <span className="text-amber-500 font-bold">{"\u{1F4DC}"} {"\u53E4\u7C4D\u65AD\u8BED"}</span>
              {y.baziPassages?.map((p, i) => (
                <span key={`bp${i}`} className="text-slate-500 italic">{p}</span>
              ))}
              {y.ziweiPassages?.map((p, i) => (
                <span key={`zp${i}`} className="text-slate-500 italic">{p}</span>
              ))}
            </div>
          )}

          {/* 流月评分条 */}
          {y.monthlyScores && (
            <div className="flex flex-col gap-0.5">
              <span className="text-[11px] text-slate-500 font-bold">{"\u6D41\u6708\u8BC4\u5206"}</span>
              <div className="flex items-end gap-0.5 h-10">
                {y.monthlyScores.map((ms, i) => (
                  <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                    <div
                      className={`w-full rounded-sm transition-all ${ms >= 70 ? "bg-emerald-500/60" : ms >= 45 ? "bg-amber-500/50" : "bg-rose-500/50"}`}
                      style={{ height: `${Math.max(4, ms * 0.32)}px` }}
                    />
                    <span className="text-[11px] text-slate-600 font-mono">{i + 1}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(y.tiebanClause || y.shaoziClause) && (
            <div className="text-[11px] flex flex-col gap-0.5 bg-slate-950/60 p-2 rounded border border-slate-900/60">
              {y.tiebanClause && (
                <span className="text-slate-400"><span className="text-amber-400 font-bold">{"\u94C1\u677F"} #{y.tiebanClauseId}:</span> {y.tiebanClause}</span>
              )}
              {y.shaoziClause && (
                <span className="text-slate-400"><span className="text-amber-400 font-bold">{"\u90B5\u5B50"} #{y.shaoziClauseId}:</span> {y.shaoziClause}</span>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-slate-500">{"\u4EA4\u53C9"}:</span>
            {agreementBar(cv.systemAgreement)}
            <span className="text-slate-400 font-mono">{Math.round(cv.systemAgreement * 100)}%</span>
            <span className={`font-bold ${cv.consensusDirection === "positive" ? "text-emerald-400" : cv.consensusDirection === "negative" ? "text-rose-400" : "text-slate-400"}`}>
              {cv.consensusDirection === "positive" ? "\u5409" : cv.consensusDirection === "negative" ? "\u51F6" : "\u5E73"}
            </span>
          </div>
          {cv.conflicts.length > 0 && (
            <div className="text-[11px] text-rose-400 bg-rose-950/30 border border-rose-900/30 rounded px-2 py-0.5">
              {"\u26A0\uFE0F"} {cv.conflicts.join("; ")}
            </div>
          )}

          {y.dynamicYongshen && y.dynamicYongshen.changed && (
            <div className="text-[11px] text-amber-400 bg-amber-950/20 border border-amber-900/20 rounded px-2 py-0.5">
              {"\u{1F504}"} {"\u7528\u795E\u53D8\u5316"}: {y.dynamicYongshen.originalYongshen.join(",")} {"\u2192"} {y.dynamicYongshen.dayunYongshen}
              <span className="text-slate-500 ml-1">({y.dynamicYongshen.reason})</span>
            </div>
          )}

          {y.dayunTransition && (
            <div className="text-[11px] text-sky-400 bg-sky-950/20 border border-sky-900/20 rounded px-2 py-0.5">
              {"\u{1F500}"} {"\u5927\u8FD0\u4EA4\u63A5"}: {y.dayunTransition.fromDayun} {"\u2192"} {y.dayunTransition.toDayun}
              <span className="text-slate-500 ml-1">{"\u7A33\u5B9A\u5EA6"}{y.dayunTransition.stabilityScore}%</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function YearDetailPanel({ y, birthYear, onClose }: { y: YearlyAnalysis; birthYear?: number; onClose: () => void }) {
  const cv = y.crossValidation;
  return (
    <div className="glass-card glow-border rounded p-3 flex flex-col gap-2 relative">
      <button type="button" onClick={onClose} className="absolute top-2 right-2 text-[10px] text-slate-500 hover:text-slate-300 cursor-pointer">{"\u2715"}</button>
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold text-amber-300 font-mono">{y.age}{"\u5C81"}{birthYear && ` (${birthYear + y.age}\u5E74)`}</span>
        <span className={`text-[10px] font-bold font-mono ${scoreColor(y.overallScore)}`}>{"\u7EFC\u5408"} {y.overallScore}{"\u5206"}</span>
        <span className="text-[10px] text-slate-500">{trendIcon(y.overallTrend)} {y.overallTrend}</span>
      </div>
      <p className="text-[10px] text-slate-300 leading-relaxed">{y.summary}</p>
      <div className="grid grid-cols-3 md:grid-cols-6 gap-2 text-[11px] font-mono">
        <SubScore label={"\u516B\u5B57"} score={y.baziScore} extra={y.baziLiunian} match={y.baziYongshenMatch} />
        <SubScore label={"\u7D2B\u5FAE"} score={y.ziweiScore} extra={y.ziweiLiunian} />
        <SubScore label={"\u7687\u6781"} score={y.huangjiScore} extra={y.huangjiHexagram} />
        <SubScore label={"\u94C1\u677F"} score={y.tiebanScore} extra={y.tiebanClauseId ? `#${y.tiebanClauseId}` : undefined} />
        <SubScore label={"\u90B5\u5B50"} score={y.shaoziScore} extra={y.shaoziClauseId ? `#${y.shaoziClauseId}` : undefined} />
        <SubScore label={"\u5927\u5B9A"} score={y.dadingScore} extra={y.dadingLevel} />
      </div>
      {/* 七政四余年度卡片 */}
      {y.qizhengScore !== undefined && (
        <div className="bg-slate-950/60 rounded px-2 py-1.5 border border-indigo-900/30 text-[11px]">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-indigo-400 font-bold">{"\u4E03\u653F\u56DB\u4F59"}</span>
            <span className={`font-bold font-mono ${scoreColor(y.qizhengScore)}`}>{y.qizhengScore}{"\u5206"}</span>
          </div>
          {y.qizhengNotes && <p className="text-slate-500 text-[11px] leading-relaxed">{y.qizhengNotes}</p>}
        </div>
      )}
      {(y.baziEvents.length > 0 || y.ziweiEvents.length > 0) && (
        <div className="text-[11px] flex flex-col gap-0.5">
          {y.baziEvents.map((e, i) => (<span key={`b${i}`} className="text-slate-400"><span className="text-indigo-400 font-bold">{"\u516B\u5B57"}:</span> {e}</span>))}
          {y.ziweiEvents.map((e, i) => (<span key={`z${i}`} className="text-slate-400"><span className="text-teal-400 font-bold">{"\u7D2B\u5FAE"}:</span> {e}</span>))}
        </div>
      )}
      {/* 古籍原文断语 */}
      {(y.baziPassages || y.ziweiPassages) && (
        <div className="text-[11px] flex flex-col gap-0.5 bg-amber-950/10 p-1.5 rounded border border-amber-900/20">
          <span className="text-amber-500 font-bold">{"\u{1F4DC}"} {"\u53E4\u7C4D\u65AD\u8BED"}</span>
          {y.baziPassages?.map((p, i) => (
            <span key={`bp${i}`} className="text-slate-500 italic">{p}</span>
          ))}
          {y.ziweiPassages?.map((p, i) => (
            <span key={`zp${i}`} className="text-slate-500 italic">{p}</span>
          ))}
        </div>
      )}
      {/* 流月评分条 */}
      {y.monthlyScores && (
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] text-slate-500 font-bold">{"\u6D41\u6708\u8BC4\u5206"}</span>
          <div className="flex items-end gap-0.5 h-10">
            {y.monthlyScores.map((ms, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                <div
                  className={`w-full rounded-sm transition-all ${ms >= 70 ? "bg-emerald-500/60" : ms >= 45 ? "bg-amber-500/50" : "bg-rose-500/50"}`}
                  style={{ height: `${Math.max(4, ms * 0.32)}px` }}
                />
                <span className="text-[11px] text-slate-600 font-mono">{i + 1}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {(y.tiebanClause || y.shaoziClause) && (
        <div className="text-[11px] flex flex-col gap-0.5 bg-slate-950/60 p-2 rounded border border-slate-900/60">
          {y.tiebanClause && (<span className="text-slate-400"><span className="text-amber-400 font-bold">{"\u94C1\u677F"} #{y.tiebanClauseId}:</span> {y.tiebanClause}</span>)}
          {y.shaoziClause && (<span className="text-slate-400"><span className="text-amber-400 font-bold">{"\u90B5\u5B50"} #{y.shaoziClauseId}:</span> {y.shaoziClause}</span>)}
        </div>
      )}
      <div className="flex items-center gap-2 text-[11px]">
        <span className="text-slate-500">{"\u4EA4\u53C9\u4E00\u81F4"}:</span>
        {agreementBar(cv.systemAgreement)}
        <span className="text-slate-400 font-mono">{Math.round(cv.systemAgreement * 100)}%</span>
        <span className={`font-bold ${cv.consensusDirection === "positive" ? "text-emerald-400" : cv.consensusDirection === "negative" ? "text-rose-400" : "text-slate-400"}`}>
          {cv.consensusDirection === "positive" ? "\u5409" : cv.consensusDirection === "negative" ? "\u51F6" : "\u5E73"}
        </span>
      </div>
      {cv.conflicts.length > 0 && (
        <div className="text-[11px] text-rose-400 bg-rose-950/30 border border-rose-900/30 rounded px-2 py-1">
          {"\u26A0\uFE0F"} {"\u7CFB\u7EDF\u51B2\u7A81"}: {cv.conflicts.join("; ")}
        </div>
      )}
    </div>
  );
}

/**
 * B5654（审计 SCORE-07 的展示面）—— **缺数据不再伪装成 50 分**。
 *
 * 现场：`yearlyAnalyses` 101 年里 **17 年**没有 `tiebanScore/shaoziScore/dadingScore`，
 * 面板用 `?? 50` 显示成「50分」—— 与"真的算出来 50 分"完全分不开（审计原话："缺失不是中性"）。
 * 现在缺数据显 `—`（灰、带 title 说明），不参与任何加权（这些子分本来也不进 overallScore）。
 */
function SubScore({ label, score, extra, match }: { label: string; score?: number; extra?: string; match?: boolean }) {
  const missing = score === undefined || !Number.isFinite(score);
  return (
    <div className="bg-slate-950/60 rounded px-2 py-1.5 border border-slate-900/60 flex flex-col gap-0.5">
      <span className="text-slate-500">{label}</span>
      <span
        className={`text-[11px] font-bold ${missing ? 'text-slate-600' : scoreColor(score)}`}
        title={missing ? '该年没有这一体系的条文/等级（显示为缺失，不是 50 分）' : undefined}
      >{missing ? '\u2014' : `${score}{"\u5206"}`}</span>
      {extra && <span className="text-slate-500 text-[11px]">{extra}</span>}
      {match !== undefined && (
        <span className={match ? "text-emerald-400" : "text-rose-400"}>
          {match ? "\u2713 \u559C\u7528" : "\u2717 \u5FCC"}
        </span>
      )}
    </div>
  );
}
