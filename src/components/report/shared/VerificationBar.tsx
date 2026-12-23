/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * VerificationBar — 底部常驻验证状态条
 * 折叠态：一行摘要；展开态：详细对照表
 */

import React, { useState, useMemo, useEffect } from "react";
import { ChevronUp, ChevronDown, AlertTriangle, CheckCircle2, XCircle, Clock } from "lucide-react";
import type { FullXMSYReport, KinshipInput, SavedLifeEvent } from "../../../engine/types.ts";
import { analyzeHourSensitivity, type HourSensitivityResult } from "../../../engine/bazi/bazi_hour_sensitivity.ts";
// B4013：**类型静态、实现动态**。
// 该模块静态依赖四系引擎（bazi/ziwei/tieban/shaozi/huangji），而本组件位于 `report/shared/`，
// 会被 ExportPanel→report/v2/section_registry→report-components 这条链静态拉到
// （b3006 锁实测：ExportPanel 闭包含 engine-ziwei）。改为调用点动态 import 后该边断开。
import type { MultiSystemRectificationResult } from "../../../engine/ai_verification/time_rectification.ts";
import type { LifeEvent } from "../../../engine/ai_verification/verification_engine.ts";

interface VerificationBarProps {
  report: FullXMSYReport | null;
  lifeEvents?: SavedLifeEvent[];
  kinship?: KinshipInput;
}

