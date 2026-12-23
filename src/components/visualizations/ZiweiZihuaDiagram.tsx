/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数·自化/互化/交驰关系可视化
 * 12宫格缩略图，自化=宫内循环箭头，互化=宫间双向箭头，交驰=多宫虚线多边形
 */

import React, { useMemo } from "react";
import type { ZiHuaResult } from "../../engine/ziwei/ziwei_zihua.ts";
import { LUCK_COLORS } from "../../constants/colors.ts";

interface Props {
  results: ZiHuaResult[];
}

const HUA_COLORS: Record<string, string> = {
  "禄": "#2ECC71",
  "权": "#F39C12",
  "科": "#3498DB",
  "忌": LUCK_COLORS['大凶'],
};

const PALACE_ORDER = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];
const PALACE_SHORT = ["命", "兄", "夫", "子", "财", "疾", "迁", "交", "官", "田", "福", "父"];

// 4x3 grid layout
const GRID_COLS = 4;
const GRID_ROWS = 3;
const CELL_W = 100;
const CELL_H = 80;
const CELL_PAD = 8;
const GRID_X = 15;
const GRID_Y = 15;

function palaceToGridIndex(name: string): number {
  const idx = PALACE_ORDER.indexOf(name);
  return idx >= 0 ? idx : 0;
}

function gridIndexToXY(idx: number): { x: number; y: number; cx: number; cy: number } {
  const col = idx % GRID_COLS;
  const row = Math.floor(idx / GRID_COLS);
  const x = GRID_X + col * (CELL_W + CELL_PAD);
  const y = GRID_Y + row * (CELL_H + CELL_PAD);
  return { x, y, cx: x + CELL_W / 2, cy: y + CELL_H / 2 };
}

