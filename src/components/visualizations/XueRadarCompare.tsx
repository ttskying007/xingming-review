/**
 * V6 可视化提升 — 五穴五维雷达对比图
 *
 * 将 5 个候选穴位的五维评分（龙/砂/水/穴/向）叠加到同一 SVG 雷达图，
 * 一眼对比各穴强弱维度，辅助选穴决策。
 * 维度顺序（顺时针从顶）：龙 → 砂 → 水 → 穴 → 向（与评分口径一致）
 */

import React, { useMemo } from 'react';

export interface XueRadarItem {
  label: string;
  scores: { dragon: number; sand: number; water: number; xue: number; facing: number };
  score: number;
}

interface XueRadarCompareProps {
  items: XueRadarItem[];
  activeIndex?: number;
  className?: string;
}

const CX = 160;
const CY = 160;
const R_MAX = 120;
const SIDES = 5;
const DIMS = ['龙', '砂', '水', '穴', '向'];
const COLORS = ['#ffd700', '#4fc3f7', '#81c784', '#f48fb1', '#ba68c8', '#ffb74d'];

function polygonPoints(values: number[], rMax: number): string {
  const pts: string[] = [];
  for (let i = 0; i < SIDES; i++) {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / SIDES;
    const v = Math.max(0, Math.min(100, values[i] ?? 0));
    const r = (v / 100) * rMax;
    pts.push(`${(CX + r * Math.cos(angle)).toFixed(1)},${(CY + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function XueRadarCompare({ items, activeIndex = 0, className }: XueRadarCompareProps) {
  const { gridRings, axisLines, labelPts } = useMemo(() => {
    const rings = [25, 50, 75, 100].map(p => ({
      pts: polygonPoints([p, p, p, p, p], R_MAX),
      pct: p,
    }));
    const axes: { x1: number; y1: number; x2: number; y2: number }[] = [];
    const labels: { x: number; y: number; label: string }[] = [];
    for (let i = 0; i < SIDES; i++) {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / SIDES;
      axes.push({
        x1: CX, y1: CY,
        x2: CX + R_MAX * Math.cos(angle),
        y2: CY + R_MAX * Math.sin(angle),
      });
      labels.push({
        x: CX + (R_MAX + 16) * Math.cos(angle),
        y: CY + (R_MAX + 16) * Math.sin(angle),
        label: DIMS[i],
      });
    }
    return { gridRings: rings, axisLines: axes, labelPts: labels };
  }, []);

  if (!items || items.length === 0) return null;

  return (
    <div className={className ?? ''} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <svg width={320} height={320} viewBox={`0 0 ${CX * 2} ${CY * 2}`} style={{ background: 'rgba(7,11,26,0.5)', borderRadius: 8 }}>
        {/* 网格环 */}
        {gridRings.map(r => (
          <polygon key={r.pct} points={r.pts} fill={r.pct === 100 ? 'rgba(217,119,6,0.05)' : 'none'}
            stroke="rgba(148,163,184,0.35)" strokeWidth={0.8} strokeDasharray={r.pct === 100 ? undefined : '3,3'} />
        ))}
        {/* 轴线 */}
        {axisLines.map((a, i) => (
          <line key={i} x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke="rgba(148,163,184,0.4)" strokeWidth={0.8} />
        ))}
        {/* 维度标签 */}
        {labelPts.map((l, i) => (
          <text key={i} x={l.x} y={l.y + 4} textAnchor="middle" fontSize={13} fill="#e2e8f0" fontWeight={600}>{l.label}</text>
        ))}
        {/* 各穴多边形（最前绘制 active） */}
        {items.map((it, idx) => {
          const pts = polygonPoints(
            [it.scores.dragon, it.scores.sand, it.scores.water, it.scores.xue, it.scores.facing],
            R_MAX,
          );
          const color = COLORS[idx % COLORS.length];
          const isActive = idx === activeIndex;
          return (
            <polygon key={idx} points={pts}
              fill={color} fillOpacity={isActive ? 0.28 : 0.1}
              stroke={color} strokeWidth={isActive ? 2.2 : 1.2}
              strokeDasharray={isActive ? undefined : '4,3'} />
          );
        })}
        {/* 中心总分 */}
        <text x={CX} y={CY + 5} textAnchor="middle" fontSize={13} fill="#fbbf24" fontWeight={700}>
          {Number.isFinite(Number(items[activeIndex]?.score)) ? `${Math.round(Number(items[activeIndex]?.score))}分` : ''}
        </text>
      </svg>
      {/* 图例 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {items.map((it, idx) => {
          const color = COLORS[idx % COLORS.length];
          const isActive = idx === activeIndex;
          return (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, opacity: isActive ? 1 : 0.75 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: color, display: 'inline-block' }} />
              <span style={{ color: isActive ? '#fbbf24' : '#cbd5e1', fontWeight: isActive ? 700 : 400 }}>
                #{idx + 1} {it.label} · {Math.round(it.score)}分
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default XueRadarCompare;
