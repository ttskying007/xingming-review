/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字大运流年时间轴 — 纯 SVG 横向时间轴
 *
 * 上区：大运色块（喜绿/忌红/闲灰）
 * 中区：逐年评分折线（吉绿/凶红/平灰）
 * 下区：用神五行指示条
 * 标注：换运年 / 最高最低分 / 当前年龄
 * 交互：悬停 tooltip
 */

import React, { useState, useMemo, useCallback, useRef } from "react";
import type { BaziScoring, DayunScore } from "../../engine/bazi/bazi_scoring.ts";
import type { DayunDetail } from "../../engine/bazi/bazi_dayun_detail.ts";
import type { BaziChart } from "../../engine/bazi/bazi_engine.ts";
import { analyzeDayunLiunianInteraction, type DayunLiunianInteraction } from "../../engine/bazi/geju_dayun_interaction.ts";
import { WUXING_COLORS } from "../../constants/colors.ts";

// ── 常量 ─────────────────────────────────────────────────────

const MAX_AGE = 100;
const SVG_W = 960;
const MARGIN = { left: 50, right: 30, top: 12, bottom: 8 };
const PLOT_W = SVG_W - MARGIN.left - MARGIN.right;

// 上中下区域高度
const DAYUN_H = 38;
const LINE_H = 120;
const YONGSHEN_H = 18;
const AXIS_H = 20;
const GAP = 6;

const TOTAL_H = MARGIN.top + DAYUN_H + GAP + LINE_H + GAP + YONGSHEN_H + GAP + AXIS_H + MARGIN.bottom;

// 用神匹配颜色
const YONGSHEN_COLORS: Record<string, string> = {
  "喜": "#22c55e",
  "忌": "#ef4444",
  "闲": "#6b7280",
  "仇": "#f59e0b",
};

// 五行颜色
const ELEMENT_COLORS: Record<string, string> = WUXING_COLORS;

// ── 工具函数 ──────────────────────────────────────────────────

function ageToX(age: number): number {
  return MARGIN.left + (age / MAX_AGE) * PLOT_W;
}

function scoreToY(score: number): number {
  const clamped = Math.max(0, Math.min(100, score));
  const yTop = MARGIN.top + DAYUN_H + GAP;
  return yTop + LINE_H - (clamped / 100) * LINE_H;
}

function dayunColor(match?: string): string {
  if (match === "喜") return "rgba(34,197,94,0.25)";
  if (match === "忌") return "rgba(239,68,68,0.25)";
  return "rgba(107,114,128,0.18)";
}

function dayunBorder(match?: string): string {
  if (match === "喜") return "#22c55e";
  if (match === "忌") return "#ef4444";
  return "#6b7280";
}

function segColor(score: number): string {
  if (score >= 60) return "#4ade80";
  if (score < 40) return "#f87171";
  return "#9ca3af";
}

// ── 逐年数据构建 ──────────────────────────────────────────────

interface YearPoint {
  age: number;
  year: number;
  ganzhi: string;
  score: number;
  tenDeity?: string;
}

function buildYearPoints(scoring: BaziScoring): YearPoint[] {
  const pts: YearPoint[] = [];
  const details = scoring.dayunDetails;
  const dayuns = scoring.dayunScores ?? [];

  if (details && details.length > 0) {
    for (const d of details) {
      for (const yo of d.yearlyOverview) {
        pts.push({ age: yo.age, year: yo.year, ganzhi: yo.liunianGanZhi, score: yo.score });
      }
    }
  } else {
    // 从 dayunScores 的 yearlyScores 构建
    for (const dy of dayuns) {
      for (let i = 0; i < dy.yearlyScores.length; i++) {
        const age = dy.startAge + i;
        pts.push({ age, year: 0, ganzhi: "?", score: dy.yearlyScores[i] });
      }
    }
  }

  return pts.sort((a, b) => a.age - b.age);
}

// ── Tooltip ──────────────────────────────────────────────────

interface TooltipData {
  x: number;
  y: number;
  age: number;
  ganzhi: string;
  score: number;
  tenDeity?: string;
}

// ── 主组件 ─────────────────────────────────────────────────────

interface BaziDayunTimelineProps {
  scoring: BaziScoring;
  currentAge?: number;
  compact?: boolean; // 缩略模式
  /** 用户输入的人生事件 */
  lifeEvents?: { age: number; label: string; type?: 'good' | 'bad' | 'neutral' }[];
  /** 八字命盘（提供时点击流年点可弹出相互作用详析卡片） */
  chart?: BaziChart;
}