export default function ZiweiZihuaDiagram({ results }: Props) {
  const { ziHua, huHua, jiaoChi } = useMemo(() => {
    const zi: ZiHuaResult[] = [];
    const hu: ZiHuaResult[] = [];
    const jc: ZiHuaResult[] = [];
    for (const r of results) {
      if (r.type.startsWith("自化")) zi.push(r);
      else if (r.type.startsWith("互化")) hu.push(r);
      else if (r.type.startsWith("交驰")) jc.push(r);
    }
    return { ziHua: zi, huHua: hu, jiaoChi: jc };
  }, [results]);

  // High severity set
  const highSevPalaces = useMemo(() => {
    const set = new Set<number>();
    for (const r of results) {
      if (r.severity === "high") set.add(r.palaceIndex);
    }
    return set;
  }, [results]);

  if (!results || results.length === 0) {
    return (
      <div className="text-[11px] text-slate-500 italic py-4 text-center">
        暂无自化/互化/交驰数据
      </div>
    );
  }

  const totalW = GRID_X * 2 + GRID_COLS * (CELL_W + CELL_PAD) - CELL_PAD;
  const totalH = GRID_Y * 2 + GRID_ROWS * (CELL_H + CELL_PAD) - CELL_PAD + 20;

  return (
    <div className="w-full">
      {/* 脉冲动画样式 */}
      <style>{`
        @keyframes ziwei-pulse {
          0%, 100% { stroke-opacity: 0.4; }
          50% { stroke-opacity: 1; }
        }
        .ziwei-pulse-border { animation: ziwei-pulse 1.5s ease-in-out infinite; }
      `}</style>

      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        width="100%"
        preserveAspectRatio="xMidYMid meet"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* 12宫格 */}
        {PALACE_ORDER.map((name, idx) => {
          const { x, y } = gridIndexToXY(idx);
          const isHighSev = highSevPalaces.has(idx);
          return (
            <g key={idx}>
              <rect
                x={x} y={y} width={CELL_W} height={CELL_H} rx={6}
                fill="rgba(255,255,255,0.03)"
                stroke={isHighSev ? LUCK_COLORS['大凶'] : "rgba(255,255,255,0.1)"}
                strokeWidth={isHighSev ? 1.5 : 0.8}
                className={isHighSev ? "ziwei-pulse-border" : ""}
              />
              <text x={x + 8} y={y + 14} fontSize={9} fontWeight="bold" fill="#a0a0b0">
                {PALACE_SHORT[idx]}
              </text>
            </g>
          );
        })}

        {/* 自化标记：宫内循环箭头 */}
        {ziHua.map((r, i) => {
          const idx = palaceToGridIndex(r.palace);
          const { cx, cy } = gridIndexToXY(idx);
          const color = HUA_COLORS[r.huaType] || "#888";
          const arrowR = 12;
          // 循环箭头：270度圆弧 + 箭头
          const startAngle = -Math.PI / 4;
          const endAngle = startAngle + Math.PI * 1.5;
          const x1 = cx + arrowR * Math.cos(startAngle);
          const y1 = cy + 4 + arrowR * Math.sin(startAngle);
          const x2 = cx + arrowR * Math.cos(endAngle);
          const y2 = cy + 4 + arrowR * Math.sin(endAngle);
          return (
            <g key={`zi-${i}`}>
              <path
                d={`M ${x1} ${y1} A ${arrowR} ${arrowR} 0 1 1 ${x2} ${y2}`}
                fill="none"
                stroke={color}
                strokeWidth={1.5}
                strokeLinecap="round"
              />
              {/* 箭头头部 */}
              <polygon
                points={`${x2},${y2} ${x2 - 4},${y2 - 3} ${x2 + 2},${y2 - 5}`}
                fill={color}
              />
              {/* 化类型文字 */}
              <text x={cx} y={cy + 26} fontSize={7} fontWeight="bold" fill={color} textAnchor="middle">
                {r.huaType}
              </text>
            </g>
          );
        })}

        {/* 互化标记：宫间双向箭头 */}
        {huHua.map((r, i) => {
          const idxA = palaceToGridIndex(r.palace);
          const idxB = r.relatedPalaces.length > 0 ? palaceToGridIndex(r.relatedPalaces[0]) : -1;
          if (idxB < 0) return null;
          const posA = gridIndexToXY(idxA);
          const posB = gridIndexToXY(idxB);
          const color = HUA_COLORS[r.huaType] || "#888";
          const mx = (posA.cx + posB.cx) / 2;
          const my = (posA.cy + posB.cy) / 2;
          const angle = Math.atan2(posB.cy - posA.cy, posB.cx - posA.cx);
          const offset = 5;
          const ox = offset * Math.sin(angle);
          const oy = -offset * Math.cos(angle);
          return (
            <g key={`hu-${i}`}>
              <line
                x1={posA.cx + ox} y1={posA.cy + oy}
                x2={posB.cx + ox} y2={posB.cy + oy}
                stroke={color} strokeWidth={1.2} opacity={0.7}
              />
              {/* 正向箭头 */}
              <polygon
                points={`${posB.cx + ox},${posB.cy + oy} ${posB.cx + ox - 5 * Math.cos(angle - 0.5)},${posB.cy + oy - 5 * Math.sin(angle - 0.5)} ${posB.cx + ox - 5 * Math.cos(angle + 0.5)},${posB.cy + oy - 5 * Math.sin(angle + 0.5)}`}
                fill={color} opacity={0.8}
              />
              {/* 反向箭头 */}
              <polygon
                points={`${posA.cx + ox},${posA.cy + oy} ${posA.cx + ox + 5 * Math.cos(angle - 0.5)},${posA.cy + oy + 5 * Math.sin(angle - 0.5)} ${posA.cx + ox + 5 * Math.cos(angle + 0.5)},${posA.cy + oy + 5 * Math.sin(angle + 0.5)}`}
                fill={color} opacity={0.8}
              />
              <text x={mx} y={my - 4} fontSize={7} fill={color} textAnchor="middle" fontWeight="bold">
                互{r.huaType}
              </text>
            </g>
          );
        })}

        {/* 交驰标记：多宫虚线多边形 */}
        {jiaoChi.map((r, i) => {
          const allPalaces = [r.palace, ...r.relatedPalaces];
          const points = allPalaces.map((p) => {
            const idx = palaceToGridIndex(p);
            const pos = gridIndexToXY(idx);
            return `${pos.cx},${pos.cy}`;
          });
          const color = HUA_COLORS[r.huaType] || "#9b59b6";
          return (
            <polygon
              key={`jc-${i}`}
              points={points.join(" ")}
              fill="none"
              stroke={color}
              strokeWidth={1.5}
              strokeDasharray="6,3"
              opacity={0.6}
            />
          );
        })}
      </svg>

      {/* 底部文字列表 */}
      <div className="flex flex-col gap-1 mt-1 px-1">
        {ziHua.length > 0 && (
          <div className="text-[11px]">
            <span className="text-rose-400 font-bold">自化：</span>
            {ziHua.map((r, i) => (
              <span key={i} className="text-slate-400 mr-2">
                {r.palace}·{r.huaType}
                {r.severity === "high" && <span className="text-rose-400 ml-0.5">!</span>}
              </span>
            ))}
          </div>
        )}
        {huHua.length > 0 && (
          <div className="text-[11px]">
            <span className="text-amber-400 font-bold">互化：</span>
            {huHua.map((r, i) => (
              <span key={i} className="text-slate-400 mr-2">
                {r.palace}↔{r.relatedPalaces[0]}·{r.huaType}
              </span>
            ))}
          </div>
        )}
        {jiaoChi.length > 0 && (
          <div className="text-[11px]">
            <span className="text-violet-400 font-bold">交驰：</span>
            {jiaoChi.map((r, i) => (
              <span key={i} className="text-slate-400 mr-2">
                {r.palace}+{r.relatedPalaces.join("+")}·{r.huaType}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
