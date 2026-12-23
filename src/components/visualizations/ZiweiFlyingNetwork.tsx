/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数·宫位飞化互涉网络可视化
 * 12宫位节点圆形布局，飞化弧线连接，悬停显示详情
 */

import React, { useMemo, useState } from "react";
import type { PalaceInteraction } from "../../engine/ziwei/ziwei_palace_flying.ts";
import { LUCK_COLORS } from "../../constants/colors.ts";

interface Props {
  interactions: PalaceInteraction[];
  keyFlyings: PalaceInteraction[];
  summary: string;
}

const HUA_COLORS: Record<string, string> = {
  "禄": "#2ECC71",
  "权": "#F39C12",
  "科": "#3498DB",
  "忌": "#E74C3C",
};

const PALACE_NAMES_SHORT = ["命", "兄", "夫", "子", "财", "疾", "迁", "交", "官", "田", "福", "父"];
const PALACE_ORDER = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];

function palaceToIndex(name: string): number {
  return PALACE_ORDER.indexOf(name);
}

function palaceShortName(name: string): string {
  const idx = palaceToIndex(name);
  return idx >= 0 ? PALACE_NAMES_SHORT[idx] : name.slice(0, 1);
}

const CX = 250;
const CY = 250;
const R = 180;
const NODE_R = 24;

interface HoverInfo {
  x: number;
  y: number;
  palaceA: string;
  palaceB: string;
  flyings: string;
  analysis: string;
  netEffect: string;
}

interface ArcData {
  fromIdx: number;
  toIdx: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  cx: number;
  cy: number;
  color: string;
  isKey: boolean;
  strokeWidth: number;
  huaTypes: ("忌" | "禄" | "权" | "科")[];
  palaceA: string;
  palaceB: string;
  flyings: string;
  analysis: string;
  netEffect: "neutral" | "positive" | "negative";
}