export default function VerificationBar({
  report,
  lifeEvents = [],
  kinship,
}: VerificationBarProps) {
  const [expanded, setExpanded] = useState(false);

  // ── 计算摘要数据 ──────────────────────────────────────────────────────────
  /**
   * B4013：多系统时辰反推改为**懒加载**。
   *
   * 之前它在 `useMemo` 里同步调用，于是 `time_rectification`（静态依赖 bazi/ziwei/tieban/shaozi/huangji）
   * 被本组件静态拉入 —— 而本组件在 `report/shared/`，会被 `ExportPanel → report/v2/section_registry
   * → report-components` 这条链带进导出面板闭包（b3006 锁实测 `ExportPanel 闭包含 engine-ziwei`）。
   * 现在：类型仍静态（零运行时），**实现按需动态 import**，只有本组件首次渲染时加载一次。
   */
  const [multiSystemRect, setMultiSystemRect] = useState<MultiSystemRectificationResult | null>(null);
  useEffect(() => {
    const birthDT = report?.inputData?.birthDateTime ?? "";
    if (!birthDT) return;
    let cancelled = false;
    (async () => {
      try {
        const parts = birthDT.replace(" ", "T").split("T");
        const dParts = (parts[0] || "").split("-").map(Number);
        const [bYear, bMonth, bDay] = dParts;
        if (!Number.isFinite(bYear) || !Number.isFinite(bMonth) || !Number.isFinite(bDay)) return;
        const gender = report?.astrometricData?.gender ?? "男";
        const longitude = report?.inputData?.longitude;
        const latitude = report?.inputData?.latitude;
        const tParts = (parts[1] || "00:00:00").split(":").map(Number);
        const bHour = tParts[0] || 0;
        const lifeEventsForRect = (lifeEvents || []).map((e) => ({
          year: e.year,
          age: e.year - bYear,
          type: e.type as never,
          description: e.description,
        }));
        const mod = await import("../../../engine/ai_verification/time_rectification.ts");
        if (cancelled) return;
        setMultiSystemRect(
          mod.multiSystemTimeRectification(
            bYear, bMonth, bDay, gender,
            lifeEventsForRect,
            kinship ? {
              fatherZodiac: kinship.fatherZodiac,
              motherZodiac: kinship.motherZodiac,
              spouseZodiac: kinship.spouseZodiac,
              siblingCount: kinship.siblingCount,
              childrenCount: kinship.childrenCount,
            } : undefined,
            { longitude, latitude, clockHour: bHour },
          ),
        );
      } catch (err) {
        console.warn("多系统时辰反推失败（已跳过）:", err);
      }
    })();
    return () => { cancelled = true; };
  }, [report, lifeEvents, kinship]);

  const summary = useMemo(() => {
    if (!report) {
      return {
        matchRate: 0, matched: 0, total: 0,
        warnings: 0, confidence: 0,
        fatherOk: false, motherOk: false, spouseOk: false,
        timeLockRating: "—",
        nodes: [] as { year: number; desc: string; grade: string; explained: boolean; diag: string }[],
        critique: "",
        hourSensitivity: null as HourSensitivityResult | null,
        multiSystemRect: null as MultiSystemRectificationResult | null,
      };
    }

    // 事件匹配
    const bt = report.backtest;
    const nodes = bt?.backtestResults ?? [];
    const total = nodes.length;
    const matched = nodes.filter(n => n.isExplained).length;
    const matchRate = total > 0 ? Math.round((matched / total) * 100) : 0;

    // 矛盾数
    const warnings = report.conflictAuditLogs?.filter(
      c => c.resolutionType === "OPPOSE" || c.resolutionType === "MITIGATE"
    ).length ?? 0;

    // 时辰可信度（B5662：由启发式校准系数换算，**不是准确率**）
    const confidence = bt
      ? Math.round((bt.calibrationFactor ?? 0.5) * 100)
      : report.synthesisJudgement
        ? report.synthesisJudgement.confidenceScore
        : 0;

    // 六亲：简单用 kinship 是否有值来标记（实际验证结果需 crossSystemReport 支持）
    const fatherOk = !!kinship?.fatherZodiac;
    const motherOk = !!kinship?.motherZodiac;
    const spouseOk = !!kinship?.spouseZodiac;

    const timeLockRating = bt?.timeLockRating ?? "—";

    const critique = bt?.rectificationCritique ?? bt?.feedbackCritique ?? "";

    // 时辰敏感性分析
    let hourSensitivity: HourSensitivityResult | null = null;
    let multiSystemRect: MultiSystemRectificationResult | null = null;
    try {
      const birthDT = report.inputData?.birthDateTime ?? "";
      if (birthDT) {
        const parts = birthDT.replace(" ", "T").split("T");
        const dParts = parts[0].split("-").map(Number);
        const tParts = (parts[1] || "00:00:00").split(":").map(Number);
        const bYear = dParts[0];
        const bMonth = dParts[1];
        const bDay = dParts[2];
        const bHour = tParts[0];

        // 将小时转换为时辰编号 (0=子 1=丑 ... 11=亥)
        let shichen = 0;
        if (bHour >= 23 || bHour < 1) shichen = 0;
        else if (bHour >= 1 && bHour < 3) shichen = 1;
        else if (bHour >= 3 && bHour < 5) shichen = 2;
        else if (bHour >= 5 && bHour < 7) shichen = 3;
        else if (bHour >= 7 && bHour < 9) shichen = 4;
        else if (bHour >= 9 && bHour < 11) shichen = 5;
        else if (bHour >= 11 && bHour < 13) shichen = 6;
        else if (bHour >= 13 && bHour < 15) shichen = 7;
        else if (bHour >= 15 && bHour < 17) shichen = 8;
        else if (bHour >= 17 && bHour < 19) shichen = 9;
        else if (bHour >= 19 && bHour < 21) shichen = 10;
        else shichen = 11;

        const gender = report.astrometricData?.gender ?? "男";
        const longitude = report.inputData?.longitude;
        const latitude = report.inputData?.latitude;

        // 将已知事件转换为敏感性分析格式
        const knownEvents = (lifeEvents || []).map((e) => ({
          year: e.year,
          age: e.year - bYear,
          type: e.type,
          description: e.description,
          direction: undefined as "吉" | "凶" | "平" | undefined,
        }));

        hourSensitivity = analyzeHourSensitivity(
          bYear, bMonth, bDay, shichen, gender,
          knownEvents.length > 0 ? knownEvents : undefined,
          undefined,
          longitude,
          latitude,
        );

        // 多系统联合时辰反推（集成七政四余 + 辅助校验维度）
        const lifeEventsForRect: LifeEvent[] = (lifeEvents || []).map((e) => ({
          year: e.year,
          age: e.year - bYear,
          type: e.type as LifeEvent["type"],
          description: e.description,
        }));
        // （多系统定盘：B4013 改为 effect + 动态 import，见下方 useEffect）
      }
    } catch (err) {
      console.warn("时辰敏感性分析失败:", err);
    }

    return {
      matchRate, matched, total,
      warnings, confidence,
      fatherOk, motherOk, spouseOk,
      timeLockRating,
      nodes: nodes.map(n => ({
        year: n.year,
        desc: n.description,
        grade: n.explainedRank,
        explained: n.isExplained,
        diag: n.diagnosis || n.critique,
      })),
      critique,
      hourSensitivity,
      multiSystemRect: null as MultiSystemRectificationResult | null, // B4013：由下方 effect 填充
    };
  }, [report, lifeEvents, kinship]);

  const gradeColor = (grade: string) => {
    if (grade === "A" || grade === "B") return "text-emerald-400";
    if (grade === "C") return "text-amber-400";
    return "text-red-400";
  };

  // ── 无数据时的最小化条 ─────────────────────────────────────────────────────
  if (!report) {
    return (
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 border-t border-slate-800 px-4 py-2 flex items-center justify-between text-[11px] text-slate-600">
        <span>📊 验证条就绪 · 等待分析数据</span>
      </div>
    );
  }

  // ── 展开态 ─────────────────────────────────────────────────────────────────
  if (expanded) {
    return (
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-slate-900/98 border-t border-slate-700 max-h-80 overflow-y-auto custom-scrollbar">
        {/* 折叠按钮 */}
        <div className="flex items-center justify-between px-4 py-1.5 border-b border-slate-800 sticky top-0 bg-slate-900/98 z-10">
          <span className="text-xs font-semibold text-slate-300">验证详情</span>
          <button
            onClick={() => setExpanded(false)}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
            收起
          </button>
        </div>

        <div className="px-4 py-3 flex flex-col gap-3 text-[11px]">
          {/* 事件对照表 */}
          {summary.nodes.length > 0 && (
            <div>
              <h5 className="text-slate-400 font-semibold mb-1">已知事件 vs 系统预测</h5>
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="px-2 py-1 text-left text-slate-500 font-medium">年份</th>
                    <th className="px-2 py-1 text-left text-slate-500 font-medium">事件</th>
                    <th className="px-2 py-1 text-center text-slate-500 font-medium">等级</th>
                    <th className="px-2 py-1 text-left text-slate-500 font-medium">诊断</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.nodes.map((n, i) => (
                    <tr key={i} className="border-b border-slate-800/50">
                      <td className="px-2 py-1 font-mono text-slate-300">{n.year}</td>
                      <td className="px-2 py-1 text-slate-300">{n.desc}</td>
                      <td className={`px-2 py-1 text-center font-bold ${gradeColor(n.grade)}`}>
                        {n.grade}
                      </td>
                      <td className="px-2 py-1 text-slate-500 text-[10px]">{n.diag}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 六亲匹配 */}
          <div>
            <h5 className="text-slate-400 font-semibold mb-1">六亲匹配</h5>
            <div className="flex gap-4">
              {[
                { label: "父亲", ok: summary.fatherOk, val: kinship?.fatherZodiac },
                { label: "母亲", ok: summary.motherOk, val: kinship?.motherZodiac },
                { label: "配偶", ok: summary.spouseOk, val: kinship?.spouseZodiac },
              ].map(k => (
                <span key={k.label} className="flex items-center gap-1 text-slate-400">
                  {k.ok ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <XCircle className="w-3 h-3 text-slate-600" />
                  )}
                  {k.label}: {k.val ?? <span className="text-slate-700">未填</span>}
                </span>
              ))}
            </div>
          </div>

          {/* 时辰反推建议 */}
          {summary.critique && (
            <div>
              <h5 className="text-slate-400 font-semibold mb-1">时辰反推建议</h5>
              <p className="text-slate-400 text-[10px] leading-relaxed bg-slate-950/60 rounded p-2 border border-slate-800">
                {summary.critique}
              </p>
            </div>
          )}

          {/* 时辰敏感性分析 */}
          {summary.hourSensitivity && (
            <div>
              <h5 className="text-slate-400 font-semibold mb-1 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                时辰敏感性分析
                <span className={`ml-2 px-1.5 py-0.5 rounded text-[11px] font-bold ${
                  summary.hourSensitivity.certainty === "high"
                    ? "bg-emerald-900/40 text-emerald-400 border border-emerald-800/50"
                    : summary.hourSensitivity.certainty === "medium"
                      ? "bg-amber-900/40 text-amber-400 border border-amber-800/50"
                      : "bg-red-900/40 text-red-400 border border-red-800/50"
                }`}>
                  {summary.hourSensitivity.certainty === "high" ? "确定" : summary.hourSensitivity.certainty === "medium" ? "待确认" : "不确定"}
                  {summary.hourSensitivity.certaintyScore}
                </span>
              </h5>
              <p className="text-slate-500 text-[10px] mb-2">{summary.hourSensitivity.reason}</p>

              {/* 12时辰匹配分排名 */}
              <div className="max-h-32 overflow-y-auto custom-scrollbar">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800">
                      <th className="px-1.5 py-0.5 text-left text-slate-500 font-medium text-[11px]">时辰</th>
                      <th className="px-1.5 py-0.5 text-left text-slate-500 font-medium text-[11px]">四柱</th>
                      <th className="px-1.5 py-0.5 text-left text-slate-500 font-medium text-[11px]">格局</th>
                      <th className="px-1.5 py-0.5 text-center text-slate-500 font-medium text-[11px]">评分</th>
                      <th className="px-1.5 py-0.5 text-center text-slate-500 font-medium text-[11px]">事件</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...summary.hourSensitivity.hourComparisons]
                      .sort((a, b) => b.score - a.score)
                      .map((c) => {
                        const isCurrent = c.hour === summary.hourSensitivity!.currentHour;
                        const isRecommended = c.hour === summary.hourSensitivity!.recommendedHour;
                        return (
                          <tr
                            key={c.hour}
                            className={`border-b border-slate-800/30 ${
                              isCurrent ? "bg-blue-950/30" : ""
                            } ${isRecommended ? "bg-emerald-950/20" : ""}`}
                          >
                            <td className="px-1.5 py-0.5 text-[10px]">
                              <span className={`font-bold ${isCurrent ? "text-blue-400" : isRecommended ? "text-emerald-400" : "text-slate-300"}`}>
                                {c.hourName}
                              </span>
                              {isCurrent && <span className="text-blue-500 text-[11px] ml-0.5">当前</span>}
                              {isRecommended && !isCurrent && <span className="text-emerald-500 text-[11px] ml-0.5">推荐</span>}
                            </td>
                            <td className="px-1.5 py-0.5 text-slate-400 text-[11px] font-mono">{c.pillars}</td>
                            <td className="px-1.5 py-0.5 text-slate-500 text-[11px]">{c.pattern}</td>
                            <td className={`px-1.5 py-0.5 text-center font-mono text-[10px] font-bold ${
                              c.score >= 70 ? "text-emerald-400" : c.score >= 50 ? "text-amber-400" : "text-red-400"
                            }`}>{c.score}</td>
                            <td className={`px-1.5 py-0.5 text-center font-mono text-[11px] ${
                              c.eventMatchScore >= 60 ? "text-emerald-400" : c.eventMatchScore >= 40 ? "text-amber-400" : "text-slate-500"
                            }`}>{c.eventMatchScore}</td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              <p className="text-slate-600 text-[11px] mt-1.5 italic">{summary.hourSensitivity.recommendation}</p>

              {/* 多系统联合反推详情（七政四余 + 八字时柱 + 卦象 + 考刻） */}
              {multiSystemRect && (
                <div className="mt-2">
                  <h6 className="text-slate-500 font-semibold text-[11px] mb-1">多系统联合评分（含七政四余）</h6>
                  {multiSystemRect.boundary?.isNearBoundary && (
                    <div className="mb-1 px-1 py-0.5 rounded bg-amber-950/40 border border-amber-800/50 text-amber-300 text-[11px] leading-relaxed">
                      ⚠ {multiSystemRect.boundary.note}
                    </div>
                  )}
                  <div className="max-h-28 overflow-y-auto custom-scrollbar">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800">
                          <th className="px-1 py-0.5 text-left text-slate-600 font-medium text-[11px]">时辰</th>
                          <th className="px-1 py-0.5 text-center text-slate-600 font-medium text-[11px]">七政</th>
                          <th className="px-1 py-0.5 text-center text-slate-600 font-medium text-[11px]">时柱</th>
                          <th className="px-1 py-0.5 text-center text-slate-600 font-medium text-[11px]">卦象</th>
                          <th className="px-1 py-0.5 text-center text-slate-600 font-medium text-[11px]">考刻</th>
                          <th className="px-1 py-0.5 text-center text-slate-600 font-medium text-[11px]">总分</th>
                        </tr>
                      </thead>
                      <tbody>
                        {multiSystemRect.hourScores.slice(0, 5).map((hs) => {
                          const isRecommended = hs.hour === multiSystemRect!.recommendedHour;
                          return (
                            <tr
                              key={hs.hour}
                              className={`border-b border-slate-800/30 ${isRecommended ? "bg-emerald-950/20" : ""}`}
                            >
                              <td className="px-1 py-0.5 text-[11px]">
                                <span className={`font-bold ${isRecommended ? "text-emerald-400" : "text-slate-400"}`}>
                                  {hs.hourName}
                                </span>
                                {isRecommended && <span className="text-emerald-500 text-[11px] ml-0.5">★</span>}
                              </td>
                              <td className={`px-1 py-0.5 text-center font-mono text-[11px] ${
                                hs.qizhengScore >= 60 ? "text-emerald-400" : hs.qizhengScore >= 40 ? "text-amber-400" : "text-slate-500"
                              }`}>{hs.qizhengScore}</td>
                              <td className={`px-1 py-0.5 text-center font-mono text-[11px] ${
                                hs.baziHourPillarScore >= 30 ? "text-emerald-400" : hs.baziHourPillarScore >= 15 ? "text-amber-400" : "text-slate-500"
                              }`}>{hs.baziHourPillarScore}<span className="text-slate-700">/50</span></td>
                              <td className={`px-1 py-0.5 text-center font-mono text-[11px] ${
                                hs.guaChangeScore >= 20 ? "text-emerald-400" : hs.guaChangeScore >= 10 ? "text-amber-400" : "text-slate-500"
                              }`}>{hs.guaChangeScore}<span className="text-slate-700">/30</span></td>
                              <td className={`px-1 py-0.5 text-center font-mono text-[11px] ${
                                hs.kaoKeScore >= 15 ? "text-emerald-400" : hs.kaoKeScore >= 8 ? "text-amber-400" : "text-slate-500"
                              }`}>{hs.kaoKeScore}<span className="text-slate-700">/20</span></td>
                              <td className={`px-1 py-0.5 text-center font-mono text-[11px] font-bold ${
                                hs.weightedTotal >= 70 ? "text-emerald-400" : hs.weightedTotal >= 50 ? "text-amber-400" : "text-red-400"
                              }`}>{hs.weightedTotal}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-slate-600 text-[11px] mt-1 italic">
                    权重: 八字25% + 紫微20% + 七政20% + 铁板12% + 邵子12% + 皇极11% · 推荐「{multiSystemRect.recommendedHourName}」时
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 偏差分析 */}
          {summary.warnings > 0 && report.conflictAuditLogs && (
            <div>
              <h5 className="text-slate-400 font-semibold mb-1">
                偏差原因分析（{summary.warnings}条冲突）
              </h5>
              <div className="flex flex-col gap-1">
                {report.conflictAuditLogs
                  .filter(c => c.resolutionType === "OPPOSE" || c.resolutionType === "MITIGATE")
                  .slice(0, 5)
                  .map((c, i) => (
                    <div key={i} className="text-[10px] text-slate-500 flex gap-2 bg-red-950/10 rounded px-2 py-1 border border-red-950/30">
                      <AlertTriangle className="w-3 h-3 text-red-400 shrink-0 mt-0.5" />
                      <span>{c.resolutionMessage ?? `${c.resolutionType} · 分数 ${c.originalScore}→${c.newScore}`}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── 折叠态 ─────────────────────────────────────────────────────────────────
  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 border-t border-slate-800 px-4 py-2 flex items-center justify-between text-[11px] gap-3">
      {/* 匹配度 */}
      <span className="flex items-center gap-1.5 text-slate-300 whitespace-nowrap">
        <span>📊</span>
        <span>匹配度: </span>
        <span
          className="font-mono font-bold"
          style={{ color: summary.matchRate >= 70 ? "#51cf66" : summary.matchRate >= 40 ? "#ffd43b" : "#ff6b6b" }}
        >
          {summary.matchRate}%
        </span>
        <span className="text-slate-600">({summary.matched}/{summary.total}事件)</span>
      </span>

      {/* 警告数 */}
      <span className="flex items-center gap-1 whitespace-nowrap">
        {summary.warnings > 0 ? (
          <>
            <AlertTriangle className="w-3 h-3 text-amber-400" />
            <span className="text-amber-400">{summary.warnings}个警告</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
            <span className="text-emerald-500">无矛盾</span>
          </>
        )}
      </span>

      {/* 六亲 */}
      <span className="hidden md:flex items-center gap-2 text-slate-500 whitespace-nowrap">
        {[
          { label: "父", ok: summary.fatherOk },
          { label: "母", ok: summary.motherOk },
          { label: "配偶", ok: summary.spouseOk },
        ].map(k => (
          <span key={k.label} className="flex items-center gap-0.5">
            <span>{k.label}</span>
            {k.ok
              ? <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              : <XCircle className="w-3 h-3 text-slate-700" />
            }
          </span>
        ))}
      </span>

      {/* 时辰可信度 */}
      <span className="flex items-center gap-1 text-slate-400 whitespace-nowrap">
        <span>时辰可信度:</span>
        <span
          className="font-mono font-bold"
          style={{ color: summary.confidence == null ? "#94a3b8" : summary.confidence >= 70 ? "#51cf66" : summary.confidence >= 40 ? "#ffd43b" : "#ff6b6b" }}
        >
          {summary.confidence == null ? '未定' : `${summary.confidence}%`}
        </span>
        <span className="text-slate-600 text-[10px]">({summary.timeLockRating})</span>
      </span>

      {/* 展开按钮 */}
      <button
        onClick={() => setExpanded(true)}
        className="flex items-center gap-0.5 px-2 py-1 rounded border border-slate-700 hover:border-slate-500 hover:bg-slate-800/60 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
      >
        <ChevronUp className="w-3.5 h-3.5" />
        <span>展开详情</span>
      </button>
    </div>
  );
}
