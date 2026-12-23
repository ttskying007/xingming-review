/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字面板：四柱排盘 + 五维评分柱状图 + 旺衰格局用神 + 大运流年表格
 */

import React, { useEffect, useMemo, useState } from "react";
import { Flame, ChevronRight, FileText, Users, Crown, Sparkles, TrendingUp, CalendarClock } from "lucide-react";
import type { FullXMSYReport, BaziScoring } from "../../engine/types.ts";
import type { PillarData, BaziChart } from "../../engine/bazi/bazi_engine.ts";
import { ZHI_CANG_GAN, getTenGod } from "../../engine/bazi/bazi_engine.ts";
// B3005：baziEventWindowsFromChart（report_event_aggregator→四系引擎全家 ~4.7MB）改动态 import，
// 抽 BaziEventTimelineSection 子组件内部异步加载，BaziPanel 首开闭包出掉三系条文链。
// type-only import 不产生运行时边（仅取返回类型供 useState 泛型用）。
type BaziEventWindows = ReturnType<(typeof import("../../engine/cross_system/report_event_aggregator.ts"))["baziEventWindowsFromChart"]>;
import { resolveLiunianGanZhi } from "../../engine/ziwei/ziwei_liunian_ganzhi.ts"; // B511 立春口径流年干支（B3005 起轻链，免拉 engine-ziwei 全家）
import { FIVE_ELEMENTS, get60Ganzhi } from "../../engine/bazi/ganzhi.ts";
import { splitDayunHalves } from "../../engine/bazi/bazi_dayun_split.ts";
import { detectShiShiDeLing, detectQiangRuoWangShuaiBai, detectChaoGongFuJia, detectShunNiWangShuai } from "../../engine/bazi/bazi_structural.ts";
import { calcShensha } from "../../engine/bazi/shensha_calc.ts";
import { detectMarriageCombosFromChart } from "../../engine/bazi/bazi_marriage_combos.ts";
import type { ShenshaResult } from "../../engine/bazi/shensha_calc.ts";
// B937 显示补建：生育评估（processor 写入 AstroChart.fertility，此前零组件消费）
import type { FertilityEvaluationResult } from "../../engine/children_fertility_engine.ts";
import BaziRelationGraph from "../BaziRelationGraph.tsx";
import { DayunOverviewView, LiunianDetailView, ChongkeMatrixView, SHENSHA_CATEGORY_COLORS } from "../BaziRelationGraphViews.tsx";
import BaziShenshaMap from "../visualizations/BaziShenshaMap.tsx";
import BaziDayunTimeline from "../visualizations/BaziDayunTimeline.tsx";
import EventTimeline from "../visualizations/EventTimeline.tsx";
import BaziRadarChart from "../visualizations/BaziRadarChart.tsx";
import WuxingStrengthChart from "../visualizations/WuxingStrengthChart.tsx";
import DayunLiunianDetail from "../visualizations/DayunLiunianDetail.tsx";
import ShenshaBatchView from "../common/ShenshaBatchView.tsx";
import BaziShishenChart, { ShishenInfluenceMatrix } from "../visualizations/BaziShishenChart.tsx";
import ComprehensiveReportPanel from "./ComprehensiveReportPanel.tsx";
import { analyzeGejuDayunImpact, type GejuDayunImpact } from "../../engine/bazi/geju_dayun_interaction.ts";
import { buildYearCompositeCached } from "../../engine/bazi/bazi_year_composite.ts";
import type { AnnualReadingResult } from "../../engine/bazi/bazi_annual_reading.ts";
import { Card, CardContent } from "../ui/card.tsx";
import { solarToLunarAccurate, lunarDayLabelCN } from "../../engine/utils/lunar_calendar.ts"; // B304 双历显示
import { analyzeYongShenDims, analyzeYongShenYearly, type YongShenYearEvolution } from "../../engine/bazi/bazi_yongshen.ts";
import { formatLuckStartMethod } from '../../utils/luck_start_label';   // B5335
import { formatRuleVerdict } from '../../utils/display_labels';   // B5343

interface BaziPanelProps {
  report: FullXMSYReport;
  baziScoring?: BaziScoring;
  isDeep: boolean;
}

// ============================================================================
// 四柱排盘表格
// ============================================================================

// ============================================================================
// 五行色（天干/藏干用）
// ============================================================================
const EL_COLOR: Record<string, string> = {
  "木": "#66bb6a", "火": "#ef5350", "土": "#d4a056", "金": "#ffd54f", "水": "#42a5f5",
};
function elColor(el: string): string { return EL_COLOR[el] || "#aaa"; }

// 当前年份（四维用神逐年演算的起算点）
const CURRENT_YEAR = new Date().getFullYear();

// 神煞颜色映射
const SHENSHA_COLOR: Record<string, { bg: string; border: string; text: string }> = {
  "天乙贵人": { bg: "rgba(34,197,94,0.12)", border: "rgba(34,197,94,0.35)", text: "#4ade80" },
  "驿马":    { bg: "rgba(59,130,246,0.12)", border: "rgba(59,130,246,0.35)", text: "#60a5fa" },
  "桃花":    { bg: "rgba(236,72,153,0.12)", border: "rgba(236,72,153,0.35)", text: "#f472b6" },
  "羊刃":    { bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.35)", text: "#f87171" },
  "空亡":    { bg: "rgba(148,163,184,0.12)", border: "rgba(148,163,184,0.35)", text: "#94a3b8" },
  "华盖":    { bg: "rgba(168,85,247,0.12)", border: "rgba(168,85,247,0.35)", text: "#c084fc" },
  "禄神":    { bg: "rgba(234,179,8,0.12)", border: "rgba(234,179,8,0.35)", text: "#fbbf24" },
  "将星":    { bg: "rgba(249,115,22,0.12)", border: "rgba(249,115,22,0.35)", text: "#fb923c" },
  "文昌":    { bg: "rgba(14,165,233,0.12)", border: "rgba(14,165,233,0.35)", text: "#38bdf8" },
};
const SHENSHA_DEFAULT = { bg: "rgba(148,163,184,0.08)", border: "rgba(148,163,184,0.2)", text: "#94a3b8" };

/** 神煞徽章（301 库分类配色，HTML 版） */
function ShenshaBadge({ s }: { s: ShenshaResult }) {
  const c = SHENSHA_CATEGORY_COLORS[s.category] ?? "#94a3b8";
  return (
    <span
      className="text-[10px] px-1.5 py-0.5 rounded font-bold"
      style={{ backgroundColor: `${c}1c`, border: `1px solid ${c}4d`, color: c }}
    >
      {s.name}
    </span>
  );
}

// 藏干类型标签（本气/中气/余气）
const CANG_LABELS = ["本", "中", "余"];
const CANG_COLORS = ["#fbbf24", "#60a5fa", "#94a3b8"];

