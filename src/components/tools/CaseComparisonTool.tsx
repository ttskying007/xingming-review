/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 案例对比验证工具：输入已知事件，与系统预测进行对照
 * 支持事件添加/删除、匹配率统计、偏差分析
 */

import React, { useState, useMemo, useCallback } from "react";
import {
  Plus, Trash2, RotateCcw, CheckCircle2, XCircle, AlertTriangle,
  Target, TrendingUp, FileSearch, BarChart3,
} from "lucide-react";
import type { FullXMSYReport, KnownHistoryEvent } from "../../engine/types.ts";
import { formatEventType } from "../../constants/eventLabels.ts";   // B5352/B5586：事件码不上屏
import { formatMismatchDiagnosis } from "../../utils/display_labels.ts";   // B5584：诊断码不上屏

interface CaseComparisonToolProps {
  report: FullXMSYReport;
  birthYear?: number;
}

// ============================================================================
// 事件输入数据结构
// ============================================================================

interface CaseEvent {
  id: string;
  year: number;
  description: string;
}

// ============================================================================
// 匹配结果结构
// ============================================================================

interface MatchResult {
  event: CaseEvent;
  prediction: string;
  predictionSource: string;
  score: number;
  matched: boolean;
  direction: "吉" | "凶" | "平" | "未知";
  evidence: string[];
}

// ============================================================================
// 事件类型快速标签
// ============================================================================

const EVENT_TAGS = [
  { label: "升职", icon: "📈" },
  { label: "跳槽", icon: "🔄" },
  { label: "结婚", icon: "💒" },
  { label: "生育", icon: "👶" },
  { label: "破财", icon: "💸" },
  { label: "疾病", icon: "🏥" },
  { label: "搬家", icon: "🏠" },
  { label: "考试", icon: "📝" },
  { label: "失业", icon: "⚠️" },
  { label: "加薪", icon: "💰" },
];

// ============================================================================
// 从报告中获取指定年份的预测数据
// ============================================================================