export default function ZiweiFlyingNetwork({ interactions, keyFlyings, summary }: Props) {
  const [hover, setHover] = useState<HoverInfo | null>(null);

  const nodePositions = useMemo(() => {
    return PALACE_ORDER.map((name, i) => {
      const angle = (i * 2 * Math.PI) / 12 - Math.PI / 2;
      return {
        name,
        short: PALACE_NAMES_SHORT[i],
        x: CX + R * Math.cos(angle),
        y: CY + R * Math.sin(angle),
        isMing: i === 0,
      };
    });
  }, []);

  // Build a set of key flying pairs for highlighting
  const keySet = useMemo(() => {
    const set = new Set<string>();
    for (const inter of keyFlyings) {
      set.add(`${inter.palaceAIndex}-${inter.palaceBIndex}`);
    }
    return set;
  }, [keyFlyings]);

  const arcs = useMemo(() => {
    return interactions.map((inter) => {
      const fromIdx = inter.palaceAIndex;
      const toIdx = inter.palaceBIndex;
      const from = nodePositions[fromIdx];
      const to = nodePositions[toIdx];
      if (!from || !to) return null;

      const isKey = keySet.has(`${fromIdx}-${toIdx}`);
      const huaTypes = [...new Set(inter.flyings.map((f) => f.huaType))];
      const mainHua = huaTypes[0] || "忌";
      const color = HUA_COLORS[mainHua] || "#888";

      // Quadratic bezier: control point offset towards center
      const mx = (from.x + to.x) / 2;
      const my = (from.y + to.y) / 2;
      const cx2 = mx + (CX - mx) * 0.6;
      const cy2 = my + (CY - my) * 0.6;

      return {
        fromIdx,
        toIdx,
        fromX: from.x,
        fromY: from.y,
        toX: to.x,
        toY: to.y,
        cx: cx2,
        cy: cy2,
        color,
        isKey,
        strokeWidth: isKey ? 2.5 : 1.2,
        huaTypes,
        palaceA: inter.palaceA,
        palaceB: inter.palaceB,
        flyings: inter.flyings.map((f) => `${f.huaType}(${f.star})`).join("、"),
        analysis: inter.analysis,
        netEffect: inter.netEffect,
      };
    }).filter((a): a is ArcData => a !== null);
  }, [interactions, nodePositions, keySet]);

  if (!interactions || interactions.length === 0) {
    return (
      <div className="text-[11px] text-slate-500 italic py-4 text-center">
        暂无飞化互涉数据
      </div>
    );
  }

  return (
    <div className="w-full">
      <svg
        viewBox="0 0 500 500"
        width="100%"
        preserveAspectRatio="xMidYMid meet"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* 弧线 */}
        {arcs.map((arc, i) => (
          <path
            key={i}
            d={`M ${arc.fromX} ${arc.fromY} Q ${arc.cx} ${arc.cy} ${arc.toX} ${arc.toY}`}
            fill="none"
            stroke={arc.color}
            strokeWidth={arc.strokeWidth}
            opacity={arc.isKey ? 0.85 : 0.4}
            strokeLinecap="round"
            style={{ cursor: "pointer" }}
            onMouseEnter={(e) => {
              const svg = e.currentTarget.closest("svg");
              if (!svg) return;
              const rect = svg.getBoundingClientRect();
              setHover({
                x: arc.cx,
                y: arc.cy,
                palaceA: arc.palaceA,
                palaceB: arc.palaceB,
                flyings: arc.flyings,
                analysis: arc.analysis,
                netEffect: arc.netEffect,
              });
            }}
            onMouseLeave={() => setHover(null)}
          />
        ))}

        {/* 箭头标记（简化：在终点画小三角） */}
        {arcs.filter((a) => a.isKey).map((arc, i) => {
          const angle = Math.atan2(arc.toY - arc.cy, arc.toX - arc.cx);
          const arrowLen = 8;
          const ax1 = arc.toX - NODE_R * Math.cos(angle);
          const ay1 = arc.toY - NODE_R * Math.sin(angle);
          const ax2 = ax1 - arrowLen * Math.cos(angle - 0.4);
          const ay2 = ay1 - arrowLen * Math.sin(angle - 0.4);
          const ax3 = ax1 - arrowLen * Math.cos(angle + 0.4);
          const ay3 = ay1 - arrowLen * Math.sin(angle + 0.4);
          return (
            <polygon
              key={`arrow-${i}`}
              points={`${ax1},${ay1} ${ax2},${ay2} ${ax3},${ay3}`}
              fill={arc.color}
              opacity={0.8}
            />
          );
        })}

        {/* 12宫节点 */}
        {nodePositions.map((node, i) => (
          <g key={i}>
            <circle
              cx={node.x}
              cy={node.y}
              r={NODE_R}
              fill={node.isMing ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.05)"}
              stroke={node.isMing ? "#ffd700" : "rgba(255,255,255,0.15)"}
              strokeWidth={node.isMing ? 2 : 1}
            />
            <text
              x={node.x}
              y={node.y + 1}
              fontSize={12}
              fontWeight="bold"
              fill={node.isMing ? "#ffd700" : "#a0a0b0"}
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {node.short}
            </text>
          </g>
        ))}

        {/* 图例 */}
        {[
          { label: "化禄", color: HUA_COLORS["禄"] },
          { label: "化权", color: HUA_COLORS["权"] },
          { label: "化科", color: HUA_COLORS["科"] },
          { label: "化忌", color: HUA_COLORS["忌"] },
        ].map((item, i) => (
          <g key={i}>
            <rect x={150 + i * 55} y={475} width={10} height={10} rx={2} fill={item.color} opacity={0.8} />
            <text x={163 + i * 55} y={484} fontSize={9} fill="#a0a0b0">{item.label}</text>
          </g>
        ))}

        {/* 悬停详情浮层 */}
        {hover && (
          <foreignObject
            x={Math.min(hover.x - 80, 340)}
            y={Math.max(hover.y - 70, 10)}
            width={160}
            height={100}
            xmlns="http://www.w3.org/1999/xhtml"
          >
            <div
              style={{
                background: "rgba(10,10,30,0.95)",
                border: "1px solid rgba(147,112,219,0.4)",
                borderRadius: 8,
                padding: "6px 8px",
                fontSize: 9,
                color: "#c0c0d0",
                lineHeight: 1.4,
              }}
            >
              <div style={{ fontWeight: "bold", color: "#ddd", marginBottom: 2 }}>
                {hover.palaceA} → {hover.palaceB}
                <span style={{ marginLeft: 6, color: hover.netEffect === "positive" ? LUCK_COLORS['吉'] : hover.netEffect === "negative" ? LUCK_COLORS['大凶'] : "#888" }}>
                  {hover.netEffect === "positive" ? "吉" : hover.netEffect === "negative" ? "凶" : "平"}
                </span>
              </div>
              <div style={{ color: "#9b59b6", marginBottom: 2 }}>{hover.flyings}</div>
              <div style={{ color: "#8a8aaa" }}>{hover.analysis.slice(0, 60)}</div>{/* trunc-ok: 悬停分析文本裁剪到 60 字（非列表） */}
            </div>
          </foreignObject>
        )}
      </svg>

      {/* 底部摘要 */}
      <div className="mt-1 px-1 text-[10px] text-slate-400 italic">{summary}</div>
    </div>
  );
}