export default function BaziDayunTimeline({ scoring, currentAge, compact, lifeEvents, chart }: BaziDayunTimelineProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const [detail, setDetail] = useState<DayunLiunianInteraction | null>(null);

  const dayuns = scoring.dayunScores ?? [];
  const details = scoring.dayunDetails;
  const yearPoints = useMemo(() => buildYearPoints(scoring), [scoring]);

  // 最高/最低分
  const { maxPt, minPt } = useMemo(() => {
    if (yearPoints.length === 0) return { maxPt: null, minPt: null };
    let mx = yearPoints[0], mn = yearPoints[0];
    for (const p of yearPoints) {
      if (p.score > mx.score) mx = p;
      if (p.score < mn.score) mn = p;
    }
    return { maxPt: mx, minPt: mn };
  }, [yearPoints]);

  // 折线路径
  const linePath = useMemo(() => {
    if (yearPoints.length === 0) return "";
    return yearPoints
      .map((p, i) => `${i === 0 ? "M" : "L"} ${ageToX(p.age)} ${scoreToY(p.score)}`)
      .join(" ");
  }, [yearPoints]);

  // 分段着色路径
  const segPaths = useMemo(() => {
    const paths: { d: string; color: string }[] = [];
    for (let i = 1; i < yearPoints.length; i++) {
      const prev = yearPoints[i - 1];
      const curr = yearPoints[i];
      const avgScore = (prev.score + curr.score) / 2;
      paths.push({
        d: `M ${ageToX(prev.age)} ${scoreToY(prev.score)} L ${ageToX(curr.age)} ${scoreToY(curr.score)}`,
        color: segColor(avgScore),
      });
    }
    return paths;
  }, [yearPoints]);

  // 关键转折点（评分突变>15分）
  const turningPoints = useMemo(() => {
    const tps: { age: number; score: number; delta: number }[] = [];
    for (let i = 1; i < yearPoints.length; i++) {
      const delta = yearPoints[i].score - yearPoints[i - 1].score;
      if (Math.abs(delta) >= 15) {
        tps.push({ age: yearPoints[i].age, score: yearPoints[i].score, delta });
      }
    }
    return tps;
  }, [yearPoints]);

  // 自动检测关键事件（评分穿越60/40阈值、大运交接突变）
  const autoKeyEvents = useMemo(() => {
    const events: { age: number; label: string; type: 'good' | 'bad' | 'neutral' }[] = [];
    for (let i = 1; i < yearPoints.length; i++) {
      const prev = yearPoints[i - 1];
      const curr = yearPoints[i];
      // 从低分区进入高分区（穿越60）
      if (prev.score < 60 && curr.score >= 60) {
        events.push({ age: curr.age, label: '入吉', type: 'good' });
      }
      // 从高分区跌入低分区（跌破40）
      if (prev.score >= 40 && curr.score < 40) {
        events.push({ age: curr.age, label: '转凶', type: 'bad' });
      }
      // 从吉区跌出（跌破60但未跌破40）
      if (prev.score >= 60 && curr.score < 60 && curr.score >= 40) {
        events.push({ age: curr.age, label: '退吉', type: 'neutral' });
      }
    }
    // 大运交接点评分突变
    for (let i = 1; i < dayuns.length; i++) {
      const dy = dayuns[i];
      const prevDy = dayuns[i - 1];
      if (Math.abs(dy.score - prevDy.score) >= 20) {
        events.push({
          age: dy.startAge,
          label: dy.score > prevDy.score ? '运转吉' : '运转凶',
          type: dy.score > prevDy.score ? 'good' : 'bad',
        });
      }
    }
    return events;
  }, [yearPoints, dayuns]);

  // 合并用户事件和自动事件
  const allEvents = useMemo(() => {
    const userEvts = lifeEvents?.map(e => ({ ...e, type: (e.type ?? 'neutral') as 'good' | 'bad' | 'neutral', source: 'user' as const })) ?? [];
    const autoEvts = autoKeyEvents.map(e => ({ ...e, source: 'auto' as const }));
    // 去重：同年龄同类型的事件只保留一个
    const seen = new Set<string>();
    const merged: ({ age: number; label: string; type: 'good' | 'bad' | 'neutral'; source: 'user' | 'auto' })[] = [];
    for (const e of [...userEvts, ...autoEvts]) {
      const key = `${e.age}-${e.type}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(e);
      }
    }
    return merged.sort((a, b) => a.age - b.age);
  }, [lifeEvents, autoKeyEvents]);

  // 鼠标交互
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (!svgRef.current || yearPoints.length === 0) return;
      const rect = svgRef.current.getBoundingClientRect();
      const scaleX = SVG_W / rect.width;
      const svgX = (e.clientX - rect.left) * scaleX;
      const age = Math.round(((svgX - MARGIN.left) / PLOT_W) * MAX_AGE);
      const pt = yearPoints.find(p => Math.abs(p.age - age) <= 1);
      if (pt) {
        setTooltip({ x: ageToX(pt.age), y: scoreToY(pt.score), age: pt.age, ganzhi: pt.ganzhi, score: pt.score, tenDeity: pt.tenDeity });
      } else {
        setTooltip(null);
      }
    },
    [yearPoints],
  );

  const handleMouseLeave = useCallback(() => setTooltip(null), []);

  // 点击流年点 → 大运×流年相互作用详析
  const openDetail = useCallback(
    (p: YearPoint) => {
      if (!chart) return;
      const birthYear = chart.majorLucks[0]?.startYear - chart.majorLucks[0]?.age;
      const realYear = p.year > 0 ? p.year : birthYear ? birthYear + p.age - 1 : 0;
      setDetail(realYear ? analyzeDayunLiunianInteraction(chart, scoring, realYear) : null);
      setTooltip(null);
    },
    [chart, scoring],
  );

  // Y轴基准线
  const yTop = MARGIN.top + DAYUN_H + GAP;
  const gridLines = [0, 25, 50, 75, 100];

  if (compact) {
    // 缩略模式：只画大运色块
    return (
      <svg viewBox={`0 0 ${SVG_W} ${DAYUN_H + 24}`} width="100%" preserveAspectRatio="xMidYMid meet">
        {dayuns.map((dy, i) => {
          const detail = details?.[i];
          const match = detail?.yongshenMatch;
          const x1 = ageToX(dy.startAge);
          const x2 = ageToX(Math.min(dy.endAge, MAX_AGE));
          return (
            <g key={i}>
              <rect x={x1} y={2} width={x2 - x1} height={DAYUN_H} rx={3} fill={dayunColor(match)} stroke={dayunBorder(match)} strokeWidth={0.8} />
              <text x={(x1 + x2) / 2} y={DAYUN_H / 2 + 5} textAnchor="middle" fill={dayunBorder(match)} fontSize={12} fontFamily="sans-serif" fontWeight="bold">
                {dy.ganZhi}
              </text>
            </g>
          );
        })}
        {/* 年龄刻度 */}
        {[0, 20, 40, 60, 80, 100].map(a => (
          <text key={a} x={ageToX(a)} y={DAYUN_H + 18} textAnchor="middle" fill="#8888a0" fontSize={10} fontFamily="monospace">{a}岁</text>
        ))}
      </svg>
    );
  }

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_W} ${TOTAL_H}`}
        width="100%"
        preserveAspectRatio="xMidYMid meet"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{ cursor: "crosshair" }}
      >
        {/* ── 上区：大运色块 ── */}
        {dayuns.map((dy, i) => {
          const detail = details?.[i];
          const match = detail?.yongshenMatch;
          const x1 = ageToX(dy.startAge);
          const x2 = ageToX(Math.min(dy.endAge, MAX_AGE));
          return (
            <g key={`dy-${i}`}>
              <rect x={x1} y={MARGIN.top} width={x2 - x1} height={DAYUN_H} rx={3} fill={dayunColor(match)} stroke={dayunBorder(match)} strokeWidth={0.8} />
              <text x={(x1 + x2) / 2} y={MARGIN.top + 13} textAnchor="middle" fill={dayunBorder(match)} fontSize={11} fontFamily="sans-serif" fontWeight="bold">
                {dy.ganZhi}
              </text>
              <text x={(x1 + x2) / 2} y={MARGIN.top + 24} textAnchor="middle" fill="#c084fc" fontSize={9} fontFamily="sans-serif" opacity={0.9}>
                {detail?.dayunShishen ? `${detail.dayunShishen}${detail.dayunDizhiShishen ? "/" + detail.dayunDizhiShishen : ""}` : "·"}
              </text>
              <text x={(x1 + x2) / 2} y={MARGIN.top + 34} textAnchor="middle" fill="#aaa" fontSize={9} fontFamily="monospace">
                {dy.score}分
              </text>
              {/* 换运虚线 */}
              {i > 0 && (
                <line x1={x1} y1={MARGIN.top} x2={x1} y2={MARGIN.top + DAYUN_H + GAP + LINE_H} stroke="#444466" strokeWidth={0.6} strokeDasharray="3,3" />
              )}
            </g>
          );
        })}

        {/* ── 中区：折线图背景 ── */}
        <rect x={MARGIN.left} y={yTop} width={PLOT_W} height={LINE_H} fill="rgba(255,255,255,0.01)" rx={2} />

        {/* Y轴网格 */}
        {gridLines.map(v => {
          const y = scoreToY(v);
          return (
            <g key={`grid-${v}`}>
              <line x1={MARGIN.left} y1={y} x2={MARGIN.left + PLOT_W} y2={y} stroke="#1a1a3e" strokeWidth={0.5} />
              <text x={MARGIN.left - 6} y={y + 3} textAnchor="end" fill="#8888a0" fontSize={10} fontFamily="monospace">{v}</text>
            </g>
          );
        })}

        {/* 60分/40分基准线 */}
        <line x1={MARGIN.left} y1={scoreToY(60)} x2={MARGIN.left + PLOT_W} y2={scoreToY(60)} stroke="rgba(74,222,128,0.15)" strokeWidth={0.8} strokeDasharray="4,4" />
        <line x1={MARGIN.left} y1={scoreToY(40)} x2={MARGIN.left + PLOT_W} y2={scoreToY(40)} stroke="rgba(248,113,113,0.15)" strokeWidth={0.8} strokeDasharray="4,4" />

        {/* 分段着色折线 */}
        {segPaths.map((seg, i) => (
          <path key={`seg-${i}`} d={seg.d} fill="none" stroke={seg.color} strokeWidth={1.5} strokeLinejoin="round" />
        ))}

        {/* 数据点（菱形，颜色=流年评分；提供 chart 时可点击查看相互作用详析） */}
        {yearPoints.map((p, i) => {
          const cx = ageToX(p.age);
          const cy = scoreToY(p.score);
          return (
            <g key={`pt-${i}`} onClick={chart ? () => openDetail(p) : undefined} className={chart ? "cursor-pointer" : undefined}>
              {chart && <circle cx={cx} cy={cy} r={7} fill="transparent" />}
              <rect
                x={cx - 2.2}
                y={cy - 2.2}
                width={4.4}
                height={4.4}
                transform={`rotate(45 ${cx} ${cy})`}
                fill={segColor(p.score)}
                stroke={detail?.year === p.year ? "#fbbf24" : "none"}
                strokeWidth={1}
                opacity={0.9}
              />
            </g>
          );
        })}

        {/* 关键转折点标注（评分突变>20分） */}
        {turningPoints.map((tp, i) => {
          const x = ageToX(tp.age);
          const y = scoreToY(tp.score);
          const isUp = tp.delta > 0;
          return (
            <g key={`tp-${i}`}>
              <circle cx={x} cy={y} r={4} fill="none" stroke={isUp ? '#4ade80' : '#f87171'} strokeWidth={1.5} />
              <text x={x} y={isUp ? y - 12 : y + 16} textAnchor="middle" fill={isUp ? '#4ade80' : '#f87171'} fontSize={8} fontFamily="monospace" fontWeight="bold">
                {isUp ? '▲' : '▼'}{Math.abs(tp.delta)}
              </text>
            </g>
          );
        })}

        {/* 大运交接点特殊标注 */}
        {dayuns.map((dy, i) => {
          if (i === 0) return null;
          const x = ageToX(dy.startAge);
          return (
            <g key={`trans-${i}`}>
              <line x1={x} y1={yTop} x2={x} y2={yTop + LINE_H} stroke="#ffd700" strokeWidth={1} strokeDasharray="4,3" opacity={0.5} />
              <text x={x} y={yTop + LINE_H + 6} textAnchor="middle" fill="#ffd700" fontSize={7} fontFamily="sans-serif" opacity={0.7}>
                {dy.ganZhi}
              </text>
            </g>
          );
        })}

        {/* 关键事件标记（用户+自动检测） */}
        {allEvents.map((evt, i) => {
          const x = ageToX(evt.age);
          const color = evt.type === 'good' ? '#4ade80' : evt.type === 'bad' ? '#f87171' : '#9ca3af';
          const isAuto = evt.source === 'auto';
          return (
            <g key={`evt-${i}`}>
              <line x1={x} y1={yTop + LINE_H - 4} x2={x} y2={yTop + LINE_H + 2} stroke={color} strokeWidth={1.5} />
              <circle cx={x} cy={yTop + LINE_H - 6} r={isAuto ? 2.5 : 3} fill={color} opacity={isAuto ? 0.6 : 0.8} stroke={isAuto ? color : 'none'} strokeWidth={isAuto ? 0.5 : 0} strokeDasharray={isAuto ? '1,1' : undefined} />
              <text x={x} y={yTop + LINE_H + 10} textAnchor="middle" fill={color} fontSize={7} fontFamily="sans-serif" opacity={isAuto ? 0.7 : 1}>
                {evt.label}
              </text>
            </g>
          );
        })}

        {/* 最高分星号 */}
        {maxPt && (
          <g>
            <text x={ageToX(maxPt.age)} y={scoreToY(maxPt.score) - 8} textAnchor="middle" fill="#fbbf24" fontSize={14}>★</text>
            <text x={ageToX(maxPt.age)} y={scoreToY(maxPt.score) - 18} textAnchor="middle" fill="#fbbf24" fontSize={9} fontFamily="monospace">
              {maxPt.score}分/{maxPt.age}岁
            </text>
          </g>
        )}

        {/* 最低分星号 */}
        {minPt && (
          <g>
            <text x={ageToX(minPt.age)} y={scoreToY(minPt.score) + 14} textAnchor="middle" fill="#f87171" fontSize={12}>▼</text>
            <text x={ageToX(minPt.age)} y={scoreToY(minPt.score) + 22} textAnchor="middle" fill="#f87171" fontSize={9} fontFamily="monospace">
              {minPt.score}分/{minPt.age}岁
            </text>
          </g>
        )}

        {/* ── 下区：用神指示条 ── */}
        {(() => {
          const yBase = yTop + LINE_H + GAP;
          return (
            <g>
              {dayuns.map((dy, i) => {
                const detail = details?.[i];
                const match = detail?.yongshenMatch ?? "闲";
                const x1 = ageToX(dy.startAge);
                const x2 = ageToX(Math.min(dy.endAge, MAX_AGE));
                const color = YONGSHEN_COLORS[match] ?? "#6b7280";
                return (
                  <g key={`ys-${i}`}>
                    <rect x={x1} y={yBase} width={x2 - x1} height={YONGSHEN_H} rx={2} fill={color} opacity={0.2} />
                    <rect x={x1} y={yBase} width={x2 - x1} height={2} rx={1} fill={color} opacity={0.6} />
                    <text x={(x1 + x2) / 2} y={yBase + YONGSHEN_H - 3} textAnchor="middle" fill={color} fontSize={9} fontFamily="sans-serif" opacity={0.8}>
                      {match}
                    </text>
                    {/* 用神变化箭头 */}
                    {i > 0 && details?.[i - 1]?.yongshenMatch !== match && (
                      <text x={x1 + 2} y={yBase + YONGSHEN_H / 2 + 3} fill={color} fontSize={9}>↑</text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })()}

        {/* ── X轴年龄刻度 ── */}
        {(() => {
          const yTick = yTop + LINE_H + GAP + YONGSHEN_H + GAP;
          return (
            <g>
              <line x1={MARGIN.left} y1={yTick} x2={MARGIN.left + PLOT_W} y2={yTick} stroke="#333355" strokeWidth={0.5} />
              {Array.from({ length: 11 }, (_, i) => i * 10).map(age => (
                <g key={`tick-${age}`}>
                  <line x1={ageToX(age)} y1={yTick} x2={ageToX(age)} y2={yTick + 4} stroke="#555570" strokeWidth={0.5} />
                  <text x={ageToX(age)} y={yTick + 13} textAnchor="middle" fill="#8888a0" fontSize={10} fontFamily="monospace">{age}</text>
                </g>
              ))}
              <text x={MARGIN.left - 6} y={yTick + 13} textAnchor="end" fill="#8888a0" fontSize={9} fontFamily="sans-serif">年龄</text>
            </g>
          );
        })()}

        {/* ── 当前年龄指示器 ── */}
        {typeof currentAge === "number" && currentAge >= 0 && currentAge <= MAX_AGE && (
          <g>
            <line x1={ageToX(currentAge)} y1={MARGIN.top} x2={ageToX(currentAge)} y2={yTop + LINE_H + GAP + YONGSHEN_H} stroke="#fbbf24" strokeWidth={1.2} />
            <polygon
              points={`${ageToX(currentAge) - 4},${MARGIN.top} ${ageToX(currentAge) + 4},${MARGIN.top} ${ageToX(currentAge)},${MARGIN.top + 6}`}
              fill="#fbbf24"
            />
            <text x={ageToX(currentAge)} y={MARGIN.top - 2} textAnchor="middle" fill="#fbbf24" fontSize={9} fontFamily="monospace">
              当前{currentAge}岁
            </text>
          </g>
        )}

        {/* ── Tooltip ── */}
        {tooltip && (
          <g>
            <line x1={tooltip.x} y1={MARGIN.top} x2={tooltip.x} y2={yTop + LINE_H} stroke="rgba(255,255,255,0.2)" strokeWidth={0.5} />
            <circle cx={tooltip.x} cy={tooltip.y} r={4} fill="#fbbf24" opacity={0.9} />
            <rect
              x={tooltip.x + 8}
              y={tooltip.y - 30}
              width={110}
              height={44}
              rx={4}
              fill="rgba(10,10,26,0.95)"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth={0.8}
            />
            <text x={tooltip.x + 14} y={tooltip.y - 17} fill="#e2e8f0" fontSize={11} fontFamily="sans-serif" fontWeight="bold">
              {tooltip.age}岁 · {tooltip.ganzhi}
            </text>
            <text x={tooltip.x + 14} y={tooltip.y - 4} fill={segColor(tooltip.score)} fontSize={11} fontFamily="monospace">
              评分 {tooltip.score}
            </text>
            {tooltip.tenDeity && (
              <text x={tooltip.x + 14} y={tooltip.y + 8} fill="#94a3b8" fontSize={10} fontFamily="sans-serif">
                {tooltip.tenDeity}
              </text>
            )}
          </g>
        )}
      </svg>

      {/* 流年相互作用详析卡片（点击流年点弹出） */}
      {detail && (
        <div className="mt-2 rounded-xl border border-[#2a2a55] bg-[#0d0d1a] p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="text-[11px] font-bold text-amber-300">
              {detail.age}岁（{detail.year}年）· 流年 {detail.liunianGanZhi} × 大运 {detail.dayunGanZhi}
              <span className={`ml-2 px-1.5 py-px rounded text-[11px] font-sans ${detail.level === "吉" ? "bg-emerald-950/40 text-emerald-400" : detail.level === "凶" ? "bg-rose-950/40 text-rose-400" : "bg-slate-800 text-slate-400"}`}>
                {detail.level} · {detail.score}分
              </span>
            </div>
            <button onClick={() => setDetail(null)} className="text-slate-500 hover:text-slate-300 text-xs px-1" aria-label="关闭">✕</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[10px]">
            <div className="rounded-lg border border-[#222244] bg-[#111126] p-2">
              <div className="text-slate-500 mb-1 font-sans">相互作用关系</div>
              <ul className="space-y-0.5 text-slate-300 font-sans">
                {detail.relChain.map((r, i) => (
                  <li key={i}>· {r}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-[#222244] bg-[#111126] p-2">
              <div className="text-slate-500 mb-1 font-sans">格局影响</div>
              <div className="text-slate-300 leading-relaxed font-sans">{detail.gejuImpact}</div>
              {detail.eventTypes.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {detail.eventTypes.map((t, ti) => (
                    <span key={`${t}-${ti}`} className="px-1.5 py-px rounded bg-amber-950/30 border border-amber-800/30 text-amber-300 font-sans">{t}</span>
                  ))}
                </div>
              )}
              <div className="text-slate-400 mt-1.5 leading-relaxed font-sans">{detail.eventDesc}</div>
            </div>
            <div className="rounded-lg border border-[#222244] bg-[#111126] p-2">
              <div className="text-slate-500 mb-1 font-sans">神煞激活</div>
              {detail.shenshaActive.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {detail.shenshaActive.map((s, si) => (
                    <span key={`${s}-${si}`} className="px-1.5 py-px rounded bg-purple-950/30 border border-purple-800/30 text-purple-300 font-sans">{s}</span>
                  ))}
                </div>
              ) : (
                <div className="text-slate-500 font-sans">本年无流年神煞激活</div>
              )}
              <div className="text-slate-400 mt-1.5 font-sans">
                干支关系：天干<span className="text-amber-300">{detail.ganRel}</span> · 地支<span className="text-amber-300">{detail.zhiRel}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