function PillarColumn({ label, pillar, isDay, kongwang, selfSeat }: { label: string; pillar: PillarData; isDay?: boolean; kongwang?: boolean; selfSeat?: string | null }) {
  const cangGans = ZHI_CANG_GAN[pillar.zhi] || [];
  const tenDeities = pillar.tenDeityZhiHidden || [];
  const [cangganHover, setCangganHover] = useState<number | null>(null);

  // 藏干力量占比（本气60%/中气30%/余气10%）
  const CANG_STRENGTH = [60, 30, 10];

  return (
    <div
      className={`flex flex-col items-center gap-1 p-2.5 rounded-lg border ${
        isDay ? "border-amber-500/30 bg-amber-950/10" : "border-[#222244] bg-[#0d0d1a]"
      }`}
    >
      {/* 纳音（B545：title 悬停展示物象/喜地注解） */}
      <div
        className="text-[11px] font-mono text-amber-600/80 tracking-wider"
        title={pillar.nayinWuxiang ? `物象：${pillar.nayinWuxiang}${pillar.nayinXi ? `｜喜：${pillar.nayinXi}` : ''}` : undefined}
      >{pillar.nayin}</div>

      {/* 柱名（空亡角标） */}
      <span className={`text-[10px] font-sans ${isDay ? "text-amber-500/70" : "text-slate-500"}`}>
        {label}
        {kongwang && (
          <span
            className="ml-0.5 px-1 rounded font-bold"
            title="该柱落空亡"
            style={{ backgroundColor: "rgba(148,163,184,0.18)", border: "1px solid rgba(148,163,184,0.45)", color: "#94a3b8", fontSize: 8 }}
          >
            空
          </span>
        )}
      </span>

      {/* 天干 */}
      <span
        className="text-xl font-bold font-serif leading-none"
        style={{ color: elColor(pillar.elementGan) }}
      >
        {pillar.gan}
      </span>
      {pillar.tenDeityGan && (
        <span className="text-[11px] text-slate-400 font-sans">{pillar.tenDeityGan}</span>
      )}

      {/* 分隔线 */}
      <div className="w-8 h-px bg-slate-800 my-0.5" />

      {/* 地支 */}
      <span
        className="text-xl font-bold font-serif leading-none"
        style={{ color: elColor(pillar.elementZhi) }}
      >
        {pillar.zhi}
      </span>
      {pillar.twelveChangsheng && (
        <span className="text-[11px] text-slate-600 font-mono">{pillar.twelveChangsheng}</span>
      )}
      {isDay && selfSeat && (
        <span className="text-[11px] text-slate-500 font-sans border-t border-slate-800 pt-0.5">自坐{selfSeat}</span>
      )}

      {/* 藏干显示（增强版） */}
      {cangGans.length > 0 && (
        <div className="flex flex-col items-center gap-0.5 mt-0.5 relative">
          <div className="flex gap-1 items-end">
            {cangGans.map((cg, i) => {
              const cgEl = FIVE_ELEMENTS[cg as keyof typeof FIVE_ELEMENTS] || "";
              return (
                <div
                  key={i}
                  className="flex flex-col items-center gap-px cursor-pointer relative"
                  onMouseEnter={() => setCangganHover(i)}
                  onMouseLeave={() => setCangganHover(null)}
                >
                  <span
                    className="text-[11px] font-bold font-serif leading-none"
                    style={{ color: elColor(cgEl) }}
                  >
                    {cg}
                  </span>
                  <span
                    className="text-[11px] font-mono leading-none"
                    style={{ color: CANG_COLORS[i] || CANG_COLORS[2] }}
                  >
                    {CANG_LABELS[i] || "余"}
                  </span>

                  {/* 藏干详析Tooltip */}
                  {cangganHover === i && (
                    <div
                      className="absolute z-50 bottom-full mb-1 left-1/2 -translate-x-1/2 pointer-events-none"
                      style={{ minWidth: 110 }}
                    >
                      <div
                        className="rounded-lg border px-2 py-1.5 shadow-lg text-left"
                        style={{
                          backgroundColor: "rgba(10,10,31,0.96)",
                          borderColor: "rgba(255,255,255,0.12)",
                        }}
                      >
                        <div className="text-[10px] font-bold mb-0.5" style={{ color: elColor(cgEl) }}>
                          {cg}（{cgEl}）
                        </div>
                        <div className="text-[11px] text-slate-400 font-sans">
                          十神：{tenDeities[i] || "未知"}
                        </div>
                        <div className="text-[11px] text-slate-400 font-sans">
                          类型：{CANG_LABELS[i] || "余"}气
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <div className="flex-1 bg-slate-900 rounded-full h-1 overflow-hidden">
                            <div
                              className="h-1 rounded-full"
                              style={{
                                width: `${CANG_STRENGTH[i] || 10}%`,
                                backgroundColor: CANG_COLORS[i] || CANG_COLORS[2],
                              }}
                            />
                          </div>
                          <span className="text-[11px] font-mono" style={{ color: CANG_COLORS[i] || CANG_COLORS[2] }}>
                            {CANG_STRENGTH[i] || 10}%
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {/* 藏干十神（增大字体） */}
          {tenDeities.length > 0 && (
            <div className="flex gap-1">
              {tenDeities.map((td, i) => (
                <span key={i} className="text-[11px] text-slate-500 font-sans leading-none">
                  {td}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 神煞标注（彩色标签）——B932：不再截断前 5（原 slice(0,5) 导致计算出的神煞被隐去） */}
      {pillar.shensha && pillar.shensha.length > 0 && (
        <div className="flex flex-wrap gap-0.5 justify-center mt-1">
          {pillar.shensha.map((s, i) => {
            const c = SHENSHA_COLOR[s] || SHENSHA_DEFAULT;
            return (
              <span
                key={i}
                className="text-[11px] px-1 py-px rounded font-sans"
                style={{ backgroundColor: c.bg, border: `1px solid ${c.border}`, color: c.text }}
              >
                {s}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 五维评分柱状图
// ============================================================================

function FiveDimBarChart({ scoring }: { scoring: BaziScoring }) {
  const dims = [
    { label: '月令', score: scoring.yuelingScore, max: 30, color: '#fbbf24' },
    { label: '根气', score: scoring.genqiScore, max: 30, color: '#4ade80' },
    { label: '透干帮扶', score: scoring.touganbangfuScore, max: 20, color: '#60a5fa' },
    { label: '合冲刑害', score: scoring.hechongxinghaiScore, max: 10, color: '#f87171' },
    { label: '调候', score: scoring.tiaohouScore, max: 8, color: '#c084fc' },
  ];
  return (
    <div className="flex flex-col gap-1.5">
      {dims.map((d, i) => {
        const pct = Math.max(0, Math.min(100, (d.score / d.max) * 100));
        return (
          <div key={i} className="flex items-center gap-2">
            <span className="text-[10px] text-slate-400 w-16 text-right">{d.label}</span>
            <div className="flex-1 bg-slate-950 rounded-full h-2 overflow-hidden">
              <div className="h-2 rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: d.color }} />
            </div>
            <span className="text-[10px] font-mono w-8" style={{ color: d.color }}>{d.score}</span>
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// 旺衰评分条
// ============================================================================

function WangshuaiBar({ score, level }: { score: number; level: string }) {
  const clamped = Math.max(0, Math.min(100, score));
  const color = level.includes('旺') ? '#ff6b6b' : level.includes('弱') ? '#4a9eff' : '#51cf66';
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-slate-500">旺衰</span>
        <span className="text-[10px] font-bold font-mono" style={{ color }}>
          {clamped.toFixed(0)} · {level}
        </span>
      </div>
      <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden">
        <div
          className="h-2 rounded-full transition-all duration-500"
          style={{ width: `${clamped}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

// ============================================================================
// 大运流年表格（增强版：含用神得失、十神变化、吉凶判断）
// ============================================================================

function DayunTable({ scoring, chart }: { scoring: BaziScoring; chart: BaziChart }) {
  const dayuns = scoring.dayunScores || [];
  const dayunDetails = scoring.dayunDetails || [];

  return (
    <div className="flex flex-col gap-1.5">
      {dayuns.map((dy, i) => {
        const color =
          dy.score >= 70 ? "#4ade80" : dy.score >= 40 ? "#fbbf24" : "#f87171";
        const detail = dayunDetails.find(d => d.dayunGanZhi === dy.ganZhi);
        const yongshenColor = detail?.yongshenMatch === '喜' ? '#4ade80' : detail?.yongshenMatch === '忌' ? '#f87171' : '#94a3b8';
        // 上下半运细分 + 大运神煞（301 库）：上/下运共享同一组大运柱神煞（splitDayunHalves 内部 calcShensha dayun 维度）
        const halves = splitDayunHalves(dy.ganZhi, chart);
        const shang = halves[0];
        const xia = halves[1];
        const dayunShensha = shang?.shensha ?? [];
        return (
          <div key={i} className="rounded-lg border border-[#111127] bg-[#0d0d1a] p-2.5 hover:bg-[#15152a] transition-colors">
            <div className="flex items-center gap-2">
              <span className="text-slate-300 text-sm font-mono w-20">{dy.startAge}-{dy.endAge}岁</span>
              <span className="text-amber-300 font-bold text-base font-serif w-12">{dy.ganZhi}</span>
              {/* B5636：这个名字是"喜忌匹配分"（scoring.dayunScores），与报告里 dayunDetails 的"大运详批分"是两套算法 */}
              <span className="font-bold text-lg w-10 text-center" style={{ color }} title="喜忌匹配分（扶抑/喜忌加权，0-100）">{dy.score}</span>
              <div className="flex-1 flex items-center gap-1">
                <div className="flex-1 bg-slate-950 rounded-full h-2 overflow-hidden min-w-[40px]">
                  <div className="h-2 rounded-full" style={{ width: `${Math.max(0, Math.min(100, dy.score))}%`, backgroundColor: color }} />
                </div>
                {dy.yearlyScores.length > 0 && (
                  <span className="text-[11px] text-slate-400">({dy.yearlyScores.length}年)</span>
                )}
              </div>
            </div>
            {detail && (
              <div className="mt-1.5 pt-1.5 border-t border-[#1a1a3e] flex flex-col gap-1">
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-900/50 border border-slate-800 text-slate-400">
                    用神得失：<span style={{ color: yongshenColor }} className="font-bold">{detail.yongshenMatch}</span>
                  </span>
                  {detail.dayunShishen && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-900/50 border border-slate-800 text-slate-400">
                      十神变化：天干<span className="text-amber-300">{detail.dayunShishen}</span>·地支<span className="text-amber-300">{detail.dayunDizhiShishen}</span>
                    </span>
                  )}
                  {detail.changshengStage && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-900/50 border border-slate-800 text-slate-400">
                      十二长生：{detail.changshengStage}
                    </span>
                  )}
                </div>
                {detail.shishenAnalysis && (
                  <div className="text-[10px] text-slate-300 leading-relaxed">{detail.shishenAnalysis}</div>
                )}
                {detail.summary && (
                  <div className="text-[10px] text-amber-300/80 leading-relaxed">吉凶判断：{detail.summary}</div>
                )}
                {detail.advice && (
                  <div className="text-[11px] text-sky-400/70 leading-relaxed">建议：{detail.advice}</div>
                )}
                {/* 上运/下运细分：天干主前5年（上运）/ 地支主后5年（下运），大运神煞切 301 库 */}
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-950/40 border border-emerald-700/40 text-emerald-400 font-bold">
                      上运 {dy.startAge}-{dy.startAge + 4}岁
                    </span>
                    <span className="text-[11px] text-slate-400">天干{shang?.gan || "—"}主政</span>
                    <span className="text-[11px] text-slate-300">
                      主管十神：<span className="text-amber-300 font-bold">{shang?.dominantTenGod || "—"}</span>
                    </span>
                    {/* 上运神煞群批：十神+吉煞/凶煞/中性和（优先级排序） */}
                    {dayunShensha.length > 0 && (
                      <ShenshaBatchView hits={dayunShensha} compact showVerdict />
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-purple-950/40 border border-purple-700/40 text-purple-400 font-bold">
                      下运 {dy.startAge + 5}-{dy.endAge}岁
                    </span>
                    <span className="text-[11px] text-slate-400">地支{xia?.zhi || "—"}主政</span>
                    <span className="text-[11px] text-slate-300">
                      主管十神：<span className="text-amber-300 font-bold">{xia?.dominantTenGod || "—"}</span>
                    </span>
                  </div>
                  {dayunShensha.length > 0 && (
                    <div className="flex flex-wrap gap-0.5 items-center">
                      <span className="text-[11px] text-slate-500">大运神煞：</span>
                      <ShenshaBatchView hits={dayunShensha} showVerdict showDesc />
                    </div>
                  )}
                </div>
                {/* B2559：大运增强维度五条（纳音/反吟/盖头/暗合暗冲/与原局关系）——
                    引擎产出此前仅导出报告 DayunSection 消费，交互主面板 DayunTable 零显示（⑥缺口），补齐同构紧凑条 */}
                {(detail.nayinAnalysis || detail.fanyinAnalysis || detail.gaotouAnalysis || detail.hiddenRelations || detail.relations) && (
                  <div className="flex flex-col gap-0.5 mt-0.5">
                    {detail.nayinAnalysis && (
                      <div className="text-[11px] text-amber-400/80 leading-relaxed">
                        <span className="font-bold">纳音五行：</span>
                        <span className="text-slate-400">{detail.nayinAnalysis}</span>
                      </div>
                    )}
                    {detail.fanyinAnalysis && (
                      <div className="text-[11px] text-rose-400/80 leading-relaxed">
                        <span className="font-bold">反吟：</span>
                        <span className="text-slate-400">{detail.fanyinAnalysis}</span>
                      </div>
                    )}
                    {detail.gaotouAnalysis && (
                      <div className="text-[11px] text-amber-400/80 leading-relaxed">
                        <span className="font-bold">盖头说（{detail.gaotouAnalysis.verdict}）：</span>
                        <span className="text-slate-400">{detail.gaotouAnalysis.reason}</span>
                      </div>
                    )}
                    {detail.hiddenRelations && (
                      <div className="text-[11px] text-purple-400/80 leading-relaxed">
                        <span className="font-bold">暗合暗冲：</span>
                        <span className="text-slate-400">{detail.hiddenRelations}</span>
                      </div>
                    )}
                    {detail.relations && (
                      <div className="text-[11px] text-sky-400/70 leading-relaxed">
                        <span className="font-bold">与原局：</span>
                        <span className="text-slate-400">
                          {[detail.relations.withYear, detail.relations.withMonth, detail.relations.withDay, detail.relations.withHour]
                            .filter((r: string) => r && !r.includes('无特殊关系'))
                            .join('；')}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            {!detail && (
              <div className="mt-1 pt-1 border-t border-[#1a1a3e] text-[10px] text-slate-500">
                吉凶判断：{dy.score >= 70 ? '大运顺遂，喜用得力，事业财运顺遂' : dy.score >= 40 ? '运势平稳，吉凶参半，需把握机遇' : '运势偏弱，忌神当道，宜守不宜攻'}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// 格局 × 大运 / 大运 × 流年 相互作用区（R2）
// ============================================================================

const GEJU_ACTION_STYLE: Record<GejuDayunImpact["gejuAction"], string> = {
  成格: "bg-emerald-950/30 border-emerald-700/40 text-emerald-400",
  引动: "bg-amber-950/30 border-amber-700/40 text-amber-400",
  变格: "bg-sky-950/30 border-sky-700/40 text-sky-400",
  破格: "bg-rose-950/30 border-rose-700/40 text-rose-400",
  无涉: "bg-slate-800/30 border-slate-700/40 text-slate-400",
};

function DayunInteractionSection({ chart, scoring, currentAge, sex }: { chart: BaziChart; scoring: BaziScoring; currentAge?: number; sex: 'male' | 'female' }) {
  const impacts = useMemo(() => analyzeGejuDayunImpact(chart, scoring), [chart, scoring]);

  return (
    <div className="flex flex-col gap-3">
      <Card size="sm" className="bg-[#0d0d1a]">
        <CardContent className="flex flex-col gap-2">
          <div className="text-[10px] text-slate-500 flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-amber-400" /> 格局 × 大运影响矩阵（格局受化·十神引动·喜忌变化）
          </div>
          <div className="overflow-x-auto">
          <table className="w-full text-[10px] font-sans">
            <thead>
              <tr className="text-slate-500 border-b border-[#222244]">
                <th className="text-left py-1 pr-2 font-normal whitespace-nowrap">大运</th>
                <th className="text-left py-1 pr-2 font-normal whitespace-nowrap">岁数</th>
                <th className="text-left py-1 pr-2 font-normal whitespace-nowrap">格局受化</th>
                <th className="text-left py-1 pr-2 font-normal whitespace-nowrap">十神引动</th>
                <th className="text-left py-1 pr-2 font-normal whitespace-nowrap">喜忌变化</th>
                <th className="text-left py-1 pr-2 font-normal">说明</th>
                <th className="text-left py-1 pr-2 font-normal whitespace-nowrap">评分</th>
              </tr>
            </thead>
            <tbody>
              {impacts.map((im, i) => (
                <tr key={i} className="border-b border-[#1a1a3e] align-top">
                  <td className="py-1.5 pr-2 font-mono text-amber-300 whitespace-nowrap">{im.dayunGanZhi}</td>
                  <td className="py-1.5 pr-2 text-slate-400 whitespace-nowrap">{im.startAge}-{im.endAge}岁</td>
                  <td className="py-1.5 pr-2">
                    <span className={`px-1.5 py-px rounded border ${GEJU_ACTION_STYLE[im.gejuAction]}`}>{im.gejuAction}</span>
                  </td>
                  <td className="py-1.5 pr-2 text-slate-300">{im.tenGodTriggers.map((t) => t.meaning).join("；")}</td>
                  <td className="py-1.5 pr-2 text-slate-300">{im.xiJiShift}</td>
                  <td className="py-1.5 pr-2 text-slate-400 leading-relaxed">{im.gejuActionDesc}</td>
                  <td className={`py-1.5 pr-2 font-mono ${im.level === "吉" ? "text-emerald-400" : im.level === "凶" ? "text-rose-400" : "text-slate-400"}`}>{im.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </CardContent>
      </Card>
      <Card size="sm" className="bg-[#0d0d1a]">
        <CardContent className="flex flex-col gap-2">
          <div className="text-[10px] text-slate-500 flex items-center gap-1">
            <CalendarClock className="w-3 h-3 text-amber-400" /> 大运 × 流年相互作用时间轴（点击菱形流年点查看相互作用详析）
          </div>
          <BaziDayunTimeline chart={chart} scoring={scoring} currentAge={currentAge} />
        </CardContent>
      </Card>

      {/* 事件时间轴：全周期大运+流年（goal 087acfa8：与主轴聚合器同口径，逐流年传所在大运干支）
          B3005：聚合器链改异步段（BaziEventTimelineSection），首开闭包出四系引擎+条文桶 */}
      <BaziEventTimelineSection chart={chart} sex={sex} />
    </div>
  );
}

// ============================================================================
// 主组件
// ============================================================================

// ── 六亲分析辅助函数 ──
const SHISHEN_COLOR: Record<string, string> = {
  "比肩": "#60a5fa", "劫财": "#38bdf8",
  "食神": "#4ade80", "伤官": "#34d399",
  "偏财": "#fbbf24", "正财": "#f59e0b",
  "七杀": "#f87171", "正官": "#fb923c",
  "偏印": "#c084fc", "正印": "#a78bfa",
};

interface LiuqinInfo {
  name: string;
  palace: string;
  palaceState: string;
  starState: string;
  reading: string;
  color: string;
}

function analyzeLiuqin(chart: BaziChart, scoring: BaziScoring): LiuqinInfo[] {
  const dayGan = chart.day.gan;
  const dayEl = chart.day.elementGan;
  const SHENG: Record<string, string> = { "金": "水", "水": "木", "木": "火", "火": "土", "土": "金" };
  const KE: Record<string, string> = { "金": "木", "木": "土", "土": "水", "水": "火", "火": "金" };
  const getStarPresence = (targetEl: string): string => {
    const allEls = [chart.year.elementGan, chart.month.elementGan, chart.hour.elementGan,
      chart.year.elementZhi, chart.month.elementZhi, chart.day.elementZhi, chart.hour.elementZhi];
    return allEls.includes(targetEl) ? "有根" : "无根";
  };

  // 印星（父母）五行 = 生我者
  const yinEl = Object.entries(SHENG).find(([_, v]) => v === dayEl)?.[0] || '';
  // 食伤（子女）五行 = 我生者
  const shishangEl = SHENG[dayEl] || '';
  // 财星（妻财）五行 = 我克者
  const caiEl = KE[dayEl] || '';
  // 官杀五行 = 克我者
  const guanEl = Object.entries(KE).find(([_, v]) => v === dayEl)?.[0] || '';

  const results: LiuqinInfo[] = [
    {
      name: "父母（印星）",
      palace: "年柱",
      palaceState: `${chart.year.gan}${chart.year.zhi}`,
      starState: getStarPresence(yinEl),
      reading: `印星属${yinEl}，${getStarPresence(yinEl) === '有根' ? '印星有根，得父母庇佑，长辈缘佳，学业有成' : '印星无根，与父母缘分较薄，需自立更生'}。年柱${chart.year.gan}${chart.year.zhi}代表祖上根基。`,
      color: SHISHEN_COLOR["正印"] || "#a78bfa",
    },
    {
      name: "兄弟（比劫）",
      palace: "月柱",
      palaceState: `${chart.month.gan}${chart.month.zhi}`,
      starState: getStarPresence(dayEl),
      reading: `比劫属${dayEl}，${getStarPresence(dayEl) === '有根' ? '比劫有根，兄弟朋友助力多，人脉广泛' : '比劫无根，兄弟缘薄，需独立打拼'}。月柱${chart.month.gan}${chart.month.zhi}代表父母宫位。`,
      color: SHISHEN_COLOR["比肩"] || "#60a5fa",
    },
    {
      name: "配偶（财星/官杀）",
      palace: "日支",
      palaceState: chart.day.zhi,
      starState: getStarPresence(caiEl),
      reading: `财星属${caiEl}，${getStarPresence(caiEl) === '有根' ? '财星有根，配偶能力强，婚姻美满' : '财星无根，婚姻缘分较晚或波折'}。日支${chart.day.zhi}为配偶宫，代表婚姻关系。`,
      color: SHISHEN_COLOR["正财"] || "#f59e0b",
    },
    {
      name: "子女（食伤）",
      palace: "时柱",
      palaceState: `${chart.hour.gan}${chart.hour.zhi}`,
      starState: getStarPresence(shishangEl),
      reading: `食伤属${shishangEl}，${getStarPresence(shishangEl) === '有根' ? '食伤有根，子女聪明有出息，晚年享福' : '食伤无根，子女缘较薄或来得较晚'}。时柱${chart.hour.gan}${chart.hour.zhi}代表子女宫。`,
      color: SHISHEN_COLOR["食神"] || "#4ade80",
    },
    {
      name: "官禄（官杀）",
      palace: "月令",
      palaceState: chart.month.zhi,
      starState: getStarPresence(guanEl),
      reading: `官杀属${guanEl}，${getStarPresence(guanEl) === '有根' ? '官杀有根，事业有成，仕途顺遂' : '官杀无根，事业发展需更多努力'}。月令${chart.month.zhi}为事业根基。`,
      color: SHISHEN_COLOR["正官"] || "#fb923c",
    },
    {
      name: "自身（日主）",
      palace: "日柱",
      palaceState: `${chart.day.gan}${chart.day.zhi}`,
      starState: scoring.wangshuaiLevel,
      reading: `日主${dayGan}（${dayEl}），${scoring.wangshuaiLevel}（旺衰分${scoring.wangshuaiScore.toFixed(0)}）。${scoring.wangshuaiLevel.includes('旺') ? '日主偏旺，宜泄宜克' : scoring.wangshuaiLevel.includes('弱') ? '日主偏弱，宜生宜扶' : '日主中和，五行平衡'}。`,
      color: elColor(dayEl),
    },
  ];

  return results;
}

/** 大运与某柱关系检测（六亲详析用） */
function dayunPillarRels(
  dayunGZ: string | undefined,
  chart: BaziChart,
): { label: string; color: string }[] {
  if (!dayunGZ || dayunGZ.length < 2) return [];
  const dyG = dayunGZ[0], dyZ = dayunGZ[1];
  const SHENG: Record<string, string> = { "金": "水", "水": "木", "木": "火", "火": "土", "土": "金" };
  const KE: Record<string, string> = { "金": "木", "木": "土", "土": "水", "水": "火", "火": "金" };
  const HE_GAN: Record<string, string> = { "甲": "己", "乙": "庚", "丙": "辛", "丁": "壬", "戊": "癸", "己": "甲", "庚": "乙", "辛": "丙", "壬": "丁", "癸": "戊" };
  const CHONG_ZHI: Record<string, string> = { "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥", "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳" };

  const rels: { label: string; color: string }[] = [];
  const pillars: { name: string; gan: string; zhi: string }[] = [
    { name: "年柱", gan: chart.year.gan, zhi: chart.year.zhi },
    { name: "月柱", gan: chart.month.gan, zhi: chart.month.zhi },
    { name: "日柱", gan: chart.day.gan, zhi: chart.day.zhi },
    { name: "时柱", gan: chart.hour.gan, zhi: chart.hour.zhi },
  ];

  for (const p of pillars) {
    const de = FIVE_ELEMENTS[dyG as keyof typeof FIVE_ELEMENTS] || "";
    const pe = FIVE_ELEMENTS[p.gan as keyof typeof FIVE_ELEMENTS] || "";
    if (HE_GAN[dyG] === p.gan) {
      rels.push({ label: `大运${dyG}合${p.name}${p.gan}`, color: "#51cf66" });
    }
    if (KE[de] === pe) {
      rels.push({ label: `大运${dyG}克${p.name}${p.gan}`, color: "#ff6b6b" });
    } else if (KE[pe] === de) {
      rels.push({ label: `${p.name}${p.gan}克大运${dyG}`, color: "#ff6b6b" });
    } else if (SHENG[de] === pe) {
      rels.push({ label: `大运${dyG}生${p.name}${p.gan}`, color: "#4a9eff" });
    } else if (SHENG[pe] === de) {
      rels.push({ label: `${p.name}${p.gan}生大运${dyG}`, color: "#4a9eff" });
    }
    if (CHONG_ZHI[dyZ] === p.zhi) {
      rels.push({ label: `大运${dyZ}冲${p.name}${p.zhi}`, color: "#ff4444" });
    }
  }
  return rels;
}

function LiuqinPanel({ chart, scoring }: { chart: BaziChart; scoring: BaziScoring }) {
  const [open, setOpen] = useState(false);
  const liuqin = useMemo(() => analyzeLiuqin(chart, scoring), [chart, scoring]);

  // 当前大运干支
  const currentDayunGZ = useMemo(() => {
    const now = new Date().getFullYear();
    const birthYear = chart.majorLucks?.[0]?.startYear
      ? chart.majorLucks[0].startYear - chart.majorLucks[0].age
      : now;
    const age = now - birthYear;
    const current = chart.majorLucks?.find(l => age >= l.age && age < l.age + 10);
    return current?.ganzhi;
  }, [chart]);

  const dayunRels = useMemo(() => dayunPillarRels(currentDayunGZ, chart), [currentDayunGZ, chart]);

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        backgroundColor: "rgba(255,255,255,0.02)",
        borderColor: open ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.06)",
      }}
    >
      <button
        className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors"
        onClick={() => setOpen(!open)}
      >
        <Users className="w-3.5 h-3.5 text-amber-400" />
        <h4 className="text-xs font-bold text-slate-300">六亲详析</h4>
        <span className="ml-auto text-slate-500 text-xs transition-transform" style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>▸</span>
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
            {liuqin.map((lq, i) => (
              <div key={i} className="rounded-lg border border-slate-800 bg-slate-900/30 p-2.5">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold" style={{ color: lq.color }}>{lq.name}</span>
                  <span className="text-[11px] text-slate-500 font-mono">{lq.palace}</span>
                  <span className="text-[11px] px-1 py-0.5 rounded bg-slate-900/50 border border-slate-800 text-slate-400">{lq.starState}</span>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">{lq.reading}</p>
              </div>
            ))}
          </div>

          {/* 大运与原柱关系 */}
          {dayunRels.length > 0 && (
            <div className="mt-2 pt-2 border-t border-[#1a1a3e]">
              <div className="text-[10px] text-slate-500 mb-1">大运 {currentDayunGZ} 与原柱关系：</div>
              <div className="flex flex-wrap gap-1">
                {dayunRels.map((r, i) => (
                  <span key={i} className="text-[11px] px-1.5 py-0.5 rounded border" style={{ color: r.color, borderColor: `${r.color}40`, backgroundColor: `${r.color}10` }}>
                    {r.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 五维用神（调候/格局/通关/病药/扶抑）+ 逐年演算
// ============================================================================

const YS_MATCH_STYLE: Record<"喜" | "忌" | "闲", { bg: string; border: string; text: string }> = {
  "喜": { bg: "rgba(34,197,94,0.15)", border: "rgba(34,197,94,0.4)", text: "#4ade80" },
  "忌": { bg: "rgba(239,68,68,0.15)", border: "rgba(239,68,68,0.4)", text: "#f87171" },
  "闲": { bg: "rgba(148,163,184,0.1)", border: "rgba(148,163,184,0.25)", text: "#94a3b8" },
};

function YsMatchTag({ m }: { m: "喜" | "忌" | "闲" }) {
  const s = YS_MATCH_STYLE[m];
  return (
    <span
      className="text-[11px] font-bold px-1.5 py-0.5 rounded"
      style={{ backgroundColor: s.bg, border: `1px solid ${s.border}`, color: s.text }}
    >
      {m}
    </span>
  );
}

function YongShenDimsSection({ chart, scoring }: { chart: BaziChart; scoring: BaziScoring }) {
  const [yearlyOpen, setYearlyOpen] = useState(false);
  const [expandedYear, setExpandedYear] = useState<number | null>(null);
  const [collapsedLucks, setCollapsedLucks] = useState<Record<number, boolean>>({});
  const dims = useMemo(() => analyzeYongShenDims(chart, scoring), [chart, scoring]);

  // 逐年演算：从第一运起始年份覆盖至最后一个大运结束，按大运分组
  // 性能：dims（五维用神基准）与年份无关，全部年份复用同一份，避免每年重复构建
  const yearlyGroups = useMemo(() => {
    const lucks = chart.majorLucks || [];
    if (lucks.length === 0) return [];
    const lastYear = lucks[lucks.length - 1].startYear + 9;
    const groups: { age: number; startYear: number; ganzhi: string; years: YongShenYearEvolution[] }[] = [];
    for (const l of lucks) {
      const years: YongShenYearEvolution[] = [];
      for (let y = l.startYear; y <= Math.min(lastYear, l.startYear + 9); y++) {
        const r = analyzeYongShenYearly(chart, scoring, y, dims);
        if (r) years.push(r);
      }
      if (years.length > 0) groups.push({ age: l.age, startYear: l.startYear, ganzhi: l.ganzhi, years });
    }
    return groups;
  }, [chart, scoring, dims]);
  const yearlyLastYear = yearlyGroups.length > 0
    ? yearlyGroups[yearlyGroups.length - 1].startYear + 9
    : CURRENT_YEAR;
  const toggleLuck = (age: number) => setCollapsedLucks((prev) => ({ ...prev, [age]: !prev[age] }));

  return (
    <div className="mt-2 pt-2 border-t border-[#1a1a3e]">
      {/* 标题 + 图例 + 开关 */}
      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
        <div className="text-[10px] font-bold text-sky-400">五维用神（调候/格局/通关/病药/扶抑）</div>
        <div className="flex items-center gap-1">
          {(Object.keys(YS_MATCH_STYLE) as ("喜" | "忌" | "闲")[]).map((k) => (
            <span
              key={k}
              className="text-[11px] px-1.5 py-0.5 rounded font-bold"
              style={{ backgroundColor: YS_MATCH_STYLE[k].bg, border: `1px solid ${YS_MATCH_STYLE[k].border}`, color: YS_MATCH_STYLE[k].text }}
            >
              大运/流年{k}
            </span>
          ))}
        </div>
        <button
          onClick={() => setYearlyOpen(!yearlyOpen)}
          className="ml-auto text-[10px] px-2 py-0.5 rounded border transition-colors cursor-pointer"
          style={{
            borderColor: yearlyOpen ? "rgba(56,189,248,0.4)" : "rgba(255,255,255,0.12)",
            color: yearlyOpen ? "#7dd3fc" : "#94a3b8",
            backgroundColor: yearlyOpen ? "rgba(56,189,248,0.08)" : "transparent",
          }}
        >
          {yearlyOpen ? "收起逐年演算" : "逐年演算 ▾"}
        </button>
      </div>

      {/* 四维分列 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {dims.map((d) => (
          <div
            key={d.key}
            className="rounded-lg border p-2.5"
            style={{ borderColor: "rgba(56,189,248,0.15)", backgroundColor: "rgba(56,189,248,0.03)" }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-[10px] font-bold text-sky-300">{d.name}</span>
              <span className="text-[11px] text-slate-500 font-mono">权重 {d.weight.toFixed(1)}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1 mb-1">
              <span className="text-[11px] text-slate-500">用</span>
              {d.yongShen.length ? d.yongShen.map((e) => (
                <span
                  key={e}
                  className="text-[11px] font-bold px-1.5 py-0.5 rounded"
                  style={{ backgroundColor: `${elColor(e)}1c`, border: `1px solid ${elColor(e)}4d`, color: elColor(e) }}
                >
                  {e}
                </span>
              )) : <span className="text-[11px] text-slate-600">无</span>}
              <span className="text-[11px] text-slate-500 ml-1">忌</span>
              {d.jiShen.length ? d.jiShen.map((e) => (
                <span
                  key={e}
                  className="text-[11px] font-bold px-1.5 py-0.5 rounded"
                  style={{ backgroundColor: `${elColor(e)}1c`, border: `1px solid ${elColor(e)}4d`, color: elColor(e), opacity: 0.65 }}
                >
                  {e}
                </span>
              )) : <span className="text-[11px] text-slate-600">无</span>}
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{d.desc}</p>
          </div>
        ))}
      </div>

      {/* 逐年演算（开关控制展开，按大运分组折叠） */}
      {yearlyOpen && (
        <div className="mt-2 rounded-lg border border-slate-800 bg-slate-950/40 overflow-hidden">
          <div className="text-[10px] font-bold text-slate-400 px-2.5 py-1.5 border-b border-slate-800">
            逐年演算（{yearlyGroups[0]?.startYear ?? CURRENT_YEAR}–{yearlyLastYear}，{yearlyGroups.length} 步大运 · 点击分组标题折叠）
          </div>
          {yearlyGroups.map((g) => {
            const collapsed = !!collapsedLucks[g.age];
            return (
              <div key={g.age} className="border-t border-slate-800/70 first:border-t-0">
                <button
                  onClick={() => toggleLuck(g.age)}
                  className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-left hover:bg-white/[0.02] cursor-pointer"
                >
                  <span className="text-[10px] font-bold text-amber-300/90">第{Math.floor(g.age / 10) + 1}步大运</span>
                  <span className="text-[10px] font-bold font-mono text-slate-300">{g.ganzhi}</span>
                  <span className="text-[11px] text-slate-500 font-mono">{g.startYear}–{g.startYear + 9}年（{g.age}–{g.age + 9}岁）</span>
                  <span className="text-[11px] text-slate-500">{g.years.length}年</span>
                  <span className="ml-auto text-slate-500 text-[11px] transition-transform" style={{ transform: collapsed ? "rotate(0deg)" : "rotate(90deg)" }}>▸</span>
                </button>
                {!collapsed && (
                  <div className="divide-y divide-slate-800/50">
                    {g.years.map((r) => (
                      <div key={r.year} className="px-2.5 py-1.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold font-mono text-slate-300">{r.year}年</span>
                          <span className="text-[11px] text-slate-500 font-mono">{r.liunianGanzhi}</span>
                          <span className="text-[11px] text-slate-500">第{r.age}岁</span>
                          <span className="text-[11px] text-slate-500 font-mono">运 {r.dayunGanzhi}</span>
                          {/* 十神传导：大运主导十神 → 流年十神 */}
                          <span
                            className="text-[11px] font-bold px-1.5 py-0.5 rounded font-mono"
                            style={{ backgroundColor: "rgba(168,85,247,0.1)", border: "1px solid rgba(168,85,247,0.3)", color: "#c084fc" }}
                            title={`大运主导${r.tenGod.dayunTenGod} → 流年${r.tenGod.liunianTenGod}（天干${r.tenGod.ganRel}、地支${r.tenGod.zhiRel}）`}
                          >
                            {r.tenGod.dayunTenGod}→{r.tenGod.liunianTenGod}
                          </span>
                          {/* 流年神煞 */}
                          {r.shenshaActive.length > 0 && (
                            <span
                              className="text-[11px] px-1.5 py-0.5 rounded font-mono"
                              style={{ backgroundColor: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", color: "#6ee7b7" }}
                              title={r.shenshaActive.join("、")}
                            >
                              ✦{r.shenshaActive.slice(0, 3).join("、")}{r.shenshaActive.length > 3 ? `+${r.shenshaActive.length - 3}` : ""}
                            </span>
                          )}
                          {/* B2733：岁运通关引动徽章 */}
                          {r.tongguanActivation && (
                            <span
                              className="text-[11px] font-bold px-1.5 py-0.5 rounded font-mono"
                              style={{ backgroundColor: "rgba(217,119,6,0.12)", border: "1px solid rgba(217,119,6,0.4)", color: "#fbbf24" }}
                              title={r.tongguanActivation.note}
                            >
                              通{r.tongguanActivation.tongguanElement}
                            </span>
                          )}
                          {r.dims.map((d) => (
                            <span key={d.key} title={`${d.name}：大运${d.dayunMatch} / 流年${d.liunianMatch}`}>
                              <YsMatchTag m={d.dayunMatch === "忌" || d.liunianMatch === "忌" ? "忌" : d.dayunMatch === "喜" || d.liunianMatch === "喜" ? "喜" : "闲"} />
                            </span>
                          ))}
                          <span
                            className="text-[11px] font-bold ml-auto"
                            style={{ color: r.overall === "吉" ? "#4ade80" : r.overall === "凶" ? "#f87171" : "#94a3b8" }}
                          >
                            总 {r.overall}
                          </span>
                          <button
                            onClick={() => setExpandedYear(expandedYear === r.year ? null : r.year)}
                            className="text-[11px] text-slate-500 hover:text-amber-400 cursor-pointer"
                          >
                            {expandedYear === r.year ? "收起" : "详情"}
                          </button>
                        </div>
                        {expandedYear === r.year && (
                          <div className="mt-1.5 text-[11px] leading-relaxed text-slate-400 border-t border-slate-800/60 pt-1.5">
                            <div className="mb-1 font-bold" style={{ color: r.overall === "吉" ? "#4ade80" : r.overall === "凶" ? "#f87171" : "#94a3b8" }}>
                              {r.overallDesc}
                            </div>
                            {/* 十神传导 + 神煞详述 */}
                            <div className="mb-1">
                              <div className="font-bold text-purple-300">十神传导</div>
                              <div className="pl-2 text-slate-500">
                                大运{r.tenGod.dayunTenGod}（{r.tenGod.dayunHalf === "shang" ? "上运天干主政" : "下运地支主政"}）→ 流年{r.tenGod.liunianTenGod}，天干{r.tenGod.ganRel}、地支{r.tenGod.zhiRel}引动
                              </div>
                              {r.shenshaActive.length > 0 && (
                                <div className="pl-2 text-slate-500">流年神煞激活：{r.shenshaActive.join("、")}</div>
                              )}
                            </div>
                            {/* B2733：岁运通关引动详述（滴天髓·通关章任氏曰） */}
                            {r.tongguanActivation && (
                              <div className="mb-1">
                                <div className="font-bold text-amber-400">通关引动</div>
                                <div className="pl-2 text-slate-500">{r.tongguanActivation.note}</div>
                              </div>
                            )}
                            {r.dims.map((d) => (
                              <div key={d.key} className="mb-1">
                                <div className="font-bold text-sky-300">{d.name}：大运{d.dayunMatch} · 流年{d.liunianMatch}</div>
                                {d.chain.map((c, i) => (
                                  <div key={i} className="pl-2 text-slate-500">{c}</div>
                                ))}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 格局分析折叠段
// ============================================================================

const GEJU_CITATIONS: Record<string, string> = {
  "正财格": "《子平真诠》云：正财格以财星为用，财喜旺相，不宜刑冲。财旺生官，富贵双全。",
  "偏财格": "《子平真诠》云：偏财格以偏财为用，偏财乃众人之财，最忌比劫争夺。",
  "正官格": "《子平真诠》云：正官格以官星为用，官星纯一不杂，方为贵命。",
  "七杀格": "《子平真诠》云：七杀格以杀为用，有制为权，无制为杀。",
  "正印格": "《子平真诠》云：正印格以印为用，印乃生我之神，主人聪明慈慧。",
  "偏印格": "《子平真诠》云：偏印格以偏印为用，偏印又称枭神，逢食为忌。",
  "食神格": "《子平真诠》云：食神格以食神为用，食神乃我生之子，主有福寿。",
  "伤官格": "《子平真诠》云：伤官格以伤官为用，伤官最忌见官，须有财化或印制。",
};

function GejuAnalysisSection({ chart, scoring }: { chart: BaziChart; scoring: BaziScoring }) {
  const [open, setOpen] = useState(true);

  const gejuName = scoring.geJuName || "未定";
  const gejuScore = scoring.geJuScore;
  const citation = GEJU_CITATIONS[gejuName] || "《子平真诠》云：格局之妙，在于用神得地，喜忌有情。";

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        backgroundColor: "rgba(255,255,255,0.02)",
        borderColor: open ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.06)",
      }}
    >
      <button
        className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors"
        onClick={() => setOpen(!open)}
      >
        <Crown className="w-3.5 h-3.5 text-amber-400" />
        <h4 className="text-xs font-bold text-slate-300">格局分析</h4>
        <span className="ml-auto text-slate-500 text-xs transition-transform" style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>▸</span>
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e]">
          {/* 格局类型 + 旺衰评级 */}
          <div className="grid grid-cols-2 gap-3 mt-2">
            <div className="rounded-lg border p-2.5" style={{ borderColor: "rgba(255,215,0,0.15)", backgroundColor: "rgba(255,215,0,0.04)" }}>
              <div className="text-[10px] text-slate-500 mb-1">格局类型</div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-amber-400 font-sans">{gejuName}</span>
                <span className="text-[10px] text-slate-500 font-mono">分值 {gejuScore}</span>
              </div>
            </div>
            <div className="rounded-lg border p-2.5" style={{ borderColor: "rgba(74,158,255,0.15)", backgroundColor: "rgba(74,158,255,0.04)" }}>
              <div className="text-[10px] text-slate-500 mb-1">日主强弱</div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold" style={{ color: scoring.wangshuaiLevel.includes("旺") ? "#ff6b6b" : scoring.wangshuaiLevel.includes("弱") ? "#4a9eff" : "#51cf66" }}>
                  {scoring.wangshuaiLevel}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">旺衰分 {scoring.wangshuaiScore.toFixed(0)}</span>
              </div>
            </div>
          </div>

          {/* 日主 / 月令 */}
          <div className="flex gap-4 mt-2 text-[10px] text-slate-400">
            <span>日主：<span className="font-bold" style={{ color: elColor(chart.day.elementGan) }}>{chart.day.gan}（{chart.day.elementGan}）</span></span>
            <span>月令：<span className="font-bold" style={{ color: elColor(chart.month.elementZhi) }}>{chart.month.zhi}（{chart.month.elementZhi}）</span></span>
          </div>

          {/* 用神 / 喜神 / 忌神 */}
          <div className="mt-2 pt-2 border-t border-[#1a1a3e]">
            <div className="text-[10px] text-slate-500 mb-1">用神 · 喜神 · 忌神</div>
            <div className="flex flex-wrap gap-1.5">
              {scoring.xiElements.map((e) => (
                <span key={`xi-${e}`} className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950/30 border border-emerald-800/40 text-emerald-400">
                  用/喜 {e}
                </span>
              ))}
              {scoring.jiElements.map((e) => (
                <span key={`ji-${e}`} className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-950/30 border border-red-900/40 text-red-400">
                  忌 {e}
                </span>
              ))}
              {/* B5636：极端局（喜=五行俱全）时忌为空 —— 明说"无"，不硬凑一个五行 */}
              {scoring.jiElements.length === 0 && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900/40 border border-slate-700/50 text-slate-400">
                  忌 无（五行皆喜，极端格局）
                </span>
              )}
            </div>
          </div>

          {/* 四维用神分列 + 逐年演算 + 图例 + 开关 */}
          <YongShenDimsSection chart={chart} scoring={scoring} />

          {/* 十神分布 */}
          {scoring.tenGodScores && Object.keys(scoring.tenGodScores).length > 0 && (
            <div className="mt-2 pt-2 border-t border-[#1a1a3e]">
              <div className="text-[10px] text-slate-500 mb-1">十神分布</div>
              <div className="flex flex-wrap gap-1">
                {Object.entries(scoring.tenGodScores).map(([god, val]) => (
                  <span key={god} className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-900/50 border border-slate-800" style={{ color: SHISHEN_COLOR[god] || "#94a3b8" }}>
                    {god} {val}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 古籍引用 */}
          <div className="mt-2 pt-2 border-t border-[#1a1a3e]">
            <div className="text-[10px] text-amber-500/60 italic leading-relaxed">《{citation}》</div>
          </div>

          {/* 四段分析链 */}
          <div className="mt-2 pt-2 border-t border-[#1a1a3e]">
            <div className="text-[10px] font-bold text-sky-400 mb-1">四段分析链</div>
            <div className="p-2 bg-[#12122a] rounded border border-amber-900/20">
              <div className="text-[10px] text-slate-400 leading-relaxed">
                <div className="mb-0.5">① 格局判定：<span className="text-amber-300 font-bold">{gejuName}</span>（分值 {gejuScore}）</div>
                <div className="mb-0.5">② 喜忌确定：喜 <span className="text-emerald-400">{scoring.xiElements.join('、')}</span> | 忌 <span className="text-red-400">{scoring.jiElements.join('、')}</span></div>
                <div className="mb-0.5">③ 大运趋势：{scoring.dayunScores?.length || 0}步大运已批，均分 {scoring.dayunScores && scoring.dayunScores.length > 0 ? (scoring.dayunScores.reduce((a, d) => a + d.score, 0) / scoring.dayunScores.length).toFixed(0) : '—'}</div>
                <div>④ 流年应期：结合神煞、十神、旺衰综合判断，逐年吉凶已在上文流年预测中详列</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 结构判定折叠段（夹拱照全 / 朝拱辅夹 / 顺逆旺衰 / 失时得令 / 强弱旺衰败）
// ============================================================================

function StructureJudgmentSection({ chart, scoring }: { chart: BaziChart; scoring: BaziScoring }) {
  const [open, setOpen] = useState(true);

  // 结构判定四项结果先存局部变量，避免 JSX 内重复调用引擎函数
  const shiShiDeLing = detectShiShiDeLing(chart);
  const qiangRuoBai = detectQiangRuoWangShuaiBai(chart);
  const gongJiaPairs = detectChaoGongFuJia(chart).pairs;
  const shunNi = detectShunNiWangShuai(chart, scoring);

  const gongJiaText = gongJiaPairs.length > 0
    ? gongJiaPairs.map((p) => p.a + p.b + "拱" + p.midZhi).join("、")
    : "无";

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        backgroundColor: "rgba(255,255,255,0.02)",
        borderColor: open ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.06)",
      }}
    >
      <button
        className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors"
        onClick={() => setOpen(!open)}
      >
        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
        <h4 className="text-xs font-bold text-slate-300">结构判定</h4>
        <span className="text-slate-500 text-xs transition-transform ml-auto" style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>▸</span>
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e]">
          <div className="text-[10px] text-slate-500 mb-1">夹拱照全 / 朝拱辅夹 / 顺逆旺衰 / 失时得令 / 强弱旺衰败</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* 失时得令 */}
            <div className="rounded-lg border p-2.5" style={{ borderColor: "rgba(255,215,0,0.15)", backgroundColor: "rgba(255,215,0,0.04)" }}>
              <div className="text-[10px] text-slate-500 mb-1">失时得令</div>
              <div className="text-[10px] text-slate-300 leading-relaxed">{shiShiDeLing.note}</div>
            </div>
            {/* 强弱旺衰败 */}
            <div className="rounded-lg border p-2.5" style={{ borderColor: "rgba(74,158,255,0.15)", backgroundColor: "rgba(74,158,255,0.04)" }}>
              <div className="text-[10px] text-slate-500 mb-1">强弱旺衰败</div>
              <div className="text-[10px] text-slate-300 leading-relaxed">{qiangRuoBai.note}</div>
            </div>
            {/* 拱夹照全 */}
            <div className="rounded-lg border p-2.5" style={{ borderColor: "rgba(255,255,255,0.08)", backgroundColor: "rgba(255,255,255,0.02)" }}>
              <div className="text-[10px] text-slate-500 mb-1">拱夹照全</div>
              <div className="text-[10px] text-slate-300 leading-relaxed">{gongJiaText}</div>
            </div>
            {/* 顺逆旺衰 */}
            <div className="rounded-lg border p-2.5" style={{ borderColor: "rgba(255,255,255,0.08)", backgroundColor: "rgba(255,255,255,0.02)" }}>
              <div className="text-[10px] text-slate-500 mb-1">顺逆旺衰</div>
              <div className="text-[10px] text-slate-300 leading-relaxed">{shunNi.mode}：{shunNi.direction}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 神煞总览折叠段
// ============================================================================

const SHENSHA_INFO: Record<string, { meaning: string; citation: string; auspicious: boolean }> = {
  "天乙贵人": { meaning: "至尊吉神，逢凶化吉，主聪明智慧", citation: "《三命通会》：天乙贵人，主人聪明智慧，近贵之命。", auspicious: true },
  "天德": { meaning: "天降之德，逢凶化吉", citation: "《三命通会》：天德贵人，一生清贵，凶灾不侵。", auspicious: true },
  "月德": { meaning: "月令之德，慈悲祥善", citation: "《三命通会》：月德贵人，主人心慈好善。", auspicious: true },
  "禄神": { meaning: "主食禄，衣禄丰足", citation: "《三命通会》：禄神主食禄，福寿绵长。", auspicious: true },
  "将星": { meaning: "主权威，有领导力", citation: "《三命通会》：将星主人有威权，掌权之命。", auspicious: true },
  "文昌": { meaning: "主聪明好学，文采出众", citation: "《三命通会》：文昌主人聪明好学，文章冠世。", auspicious: true },
  "驿马": { meaning: "主奔波走动，外出求财", citation: "《三命通会》：驿马主人奔波劳碌，异地求财。", auspicious: false },
  "桃花": { meaning: "主人缘佳，异性缘强", citation: "《三命通会》：桃花主人风流多情，异性缘佳。", auspicious: false },
  "羊刃": { meaning: "主刚强果断，易有刑伤", citation: "《三命通会》：羊刃主刚强好斗，易有血光之灾。", auspicious: false },
  "空亡": { meaning: "主虚无失落，难以聚财", citation: "《三命通会》：空亡主空虚不实，财来财去。", auspicious: false },
  "华盖": { meaning: "主聪明孤高，爱好玄学", citation: "《三命通会》：华盖主人聪明孤僻，好神仙玄学。", auspicious: false },
};

function ShenshaOverviewSection({ chart }: { chart: BaziChart }) {
  const [open, setOpen] = useState(false);

  // 301 库原局四柱神煞（dim === 'natal'）
  const natalShensha = useMemo(
    () =>
      calcShensha({
        yearGan: chart.year.gan, yearZhi: chart.year.zhi,
        monthGan: chart.month.gan, monthZhi: chart.month.zhi,
        dayGan: chart.day.gan, dayZhi: chart.day.zhi,
        hourGan: chart.hour.gan, hourZhi: chart.hour.zhi,
      }).filter((r) => r.dim === "natal"),
    [chart],
  );

  /** B5636：逐柱命中数（四柱各计一次；与"去重颗数"并列展示，避免两个口径各说各话） */
  const perPillarCount = useMemo(() => ['year', 'month', 'day', 'hour']
    .reduce((n, k) => n + ((chart as unknown as Record<string, { shensha?: unknown[] }>)[k]?.shensha?.length ?? 0), 0), [chart]);

  // B1020：婚恋组合提示（display-only，开发者组合判定，不参与计分）
  const marriageCombos = useMemo(() => detectMarriageCombosFromChart(chart), [chart]);

  // 按吉凶类别分组展示（吉/凶/婚恋/子息/中性）
  const groups = useMemo(() => {
    const CATEGORY_ORDER = ["ji", "xiong", "marriage", "children", "neutral"] as const;
    const CATEGORY_LABEL: Record<string, string> = {
      ji: "吉神", xiong: "凶煞", marriage: "婚恋", children: "子息", neutral: "中性",
    };
    const map = new Map<string, ShenshaResult[]>();
    for (const r of natalShensha) {
      const arr = map.get(r.category) ?? [];
      arr.push(r);
      map.set(r.category, arr);
    }
    return CATEGORY_ORDER
      .filter((cat) => (map.get(cat)?.length ?? 0) > 0)
      .map((cat) => ({ cat, label: CATEGORY_LABEL[cat], items: map.get(cat) ?? [] }));
  }, [natalShensha]);

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        backgroundColor: "rgba(255,255,255,0.02)",
        borderColor: open ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.06)",
      }}
    >
      <button
        className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors"
        onClick={() => setOpen(!open)}
      >
        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
        <h4 className="text-xs font-bold text-slate-300">神煞总览</h4>
        {/* B5636 —— 口径写明：**去重 66 / 逐柱命中 103**（用户实测两个"颗"数，差在去重与逐柱） */}
        <span className="text-[11px] text-slate-500 ml-1" title="去重=同一神煞在四柱只算一次；逐柱=每柱各计一次（18+23+30+32）">
          {natalShensha.length}颗（去重 · 逐柱 {perPillarCount} 次）
        </span>
        <span className="ml-auto text-slate-500 text-xs transition-transform" style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>▸</span>
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e]">
          <div className="flex flex-col gap-2 mt-2">
            {marriageCombos.length > 0 && (
              <div className="mt-1 pt-2 border-t border-[#1a1a3e]">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-amber-900/30 text-amber-400">
                    婚恋组合提示
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {marriageCombos.length} 条 · 开发者组合判定（非古籍起例，仅供参考）
                  </span>
                </div>
                <ul className="flex flex-col gap-1 pl-1">
                  {marriageCombos.map((c) => (
                    <li key={c.id} className="text-[10px] text-slate-400">
                      <span className="text-slate-300 font-bold">{c.name}</span>
                      <span className="text-slate-600 ml-1">[{c.components.join(" + ")}]</span>
                      <span className="ml-1">{c.note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {groups.map((g) => (
              <div key={g.cat}>
                <div className="flex items-center gap-1.5 mb-1">
                  <span
                    className="text-[10px] px-1.5 py-0.5 rounded font-bold"
                    style={{ backgroundColor: `${SHENSHA_CATEGORY_COLORS[g.cat] ?? "#94a3b8"}1c`, color: SHENSHA_CATEGORY_COLORS[g.cat] ?? "#94a3b8" }}
                  >
                    {g.label}
                  </span>
                  <span className="text-[11px] text-slate-500">{g.items.length}颗</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  {g.items.map((r) => {
                    const info = SHENSHA_INFO[r.name];
                    return (
                      <div key={r.id} className="rounded-lg border border-slate-800 bg-slate-900/30 p-2">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <ShenshaBadge s={r} />
                          {r.trigger && r.trigger.length > 0 && (
                            <span className="text-[11px] text-slate-500">{r.trigger.join("、")}</span>
                          )}
                          <span className="text-[11px] font-mono text-slate-600">评分{r.score}</span>
                          {info && (
                            <span className={`text-[11px] px-1 py-0.5 rounded ${info.auspicious ? "text-emerald-400 bg-emerald-950/30" : "text-amber-400 bg-amber-950/30"}`}>
                              {info.auspicious ? "吉" : "凶"}
                            </span>
                          )}
                        </div>
                        {info && (
                          <div className="text-[10px] text-slate-400 leading-relaxed">{info.meaning}</div>
                        )}
                        {info && (
                          <div className="text-[11px] text-amber-500/50 italic mt-0.5">{info.citation}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {natalShensha.length === 0 && (
              <div className="text-[10px] text-slate-500 italic">暂无神煞数据</div>
            )}
          </div>
          <div className="text-[11px] text-slate-500 italic mt-2 pt-2 border-t border-[#1a1a3e]">《三命通会》：神煞之论，辅佐格局，不可为本。吉煚临身，逢凶化吉；凶煚附体，须防其为患。</div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// FertilitySection（B937 显示补建：生育评估模型）
// processor.ts:377 写入 AstroChart.fertility（evaluateChildrenFertility），
// processor_natal.ts:593 写入本命基线 —— 此前**零组件消费**，而主标签页名为
// 「八字与生育模型」却无任何生育内容。本区段完整展示：受孕信号/妊娠稳定度/
// 流产风险信号（含本命基线与现实校准）+ 最佳窗口 + 证据链 + 临床建议与免责。
// ============================================================================
function FertilitySection({ fertility }: { fertility?: FertilityEvaluationResult }) {
  const [open, setOpen] = useState(false);
  if (!fertility) return null;

  const band = (v: number, invert = false) => {
    const hi = invert ? v < 30 : v >= 60;
    const mid = invert ? v < 55 : v >= 40;
    return hi ? 'text-emerald-400' : mid ? 'text-yellow-400' : 'text-rose-400';
  };
  const delta = (cur?: number, base?: number) => {
    if (cur === undefined || base === undefined || cur === base) return null;
    const d = cur - base;
    return <span className={`text-[11px] ml-1 ${d > 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
      {d > 0 ? '+' : ''}{d.toFixed(0)}（本命 {base}）
    </span>;
  };

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        backgroundColor: "rgba(255,255,255,0.02)",
        borderColor: open ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.06)",
      }}
    >
      <button
        className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors"
        onClick={() => setOpen(!open)}
      >
        <Sparkles className="w-3.5 h-3.5 text-pink-400" />
        <h4 className="text-xs font-bold text-slate-300">生育象意（术数）</h4>
        <span className="text-[11px] text-slate-500 ml-1">
          象意：受孕 {fertility.conceptionSignal} · 稳定 {fertility.pregnancyStability} · 风险 {fertility.miscarriageRiskSignal}
        </span>
        <span className="ml-auto text-slate-500 text-xs transition-transform" style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>▸</span>
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e] flex flex-col gap-2 mt-2">
          <div className="text-[11px] text-amber-400/90 leading-relaxed" data-testid="fertility-not-medical">
            以下为**术数象意指数**（0–100，用于命理表达），<b>不是受孕率/妊娠率/流产率</b>，也不构成任何医学建议。
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="p-1.5 rounded bg-slate-950/40 border border-slate-800/40">
              <div className="text-[11px] text-slate-500">受孕象意</div>
              <div className={`text-sm font-bold font-mono ${band(fertility.conceptionSignal)}`}>
                {fertility.conceptionSignal}{delta(fertility.conceptionSignal, fertility.natalConceptionSignal)}
              </div>
            </div>
            <div className="p-1.5 rounded bg-slate-950/40 border border-slate-800/40">
              <div className="text-[11px] text-slate-500">妊娠象意稳定</div>
              <div className={`text-sm font-bold font-mono ${band(fertility.pregnancyStability)}`}>
                {fertility.pregnancyStability}{delta(fertility.pregnancyStability, fertility.natalPregnancyStability)}
              </div>
            </div>
            <div className="p-1.5 rounded bg-slate-950/40 border border-slate-800/40">
              <div className="text-[11px] text-slate-500">子息风险象意</div>
              <div className={`text-sm font-bold font-mono ${band(fertility.miscarriageRiskSignal, true)}`}>
                {fertility.miscarriageRiskSignal}{delta(fertility.miscarriageRiskSignal, fertility.natalMiscarriageRiskSignal)}
              </div>
            </div>
          </div>

          {fertility.realityCalibration && (
            <div className="p-1.5 rounded bg-slate-950/40 border border-slate-800/40 text-[11px]">
              <div className="text-slate-300 font-bold">现实校准（已录入流产史 {fertility.realityCalibration.historyLossCount} 次）</div>
              <div className="text-slate-500 mt-0.5">
                风险 {fertility.realityCalibration.riskDelta >= 0 ? '+' : ''}{fertility.realityCalibration.riskDelta}
                ｜稳定 {fertility.realityCalibration.stabilityDelta >= 0 ? '+' : ''}{fertility.realityCalibration.stabilityDelta}
                ｜受孕 {fertility.realityCalibration.conceptionDelta >= 0 ? '+' : ''}{fertility.realityCalibration.conceptionDelta}
              </div>
            </div>
          )}

          {fertility.bestWindows.length > 0 && (
            <div className="p-1.5 rounded bg-emerald-950/10 border border-emerald-900/20">
              <div className="text-[11px] text-emerald-400 font-bold">最佳窗口（{fertility.bestWindows.length}）</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{fertility.bestWindows.join('；')}</div>
            </div>
          )}

          {fertility.evidenceChain.length > 0 && (
            <div className="p-1.5 rounded bg-slate-950/40 border border-slate-800/40">
              <div className="text-[11px] text-slate-300 font-bold">证据链</div>
              <div className="text-[11px] text-slate-500 mt-0.5 flex flex-col gap-0.5">
                {fertility.evidenceChain.map((e, i) => <span key={`fe${i}`}>· {e}</span>)}
              </div>
            </div>
          )}

          {fertility.clinicalAdvice && (
            <div className="p-1.5 rounded bg-rose-950/20 border border-rose-900/30">
              <div className="text-[11px] text-rose-400 font-bold">⚠ 术数提示与免责（非医学建议）</div>
              <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">{fertility.clinicalAdvice}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// ChartFoundationSection（B936 显示补建：排盘基础与校正）
// 用户指令③「凡参与计算/新增的都要显示」——本区段收拢 6 个此前**算了不显示**字段：
//   trueSolarTimeWarning（真太阳时极端经度警告）/ dst（夏令时校正）/
//   comparative（北京时间柱 ⇔ 真太阳时柱双源对比·交界敏感度）/ luckStartDetails（起运详情）/
//   qiongtong（穷通宝鉴调候用神）/ advancedHehua（暗合·遥合·争合）
// ============================================================================
function ChartFoundationSection({ chart }: { chart: BaziChart }) {
  const [open, setOpen] = useState(false);

  const hehua = chart.advancedHehua ?? [];
  const sgs = chart.shaGuanSui;
  const hasAny = !!chart.trueSolarTimeWarning
    || !!chart.dst
    || !!chart.comparative
    || !!chart.luckStartDetails
    || !!chart.qiongtong
    || !!sgs
    || hehua.length > 0;
  if (!hasAny) return null;

  const qt = chart.qiongtong;
  const band = 'text-[11px] flex flex-col gap-0.5';

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        backgroundColor: "rgba(255,255,255,0.02)",
        borderColor: open ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.06)",
      }}
    >
      <button
        className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors"
        onClick={() => setOpen(!open)}
      >
        <CalendarClock className="w-3.5 h-3.5 text-amber-400" />
        <h4 className="text-xs font-bold text-slate-300">排盘基础与校正</h4>
        {chart.trueSolarTimeWarning && (
          <span className="text-[11px] px-1 rounded bg-rose-950/50 text-rose-400 border border-rose-900/40">真太阳时警告</span>
        )}
        {qt && (
          <span className="text-[11px] px-1 rounded bg-amber-950/40 text-amber-400 border border-amber-900/40">穷通宝鉴</span>
        )}
        <span className="ml-auto text-slate-500 text-xs transition-transform" style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>▸</span>
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e] flex flex-col gap-2 mt-2">
          {/* 小儿关煞（B936/B1449 显示补建：shaGuanSui 算了不显示修复） */}
          {sgs && (
            <div className="p-1.5 rounded bg-amber-950/20 border border-amber-900/30">
              <div className="text-[11px] text-amber-400 font-bold">小儿关煞（时干关岁）{sgs.hit ? `｜${sgs.shishen}·${sgs.element}` : '｜未中'}</div>
              {sgs.hit && (
                <div className={`${band} mt-0.5`}>
                  <span className="text-slate-400">关岁：{sgs.guanSui.join('、')} 岁</span>
                </div>
              )}
              <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">{sgs.note}</p>
            </div>
          )}

          {/* 真太阳时极端经度警告 */}
          {chart.trueSolarTimeWarning && (
            <div className="p-1.5 rounded bg-rose-950/20 border border-rose-900/30">
              <div className="text-[11px] text-rose-400 font-bold">⚠ 真太阳时警告</div>
              <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">{chart.trueSolarTimeWarning}</p>
            </div>
          )}

          {/* 夏令时校正 */}
          {chart.dst && (
            <div className="p-1.5 rounded bg-slate-950/40 border border-slate-800/40">
              <div className="text-[11px] text-slate-300 font-bold">
                夏令时（{chart.dst.isDST ? "已校正" : "不适用"}）
              </div>
              {chart.dst.isDST && (
                <div className={`${band} mt-0.5`}>
                  <span className="text-slate-500">钟表时 {chart.dst.originalHour} → 太阳时 {chart.dst.adjustedHour}</span>
                </div>
              )}
              {chart.dst.dstNote && <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">{chart.dst.dstNote}</p>}
            </div>
          )}

          {/* 时柱双源对比（北京时间 vs 真太阳时） */}
          {chart.comparative && (
            <div className="p-1.5 rounded bg-slate-950/40 border border-slate-800/40">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-300 font-bold">时柱双源对比</span>
                {chart.comparative.isCrossover ? (
                  <span className="text-[11px] text-rose-400">⚠ 落时辰交界（置信 {(chart.comparative.confidence * 100).toFixed(0)}%）</span>
                ) : (
                  <span className="text-[11px] text-emerald-400">稳固（置信 {(chart.comparative.confidence * 100).toFixed(0)}%）</span>
                )}
              </div>
              <div className={`${band} mt-0.5`}>
                <span className="text-slate-500">北京时间柱 <span className="text-slate-300 font-mono">{chart.comparative.beijingHourPillar}</span> ｜ 真太阳时柱 <span className="text-amber-300 font-mono">{chart.comparative.solarHourPillar}</span></span>
                {chart.comparative.analysis && <span className="text-slate-500 leading-relaxed">{chart.comparative.analysis}</span>}
              </div>
            </div>
          )}

          {/* 起运详情 */}
          {chart.luckStartDetails && (
            <div className="p-1.5 rounded bg-slate-950/40 border border-slate-800/40">
              <div className="text-[11px] text-slate-300 font-bold">起运详情</div>
              <div className={`${band} mt-0.5`}>
                <span className="text-slate-500">交运法：{formatLuckStartMethod(chart.luckStartDetails.luckStartMethod)}</span>
                <span className="text-slate-500">
                  前节气 {chart.luckStartDetails.previousJieQi} → 后节气 {chart.luckStartDetails.nextJieQi}
                  （差 {chart.luckStartDetails.diffHours.toFixed(2)}h，{chart.luckStartDetails.luckStartAge} 岁起运）
                </span>
                {/* B994：交运日期（月精度）——消解「整数年龄轴」与「真实交运时刻年」的 ≤1 年观感差异 */}
                {chart.luckStartDetails.luckStartDate && (
                  <span className="text-slate-400">
                    交运日期：{chart.luckStartDetails.luckStartDate}（月精度，按 365.2425 天/年推算）
                  </span>
                )}
              </div>
            </div>
          )}

          {/* 穷通宝鉴调候用神 */}
          {qt && (
            <div className="p-1.5 rounded bg-amber-950/10 border border-amber-900/20">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-amber-400 font-bold">📜 穷通宝鉴调候用神</span>
                <span className="text-[11px] text-slate-300 font-mono">
                  {qt.dayStem}{qt.month}：{qt.primaryYongShen}
                  {qt.secondaryYongShen ? ` · ${qt.secondaryYongShen}` : ''}
                  {qt.tertiaryYongShen ? ` · ${qt.tertiaryYongShen}` : ''}
                </span>
              </div>
              {qt.description && <p className="text-[11px] text-slate-500 italic leading-relaxed mt-0.5">{qt.description}</p>}
              {qt.analysis && <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">{qt.analysis}</p>}
              {qt.source && <p className="text-[11px] text-slate-600 mt-0.5">出处：{qt.source}</p>}
            </div>
          )}

          {/* B2519/B2521：十神宫位断语（透干×宫位 40 组合库） */}
          {chart.shishenPalaceReadings ? (
            <div className="p-1.5 rounded bg-amber-950/10 border border-amber-900/20">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] text-amber-400 font-bold">📜 十神宫位断语</span>
                <span className="text-[11px] text-slate-600">
                  {chart.shishenPalaceReadings.length} 条 · 透干×宫位
                </span>
              </div>
              <div className="mt-0.5 space-y-0.5">
                {chart.shishenPalaceReadings.map((sp, i) => (
                  <div key={`ssp${i}`} className="text-[11px] leading-relaxed">
                    <span className="text-sky-300 font-mono">{sp.palace}·{sp.shishen}</span>
                    <span className="text-slate-400">：{sp.description}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* 暗合/遥合/争合 */}
          {hehua.length > 0 && (
            <div className="p-1.5 rounded bg-slate-950/40 border border-slate-800/40">
              <div className="text-[11px] text-slate-300 font-bold">暗合 · 遥合 · 争合（{hehua.length}）</div>
              <div className={`${band} mt-0.5`}>
                {hehua.map((h, i) => (
                  <span key={`hh${i}`} className="text-slate-500">
                    <span className="text-slate-300">{h.type}</span>
                    {' '}{h.elements.join('·')}
                    <span className={h.success ? 'text-emerald-400' : 'text-slate-600'}>{h.success ? ' 成化' : ' 不成化'}</span>
                    {h.description && <span className="text-slate-600">：{h.description}</span>}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// DayunOverviewSection
// ============================================================================

function DayunOverviewSection({ chart, scoring }: { chart: BaziChart; scoring: BaziScoring }) {
  const [open, setOpen] = useState(false);
  const dayuns = scoring.dayunScores || [];
  if (dayuns.length === 0) return null;
  const avgScore = dayuns.length > 0 ? (dayuns.reduce((a, d) => a + d.score, 0) / dayuns.length).toFixed(0) : '—';
  const bestDayun = dayuns.reduce((best, d) => d.score > best.score ? d : best, dayuns[0]);
  const worstDayun = dayuns.reduce((worst, d) => d.score < worst.score ? d : worst, dayuns[0]);

  return (
    <div className="rounded-xl border overflow-hidden" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: open ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.06)" }}>
      <button className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors" onClick={() => setOpen(!open)}>
        <CalendarClock className="w-3.5 h-3.5 text-amber-400" />
        <h4 className="text-xs font-bold text-slate-300">大运总览</h4>
        <span className="text-[11px] text-slate-500 ml-1">均分{avgScore}</span>
        <span className="ml-auto text-slate-500 text-xs transition-transform" style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>▸</span>
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e]">
          <div className="mt-2 flex items-end gap-1 h-20">
            {dayuns.map((dy, i) => {
              const h = Math.max(8, Math.min(80, dy.score * 0.8));
              const color = dy.score >= 70 ? "#4ade80" : dy.score >= 40 ? "#fbbf24" : "#f87171";
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                  <span className="text-[11px] font-mono" style={{ color }}>{dy.score}</span>
                  <div className="w-full rounded-t" style={{ height: String(h) + "px", backgroundColor: color, opacity: 0.8 }} />
                  <span className="text-[11px] text-slate-500 font-mono">{dy.ganZhi}</span>
                  <span className="text-[11px] text-slate-600">{dy.startAge}-{dy.endAge}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-emerald-800/30 bg-emerald-950/10 p-2">
              <div className="text-[11px] text-emerald-400 font-bold">最佳大运</div>
              <div className="text-[10px] text-slate-300 mt-0.5">{bestDayun.ganZhi}（{bestDayun.startAge}-{bestDayun.endAge}岁）{bestDayun.score}分</div>
            </div>
            <div className="rounded-lg border border-rose-800/30 bg-rose-950/10 p-2">
              <div className="text-[11px] text-rose-400 font-bold">最差大运</div>
              <div className="text-[10px] text-slate-300 mt-0.5">{worstDayun.ganZhi}（{worstDayun.startAge}-{worstDayun.endAge}岁）{worstDayun.score}分</div>
            </div>
          </div>
          {chart.majorLucks && chart.majorLucks.length > 0 && (
            <div className="mt-2 text-[10px] text-slate-500">
              起运 age {chart.majorLucks[0].age}，{chart.majorLucks.length}步大运，每步10年
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// LiunianPredictionSection
// ============================================================================

// 流年分数配色（三段分级）
function liunianScoreColor(s: number): string {
  return s >= 70 ? "#4ade80" : s >= 55 ? "#fbbf24" : s >= 40 ? "#fb923c" : "#f87171";
}

// 流年分数区间简断文案
function summaryFor(score: number): string {
  if (score >= 70) return "大吉之年，顺势而为，把握机遇";
  if (score >= 55) return "平顺之年，稳中求进，小有收获";
  if (score >= 40) return "动荡之年，谨言慎行，稳守为主";
  return "凶险之年，多事之秋，化解为先";
}

/** 流年格局动作枚举（与 geju_dayun_interaction.gejuAction 对齐） */
type LiunianAction = "成格" | "引动" | "变格" | "破格" | "无涉";

/** 流年格局徽章推断：从 liunianGejuLayer.gejuImpact 文本判定（与 BaziRelationGraph 同规则，独立实现避免跨组件耦合） */
function inferLiunianAction(impact: string | undefined): LiunianAction {
  if (!impact) return "无涉";
  if (impact.includes("直冲") || impact.includes("格局受制")) return "破格";
  if (impact.includes("格局成势")) return "成格";
  if (impact.includes("向吉")) return "引动";
  if (impact.includes("冲击格局")) return "变格";
  return "无涉";
}

/** 批断全文分段渲染：按【主题】标记切分，标记加粗琥珀色 */
function renderReadingParagraphs(reading: string): React.ReactNode {
  if (!reading) return null;
  return reading.split(/(?=【)/).filter(Boolean).map((seg, i) => {
    const m = seg.match(/^(【[^】]+】)([\s\S]*)$/);
    if (!m) return <p key={i} className="mt-0.5">{seg}</p>;
    return (
      <p key={i} className="mt-0.5">
        <span className="text-amber-400 font-bold">{m[1]}</span>
        {m[2]}
      </p>
    );
  });
}

const LIUNIAN_ACTION_COLOR: Record<LiunianAction, string> = {
  "成格": "#4ade80", "引动": "#60a5fa", "变格": "#ffa94d", "破格": "#ef4444", "无涉": "#9ca3af",
};

function LiunianPredictionSection({ chart, scoring, currentAge, annualReadings }: { chart: BaziChart; scoring: BaziScoring; currentAge?: number; annualReadings?: AnnualReadingResult[] | null }) {
  const dayuns = scoring.dayunScores || [];
  const dayunDetails = scoring.dayunDetails || [];
  // 默认展开当前年龄所在大运；hooks 必须置于条件返回之前
  const [openDayuns, setOpenDayuns] = useState<Record<number, boolean>>(() => {
    const init: Record<number, boolean> = {};
    dayuns.forEach((dy, di) => {
      init[di] = currentAge !== undefined && currentAge >= dy.startAge && currentAge <= dy.endAge;
    });
    return init;
  });
  // 流年批断全文折叠状态（key=年份）；hooks 全部置于早退之前
  const [openReadings, setOpenReadings] = useState<Record<string, boolean>>({});
  // 大运干支 → 该段逐年详批（engine 输出段）
  const annualByDayun = useMemo(() => {
    const m = new Map<string, AnnualReadingResult>();
    (annualReadings || []).forEach((seg) => m.set(seg.dayunGanzhi, seg));
    return m;
  }, [annualReadings]);
  // 大运×格局影响（每运一个条目，索引与大运数组对齐）
  const gejuImpacts = useMemo(() => analyzeGejuDayunImpact(chart, scoring), [chart, scoring]);
  if (dayuns.length === 0) return null;

  const birthYear = chart.majorLucks && chart.majorLucks.length > 0
    ? chart.majorLucks[0].startYear - chart.majorLucks[0].age
    : new Date().getFullYear() - (currentAge ?? 0);
  const dayGan = chart.day.gan;

  const buildYearItems = (dy: (typeof dayuns)[number]): { year: number; liunianGanZhi: string; score: number; summary: string }[] => {
    // 优先使用引擎详批的逐年概览（含命理摘要）
    const detail = dayunDetails.find(d => d.dayunGanZhi === dy.ganZhi);
    if (detail?.yearlyOverview && detail.yearlyOverview.length > 0) {
      return detail.yearlyOverview.map(yo => ({
        year: yo.year,
        liunianGanZhi: yo.liunianGanZhi,
        score: yo.score,
        summary: yo.summary || summaryFor(yo.score),
      }));
    }
    // 兜底：按分数数组推算年份干支
    return dy.yearlyScores.map((s, i) => {
      const year = birthYear + dy.startAge + i;
      return {
        year,
        liunianGanZhi: get60Ganzhi((((year - 4) % 60) + 60) % 60),
        score: s,
        summary: summaryFor(s),
      };
    });
  };

  const toggle = (di: number) => setOpenDayuns(prev => ({ ...prev, [di]: !prev[di] }));

  return (
    <div className="rounded-xl border overflow-hidden" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,215,0,0.15)" }}>
      <div className="flex items-center gap-1.5 px-3 py-2.5">
        <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
        <h4 className="text-xs font-bold text-slate-300">流年详批</h4>
        <span className="text-[11px] text-slate-500 ml-1" title="流年详批分＝十神/神煞/岁运细则加权；大运表里每年的喜忌分为另一算法">逐年干支 · 十神 · 喜忌 · 吉凶简断（详批分）</span>
      </div>
      <div className="px-3 pb-3 border-t border-[#1a1a3e]">
        {dayuns.map((dy, di) => {
          const isOpen = !!openDayuns[di];
          const yearItems = buildYearItems(dy);
          const dScore = liunianScoreColor(dy.score);
          return (
            <div key={di} className="mt-2 rounded-lg border border-slate-800 bg-slate-900/20 overflow-hidden">
              <button
                className="w-full flex items-center gap-2 px-2.5 py-2 text-left hover:bg-white/[0.03] transition-colors"
                onClick={() => toggle(di)}
              >
                <span className="text-[10px] font-bold text-amber-300 font-serif">{dy.ganZhi}</span>
                <span className="text-[11px] text-slate-500 font-mono">{dy.startAge}-{dy.endAge}岁</span>
                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded" style={{ color: dScore, backgroundColor: dScore + "15" }}>{dy.score}分</span>
                {currentAge !== undefined && currentAge >= dy.startAge && currentAge <= dy.endAge && (
                  <span className="text-[11px] px-1 py-px rounded bg-amber-500/15 border border-amber-500/30 text-amber-400">当前</span>
                )}
                <span className="ml-auto text-slate-500 text-xs transition-transform" style={{ transform: isOpen ? "rotate(90deg)" : "rotate(0deg)" }}>▸</span>
              </button>
              {isOpen && (
                <div className="px-2.5 pb-2.5 border-t border-[#1a1a3e]">
                  {yearItems.map((it, yi) => {
                    // 引擎详批段落/年复合层（Task 2.1/2.2：神煞·格局·传导标签 + 全文折叠）
                    const annualSeg = annualByDayun.get(dy.ganZhi);
                    const ar = annualSeg?.annualReadings.find(a => a.year === it.year) ?? null;
                    const composite = ar ? buildYearCompositeCached(chart, scoring, it.year) : null;
                    const liunianAction = composite ? inferLiunianAction(composite.liunianGejuLayer.gejuImpact) : "无涉";
                    const conduction = composite?.shishenConduction ?? null;
                    const gejuAction = gejuImpacts[di]?.gejuAction ?? null;
                    const isReadingOpen = !!openReadings[String(it.year)];
                    const lnGan = it.liunianGanZhi[0];
                    const lnEl = FIVE_ELEMENTS[lnGan as keyof typeof FIVE_ELEMENTS] || "";
                    const shishen = getTenGod(dayGan, lnGan);
                    const isXi = lnEl && scoring.xiElements?.includes(lnEl);
                    const isJi = lnEl && scoring.jiElements?.includes(lnEl);
                    const sc = liunianScoreColor(it.score);
                    return (
                      <div key={yi} className="mt-1.5 rounded-md bg-[#0d0d1a] border border-slate-800/60 px-2 py-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] text-slate-500 font-mono w-12">{it.year}年</span>
                          <span className="text-[11px] font-bold font-serif text-amber-300">{it.liunianGanZhi}</span>
                          {shishen && (
                            <span className="text-[11px] px-1 py-px rounded bg-sky-500/10 border border-sky-500/25 text-sky-400">{shishen}</span>
                          )}
                          {isXi ? (
                            <span className="text-[11px] px-1 py-px rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">喜{lnEl}</span>
                          ) : isJi ? (
                            <span className="text-[11px] px-1 py-px rounded bg-rose-500/10 border border-rose-500/25 text-rose-400">忌{lnEl}</span>
                          ) : (
                            <span className="text-[11px] px-1 py-px rounded bg-slate-500/10 border border-slate-500/25 text-slate-400">闲{lnEl || "?"}</span>
                          )}
                          <span className="text-[11px] font-mono" style={{ color: sc }}>{it.score}分</span>
                          <div className="flex-1 min-w-24 h-1 bg-slate-800 rounded-full overflow-hidden">
                            <div className="h-1 rounded-full" style={{ width: `${Math.max(0, Math.min(100, it.score))}%`, backgroundColor: sc }} />
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{it.summary}</div>
                        {(ar?.shenshaActive && ar.shenshaActive.length > 0) && (
                          <div className="mt-0.5 flex items-center gap-1 flex-wrap">
                            {ar.shenshaActive.slice(0, 6).map((s, si) => (
                              <span key={`${si}-${s}`} className="text-[11px] px-1 py-px rounded bg-purple-500/10 border border-purple-500/25 text-purple-400">{s}</span>
                            ))}
                            {/* B4577：流年神煞可能 >6 个 —— 截断必须写出剩余数（与其它面板「+N」同口径） */}
                            {ar.shenshaActive.length > 6 && (
                              <span
                                className="text-[11px] px-1 py-px rounded bg-slate-500/10 border border-slate-500/25 text-slate-400"
                                title={ar.shenshaActive.join('、')}
                                data-testid="bazi_liunian_shensha_more"
                              >
                                +{ar.shenshaActive.length - 6}
                              </span>
                            )}
                          </div>
                        )}
                        {(gejuAction || liunianAction !== "无涉" || conduction) && (
                          <div className="mt-0.5 flex items-center gap-1 flex-wrap">
                            {gejuAction && (
                              <span className="text-[11px] px-1 py-px rounded bg-indigo-500/10 border border-indigo-500/25 text-indigo-300">大运{gejuAction}</span>
                            )}
                            <span
                              className="text-[11px] px-1 py-px rounded border"
                              style={{ color: LIUNIAN_ACTION_COLOR[liunianAction], backgroundColor: LIUNIAN_ACTION_COLOR[liunianAction] + "15", borderColor: LIUNIAN_ACTION_COLOR[liunianAction] + "40" }}
                            >
                              流年{liunianAction}
                            </span>
                            {conduction && (
                              <span className="text-[11px] px-1 py-px rounded bg-cyan-500/10 border border-cyan-500/25 text-cyan-300">传导{conduction.dominant}·{conduction.liunianTenGod}</span>
                            )}
                          </div>
                        )}
                        {ar?.reading && (
                          <div className="mt-1">
                            <button
                              className="text-[11px] text-amber-400/80 hover:text-amber-300 flex items-center gap-1 transition-colors"
                              onClick={() => setOpenReadings(prev => ({ ...prev, [String(it.year)]: !prev[String(it.year)] }))}
                            >
                              <span className="inline-block transition-transform" style={{ transform: isReadingOpen ? "rotate(90deg)" : "rotate(0deg)" }}>▸</span>
                              {isReadingOpen ? "收起批断全文" : "展开批断全文"}
                            </button>
                            {isReadingOpen && (
                              <div className="mt-1 text-[11px] text-slate-300 leading-relaxed">{renderReadingParagraphs(ar.reading)}
                                {ar.yearBoundaryNote && (
                                  <div className="mt-1 text-[11px] text-slate-500">〔{ar.yearBoundaryNote}〕</div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// B1616：神峰通考三论+金不换主面板渲染（B1601/B1605/B1608/B1610 引擎结果）
export function ShenfengSanlunSection({ report }: { report: FullXMSYReport }) {
  const { liuqinShenfengResult, liuqinTonghuiNotes, shangguanShilunResult, shenruoResult, jinbuhuanResult, jiechiResult, luoyiResult, bingyuanResult, juan6JibingResult, juan6XiongdiResult, daijiResult, xingqiResult, piaodangResult, wuyinResult, nvmingResult, yuejianResult, sigongResult, yaquanNvResult, yaquanNanResult, jiangmingResult, siyanResult, jinshenResult, siyan2Result, siyan3Result, congshaResult, wuyanResult, shishangResult, xijiPianResult, guiluResult, gufaFumingResult, gufaFemaleResult, dayunFullReport } = report;
  if (!liuqinShenfengResult && !shangguanShilunResult && !shenruoResult && !jinbuhuanResult && !jiechiResult && !luoyiResult && !bingyuanResult && !juan6JibingResult && !juan6XiongdiResult && !daijiResult && !xingqiResult && !piaodangResult && !wuyinResult && !nvmingResult && !yuejianResult && !sigongResult && !yaquanNvResult && !yaquanNanResult && !jiangmingResult && !siyanResult && !jinshenResult && !siyan2Result && !siyan3Result && !congshaResult && !wuyanResult && !shishangResult && !xijiPianResult && !guiluResult) return null;
  const rows = [
    { title: '六亲说（神峰通考）', rules: liuqinShenfengResult?.rules.map((r) => ({ id: r.domain, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '论六亲（三命通会）', rules: liuqinTonghuiNotes?.map((n) => ({ id: n.item, hit: true, verdict: n.verdict, reason: n.detail, citation: '《三命通会》论六亲' })) },
    { title: '伤官十论（神峰通考）', rules: shangguanShilunResult?.entries.map((e) => ({ id: `${e.dayGan}日伤官`, hit: e.conditionMet, verdict: e.favorable.join('；'), reason: e.unfavorable.join('；'), citation: e.citation })) },
    { title: '身弱论（神峰通考）', rules: shenruoResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '金不换骨髓歌（神峰通考）', rules: jinbuhuanResult?.rules.map((r) => ({ id: `${r.id}·喜${r.direction}行${r.yunWarning ? '·' + r.yunWarning : ''}`, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '捷驰千里马赋（神峰通考）', rules: jiechiResult?.rules.map((r) => ({ id: `${r.id}·${r.polarity}`, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '络绎赋六亲宫位（神峰通考）', rules: luoyiResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '病源赋疾病倾向（神峰通考·非诊断）', rules: bingyuanResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '五行所属疾病倾向（命海卷六·非诊断）', rules: juan6JibingResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '兄弟刑克+墓库积财（命海卷六）', rules: juan6XiongdiResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '带疾歌身体特征（神峰通考·非诊断）', rules: daijiResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '刑妻歌/克子歌婚偶子息（神峰通考）', rules: xingqiResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '飘荡歌迁居家业婚妾（神峰通考）', rules: piaodangResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '五阴歌福德秀气官禄名利（神峰通考）', rules: wuyinResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '女命歌婚域桃花（神峰通考·仅女命）', rules: nvmingResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '女命八法·正四法（三命通会/渊海同源·仅女命）', rules: nvmingResult?.bafaNotes?.map((n) => ({ id: `bafa-${n.fa}`, hit: n.hit, verdict: n.verdict, reason: n.detail, citation: '《三命通会》论女命「纯和清贵」' })) },
    { title: '月建生克歌命局级（神峰通考·运级仅登记）', rules: yuejianResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '四宫全格（神峰通考·万尚书琼玑三盘赋）', rules: sigongResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '崖泉女命赋婚夫子域（神峰通考·仅女命）', rules: yaquanNvResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '崖泉男命赋妻财子域（神峰通考·仅男命）', rules: yaquanNanResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '讲命捷径赋六则（神峰通考）', rules: jiangmingResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '四言独步六则（神峰通考）', rules: siyanResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '四言独步金神与特例格（神峰通考）', rules: jinshenResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '四言独步续批五则（神峰通考）', rules: siyan2Result?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '四言独步续批二·身弱论（神峰通考）', rules: siyan3Result?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '身弱论补+弃命从杀格（神峰通考）', rules: congshaResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '五言独步首段（神峰通考）', rules: wuyanResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '时上格增量+二不冲一（神峰通考）', rules: shishangResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '喜忌篇续·四孟+专旺食神（神峰通考）', rules: xijiPianResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '归禄格·青云得路（神峰通考）', rules: guiluResult?.rules.map((r) => ({ id: r.id, hit: r.hit, verdict: r.verdict, reason: r.reason, citation: r.citation })) },
    { title: '古法富命四库查（渊海子平古法）', rules: gufaFumingResult ? [{ id: '古法富命', hit: gufaFumingResult.level !== '不主富', verdict: gufaFumingResult.level, reason: [gufaFumingResult.sanheJuYouQi ? '三合成局中等富' : null, gufaFumingResult.poKu ? `破库${gufaFumingResult.poKu.zhi}冲${gufaFumingResult.poKu.chong}` : null, gufaFumingResult.poCai ? `破财${gufaFumingResult.poCai.zhi}冲${gufaFumingResult.poCai.chong}` : null, ...gufaFumingResult.caveats].filter(Boolean).join('；') || '纳音财库无特殊标记', citation: 'gufa_fuming' }] : [] },
    { title: '古法女命神煞查（仅女命·语义存疑条仅登记）', rules: gufaFemaleResult?.checks.map((c) => ({ id: c.rule, hit: c.hit && c.decisive, verdict: c.hit ? (c.decisive ? '命中' : '命中（语义存疑仅登记）') : '不构成', reason: c.detail, citation: 'gufa_fuming' })) },
    { title: '大运全报告总评', rules: dayunFullReport ? [{ id: `${dayunFullReport.natalAnalysis.dayMaster}日主·${dayunFullReport.natalAnalysis.gejuName}`, hit: true, verdict: `${dayunFullReport.natalAnalysis.dayMasterStrength}·喜用${dayunFullReport.natalAnalysis.primaryYongShen}`, reason: dayunFullReport.overallAssessment, citation: 'bazi_dayun_full_report' }] : [] },
    { title: '流年天克地冲·反吟汇总（神峰通考）', rules: dayunFullReport?.liunianFanyinSummary && dayunFullReport.liunianFanyinSummary.total > 0 ? [{ id: `流年反吟×${dayunFullReport.liunianFanyinSummary.total}`, hit: true, verdict: dayunFullReport.liunianFanyinSummary.years.map((y) => `${y.year}${y.ganZhi}(${y.keDirection}·${y.dayunGanZhi}运)`).join('、'), reason: '返吟伏吟，哭泣淋淋；反吟流年防变动波折、事业感情生变故（bazi_dayun_full_report liunianFanyinSummary）', citation: 'bazi_dayun_full_report' }] : [] },
    { title: '流年对年/月/时柱天克地冲（渊海子平）', rules: dayunFullReport?.liunianFanyinSummary && dayunFullReport.liunianFanyinSummary.pillarHitTotal > 0 ? [{ id: `四柱反吟×${dayunFullReport.liunianFanyinSummary.pillarHitTotal}`, hit: true, verdict: dayunFullReport.liunianFanyinSummary.pillarYears.map((y) => `${y.year}${y.ganZhi}(${y.hits.map((h) => h.pillar).join('/')})`).join('、'), reason: ['冲破提纲，多亏父母，或是刑、或是离异；提纲有用，最怕刑冲（渊海子平）', '对应宫位六亲防波动'].join('；') + '（bazi_dayun_full_report liunianFanyinSummary.pillarYears）', citation: 'bazi_dayun_full_report' }] : [] },
  ].filter((b) => b.rules && b.rules.length > 0);
  if (rows.length === 0) return null;
  return (
    <Card size="sm" className="bg-[#0d0d1a]" data-testid="shenfeng-sanlun-section">
      <CardContent className="flex flex-col gap-2">
        <div className="text-[10px] text-slate-500 flex items-center gap-1">
          <CalendarClock className="w-3 h-3 text-amber-400" /> 神峰通考·经典论域
        </div>
        {rows.map((b) => (
          <div key={b.title} className="rounded border border-white/5 p-2">
            <div className="text-[11px] text-amber-300/90 mb-1">{b.title}</div>
            {(b.rules ?? []).map((r, i) => (
              <div key={`${r.id}-${i}`} className="text-[11px] text-slate-300 leading-relaxed">
                · <span className="text-slate-400">{r.id}</span>：{formatRuleVerdict(r.verdict)}
                <span className="text-[10px] text-slate-500">（{formatRuleVerdict(r.reason)}）</span>
              </div>
            ))}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/**
 * B5638 —— **健康 · 方向性提示**（用户 P2："补健康页；只给方向性描述 + 看医生提示，不给结论"）。
 *
 * 数据来源：`comprehensiveBaziReport.lifeAnalysis.health`（八维之一）+ `report.juan6JibingResult`（卷六疾病条目）。
 * 红线：**不写"你会得什么病"**，只写体质倾向/注意脏腑 + 强烈建议就医；无数据时不出块。
 */
function HealthDirectionNote({ report }: { report: FullXMSYReport }) {
  const [open, setOpen] = useState(false);
  const health = report.comprehensiveBaziReport?.lifeAnalysis?.health;
  const juan6 = (report as unknown as { juan6JibingResult?: { rules?: Array<{ id?: string; verdict?: string; reason?: string }> } }).juan6JibingResult;
  const rules = (juan6?.rules ?? []).filter((r) => r?.verdict).slice(0, 4);   // trunc-ok: 健康提示卡只列前 4 条（面板摘要，非全量；全部条目在卷六疾病区块）
  if (!health && rules.length === 0) return null;
  return (
    <div className="rounded-xl border overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.02)', borderColor: 'rgba(255,215,0,0.15)' }} data-testid="bazi-health-direction">
      <button className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors" onClick={() => setOpen(!open)}>
        <span className="text-amber-400 text-xs">🏥</span>
        <h4 className="text-xs font-bold text-slate-300">健康 · 方向性提示</h4>
        <span className="text-[11px] text-rose-300/80 ml-1">非医学诊断</span>
        <span className="ml-auto text-slate-500 text-xs transition-transform" style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)' }}>▸</span>
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e] space-y-1.5 mt-1">
          {health?.analysis && <p className="text-[11px] text-slate-300 leading-relaxed">{health.analysis}</p>}
          {health?.level && <div className="text-[11px] text-slate-400">命理层面评级：{health.level}（{health.score} 分）</div>}
          {rules.length > 0 && (
            <ul className="space-y-0.5">
              {rules.map((r) => (
                <li key={r.id ?? r.verdict} className="text-[11px] text-slate-400">
                  · <span className="text-slate-300">{r.verdict}</span>{r.reason ? `：${r.reason}` : ''}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[10px] text-rose-300/80 leading-snug">
            以上仅为命理层面的体质倾向提示，<b>不构成医学诊断或用药建议</b>；如有不适请及时就医，以医生诊断为准。
          </p>
        </div>
      )}
    </div>
  );
}

// ComprehensiveLifeSection (8 dimensions)
// ============================================================================

const LIFE_DIM_LABELS: Record<string, string> = {
  character: '性格', marriage: '婚姻', career: '事业', wealth: '财运',
  health: '健康', family: '家庭', education: '学业', work: '工作',
};
const LIFE_DIM_ICONS: Record<string, string> = {
  character: '🧠', marriage: '❤️', career: '💼', wealth: '💰',
  health: '🏥', family: '🏠', education: '📚', work: '⚙️',
};

function ComprehensiveLifeSection({ report }: { report: FullXMSYReport }) {
  const [open, setOpen] = useState(true);
  const comp = report.comprehensiveBaziReport;
  if (!comp?.lifeAnalysis) return null;
  const dims = (['character', 'marriage', 'career', 'wealth', 'health', 'family', 'education', 'work'] as const).filter(d => comp.lifeAnalysis?.[d]);
  if (dims.length === 0) return null;

  return (
    <div className="rounded-xl border overflow-hidden" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: open ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.06)" }}>
      <button className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors" onClick={() => setOpen(!open)}>
        <FileText className="w-3.5 h-3.5 text-amber-400" />
        <h4 className="text-xs font-bold text-slate-300">综合详批</h4>
        <span className="text-[11px] text-slate-500 ml-1">{dims.length}维度</span>
        <span className="ml-auto text-slate-500 text-xs transition-transform" style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>▸</span>
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
            {dims.map(dim => {
              const data = comp.lifeAnalysis?.[dim];
              if (!data) return null;
              const scoreColor = data.score >= 70 ? '#4ade80' : data.score >= 50 ? '#fbbf24' : '#f87171';
              return (
                <div key={dim} className="p-2.5 bg-[#1a1a2e] rounded-lg border border-slate-700/40">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-xs">{LIFE_DIM_ICONS[dim] || '📋'}</span>
                    <h4 className="text-xs font-bold text-slate-200">{LIFE_DIM_LABELS[dim] || dim}</h4>
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded ml-auto" style={{ color: scoreColor, backgroundColor: scoreColor + "15" }}>
                      {data.score} · {data.level}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed whitespace-pre-wrap">{data.analysis}</p>
                  {data.keyFactors && data.keyFactors.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {data.keyFactors.map((kf, ki) => (
                        <span key={ki} className="text-[11px] px-1 py-0.5 rounded bg-slate-900/50 border border-slate-800 text-slate-400">{kf}</span>
                      ))}
                    </div>
                  )}
                  {data.favorableYears && data.favorableYears.length > 0 && (
                    <div className="text-[11px] text-emerald-400/70 mt-1">利年：{data.favorableYears.join('、')}</div>
                  )}
                  {data.unfavorableYears && data.unfavorableYears.length > 0 && (
                    <div className="text-[11px] text-rose-400/70">忌年：{data.unfavorableYears.join('、')}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// DayunPhaseSection
// ============================================================================

function DayunPhaseSection({ report }: { report: FullXMSYReport }) {
  const [open, setOpen] = useState(true);
  const phases = report.comprehensiveBaziReport?.dayunPhases;
  if (!phases || phases.length === 0) return null;

  return (
    <div className="rounded-xl border overflow-hidden" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: open ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.06)" }}>
      <button className="w-full flex items-center gap-1.5 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors" onClick={() => setOpen(!open)}>
        <CalendarClock className="w-3.5 h-3.5 text-amber-400" />
        <h4 className="text-xs font-bold text-slate-300">大运阶段详批</h4>
        <span className="text-[11px] text-slate-500 ml-1">{phases.length}阶段</span>
        <span className="ml-auto text-slate-500 text-xs transition-transform" style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}>▸</span>
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e]">
          <div className="flex flex-col gap-2 mt-2">
            {phases.map((phase, pi) => {
              const scoreColor = phase.score >= 70 ? '#4ade80' : phase.score >= 40 ? '#fbbf24' : '#f87171';
              return (
                <div key={pi} className="rounded-lg border border-slate-800 bg-slate-900/30 p-2.5">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-bold text-amber-300 font-serif">{phase.dayun}</span>
                    <span className="text-[11px] text-slate-500 font-mono">{phase.ageRange}</span>
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded ml-auto" style={{ color: scoreColor, backgroundColor: scoreColor + "15" }}>{phase.score}</span>
                  </div>
                  <p className="text-[10px] text-slate-300 leading-relaxed">{phase.analysis}</p>
                  {phase.highlights && phase.highlights.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {phase.highlights.map((h, hi) => (
                        <span key={hi} className="text-[11px] px-1 py-0.5 rounded bg-emerald-950/30 border border-emerald-800/30 text-emerald-400">✓ {h}</span>
                      ))}
                    </div>
                  )}
                  {phase.challenges && phase.challenges.length > 0 && (
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {phase.challenges.map((c, ci) => (
                        <span key={ci} className="text-[11px] px-1 py-0.5 rounded bg-rose-950/30 border border-rose-800/30 text-rose-400">⚠ {c}</span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * B3005：八字事件时间轴异步段——baziEventWindowsFromChart（report_event_aggregator，
 * 静态闭包含 ziwei/tieban/shaozi/huangji 四系引擎+两条文桶 ~4.7MB）改 useEffect+
 * 动态 import，数据就绪前渲染骨架占位。口径与原 IIFE 同（逐流年传所在大运干支）。
 */
function BaziEventTimelineSection({ chart, sex }: { chart: BaziChart; sex: "male" | "female" }) {
  const [events, setEvents] = useState<BaziEventWindows | null>(null);
  useEffect(() => {
    let alive = true;
    if (!chart?.majorLucks?.length) return;
    const firstLuck = chart.majorLucks[0];
    const birthYear = firstLuck.startYear - firstLuck.age;
    const lastLuck = chart.majorLucks[chart.majorLucks.length - 1];
    const toYear = lastLuck.startYear + 9; // 末运第 10 年
    import("../../engine/cross_system/report_event_aggregator.ts")
      .then((m) => {
        if (alive) setEvents(m.baziEventWindowsFromChart(chart, birthYear, birthYear, toYear, sex));
      })
      .catch(() => { if (alive) setEvents([]); });
    return () => { alive = false; };
  }, [chart, sex]);
  if (!chart?.majorLucks?.length || events === null) return null;
  if (events.length === 0) return null;
  const firstLuck = chart.majorLucks[0];
  const birthYear = firstLuck.startYear - firstLuck.age;
  const lastLuck = chart.majorLucks[chart.majorLucks.length - 1];
  const toYear = lastLuck.startYear + 9;
  return (
    <Card>
      <CardContent className="p-2">
        <EventTimeline
          events={events}
          title={`📅 八字事件时间轴（全周期大运+流年 ${birthYear}–${toYear}）`}
          maxItems={30}
          loadStep={30}
        />
      </CardContent>
    </Card>
  );
}

export default function BaziPanel({ report, baziScoring, isDeep }: BaziPanelProps) {
  const bazi = report.baziChart;
  const scoring = baziScoring || report.baziScoring;

  const currentDayunGZ = useMemo(() => {
    if (!bazi?.majorLucks?.length) return undefined;
    const now = new Date().getFullYear();
    const birthYear = bazi.majorLucks[0].startYear - bazi.majorLucks[0].age;
    const age = now - birthYear;
    const current = bazi.majorLucks.find(l => age >= l.age && age < l.age + 10);
    return current?.ganzhi;
  }, [bazi]);

  const currentAge = useMemo(() => {
    if (!bazi?.majorLucks?.length) return undefined;
    const birthYear = bazi.majorLucks[0].startYear - bazi.majorLucks[0].age;
    const age = new Date().getFullYear() - birthYear;
    return age >= 0 ? age : undefined;
  }, [bazi]);

  // 当前流年干支（B511：改引擎立春口径 resolveLiunianGanZhi（B487 产物，太阳黄经
  // 判定立春前→回退一年）；旧公历年整直推在每年 1/1~立春段错位一年）
  const currentLiunianGZ = useMemo(() => {
    const now = new Date();
    return resolveLiunianGanZhi(now.getFullYear(), now.getMonth() + 1, now.getDate()).ganZhi;
  }, []);

  // 五行生克关系图视图切换（主图/大运纵览/流年详析/冲克矩阵，默认大运纵览）
  const [wuxingView, setWuxingView] = useState<"main" | "dayun" | "liunian" | "chongke">("dayun");
  const [selectedDayun, setSelectedDayun] = useState<{ ganzhi: string; age: number } | null>(null);
  const dayunList = useMemo(
    () => (scoring?.dayunScores || []).map((d) => ({ ganzhi: d.ganZhi, age: d.startAge })),
    [scoring],
  );

  // 空亡柱位标记（引擎 bazi_kongwang 已算：各柱是否落空亡）
  const kongwangFlags = bazi?.kongwang?.pillarKongwang;
  // 日主自坐：日干对日支本气藏干的十神（如“甲申”日 → 自坐七杀）
  const selfSeat = useMemo(() => {
    if (!bazi?.day) return null;
    const mainCang = ZHI_CANG_GAN[bazi.day.zhi]?.[0];
    return mainCang ? getTenGod(bazi.day.gan, mainCang) : null;
  }, [bazi]);

  if (!bazi || !scoring) {
    return (
      <div className="text-center text-slate-500 text-xs py-8">暂无八字排盘数据</div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* ── B304：出生信息双历条（公历 + 农历查表回显，含闰月） ── */}
      {(() => {
        const raw = report.inputData?.birthDateTime || "";
        const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
        if (!m) return null;
        const [, y, mo, d, hh, mi] = m;
        let lunarText = "";
        try {
          const ld = solarToLunarAccurate(new Date(parseInt(y), parseInt(mo) - 1, parseInt(d)));
          if (ld) lunarText = `农历 ${ld.year}年 ${lunarDayLabelCN(ld.month, ld.day, ld.isLeap)}`;
        } catch { /* 越界年份不回显 */ }
        return (
          <div className="text-center text-[10px] text-slate-500 flex items-center justify-center gap-3 flex-wrap">
            <span>公历 {y}-{mo}-{d}{hh ? ` ${hh}:${mi}` : ""}</span>
            {lunarText && <span className="text-indigo-300/70">{lunarText}</span>}
            <span className="text-slate-600">（年以立春换、月以十二节换）</span>
          </div>
        );
      })()}
      <div className="flex justify-center gap-2 md:gap-3">
        <PillarColumn label="年柱" pillar={bazi.year} kongwang={kongwangFlags?.year} />
        <PillarColumn label="月柱" pillar={bazi.month} kongwang={kongwangFlags?.month} />
        <PillarColumn label="日柱" pillar={bazi.day} isDay kongwang={kongwangFlags?.day} selfSeat={selfSeat} />
        <PillarColumn label="时柱" pillar={bazi.hour} kongwang={kongwangFlags?.hour} />
      </div>

      {/* ── Issue 4 上移：大运×流年相互作用时间轴（紧跟四柱排盘，交互详析点击菱形流年点） ── */}
      <DayunInteractionSection chart={bazi} scoring={scoring} currentAge={currentAge} sex={report.astrometricData?.gender === '女' || report.astrometricData?.gender === 'female' ? 'female' : 'male'} />

      {/* ── 上移：五维评分 + 日主旺衰（紧跟四柱排盘） ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Card size="sm" className="bg-[#0d0d1a]">
          <CardContent className="flex flex-col gap-1.5">
            <div className="text-[10px] text-slate-500 flex items-center gap-1">
              <Flame className="w-3 h-3 text-amber-400" /> 五维评分
            </div>
            <FiveDimBarChart scoring={scoring} />
          </CardContent>
        </Card>
        <Card size="sm" className="bg-[#0d0d1a]">
          <CardContent className="flex flex-col gap-1.5">
            <div className="text-[10px] text-slate-500">日主旺衰</div>
            <WangshuaiBar score={scoring.wangshuaiScore} level={scoring.wangshuaiLevel} />
            <div className="pt-2 border-t border-[#1a1a3e] text-[10px] text-slate-400">
              总评分：<span className="font-bold text-amber-300">{scoring.score}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── 上移：五行生克关系图（四视图切换） ── */}
      <Card size="sm" className="bg-[#0d0d1a]">
        <CardContent className="flex flex-col gap-1.5">
          <div className="text-[10px] text-slate-500 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-400" /> 五行生克关系图（大运·流年）
          </div>
          <div className="flex gap-1 flex-wrap">
            {([
              { key: "dayun", label: "大运纵览" },
              { key: "main", label: "主图" },
              { key: "liunian", label: "流年详析" },
              { key: "chongke", label: "冲克矩阵" },
            ] as const).map((t) => (
              <button
                key={t.key}
                onClick={() => setWuxingView(t.key)}
                className={`px-2 py-0.5 rounded text-[11px] border transition-colors ${
                  wuxingView === t.key
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                    : "bg-white/[0.03] border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {wuxingView === "main" && (
            <BaziRelationGraph chart={bazi} dayunGanZhi={currentDayunGZ} liunianGanZhi={currentLiunianGZ} dayunList={dayunList} scoring={scoring} xiElements={scoring.xiElements} jiElements={scoring.jiElements} selectedDayun={selectedDayun} onSelectDayun={setSelectedDayun} />
          )}
          {wuxingView === "dayun" && (
            <DayunOverviewView chart={bazi} dayunList={dayunList} currentDayunGZ={currentDayunGZ} selectedDayun={selectedDayun} onSelectDayun={setSelectedDayun} />
          )}
          {wuxingView === "liunian" && (
            <LiunianDetailView chart={bazi} scoring={scoring} dayunList={dayunList} currentDayunGZ={currentDayunGZ} currentLiunianGZ={currentLiunianGZ} selectedDayun={selectedDayun} onSelectDayun={setSelectedDayun} />
          )}
          {wuxingView === "chongke" && (
            <ChongkeMatrixView chart={bazi} dayunList={dayunList} />
          )}
        </CardContent>
      </Card>

      <GejuAnalysisSection chart={bazi} scoring={scoring} />
      <StructureJudgmentSection chart={bazi} scoring={scoring} />
      <ShenshaOverviewSection chart={bazi} />
      <FertilitySection fertility={report.astrometricData?.fertility} />
      {/*
        B4502 —— **三元年命（禄元 / 命元 / 身元）**：引擎在 `bazi.sanyuan` 早就算好
        （含 `analysis` 与 `overallScore`、`resolved`），此前前端**无读者**（audit:nested-fields）。
      */}
      <SanyuanSection sanyuan={(report.astrometricData?.bazi as unknown as { sanyuan?: SanyuanLike })?.sanyuan} />
      <ChartFoundationSection chart={bazi} />

      <Card size="sm" className="bg-[#0d0d1a]">
        <CardContent className="flex flex-col gap-2">
          <div className="text-[10px] text-slate-500 flex items-center gap-1">
            <CalendarClock className="w-3 h-3 text-amber-400" /> 大运流年（含用神得失·十神变化·吉凶判断）
          </div>
      <DayunTable scoring={scoring} chart={bazi} />
        </CardContent>
      </Card>

      <DayunOverviewSection chart={bazi} scoring={scoring} />
      <LiunianPredictionSection chart={bazi} scoring={scoring} currentAge={currentAge} annualReadings={report.baziAnnualReadings} />
      <LiuqinPanel chart={bazi} scoring={scoring} />
      <ShenfengSanlunSection report={report} />
      <ComprehensiveLifeSection report={report} />
      <HealthDirectionNote report={report} />
      <DayunPhaseSection report={report} />

      {isDeep && (
        <div className="flex flex-col gap-3">
          <Card size="sm" className="bg-[#0d0d1a]">
            <CardContent className="flex flex-col gap-1.5">
              <div className="text-[10px] text-slate-500">神煞分布图</div>
              <BaziShenshaMap chart={bazi} shenshaScore={scoring.shenshaScore} shenshaInteractions={scoring.shenshaInteractions} />
            </CardContent>
          </Card>
          {/* Issue 5：命盘雷达图 + 五行力量分布 左右并排（深度模式） */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            <Card size="sm" className="bg-[#0d0d1a]">
              <CardContent className="flex flex-col gap-1.5">
                <div className="text-[10px] text-slate-500">命盘雷达图</div>
                <BaziRadarChart scoring={scoring} />
              </CardContent>
            </Card>
            <Card size="sm" className="bg-[#0d0d1a]">
              <CardContent className="flex flex-col gap-1.5">
                <div className="text-[10px] text-slate-500">五行力量分布</div>
                <WuxingStrengthChart chart={bazi} scoring={scoring} />
              </CardContent>
            </Card>
          </div>
          <Card size="sm" className="bg-[#0d0d1a]">
            <CardContent className="flex flex-col gap-1.5">
              <div className="text-[10px] text-slate-500">大运流年详批</div>
              <DayunLiunianDetail scoring={scoring} chart={bazi} />
            </CardContent>
          </Card>
          <Card size="sm" className="bg-[#0d0d1a]">
            <CardContent className="flex flex-col gap-1.5">
              <div className="text-[10px] text-slate-500">十神分布图</div>
              <BaziShishenChart tenGodScores={scoring.tenGodScores} xiElements={scoring.xiElements} jiElements={scoring.jiElements} />
              <div>
                <ShishenInfluenceMatrix chart={bazi} tenGodScores={scoring.tenGodScores} />
              </div>
            </CardContent>
          </Card>
          <ComprehensiveReportPanel baziChart={bazi} baziScoring={scoring} />
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// B4502：三元年命（禄元/命元/身元）—— 引擎 `astrometricData.bazi.sanyuan`，此前前端无读者
// ══════════════════════════════════════════════════════════════════════════════
export interface SanyuanLike {
  tianganLu?: { element?: string; state?: string; analysis?: string };
  dizhiMing?: { element?: string; state?: string; analysis?: string };
  nayinShen?: { element?: string; state?: string; analysis?: string };
  comparison?: string;
  overallScore?: number;
  resolved?: boolean;
}

function SanyuanSection({ sanyuan }: { sanyuan?: SanyuanLike }) {
  if (!sanyuan) return null;
  const rows: Array<[string, { element?: string; state?: string; analysis?: string } | undefined]> = [
    ['禄元（天干）', sanyuan.tianganLu],
    ['命元（地支）', sanyuan.dizhiMing],
    ['身元（纳音）', sanyuan.nayinShen],
  ];
  return (
    <Card size="sm" className="bg-indigo-500/[0.03] ring-indigo-500/15">
      <CardContent className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-indigo-300">🔱 三元年命（禄元 / 命元 / 身元）</h4>
          <span className="text-[11px] text-slate-500 font-mono" data-testid="sanyuan_score">
            {sanyuan.resolved === false ? '未判定' : `综合 ${sanyuan.overallScore ?? '—'} 分`}
          </span>
        </div>
        <div data-testid="sanyuan_body" className="flex flex-col gap-1">
          {rows.map(([label, v]) => (
            <div key={label} className="flex flex-wrap items-baseline gap-1.5 text-[10px]">
              <span className="text-slate-500 shrink-0 w-20">{label}</span>
              <span className="text-slate-300 font-semibold">{v?.element ?? '—'}</span>
              <span className="text-[11px] px-1 py-px rounded border border-slate-700 text-slate-400">{v?.state ?? '—'}</span>
              <span className="text-slate-400 leading-relaxed">{v?.analysis ?? ''}</span>
            </div>
          ))}
        </div>
        {sanyuan.comparison && (
          <p className="text-[10px] text-slate-400 leading-relaxed border-t border-slate-800/60 pt-1">{sanyuan.comparison}</p>
        )}
      </CardContent>
    </Card>
  );
}
