/**
 * 五行力量柱状图（SVG）
 * 显示金/木/水/火/土力量分布、日主高亮、用神/忌神标注
 */

import React, { useMemo, useState } from "react";
import type { BaziChart } from "../../engine/bazi/bazi_engine.ts";
import type { BaziScoring } from "../../engine/bazi/bazi_scoring.ts";
import { ZHI_CANG_GAN } from "../../engine/bazi/bazi_engine.ts";
import { FIVE_ELEMENTS } from "../../engine/bazi/ganzhi.ts";
import { WUXING_COLORS } from "../../constants/colors.ts";

// ── Props ─────────────────────────────────────────────────────────────────────

interface WuxingStrengthChartProps {
  chart: BaziChart;
  scoring?: BaziScoring;
  compact?: boolean;  // 缩略模式
  /** 当前大运干支（如"甲子"），可选 */
  dayunGanZhi?: string;
  /** 当前流年干支（如"丙寅"），可选 */
  liunianGanZhi?: string;
}

// ── 五行配置 ──────────────────────────────────────────────────────────────────

const EL_ORDER = ["木", "火", "土", "金", "水"] as const;

const EL_COLOR: Record<string, string> = WUXING_COLORS;

const EL_GRAD_LIGHT: Record<string, string> = {
  "木": "#81c784",
  "火": "#e57373",
  "土": "#e0c080",
  "金": "#ffe082",
  "水": "#64b5f6",
};

const EL_GRAD_ID: Record<string, string> = {
  "木": "woodGrad",
  "火": "fireGrad",
  "土": "earthGrad",
  "金": "metalGrad",
  "水": "waterGrad",
};

const EL_EMOJI: Record<string, string> = {
  "木": "🌿", "火": "🔥", "土": "⛰️", "金": "⚙️", "水": "💧",
};

// ── 力量计算 ──────────────────────────────────────────────────────────────────

function getElement(char: string): string {
  return FIVE_ELEMENTS[char as keyof typeof FIVE_ELEMENTS] || "";
}

function computeStrength(chart: BaziChart): Record<string, number> {
  const strength: Record<string, number> = { "木": 0, "火": 0, "土": 0, "金": 0, "水": 0 };

  // 天干（权重 10）
  const GAN_WEIGHT = 10;
  for (const p of [chart.year, chart.month, chart.day, chart.hour]) {
    const el = getElement(p.gan);
    if (el) strength[el] += GAN_WEIGHT;
  }

  // 地支藏干（本气10 / 中气6 / 余气4）
  const CANG_WEIGHTS = [10, 6, 4];
  for (const p of [chart.year, chart.month, chart.day, chart.hour]) {
    const cangs = ZHI_CANG_GAN[p.zhi] || [];
    for (let i = 0; i < cangs.length; i++) {
      const el = getElement(cangs[i]);
      if (el) strength[el] += CANG_WEIGHTS[i] ?? 4;
    }
  }

  // 月令加权（得令+15 / 得生+10）
  const monthEl = getElement(chart.month.zhi);
  const dayEl = getElement(chart.day.gan);
  if (monthEl === dayEl) strength[dayEl] += 15;
  else if (monthEl) strength[monthEl] += 8;

  return strength;
}

// ── 大运/流年五行计算 ──

function computeGanzhiStrength(ganZhi: string): Record<string, number> {
  const strength: Record<string, number> = { "木": 0, "火": 0, "土": 0, "金": 0, "水": 0 };
  if (ganZhi.length < 2) return strength;
  const gan = ganZhi[0], zhi = ganZhi[1];
  const ganEl = getElement(gan);
  if (ganEl) strength[ganEl] += 10;
  const zhiEl = getElement(zhi);
  if (zhiEl) strength[zhiEl] += 8;
  const cangs = ZHI_CANG_GAN[zhi] || [];
  const weights = [8, 5, 3];
  for (let i = 0; i < cangs.length; i++) {
    const el = getElement(cangs[i]);
    if (el) strength[el] += weights[i] ?? 3;
  }
  return strength;
}

