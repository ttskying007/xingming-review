/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * HepanChartSVG — 七政四余双盘叠加圆图
 *
 * 外圈：甲方七政星曜（按黄经角度）＋十二地支宫分割线
 * 内圈：乙方七政星曜（按黄经角度）
 * 相位连线：双方关键星曜（金/木/日/月）间的合/拱/冲/刑
 *
 * 输入 qizhengSynastry.aspects 为文本条目，此处按星名重新计算相位连线。
 */

import React from "react";
import type { SynastryResult } from "../../engine/synastry_engine.ts";

interface HepanChartSVGProps {
  qa?: { stars?: Record<string, { longitude: number }> };
  qb?: { stars?: Record<string, { longitude: number }> };
  result: SynastryResult;
}

const SIZE = 320;
const CENTER = SIZE / 2;
const R_A = 118; // 外圈（甲方）半径
const R_B = 74;  // 内圈（乙方）半径

const STAR_COLORS: Record<string, string> = {
  "太阳": "#fbbf24", "太阴": "#c4b5fd", "水星": "#38bdf8", "金星": "#f9a8d4",
  "火星": "#f87171", "木星": "#4ade80", "土星": "#fbbf24", "罗睺": "#fb923c",
  "计都": "#94a3b8", "紫气": "#a3e635", "月孛": "#22d3ee",
};

const KEY_STARS = ["太阳", "太阴", "金星", "木星", "火星", "土星", "水星"];

function polar(r: number, deg: number): { x: number; y: number } {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: CENTER + r * Math.cos(rad), y: CENTER + r * Math.sin(rad) };
}

function diff360(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
}

export default function HepanChartSVG({ qa, qb, result }: HepanChartSVGProps) {
  const aStars = qa?.stars ?? {};
  const bStars = qb?.stars ?? {};
  const q = result.qizhengSynastry;
  const hasData = Object.keys(aStars).length > 0 && Object.keys(bStars).length > 0;

  // 相位连线（双方关键星配对，与引擎 aspectBetween 同规则）
  const aspectLines: { x1: number; y1: number; x2: number; y2: number; type: string; color: string }[] = [];
  if (hasData) {
    for (const saName of KEY_STARS) {
      const sa = aStars[saName];
      if (!sa) continue;
      for (const sbName of KEY_STARS) {
        const sb = bStars[sbName];
        if (!sb) continue;
        const d = diff360(sa.longitude, sb.longitude);
        let type: string | null = null;
        if (d <= 8) type = "合";
        else if (Math.abs(d - 180) <= 6) type = "冲";
        else if (Math.abs(d - 120) <= 6) type = "拱";
        else if (Math.abs(d - 90) <= 5) type = "刑";
        if (!type) continue;
        const pa = polar(R_A, sa.longitude);
        const pb = polar(R_B, sb.longitude);
        aspectLines.push({
          x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y,
          type,
          color: type === "合" ? "#4ade80" : type === "拱" ? "#38bdf8" : type === "冲" ? "#f87171" : "#fbbf24",
        });
      }
    }
  }

  // 十二地支宫分割（每 30° 一格，子=0°）
  const branches = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const palaceTick = branches.map((b, i) => {
    const a1 = polar(R_A + 16, i * 30);
    const a2 = polar(R_A - 4, i * 30);
    return { label: b, x: a1.x, y: a1.y, x2: a2.x, y2: a2.y };
  });

  // 甲方星点（外圈）
  const aPoints = Object.entries(aStars).filter(([n]) => STAR_COLORS[n]).map(([n, s]) => {
    const p = polar(R_A, s.longitude);
    return { name: n, x: p.x, y: p.y, color: STAR_COLORS[n] };
  });
  // 乙方星点（内圈）
  const bPoints = Object.entries(bStars).filter(([n]) => STAR_COLORS[n]).map(([n, s]) => {
    const p = polar(R_B, s.longitude);
    return { name: n, x: p.x, y: p.y, color: STAR_COLORS[n] };
  });

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={SIZE} height={SIZE} className="shrink-0">
        {/* 背景 */}
        <circle cx={CENTER} cy={CENTER} r={R_A + 18} fill="#030612" stroke="#1e293b" strokeWidth={1} />
        {/* 十二宫分割线 */}
        {palaceTick.map((t, i) => (
          <g key={i}>
            <line x1={t.x2} y1={t.y2} x2={polar(R_A, i * 30).x} y2={polar(R_A, i * 30).y} stroke="#1e293b" strokeWidth={1} />
            <text x={t.x} y={t.y} textAnchor="middle" dominantBaseline="middle" fontSize="10" fill="#64748b">
              {t.label}
            </text>
          </g>
        ))}
        {/* 内圈 */}
        <circle cx={CENTER} cy={CENTER} r={R_B} fill="#070b18" stroke="#334155" strokeWidth={1} strokeDasharray="4 3" />
        {/* 相位连线 */}
        {aspectLines.map((l, i) => (
          <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={l.color} strokeWidth={1.2} strokeDasharray={l.type === "冲" ? "5 3" : undefined} opacity={0.75} />
        ))}
        {/* 甲方星曜（外圈） */}
        {aPoints.map((p) => (
          <g key={`a-${p.name}`}>
            <circle cx={p.x} cy={p.y} r={5} fill={p.color} stroke="#0f172a" strokeWidth={1.5} />
            <text x={p.x} y={p.y - 8} textAnchor="middle" fontSize="8.5" fontWeight="bold" fill={p.color}>
              {p.name}
            </text>
          </g>
        ))}
        {/* 乙方星曜（内圈） */}
        {bPoints.map((p) => (
          <g key={`b-${p.name}`}>
            <circle cx={p.x} cy={p.y} r={4} fill={p.color} stroke="#f8fafc" strokeWidth={1} />
            <text x={p.x} y={p.y + 12} textAnchor="middle" fontSize="8" fill={p.color}>
              {p.name}
            </text>
          </g>
        ))}
        {/* 中央分数 */}
        <text x={CENTER} y={CENTER - 6} textAnchor="middle" fontSize="28" fontWeight="bold" fill="#f59e0b">
          {q?.score ?? "--"}
        </text>
        <text x={CENTER} y={CENTER + 16} textAnchor="middle" fontSize="9" fill="#94a3b8">
          七政合盘分
        </text>
      </svg>
      {/* 图例 */}
      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> 甲方</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-white inline-block" /> 乙方</span>
        <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-green-400 inline-block" /> 合</span>
        <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-sky-400 inline-block" /> 拱</span>
        <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-red-400 inline-block" /> 冲</span>
        <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-amber-400 inline-block" /> 刑</span>
      </div>
      {!hasData && <p className="text-xs text-slate-500">（七政排盘不可用，仅展示相位文本）</p>}
    </div>
  );
}
