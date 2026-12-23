/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七维 SVG 雷达图
 *
 * 维度：月令 / 根气 / 透干帮扶 / 合冲刑害 / 调候 / 神煞影响 / 用神匹配
 * 三层同心七边形网格 + 数据填充区 + 顶点标注 + 中心总分
 * 支持大运/流年叠加对比
 */

import React, { useMemo, useState } from "react";
import type { BaziScoring } from "../../engine/bazi/bazi_scoring.ts";

// ── 常量 ──────────────────────────────────────────────────────────────────

const CX = 150;
const CY = 150;
const R_MAX = 110;
const SIDES = 7;
const ANGLE_OFFSET = -Math.PI / 2; // 第一顶点朝上

interface DimDef {
  key: string;
  label: string;
  max: number;
  color: string;
}

const DIMS: DimDef[] = [
  { key: "yueling",          label: "月令",     max: 30, color: "#ffd700" },
  { key: "genqi",            label: "根气",     max: 30, color: "#ff6b6b" },
  { key: "touganbangfu",     label: "透干帮扶", max: 20, color: "#4a9eff" },
  { key: "hechongxinghai",   label: "合冲刑害", max: 10, color: "#9b59b6" },
  { key: "tiaohou",          label: "调候",     max: 8,  color: "#51cf66" },
  { key: "shensha",          label: "神煞影响", max: 10, color: "#f97316" },
  { key: "yongshen",         label: "用神匹配", max: 10, color: "#06b6d4" },
];

// ── 几何辅助 ─────────────────────────────────────────────────────────────

function polarToXY(angle: number, r: number): [number, number] {
  return [CX + r * Math.cos(angle), CY + r * Math.sin(angle)];
}

function vertexAngle(i: number): number {
  return ANGLE_OFFSET + (2 * Math.PI * i) / SIDES;
}

function polygonPath(r: number): string {
  return Array.from({ length: SIDES }, (_, i) => {
    const [x, y] = polarToXY(vertexAngle(i), r);
    return `${i === 0 ? "M" : "L"} ${x} ${y}`;
  }).join(" ") + " Z";
}