type DisplayMode = 'natal' | 'dayun' | 'liunian' | 'all';

// ── 组件 ──────────────────────────────────────────────────────────────────────

export default function WuxingStrengthChart({ chart, scoring, compact, dayunGanZhi, liunianGanZhi }: WuxingStrengthChartProps) {
  const { strengths, total, maxVal, dayElement, xiElements, jiElements } = useMemo(() => {
    const s = computeStrength(chart);
    const t = Object.values(s).reduce((a, b) => a + b, 0) || 1;
    const m = Math.max(...Object.values(s), 1);
    const de = getElement(chart.day.gan);
    return {
      strengths: s,
      total: t,
      maxVal: m,
      dayElement: de,
      xiElements: scoring?.xiElements ?? [],
      jiElements: scoring?.jiElements ?? [],
    };
  }, [chart, scoring]);

  // 大运/流年五行
  const dayunStrength = useMemo(() => dayunGanZhi ? computeGanzhiStrength(dayunGanZhi) : null, [dayunGanZhi]);
  const liunianStrength = useMemo(() => liunianGanZhi ? computeGanzhiStrength(liunianGanZhi) : null, [liunianGanZhi]);

  // 显示模式切换
  const hasDayun = !!dayunStrength;
  const hasLiunian = !!liunianStrength;
  const [displayMode, setDisplayMode] = useState<DisplayMode>('natal');

  // 叠加后的最大值（用于缩放）
  const effectiveMax = useMemo(() => {
    let max = maxVal;
    if (displayMode === 'dayun' && dayunStrength) {
      for (const el of EL_ORDER) max = Math.max(max, strengths[el], dayunStrength[el]);
    }
    if (displayMode === 'liunian' && liunianStrength) {
      for (const el of EL_ORDER) max = Math.max(max, strengths[el], liunianStrength[el]);
    }
    if (displayMode === 'all') {
      if (dayunStrength) for (const el of EL_ORDER) max = Math.max(max, strengths[el], dayunStrength[el]);
      if (liunianStrength) for (const el of EL_ORDER) max = Math.max(max, strengths[el], liunianStrength[el]);
    }
    return max;
  }, [displayMode, strengths, dayunStrength, liunianStrength, maxVal]);

  // ── 尺寸 ──
  const BAR_H   = compact ? 16 : 22;
  const BAR_GAP = compact ? 5  : 9;
  const LABEL_W = compact ? 40 : 58;
  const VALUE_W = compact ? 52 : 72;
  const CHART_W = compact ? 140 : 220;
  const TOTAL_W = LABEL_W + CHART_W + VALUE_W;
  const TOTAL_H = EL_ORDER.length * (BAR_H + BAR_GAP) + 8;

  // ── 标签角色 ─────────────────────────────────────────────────────────────
  const getRoleTag = (el: string) => {
    if (xiElements.includes(el)) return { label: "用神", color: "#22C55E" };
    if (jiElements.includes(el)) return { label: "忌神", color: "#EF4444" };
    // 喜神：生日主之五行（生我者）
    const shengMap: Record<string, string> = { "木": "水", "火": "木", "土": "火", "金": "土", "水": "金" };
    if (shengMap[dayElement] === el) return { label: "喜神", color: "#3B82F6" };
    return null;
  };

  return (
    <div className="w-full overflow-x-auto custom-scrollbar">
      {/* 显示模式切换按钮 */}
      {(hasDayun || hasLiunian) && !compact && (
        <div className="flex gap-1 mb-2">
          <button
            onClick={() => setDisplayMode('natal')}
            className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
              displayMode === 'natal'
                ? 'bg-amber-600/30 text-amber-300 border border-amber-500/40'
                : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
            }`}
          >
            原局
          </button>
          {hasDayun && (
            <button
              onClick={() => setDisplayMode('dayun')}
              className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
                displayMode === 'dayun'
                  ? 'bg-blue-600/30 text-blue-300 border border-blue-500/40'
                  : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
              }`}
            >
              +大运{dayunGanZhi ? `(${dayunGanZhi})` : ''}
            </button>
          )}
          {hasLiunian && (
            <button
              onClick={() => setDisplayMode('liunian')}
              className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
                displayMode === 'liunian'
                  ? 'bg-purple-600/30 text-purple-300 border border-purple-500/40'
                  : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
              }`}
            >
              +流年{liunianGanZhi ? `(${liunianGanZhi})` : ''}
            </button>
          )}
          {hasDayun && hasLiunian && (
            <button
              onClick={() => setDisplayMode('all')}
              className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
                displayMode === 'all'
                  ? 'bg-amber-600/30 text-amber-200 border border-amber-400/40'
                  : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
              }`}
            >
              全部对比
            </button>
          )}
        </div>
      )}
      <svg
        viewBox={`0 0 ${TOTAL_W} ${TOTAL_H}`}
        width="100%"
        height={TOTAL_H}
        style={{ minWidth: compact ? 200 : 300 }}
      >
        {/* 渐变定义 */}
        <defs>
          {EL_ORDER.map(el => (
            <linearGradient key={el} id={EL_GRAD_ID[el]} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={EL_COLOR[el]} stopOpacity={el === dayElement ? 1 : 0.85} />
              <stop offset="100%" stopColor={EL_GRAD_LIGHT[el]} stopOpacity={0.3} />
            </linearGradient>
          ))}
          {/* 点状填充图案 */}
          <pattern id="dotPattern" width="4" height="4" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="0.8" fill="#a855f7" opacity="0.6" />
          </pattern>
        </defs>
        {EL_ORDER.map((el, i) => {
          const y = i * (BAR_H + BAR_GAP) + 4;
          const val = strengths[el];
          const pct = ((val / total) * 100).toFixed(1);
          const barW = Math.max(0, (val / maxVal) * CHART_W);
          const isDay = el === dayElement;
          const role = getRoleTag(el);
          const color = EL_COLOR[el] || "#aaa";

          return (
            <g key={el}>
              {/* 标签 */}
              <text
                x={LABEL_W - 6}
                y={y + BAR_H / 2 + 4}
                textAnchor="end"
                fill={isDay ? "#ffd700" : "#a0a0b0"}
                fontSize={compact ? 10 : 12}
                fontFamily="sans-serif"
                fontWeight={isDay ? "bold" : "normal"}
              >
                {compact ? el : `${EL_EMOJI[el]} ${el}`}
              </text>

              {/* 日主高亮背景 */}
              {isDay && (
                <rect
                  x={LABEL_W - 2}
                  y={y - 2}
                  width={CHART_W + 4}
                  height={BAR_H + 4}
                  rx={6}
                  fill="none"
                  stroke="rgba(255,215,0,0.25)"
                  strokeWidth={1.5}
                />
              )}

              {/* 背景条 */}
              <rect
                x={LABEL_W}
                y={y}
                width={CHART_W}
                height={BAR_H}
                rx={4}
                fill="rgba(255,255,255,0.04)"
              />

              {/* 数据条 + 大运/流年并排对比柱状图 */}
              {(() => {
                const showDayun = (displayMode === 'dayun' || displayMode === 'all') && dayunStrength;
                const showLiunian = (displayMode === 'liunian' || displayMode === 'all') && liunianStrength;
                const isComparison = !!(showDayun || showLiunian);

                if (!isComparison) {
                  // 原局模式：全宽渐变条 + 柱内数值
                  return (
                    <>
                      <rect x={LABEL_W} y={y} width={barW} height={BAR_H} rx={3}
                        fill={`url(#${EL_GRAD_ID[el]})`} opacity={isDay ? 1 : 0.9} />
                      {barW > 36 && (
                        <text x={LABEL_W + barW - 6} y={y + BAR_H / 2 + 4} textAnchor="end"
                          fill="rgba(0,0,0,0.6)" fontSize={compact ? 8 : 10}
                          fontFamily="monospace" fontWeight="bold">{val}</text>
                      )}
                    </>
                  );
                }

                // 对比模式：并排柱状图
                const barCount = 1 + (showDayun ? 1 : 0) + (showLiunian ? 1 : 0);
                const slotW = CHART_W / barCount;
                const subGap = 2;
                const subBarW = slotW - subGap;

                const natalW = Math.max(0, (val / effectiveMax) * subBarW);
                const dyVal = showDayun ? (dayunStrength![el] || 0) : 0;
                const dyW = Math.max(0, (dyVal / effectiveMax) * subBarW);
                const lnVal = showLiunian ? (liunianStrength![el] || 0) : 0;
                const lnW = Math.max(0, (lnVal / effectiveMax) * subBarW);

                // 变化指示颜色
                const deltaColor = (ov: number) => ov > val ? '#4ade80' : ov < val ? '#f87171' : '#9ca3af';
                const deltaArrow = (ov: number) => ov > val ? '↑' : ov < val ? '↓' : '→';

                return (
                  <>
                    {/* 原局柱 */}
                    <rect x={LABEL_W} y={y} width={natalW} height={BAR_H} rx={2}
                      fill={`url(#${EL_GRAD_ID[el]})`} opacity={isDay ? 1 : 0.9} />
                    {natalW > 18 && (
                      <text x={LABEL_W + natalW / 2} y={y + BAR_H / 2 + 4} textAnchor="middle"
                        fill="rgba(0,0,0,0.65)" fontSize={9} fontFamily="monospace" fontWeight="bold">{val}</text>
                    )}

                    {/* 大运柱 */}
                    {showDayun && (
                      <>
                        <rect x={LABEL_W + slotW} y={y} width={dyW} height={BAR_H} rx={2}
                          fill={EL_COLOR[el]} opacity={0.3} stroke={EL_COLOR[el]} strokeWidth={1}
                          strokeDasharray="4,2" />
                        {dyW > 18 && (
                          <text x={LABEL_W + slotW + dyW / 2} y={y + BAR_H / 2 + 4} textAnchor="middle"
                            fill="#ddd" fontSize={9} fontFamily="monospace" fontWeight="bold">{dyVal}</text>
                        )}
                        {/* 变化指示 */}
                        {dyVal > 0 && (
                          <text x={LABEL_W + slotW + subBarW / 2} y={y + BAR_H + 8} textAnchor="middle"
                            fill={deltaColor(dyVal)} fontSize={7} fontFamily="monospace" fontWeight="bold">
                            {deltaArrow(dyVal)}{Math.abs(dyVal - val)}
                          </text>
                        )}
                      </>
                    )}

                    {/* 流年柱 */}
                    {showLiunian && (
                      <>
                        <rect x={LABEL_W + slotW * (showDayun ? 2 : 1)} y={y} width={lnW} height={BAR_H} rx={2}
                          fill={EL_COLOR[el]} opacity={0.15} stroke={EL_COLOR[el]} strokeWidth={1}
                          strokeDasharray="2,2" />
                        <rect x={LABEL_W + slotW * (showDayun ? 2 : 1)} y={y} width={lnW} height={BAR_H} rx={2}
                          fill="url(#dotPattern)" opacity={0.4} />
                        {lnW > 18 && (
                          <text x={LABEL_W + slotW * (showDayun ? 2 : 1) + lnW / 2} y={y + BAR_H / 2 + 4} textAnchor="middle"
                            fill="#ddd" fontSize={9} fontFamily="monospace" fontWeight="bold">{lnVal}</text>
                        )}
                        {/* 变化指示 */}
                        {lnVal > 0 && (
                          <text x={LABEL_W + slotW * (showDayun ? 2 : 1) + subBarW / 2} y={y + BAR_H + 8} textAnchor="middle"
                            fill={deltaColor(lnVal)} fontSize={7} fontFamily="monospace" fontWeight="bold">
                            {deltaArrow(lnVal)}{Math.abs(lnVal - val)}
                          </text>
                        )}
                      </>
                    )}
                  </>
                );
              })()}

              {/* 右侧百分比数值 */}
              <text
                x={LABEL_W + CHART_W + 6}
                y={y + BAR_H / 2 + 1}
                fill={isDay ? "#ffd700" : "#7a7a90"}
                fontSize={compact ? 9 : 11}
                fontFamily="monospace"
                fontWeight="bold"
              >
                {pct}%
              </text>

              {/* 用神/忌神/喜神标注线 */}
              {role && !compact && (
                <text
                  x={LABEL_W + CHART_W + VALUE_W - 2}
                  y={y + BAR_H / 2 + 3}
                  textAnchor="end"
                  fill={role.color}
                  fontSize={10}
                  fontFamily="sans-serif"
                  fontWeight="bold"
                >
                  ←{role.label}
                </text>
              )}

              {/* 日主标记 */}
              {isDay && !compact && (
                <text
                  x={LABEL_W + CHART_W + VALUE_W - 2}
                  y={y + BAR_H / 2 + (role ? -6 : 3)}
                  textAnchor="end"
                  fill="#ffd700"
                  fontSize={8}
                  fontFamily="sans-serif"
                >
                  ← 日主
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* 底部说明 */}
      {!compact && (
        <div className="flex flex-wrap gap-2 mt-2 pt-2 border-t border-slate-800/50 text-[11px] text-slate-500">
          <span>总力量：{total}</span>
          <span>日主：
            <span className="text-amber-400 font-bold">{dayElement}</span>
            （{strengths[dayElement]}）
          </span>
          {xiElements.length > 0 && (
            <span>喜用：
              {xiElements.map(e => (
                <span key={e} className="text-emerald-400 font-bold">{e}</span>
              )).reduce<React.ReactNode[]>((acc, el, i) => i === 0 ? [el] : [...acc, "·", el], [])}
            </span>
          )}
          {jiElements.length > 0 && (
            <span>忌神：
              {jiElements.map(e => (
                <span key={e} className="text-red-400 font-bold">{e}</span>
              )).reduce<React.ReactNode[]>((acc, el, i) => i === 0 ? [el] : [...acc, "·", el], [])}
            </span>
          )}
        </div>
      )}

      {/* 图例 */}
      {!compact && displayMode !== 'natal' && (
        <div className="flex items-center gap-4 mt-1.5 text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <span className="inline-block w-4 h-2 rounded-sm bg-amber-500/70" />
            原局（实色）
          </span>
          {(displayMode === 'dayun' || displayMode === 'all') && hasDayun && (
            <span className="flex items-center gap-1">
              <span className="inline-block w-4 h-2 rounded-sm border border-blue-400/60" style={{ background: 'rgba(59,130,246,0.2)', borderStyle: 'dashed' }} />
              大运（虚线）
            </span>
          )}
          {(displayMode === 'liunian' || displayMode === 'all') && hasLiunian && (
            <span className="flex items-center gap-1">
              <span className="inline-block w-4 h-2 rounded-sm border border-purple-400/60" style={{ background: 'repeating-linear-gradient(90deg, rgba(168,85,247,0.3) 0px, rgba(168,85,247,0.3) 1px, transparent 1px, transparent 3px)' }} />
              流年（点状）
            </span>
          )}
          <span className="flex items-center gap-1">
            <span className="text-emerald-400 font-bold">↑</span>增强
            <span className="text-red-400 font-bold ml-1">↓</span>减弱
          </span>
        </div>
      )}
    </div>
  );
}