export function getYearPrediction(report: FullXMSYReport, year: number, birthYear?: number): {
  prediction: string;
  source: string;
  score: number;
  direction: "吉" | "凶" | "平" | "未知";
  evidence: string[];
} {
  const evidence: string[] = [];
  let prediction = "无预测数据";
  let source = "—";
  let score = 50;
  let direction: "吉" | "凶" | "平" | "未知" = "未知";

  // 1. 从 lifecycleReport 获取
  if (report.lifecycleReport?.dayunAnalyses) {
    for (const dy of report.lifecycleReport.dayunAnalyses) {
      const y = dy.years.find(yr => yr.year === year);
      if (y) {
        prediction = y.summary || `${y.baziLiunian}年 评分${y.overallScore}`;
        source = "八字+紫微+皇极";
        score = y.overallScore;
        direction = y.overallScore >= 65 ? "吉" : y.overallScore < 45 ? "凶" : "平";
        if (y.baziEvents.length > 0) evidence.push(`八字: ${y.baziEvents.join(", ")}`);
        if (y.ziweiEvents.length > 0) evidence.push(`紫微: ${y.ziweiEvents.join(", ")}`);
        if (y.tiebanClause) evidence.push(`铁板: ${y.tiebanClause}`);
        if (y.shaoziClause) evidence.push(`邵子: ${y.shaoziClause}`);
        break;
      }
    }
  }

  // 2. 从 annualEvidence 获取
  if (prediction === "无预测数据" && report.annualEvidence) {
    const ae = report.annualEvidence.find(a => a.year === year);
    if (ae) {
      /**
       * B5352 —— `supportScore/riskScore` 是**证据增量累加**（可达 388/116），
       * 旧式 `(support-risk+100)/2` 会把分数算到 186；且 `eventType` 是常量码。
       * 改为：事件码→中文、分数=支持占比（0–100）。
       */
      const total = ae.supportScore + ae.riskScore;
      prediction = `${formatEventType(ae.eventType)} ${ae.finalDirection}`;
      source = "星命流年";
      score = total > 0 ? Math.round((ae.supportScore / total) * 100) : 50;
      direction = ae.finalDirection === "吉" ? "吉" : ae.finalDirection === "凶" ? "凶" : "平";
      evidence.push(`事件类型: ${formatEventType(ae.eventType)}`);
      evidence.push(`方向: ${ae.finalDirection}（支持 ${ae.supportScore.toFixed(1)} / 风险 ${ae.riskScore.toFixed(1)}）`);
    }
  }

  // 3. 从 baziScoring dayunScores 获取
  if (prediction === "无预测数据" && report.baziScoring?.dayunScores) {
    for (const dy of report.baziScoring.dayunScores) {
      // yearlyScores is number[] indexed by year offset
      const yearOffset = year - (birthYear || 1970) - dy.startAge;
      if (yearOffset >= 0 && yearOffset < dy.yearlyScores.length) {
        const yearScore = dy.yearlyScores[yearOffset];
        prediction = `${dy.ganZhi}期 评分${yearScore}`;
        source = "八字大运";
        score = yearScore;
        direction = yearScore >= 65 ? "吉" : yearScore < 45 ? "凶" : "平";
        break;
      }
    }
  }

  // 4. 从 eventInference 获取
  if (report.eventInference) {
    const events = report.eventInference.filter(e => e.year === year);
    if (events.length > 0) {
      const topEvent = events[0];
      if (prediction === "无预测数据") {
        prediction = topEvent.title;
        source = "事件推演";
        score = Math.round(topEvent.probability * 100);
      }
      evidence.push(`推演: ${topEvent.title} (力量${Math.round(topEvent.probability * 100)}%)`);
    }
  }

  // 5. 从 backtest 获取
  if (report.backtest?.backtestResults) {
    const bt = report.backtest.backtestResults.find(b => b.year === year);
    if (bt) {
      if (prediction === "无预测数据") {
        prediction = bt.description;
        source = "回测系统";
      }
      evidence.push(`回测: ${formatMismatchDiagnosis(bt.diagnosis)}`);
    }
  }

  return { prediction, source, score, direction, evidence };
}

// ============================================================================
// 匹配判定逻辑
// ============================================================================

function judgeMatch(event: CaseEvent, prediction: string, direction: string, score: number): boolean {
  const desc = event.description.toLowerCase();
  const pred = prediction.toLowerCase();

  // 关键词匹配
  const positiveKeywords = ["升职", "加薪", "结婚", "生育", "买房", "考过", "晋升", "薪资提升", "涨薪"];
  const negativeKeywords = ["失业", "跳槽失败", "生病", "离婚", "破财", "被架空", "降薪", "裁员", "分手"];

  const isPositiveEvent = positiveKeywords.some(k => desc.includes(k));
  const isNegativeEvent = negativeKeywords.some(k => desc.includes(k));

  if (isPositiveEvent && (direction === "吉" || score >= 60)) return true;
  if (isNegativeEvent && (direction === "凶" || score < 45)) return true;

  // 文本相似度简单匹配
  const predWords = pred.split(/\s+|[,，;；]+/);
  const eventWords = desc.split(/\s+|[,，;；]+/);
  const overlap = predWords.filter(w => eventWords.some(ew => ew.includes(w) || w.includes(ew)));
  if (overlap.length > 0) return true;

  // 评分方向匹配
  if (isPositiveEvent && score >= 55) return true;
  if (isNegativeEvent && score < 50) return true;

  return false;
}

// ============================================================================
// 偏差分析
// ============================================================================