function dataPolygonPath(vals: number[]): string {
  return Array.from({ length: SIDES }, (_, i) => {
    const ratio = Math.max(0, Math.min(1, vals[i] / DIMS[i].max));
    const r = ratio * R_MAX;
    const [x, y] = polarToXY(vertexAngle(i), r);
    return `${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(" ") + " Z";
}

// 标签对齐策略：根据顶点位置决定 textAnchor，避免与图形重叠
function getLabelAnchor(i: number): { anchor: "middle" | "start" | "end"; dx: number; dy: number } {
  const angle = vertexAngle(i);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  // 顶部顶点
  if (i === 0) return { anchor: "middle", dx: 0, dy: -8 };
  // 右侧顶点 (cos > 0.1)
  if (cosA > 0.1) return { anchor: "start", dx: 4, dy: sinA > 0.3 ? 6 : 0 };
  // 左侧顶点 (cos < -0.1)
  if (cosA < -0.1) return { anchor: "end", dx: -4, dy: sinA > 0.3 ? 6 : 0 };
  // 底部顶点
  return { anchor: "middle", dx: 0, dy: 10 };
}

// ── 数据提取 ──────────────────────────────────────────────────────────────

function extractValues(scoring: BaziScoring): number[] {
  // 神煞影响：shenshaScore 范围 ±20，映射到 0-10
  const shenshaNorm = Math.max(0, Math.min(10, (scoring.shenshaScore + 20) / 4));

  // 用神匹配：根据 dayunDetails 中"喜"大运占比，无 dayunDetails 时基于喜用元素数量推算
  let yongshenVal = 5; // 默认中值
  if (scoring.dayunDetails && scoring.dayunDetails.length > 0) {
    const xiCount = scoring.dayunDetails.filter(d => d.yongshenMatch === "喜").length;
    const total = scoring.dayunDetails.length;
    yongshenVal = Math.round((xiCount / total) * 10);
  } else {
    // 从喜用元素数量粗估
    const xiLen = scoring.xiElements?.length ?? 0;
    yongshenVal = Math.min(10, xiLen * 3 + 2);
  }

  return [
    Math.max(0, scoring.yuelingScore),
    Math.max(0, scoring.genqiScore),
    Math.max(0, scoring.touganbangfuScore),
    Math.max(0, scoring.hechongxinghaiScore),
    Math.max(0, scoring.tiaohouScore),
    shenshaNorm,
    yongshenVal,
  ];
}

/**
 * 基于当前大运/流年评分估算各维度偏移值
 * 使用大运评分与原局评分的比例关系来调整各维度
 */
function estimateOverlayValues(baseValues: number[], overlayScore: number, baseScore: number): number[] {
  if (!baseScore || baseScore <= 0) return baseValues.map(() => 0);
  const ratio = overlayScore / baseScore;
  return baseValues.map((v, i) => {
    // 合冲刑害和用神匹配受大运/流年影响更大
    const sensitivity = i === 3 ? 1.5 : i === 6 ? 1.8 : i === 5 ? 1.2 : 0.7;
    const adjusted = v * (1 + (ratio - 1) * sensitivity);
    return Math.max(0, Math.min(DIMS[i].max, adjusted));
  });
}

type RadarMode = 'natal' | 'dayun' | 'liunian' | 'all';

// ── 主组件 ──────────────────────────────────────────────────────────────

interface BaziRadarChartProps {
  scoring: BaziScoring;
  /** 当前大运评分（可选） */
  dayunScore?: number;
  /** 当前流年评分（可选） */
  liunianScore?: number;
  /** 当前大运干支（可选） */
  dayunGanZhi?: string;
  /** 当前流年干支（可选） */
  liunianGanZhi?: string;
}

export default function BaziRadarChart({ scoring, dayunScore, liunianScore, dayunGanZhi, liunianGanZhi }: BaziRadarChartProps) {
  const values = useMemo(() => extractValues(scoring), [scoring]);
  const [mode, setMode] = useState<RadarMode>('natal');

  // 大运/流年叠加数据
  const dayunValues = useMemo(() => {
    if (dayunScore == null) return null;
    return estimateOverlayValues(values, dayunScore, scoring.score || 70);
  }, [values, dayunScore, scoring.score]);

  const liunianValues = useMemo(() => {
    if (liunianScore == null) return null;
    return estimateOverlayValues(values, liunianScore, scoring.score || 70);
  }, [values, liunianScore, scoring.score]);

  const hasDayun = dayunValues !== null;
  const hasLiunian = liunianValues !== null;

  // 数据多边形路径
  const dataPath = useMemo(() => dataPolygonPath(values), [values]);
  const dayunPath = useMemo(() => dayunValues ? dataPolygonPath(dayunValues) : null, [dayunValues]);
  const liunianPath = useMemo(() => liunianValues ? dataPolygonPath(liunianValues) : null, [liunianValues]);

  // 总分（归一化到 0-100）
  const totalMax = DIMS.reduce((s, d) => s + d.max, 0);
  const totalVal = values.reduce((s, v) => s + v, 0);
  const totalPct = Math.round((totalVal / totalMax) * 100);

  // 叠加层总分
  const overlayTotal = (vals: number[] | null) => vals ? Math.round((vals.reduce((s, v) => s + v, 0) / totalMax) * 100) : null;
  const dayunPct = overlayTotal(dayunValues);
  const liunianPct = overlayTotal(liunianValues);

  // 三层网格：33%虚线灰色, 66%虚线灰色, 100%实线浅灰色
  const gridConfigs = [
    { level: 0.33, dasharray: "3,3", stroke: "rgba(255,255,255,0.08)", strokeWidth: 0.5 },
    { level: 0.66, dasharray: "3,3", stroke: "rgba(255,255,255,0.08)", strokeWidth: 0.5 },
    { level: 1.0,  dasharray: "none", stroke: "rgba(255,255,255,0.15)", strokeWidth: 1 },
  ];

  return (
    <div className="flex flex-col items-center gap-2">
      {/* 切换按钮 */}
      {(hasDayun || hasLiunian) && (
        <div className="flex gap-1">
          <button
            onClick={() => setMode('natal')}
            className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
              mode === 'natal'
                ? 'bg-blue-600/30 text-blue-300 border border-blue-500/40'
                : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
            }`}
          >
            原局
          </button>
          {hasDayun && (
            <button
              onClick={() => setMode('dayun')}
              className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
                mode === 'dayun'
                  ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                  : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
              }`}
            >
              +大运{dayunGanZhi ? `(${dayunGanZhi})` : ''}
            </button>
          )}
          {hasLiunian && (
            <button
              onClick={() => setMode('liunian')}
              className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
                mode === 'liunian'
                  ? 'bg-purple-600/30 text-purple-300 border border-purple-500/40'
                  : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
              }`}
            >
              +流年{liunianGanZhi ? `(${liunianGanZhi})` : ''}
            </button>
          )}
          {hasDayun && hasLiunian && (
            <button
              onClick={() => setMode('all')}
              className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
                mode === 'all'
                  ? 'bg-amber-600/30 text-amber-200 border border-amber-400/40'
                  : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
              }`}
            >
              全部对比
            </button>
          )}
        </div>
      )}

      <svg viewBox="0 0 300 300" width="100%" preserveAspectRatio="xMidYMid meet">
        {/* 网格层 */}
        {gridConfigs.map((cfg, li) => (
          <path
            key={`grid-${li}`}
            d={polygonPath(R_MAX * cfg.level)}
            fill="none"
            stroke={cfg.stroke}
            strokeWidth={cfg.strokeWidth}
            strokeDasharray={cfg.dasharray === "none" ? undefined : cfg.dasharray}
          />
        ))}

        {/* 轴线 */}
        {DIMS.map((_, i) => {
          const [x, y] = polarToXY(vertexAngle(i), R_MAX);
          return (
            <line key={`axis-${i}`} x1={CX} y1={CY} x2={x} y2={y} stroke="rgba(255,255,255,0.08)" strokeWidth={0.5} />
          );
        })}

        {/* 原局数据填充区域：半透明蓝色 */}
        <path d={dataPath} fill="rgba(59,130,246,0.2)" stroke="#3B82F6" strokeWidth={2} strokeLinejoin="round" />

        {/* 大运叠加层（虚线绿色） */}
        {(mode === 'dayun' || mode === 'all') && dayunPath && (
          <path d={dayunPath} fill="rgba(16,185,129,0.12)" stroke="#10b981" strokeWidth={1.8} strokeDasharray="6,3" strokeLinejoin="round" />
        )}

        {/* 流年叠加层（虚线紫色） */}
        {(mode === 'liunian' || mode === 'all') && liunianPath && (
          <path d={liunianPath} fill="rgba(168,85,247,0.12)" stroke="#a855f7" strokeWidth={1.8} strokeDasharray="4,4" strokeLinejoin="round" />
        )}

        {/* 原局数据点 */}
        {DIMS.map((dim, i) => {
          const ratio = Math.max(0, Math.min(1, values[i] / dim.max));
          const r = ratio * R_MAX;
          const [x, y] = polarToXY(vertexAngle(i), r);
          return <circle key={`dot-${i}`} cx={x} cy={y} r={3.5} fill={dim.color} stroke="#0a0a1a" strokeWidth={1.5} />;
        })}

        {/* 大运数据点 */}
        {(mode === 'dayun' || mode === 'all') && dayunValues && DIMS.map((dim, i) => {
          const ratio = Math.max(0, Math.min(1, dayunValues[i] / dim.max));
          const r = ratio * R_MAX;
          const [x, y] = polarToXY(vertexAngle(i), r);
          return <circle key={`dy-dot-${i}`} cx={x} cy={y} r={2.5} fill="#10b981" stroke="#0a0a1a" strokeWidth={1} />;
        })}

        {/* 流年数据点 */}
        {(mode === 'liunian' || mode === 'all') && liunianValues && DIMS.map((dim, i) => {
          const ratio = Math.max(0, Math.min(1, liunianValues[i] / dim.max));
          const r = ratio * R_MAX;
          const [x, y] = polarToXY(vertexAngle(i), r);
          return <circle key={`ln-dot-${i}`} cx={x} cy={y} r={2.5} fill="#a855f7" stroke="#0a0a1a" strokeWidth={1} />;
        })}

        {/* 顶点标注（防重叠）+ 分数 */}
        {DIMS.map((dim, i) => {
          const labelR = R_MAX + 20;
          const [lx, ly] = polarToXY(vertexAngle(i), labelR);
          const { anchor, dx, dy } = getLabelAnchor(i);
          const val = values[i].toFixed(1);
          return (
            <g key={`label-${i}`}>
              <text
                x={lx + dx}
                y={ly + dy - 4}
                textAnchor={anchor}
                fill="#a0a0b0"
                fontSize={9}
                fontFamily="sans-serif"
                fontWeight="bold"
              >
                {dim.label}
              </text>
              <text
                x={lx + dx}
                y={ly + dy + 8}
                textAnchor={anchor}
                fill={dim.color}
                fontSize={9}
                fontFamily="monospace"
                fontWeight="bold"
              >
                {val}/{dim.max}
              </text>
            </g>
          );
        })}

        {/**
          * B5636 —— **中心数字必须是"全站唯一总分"**（P0：用户实测同一张盘出现 84 / 80 / 49 三个总分）。
          *
          * 47 号问题：这里原来是 `totalPct = 七维原始分之和 / 118 * 100`
          * —— 一个**只属于雷达图**的归一化，与 `scoring.score`（扶抑/格局/神煞加权后 stretch 到 0-100）
          * 完全不同的公式，却被标成"综合分"。现在中心显示 `scoring.score`，
          * 七边形只作**维度轮廓**（并明确标注它不构成总分）。
          */}
        <text x={CX} y={CY - 6} textAnchor="middle" fill="#e2e8f0" fontSize={20} fontFamily="monospace" fontWeight="bold">
          {Math.round(scoring.score)}
        </text>
        <text x={CX} y={CY + 8} textAnchor="middle" fill="#6b7280" fontSize={8} fontFamily="sans-serif">
          八字总分
        </text>
      </svg>

      {/* 图例 */}
      {mode !== 'natal' && (
        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <span className="inline-block w-3 h-0.5 bg-blue-500" />
            原局轮廓(${totalPct})
          </span>
          {(mode === 'dayun' || mode === 'all') && dayunPct !== null && (
            <span className="flex items-center gap-1">
              <span className="inline-block w-3 h-0.5 border-t border-dashed border-emerald-500" />
              大运({dayunPct})
            </span>
          )}
          {(mode === 'liunian' || mode === 'all') && liunianPct !== null && (
            <span className="flex items-center gap-1">
              <span className="inline-block w-3 h-0.5 border-t border-dashed border-purple-500" />
              流年({liunianPct})
            </span>
          )}
        </div>
      )}

      {/* 底部维度条形图例 */}
      <div className="w-full grid grid-cols-7 gap-1 px-2">
        {DIMS.map((dim, i) => {
          const pct = ((values[i] / dim.max) * 100).toFixed(0);
          return (
            <div key={dim.key} className="flex flex-col items-center gap-0.5">
              <div className="w-full bg-slate-950 rounded-full h-1 overflow-hidden">
                <div className="h-1 rounded-full" style={{ width: `${pct}%`, backgroundColor: dim.color }} />
              </div>
              <span className="text-[11px] font-mono" style={{ color: dim.color }}>{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