function analyzeBias(results: MatchResult[]): string[] {
  const biases: string[] = [];
  const mismatched = results.filter(r => !r.matched);

  if (mismatched.length === 0) return ["所有事件均匹配，预测精度极高"];

  // 按领域分类偏差
  const domains: Record<string, number> = {};
  mismatched.forEach(m => {
    const desc = m.event.description;
    if (desc.includes("婚") || desc.includes("嫁") || desc.includes("恋")) domains["婚姻"] = (domains["婚姻"] || 0) + 1;
    else if (desc.includes("财") || desc.includes("薪") || desc.includes("钱")) domains["财运"] = (domains["财运"] || 0) + 1;
    else if (desc.includes("职") || desc.includes("业") || desc.includes("工")) domains["事业"] = (domains["事业"] || 0) + 1;
    else if (desc.includes("病") || desc.includes("医") || desc.includes("健")) domains["健康"] = (domains["健康"] || 0) + 1;
    else domains["其他"] = (domains["其他"] || 0) + 1;
  });

  for (const [domain, count] of Object.entries(domains)) {
    biases.push(`${domain}预测偏差 ${count} 条，建议补充${domain}相关事件以提高精度`);
  }

  if (mismatched.length > results.length * 0.4) {
    biases.push("整体匹配率偏低，建议检查出生时辰是否准确");
  }

  return biases;
}

// ============================================================================
// 主组件
// ============================================================================

export default function CaseComparisonTool({ report, birthYear }: CaseComparisonToolProps) {
  const [events, setEvents] = useState<CaseEvent[]>(() => {
    // 初始化：从已知事件加载
    const initial: CaseEvent[] = [];
    if (report.inputData && birthYear) {
      // 从 lifecycleReport 中提取一些峰值/谷值年份作为示例
      if (report.lifecycleReport) {
        const peaks = (Array.isArray(report.lifecycleReport.peakYears) ? report.lifecycleReport.peakYears : []).slice(0, 2);
        const troughs = (Array.isArray(report.lifecycleReport.troughYears) ? report.lifecycleReport.troughYears : []).slice(0, 2);
        peaks.forEach(p => initial.push({ id: `init-${p.age}`, year: birthYear + p.age, description: `高峰年份(评分${p.overallScore})` }));
        troughs.forEach(p => initial.push({ id: `init-${p.age}`, year: birthYear + p.age, description: `低谷年份(评分${p.overallScore})` }));
      }
    }
    return initial;
  });

  const [inputYear, setInputYear] = useState("");
  const [inputDesc, setInputDesc] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // 添加事件
  const addEvent = useCallback(() => {
    const year = parseInt(inputYear);
    const desc = selectedTag ? `${inputDesc}${inputDesc && selectedTag ? " " : ""}${selectedTag}` : inputDesc;
    if (!year || !desc.trim()) return;
    setEvents(prev => [...prev, { id: `evt-${Date.now()}`, year, description: desc.trim() }]);
    setInputYear("");
    setInputDesc("");
    setSelectedTag(null);
  }, [inputYear, inputDesc, selectedTag]);

  // 删除事件
  const removeEvent = useCallback((id: string) => {
    setEvents(prev => prev.filter(e => e.id !== id));
  }, []);

  // 计算匹配结果
  const matchResults = useMemo<MatchResult[]>(() => {
    return events.map(event => {
      const pred = getYearPrediction(report, event.year, birthYear);
      const matched = judgeMatch(event, pred.prediction, pred.direction, pred.score);
      return {
        event,
        prediction: pred.prediction,
        predictionSource: pred.source,
        score: pred.score,
        matched,
        direction: pred.direction,
        evidence: pred.evidence,
      };
    });
  }, [events, report, birthYear]);

  // 统计
  const matchedCount = matchResults.filter(r => r.matched).length;
  const totalCount = matchResults.length;
  const matchRate = totalCount > 0 ? Math.round((matchedCount / totalCount) * 100) : 0;

  // 偏差分析
  const biasAnalysis = useMemo(() => analyzeBias(matchResults), [matchResults]);

  // 评分分布
  const scoreDistribution = useMemo(() => {
    if (matchResults.length === 0) return [];
    const ranges = [
      { label: "0-30", min: 0, max: 30, count: 0 },
      { label: "31-50", min: 31, max: 50, count: 0 },
      { label: "51-70", min: 51, max: 70, count: 0 },
      { label: "71-100", min: 71, max: 100, count: 0 },
    ];
    matchResults.forEach(r => {
      const range = ranges.find(rr => r.score >= rr.min && r.score <= rr.max);
      if (range) range.count++;
    });
    return ranges;
  }, [matchResults]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") addEvent();
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 标题 */}
      <div className="flex items-center justify-between border-b border-[#1a1a3e] pb-3">
        <div>
          <h2 className="text-base font-bold text-amber-300 font-sans tracking-wide flex items-center gap-2">
            <Target className="w-5 h-5" />
            案例对比验证
          </h2>
          <p className="text-[10px] text-slate-500 mt-0.5">
            输入已知人生事件，与系统预测进行对照验证
          </p>
        </div>
        {totalCount > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-500">匹配率</span>
            <span
              className="text-lg font-bold font-mono"
              style={{ color: matchRate >= 75 ? "#51cf66" : matchRate >= 50 ? "#ffd700" : "#ff6b6b" }}
            >
              {matchRate}%
            </span>
            <span className="text-[10px] text-slate-500 font-mono">
              ({matchedCount}/{totalCount})
            </span>
          </div>
        )}
      </div>

      {/* 输入区域 */}
      <div className="rounded-xl border p-4" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-1.5 mb-3">
          <FileSearch className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-xs font-bold text-slate-300">输入已知事件</span>
        </div>

        {/* 快速标签 */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {EVENT_TAGS.map(tag => (
            <button
              key={tag.label}
              type="button"
              onClick={() => {
                setSelectedTag(prev => prev === tag.label ? null : tag.label);
                if (!inputDesc) setInputDesc(tag.label);
              }}
              className={`text-[10px] px-2 py-1 rounded-lg border transition-all cursor-pointer ${
                selectedTag === tag.label
                  ? "border-amber-500/40 bg-amber-950/30 text-amber-300"
                  : "border-[#222244] bg-[#0d0d1a] text-slate-500 hover:border-[#333355] hover:text-slate-400"
              }`}
            >
              {tag.icon} {tag.label}
            </button>
          ))}
        </div>

        {/* 输入框 */}
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="年份"
            value={inputYear}
            onChange={e => setInputYear(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-20 px-2.5 py-2 rounded-lg bg-[#0a0a1a] border border-[#222244] text-slate-300 text-xs font-mono focus:outline-none focus:border-amber-500/40"
          />
          <input
            type="text"
            placeholder="事件描述（如：跳槽失败失业）"
            value={inputDesc}
            onChange={e => setInputDesc(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 px-3 py-2 rounded-lg bg-[#0a0a1a] border border-[#222244] text-slate-300 text-xs focus:outline-none focus:border-amber-500/40"
          />
          <button
            type="button"
            onClick={addEvent}
            disabled={!inputYear || !inputDesc.trim()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-amber-500/30 bg-amber-950/20 text-amber-300 hover:bg-amber-950/30 transition-colors text-xs cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5" />
            添加
          </button>
        </div>
      </div>

      {/* 对照表 */}
      {matchResults.length > 0 && (
        <div className="rounded-xl border p-4" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-1.5 mb-3">
            <BarChart3 className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-xs font-bold text-slate-300">系统预测 vs 实际对照表</span>
          </div>

          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-slate-500 border-b border-[#1a1a3e]">
                  <th className="text-left py-2 px-2 font-sans w-16">年份</th>
                  <th className="text-left py-2 px-2 font-sans">系统预测</th>
                  <th className="text-left py-2 px-2 font-sans">实际事件</th>
                  <th className="text-center py-2 px-2 font-sans w-16">评分</th>
                  <th className="text-center py-2 px-2 font-sans w-12">匹配</th>
                  <th className="text-center py-2 px-2 font-sans w-10"></th>
                </tr>
              </thead>
              <tbody>
                {matchResults.map((r, i) => (
                  <tr key={r.event.id} className="border-b border-[#111127] hover:bg-[#15152a] group">
                    <td className="py-2 px-2 text-amber-300 font-mono font-bold">{r.event.year}</td>
                    <td className="py-2 px-2">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-slate-300">{r.prediction}</span>
                        <span className="text-[11px] text-slate-600">{r.predictionSource}</span>
                      </div>
                    </td>
                    <td className="py-2 px-2 text-slate-400">{r.event.description}</td>
                    <td className="py-2 px-2 text-center">
                      <span
                        className="font-bold font-mono"
                        style={{ color: r.score >= 65 ? "#51cf66" : r.score >= 45 ? "#ffd700" : "#ff6b6b" }}
                      >
                        {r.score}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-center">
                      {r.matched ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 mx-auto" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 mx-auto" />
                      )}
                    </td>
                    <td className="py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => removeEvent(r.event.id)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-600 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 证据展开（选中行可展开） */}
          {matchResults.some(r => r.evidence.length > 0) && (
            <details className="mt-3">
              <summary className="text-[10px] text-slate-500 cursor-pointer hover:text-slate-300 transition-colors">
                查看预测依据详情
              </summary>
              <div className="mt-2 flex flex-col gap-2">
                {matchResults.filter(r => r.evidence.length > 0).map((r, i) => (
                  <div key={i} className="text-[11px] p-2 rounded bg-slate-950/60 border border-slate-900/60">
                    <span className="text-amber-300 font-bold">{r.event.year}年：</span>
                    {r.evidence.map((ev, j) => (
                      <span key={j} className="text-slate-500 ml-2">{ev}</span>
                    ))}
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}

      {/* 统计区 */}
      {matchResults.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 匹配率环形 */}
          <div className="rounded-xl border p-4" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <div className="flex items-center gap-1.5 mb-3">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-xs font-bold text-slate-300">匹配统计</span>
            </div>
            <div className="flex items-center gap-6">
              {/* 环形进度 */}
              <svg viewBox="0 0 80 80" width={80} height={80}>
                <circle cx={40} cy={40} r={32} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={6} />
                <circle
                  cx={40} cy={40} r={32}
                  fill="none"
                  stroke={matchRate >= 75 ? "#51cf66" : matchRate >= 50 ? "#ffd700" : "#ff6b6b"}
                  strokeWidth={6}
                  strokeDasharray={`${(matchRate / 100) * 201} 201`}
                  strokeLinecap="round"
                  transform="rotate(-90 40 40)"
                />
                <text x={40} y={37} textAnchor="middle" fill={matchRate >= 75 ? "#51cf66" : matchRate >= 50 ? "#ffd700" : "#ff6b6b"} fontSize={16} fontFamily="monospace" fontWeight="bold">
                  {matchRate}%
                </text>
                <text x={40} y={50} textAnchor="middle" fill="#555" fontSize={7} fontFamily="sans-serif">
                  {matchedCount}/{totalCount}
                </text>
              </svg>
              {/* 评分分布 */}
              <div className="flex-1 flex flex-col gap-1.5">
                {scoreDistribution.map((sd, i) => (
                  <div key={i} className="flex items-center gap-2 text-[10px]">
                    <span className="text-slate-500 w-12">{sd.label}</span>
                    <div className="flex-1 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${totalCount > 0 ? (sd.count / totalCount) * 100 : 0}%`,
                          backgroundColor: i < 2 ? "#ff6b6b" : i === 2 ? "#ffd700" : "#51cf66",
                        }}
                      />
                    </div>
                    <span className="text-slate-500 font-mono w-4 text-right">{sd.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 偏差分析 */}
          <div className="rounded-xl border p-4" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <div className="flex items-center gap-1.5 mb-3">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-xs font-bold text-slate-300">偏差分析</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {biasAnalysis.map((b, i) => (
                <div key={i} className="text-[10px] text-slate-400 flex items-start gap-1.5">
                  <span className="text-amber-400 shrink-0">•</span>
                  <span>{b}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 空状态 */}
      {events.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-slate-500 gap-2">
          <Target className="w-8 h-8 opacity-30" />
          <p className="text-xs">添加已知人生事件以开始对比验证</p>
          <p className="text-[10px] text-slate-600">例如：2004年 跳槽失败失业、2014年 薪资提升到5-6W</p>
        </div>
      )}
    </div>
  );
}
