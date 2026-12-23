/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极卦象可视化组件 — 增强版
 * - 多卦并排：本命卦+值年卦+值月卦+大限卦 同时展示
 * - 卦变链：本命卦→值年卦→值月卦 用箭头连接
 * - 完整分析面板：卦辞+彖辞+大象传+体用关系+变爻解读+吉凶判定
 * - 时间轴：前后10年卦序+卦气分走势
 * - 六爻SVG绘制（阳爻/阴爻/变爻高亮+闪烁动画）
 */

import React, { useState, useMemo, useCallback } from "react";
import type { HuangjiResult } from "../../engine/types.ts";
import { HEXAGRAM_MAP, TRIGRAM_ELEMENT } from "../../engine/huangji/huangji_hexagrams.ts";
import type { YaoText, ExpandedYaoText } from "../../engine/huangji/huangji_yao_texts.ts";
import { WUXING_COLORS, LUCK_COLORS } from "../../constants/colors.ts";

// ── 类型 ─────────────────────────────────────────────────────

interface HexagramVisualizationProps {
  huangjiResult: HuangjiResult;
  currentYear?: number;
}

type GuaMode = "natal" | "annual" | "monthly" | "dayun" | "compare";

// ── 八卦爻位数据（从下到上3爻, 1=阳, 0=阴） ──────────────────
const TRIGRAM_BITS: Record<string, number[]> = {
  乾: [1, 1, 1], 兑: [1, 1, 0], 离: [1, 0, 1], 震: [1, 0, 0],
  巽: [0, 1, 1], 坎: [0, 1, 0], 艮: [0, 0, 1], 坤: [0, 0, 0],
};

/** 获取六爻 (1-6 从下到上) */
function getHexagramLines(upper: string, lower: string): number[] {
  const lo = TRIGRAM_BITS[lower] || [0, 0, 0];
  const up = TRIGRAM_BITS[upper] || [0, 0, 0];
  return [...lo, ...up];
}

// ── 常量 ──────────────────────────────────────────────────────

const SVG_W = 140;
const SVG_H = 180;
const LINE_W = 80;
const LINE_H = 4;
const GAP_Y = 24;
const START_Y = 22;
const START_X = (SVG_W - LINE_W) / 2;
const BROKEN_GAP = 8;

const YAO_LABELS = ["初", "二", "三", "四", "五", "上"];

const YANG_COLOR = "#D4AF37";
const YIN_COLOR = "#94A3B8";
const BIAN_COLOR = "#EF4444";

const MODE_LABELS: Record<Exclude<GuaMode, "compare">, string> = {
  natal: "本命卦",
  annual: "值年卦",
  monthly: "值月卦",
  dayun: "大限卦",
};

// ── 子组件：单卦SVG ──────────────────────────────────────────

function MiniHexagramSVG({
  upper,
  lower,
  bianYao,
  guaName,
  guaDesc,
  onClick,
  borderColor,
  compact,
}: {
  upper: string;
  lower: string;
  bianYao: number;
  guaName: string;
  guaDesc?: string;
  onClick?: () => void;
  borderColor?: string;
  compact?: boolean;
}) {
  const w = compact ? 90 : SVG_W;
  const h = compact ? 110 : SVG_H;
  const lw = compact ? 60 : LINE_W;
  const gy = compact ? 15 : GAP_Y;
  const sy = compact ? 12 : START_Y;
  const sx = (w - lw) / 2;
  const bg = compact ? 8 : BROKEN_GAP;
  const lines = getHexagramLines(upper, lower);

  return (
    <div className="relative cursor-pointer flex flex-col items-center" onClick={onClick}>
      {borderColor && (
        <div
          className="absolute -left-1 -top-1 -right-1 -bottom-1 rounded-lg border-2 pointer-events-none"
          style={{ borderColor }}
        />
      )}
      <svg width={w} height={h}>
        <style>{`@keyframes yaoPulse{0%,100%{opacity:1}50%{opacity:0.5}}.yao-pulse{animation:yaoPulse 1.2s ease-in-out infinite}`}</style>
        {lines.map((line, idx) => {
          const y = h - sy - idx * gy;
          const isYang = line === 1;
          const isBian = bianYao === idx + 1;
          const color = isBian ? BIAN_COLOR : isYang ? YANG_COLOR : YIN_COLOR;
          const halfW = (lw - bg) / 2;
          return (
            <g key={idx} className={isBian ? "yao-pulse" : ""}>
              {isYang ? (
                <line x1={sx} y1={y} x2={sx + lw} y2={y} stroke={color} strokeWidth={LINE_H} strokeLinecap="round" />
              ) : (
                <>
                  <line x1={sx} y1={y} x2={sx + halfW} y2={y} stroke={color} strokeWidth={LINE_H} strokeLinecap="round" />
                  <line x1={sx + halfW + bg} y1={y} x2={sx + lw} y2={y} stroke={color} strokeWidth={LINE_H} strokeLinecap="round" />
                </>
              )}
            </g>
          );
        })}
      </svg>
      <div className="text-center mt-0.5">
        <span className="text-[10px] text-slate-200 font-bold">{guaName}</span>
        {guaDesc && (
          <div className="text-[11px] text-slate-500 leading-tight max-w-[80px] truncate">{guaDesc}</div>
        )}
      </div>
    </div>
  );
}

// ── 子组件：阴阳消长指示器 ──────────────────────────────────

function YinyangBar({ lines }: { lines: number[] }) {
  const yangCount = lines.filter((l) => l === 1).length;
  const yinCount = 6 - yangCount;
  const ratio = yangCount / 6;
  const barH = 120;
  const barW = 14;

  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[11px] text-slate-500">阳{yangCount}</span>
      <svg width={barW + 4} height={barH + 4}>
        <rect x={2} y={2} width={barW} height={barH} rx={3} fill="#1e293b" stroke="#334155" strokeWidth={0.5} />
        <rect
          x={2}
          y={2 + barH * (1 - ratio)}
          width={barW}
          height={barH * ratio}
          rx={3}
          fill="url(#yangGrad)"
        />
        <defs>
          <linearGradient id="yangGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>
        </defs>
      </svg>
      <span className="text-[11px] text-slate-500">阴{yinCount}</span>
    </div>
  );
}

// ── 子组件：时间轴（增强版：前后10年+卦气分） ────────────────

function TimelineAxis({
  yearlyScores,
  currentYear,
}: {
  yearlyScores: HuangjiResult["yearlyScores"];
  currentYear: number;
}) {
  if (!yearlyScores?.length) return null;

  const windowYears = yearlyScores.filter(
    (ys) => Math.abs(ys.year - currentYear) <= 10
  );
  if (windowYears.length === 0) return null;

  const barW = 24;
  const gap = 4;
  const maxH = 50;
  const maxScore = 100;
  const totalW = windowYears.length * (barW + gap);

  return (
    <div className="mt-3">
      <div className="text-[10px] text-slate-500 mb-1.5">卦序时间轴（前后10年 · 卦气分走势）</div>
      <div className="overflow-x-auto custom-scrollbar">
        <svg width={Math.max(totalW + 10, 300)} height={maxH + 50}>
          {/* 基线 */}
          <line x1={0} y1={maxH + 10} x2={totalW} y2={maxH + 10} stroke="#334155" strokeWidth={1} />
          {/* 连接线（卦气趋势线） */}
          <polyline
            fill="none"
            stroke="#6366f1"
            strokeWidth={1}
            strokeOpacity={0.5}
            points={windowYears.map((ys, i) => {
              const x = i * (barW + gap) + barW / 2;
              const h = (ys.finalScore / maxScore) * maxH;
              return `${x},${maxH + 10 - h}`;
            }).join(" ")}
          />
          {windowYears.map((ys, i) => {
            const x = i * (barW + gap);
            const h = (ys.finalScore / maxScore) * maxH;
            const energyH = (ys.energy / maxScore) * maxH;
            const isCurrent = ys.year === currentYear;
            const barColor = isCurrent
              ? "#8b5cf6"
              : ys.finalScore >= 70
                ? LUCK_COLORS['吉']
                : ys.finalScore >= 50
                  ? LUCK_COLORS['平']
                  : LUCK_COLORS['大凶'];
            return (
              <g key={ys.year}>
                {/* 卦气分（浅色底条） */}
                <rect
                  x={x + 2}
                  y={maxH + 10 - energyH}
                  width={barW - 4}
                  height={energyH}
                  rx={2}
                  fill="#334155"
                  opacity={0.3}
                />
                {/* 最终分（实色条） */}
                <rect
                  x={x + 2}
                  y={maxH + 10 - h}
                  width={barW - 4}
                  height={h}
                  rx={2}
                  fill={barColor}
                  opacity={isCurrent ? 1 : 0.6}
                />
                {isCurrent && (
                  <rect
                    x={x}
                    y={maxH + 10 - h - 2}
                    width={barW}
                    height={h + 4}
                    rx={3}
                    fill="none"
                    stroke="#a78bfa"
                    strokeWidth={1.5}
                    strokeDasharray="3,2"
                  />
                )}
                <text
                  x={x + barW / 2}
                  y={maxH + 22}
                  textAnchor="middle"
                  fontSize="7"
                  fill={isCurrent ? "#c4b5fd" : "#64748b"}
                  className="select-none"
                >
                  {ys.year}
                </text>
                <text
                  x={x + barW / 2}
                  y={maxH + 32}
                  textAnchor="middle"
                  fontSize="6"
                  fill="#475569"
                  className="select-none"
                >
                  {ys.gua}
                </text>
                <text
                  x={x + barW / 2}
                  y={maxH + 42}
                  textAnchor="middle"
                  fontSize="6"
                  fill="#64748b"
                  className="select-none font-mono"
                >
                  气{ys.energy}
                </text>
                <text
                  x={x + barW / 2}
                  y={maxH + 10 - h - 3}
                  textAnchor="middle"
                  fontSize="7"
                  fill={barColor}
                  className="select-none font-mono"
                >
                  {ys.finalScore}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

// ── 子组件：爻辞弹窗 ──────────────────────────────────────────

function YaoDetailModal({
  yaoText,
  expandedText,
  onClose,
}: {
  yaoText: YaoText | null;
  expandedText: ExpandedYaoText | null;
  onClose: () => void;
}) {
  if (!yaoText) return null;
  const detail = expandedText?.detailedInterpretation;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="rounded-xl border border-[#1a1a3e] bg-[#0a0a1a] p-4 max-w-md w-full mx-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-bold text-slate-200">
            {yaoText.hexagramName}卦 · {yaoText.yaoLabel}
          </h4>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-lg leading-none">×</button>
        </div>

        <div className="space-y-3 text-[11px]">
          <div className="p-2 rounded bg-slate-950/60 border border-slate-900/40">
            <div className="text-[11px] text-violet-400 font-bold mb-1">爻辞</div>
            <p className="text-slate-300 leading-relaxed">{yaoText.originalText}</p>
          </div>
          <div className="p-2 rounded bg-slate-950/60 border border-slate-900/40">
            <div className="text-[11px] text-indigo-400 font-bold mb-1">象辞</div>
            <p className="text-slate-300 leading-relaxed">{yaoText.xiangText}</p>
          </div>
          <div className="p-2 rounded bg-slate-950/60 border border-slate-900/40">
            <div className="text-[11px] text-emerald-400 font-bold mb-1">现代解读</div>
            <p className="text-slate-300 leading-relaxed">{yaoText.interpretation}</p>
          </div>
          {detail && (
            <>
              <div className="p-2 rounded bg-slate-950/60 border border-slate-900/40">
                <div className="text-[11px] text-amber-400 font-bold mb-1">事业</div>
                <p className="text-slate-400">{detail.career}</p>
              </div>
              <div className="p-2 rounded bg-slate-950/60 border border-slate-900/40">
                <div className="text-[11px] text-sky-400 font-bold mb-1">财运</div>
                <p className="text-slate-400">{detail.wealth}</p>
              </div>
              <div className="p-2 rounded bg-slate-950/60 border border-slate-900/40">
                <div className="text-[11px] text-rose-400 font-bold mb-1">婚姻</div>
                <p className="text-slate-400">{detail.marriage}</p>
              </div>
              <div className="p-2 rounded bg-slate-950/60 border border-slate-900/40">
                <div className="text-[11px] text-teal-400 font-bold mb-1">健康</div>
                <p className="text-slate-400">{detail.health}</p>
              </div>
              {expandedText?.tuanText && (
                <div className="p-2 rounded bg-slate-950/60 border border-slate-900/40">
                  <div className="text-[11px] text-fuchsia-400 font-bold mb-1">彖辞</div>
                  <p className="text-slate-400">{expandedText.tuanText}</p>
                </div>
              )}
            </>
          )}
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-600">吉凶分：{yaoText.fortuneLevel}/10</span>
            <span className="text-[11px] text-slate-600">{yaoText.yaoType === "yang" ? "阳爻" : "阴爻"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 子组件：完整卦分析面板 ────────────────────────────────────

function GuaAnalysisPanel({
  guaName,
  huangjiResult,
  mode,
  onClose,
}: {
  guaName: string;
  huangjiResult: HuangjiResult;
  mode: GuaMode;
  onClose: () => void;
}) {
  const hex = HEXAGRAM_MAP[guaName];
  if (!hex) return null;

  const tiElement = HEXAGRAM_MAP[huangjiResult.natalGua]?.element || TRIGRAM_ELEMENT[huangjiResult.upperTrigram] || "土";
  const yongElement = hex.element || TRIGRAM_ELEMENT[hex.upperTrigram] || "土";

  // 五行生克关系
  const ELEMENT_GEN: Record<string, string> = { "木": "火", "火": "土", "土": "金", "金": "水", "水": "木" };
  const ELEMENT_KE: Record<string, string> = { "木": "土", "土": "水", "水": "火", "火": "金", "金": "木" };
  let tiyongRel = "比和";
  let tiyongColor = "text-slate-400";
  if (ELEMENT_GEN[tiElement] === yongElement) { tiyongRel = "体生用（泄）"; tiyongColor = "text-amber-400"; }
  else if (ELEMENT_GEN[yongElement] === tiElement) { tiyongRel = "用生体（益）"; tiyongColor = "text-emerald-400"; }
  else if (ELEMENT_KE[tiElement] === yongElement) { tiyongRel = "体克用（得）"; tiyongColor = "text-sky-400"; }
  else if (ELEMENT_KE[yongElement] === tiElement) { tiyongRel = "用克体（损）"; tiyongColor = "text-rose-400"; }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="rounded-xl border border-[#1a1a3e] bg-[#0a0a1a] p-4 max-w-lg w-full mx-4 shadow-2xl max-h-[85vh] overflow-y-auto custom-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-bold text-slate-200">
            第{hex.number}卦 · {hex.name} · {MODE_LABELS[mode as keyof typeof MODE_LABELS] || "卦象"}
          </h4>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-lg leading-none">×</button>
        </div>

        <div className="space-y-3 text-[11px]">
          {/* 卦辞 */}
          <div className="p-2.5 rounded bg-slate-950/60 border border-violet-900/30">
            <div className="text-[11px] text-violet-400 font-bold mb-1">卦辞</div>
            <p className="text-slate-200 leading-relaxed">{hex.description}</p>
          </div>

          {/* 彖辞 + 大象传 (from expandedYaoTexts) */}
          {huangjiResult.expandedYaoTexts && huangjiResult.expandedYaoTexts.length > 0 && (
            <div className="p-2.5 rounded bg-slate-950/60 border border-fuchsia-900/30">
              <div className="text-[11px] text-fuchsia-400 font-bold mb-1">彖辞</div>
              <p className="text-slate-300 leading-relaxed">
                {huangjiResult.expandedYaoTexts[0]?.tuanText || "暂无彖辞数据"}
              </p>
            </div>
          )}

          {/* 基础信息网格 */}
          <div className="grid grid-cols-3 gap-2 text-[10px]">
            <div className="p-1.5 rounded bg-slate-950/40 text-center">
              <span className="text-slate-500">上卦</span>
              <span className="text-slate-300 block">{hex.upperTrigram}({TRIGRAM_ELEMENT[hex.upperTrigram]})</span>
            </div>
            <div className="p-1.5 rounded bg-slate-950/40 text-center">
              <span className="text-slate-500">下卦</span>
              <span className="text-slate-300 block">{hex.lowerTrigram}({TRIGRAM_ELEMENT[hex.lowerTrigram]})</span>
            </div>
            <div className="p-1.5 rounded bg-slate-950/40 text-center">
              <span className="text-slate-500">五行</span>
              <span className="text-slate-300 block">{hex.element}</span>
            </div>
            <div className="p-1.5 rounded bg-slate-950/40 text-center">
              <span className="text-slate-500">方位</span>
              <span className="text-slate-300 block">{hex.direction}</span>
            </div>
            <div className="p-1.5 rounded bg-slate-950/40 text-center">
              <span className="text-slate-500">卦气分</span>
              <span className={`font-mono block ${hex.energy >= 70 ? "text-emerald-400" : hex.energy >= 50 ? "text-amber-400" : "text-rose-400"}`}>
                {hex.energy}
              </span>
            </div>
            <div className="p-1.5 rounded bg-slate-950/40 text-center">
              <span className="text-slate-500">吉凶</span>
              <span className={`block ${hex.nature === "ji" ? "text-emerald-400" : hex.nature === "xiong" ? "text-rose-400" : "text-slate-400"}`}>
                {hex.nature === "ji" ? "吉" : hex.nature === "xiong" ? "凶" : "平"}
              </span>
            </div>
          </div>

          {/* 体用关系详析 */}
          <div className="p-2.5 rounded bg-slate-950/60 border border-slate-900/40">
            <div className="text-[11px] text-amber-400 font-bold mb-1.5">体用关系详析</div>
            <div className="flex items-center gap-3 text-[10px]">
              <div className="p-1.5 rounded bg-blue-950/30 border border-blue-900/30">
                <span className="text-blue-400 font-bold">体</span>
                <span className="text-slate-300 ml-1">{huangjiResult.natalGua}</span>
                <span className="text-slate-500 ml-1">({tiElement})</span>
              </div>
              <span className="text-slate-600">→</span>
              <div className="p-1.5 rounded bg-orange-950/30 border border-orange-900/30">
                <span className="text-orange-400 font-bold">用</span>
                <span className="text-slate-300 ml-1">{guaName}</span>
                <span className="text-slate-500 ml-1">({yongElement})</span>
              </div>
            </div>
            <p className={`mt-1.5 font-bold ${tiyongColor}`}>{tiyongRel}</p>
            {huangjiResult.tiyong && (
              <p className="text-slate-400 mt-1">{huangjiResult.tiyong.relation}</p>
            )}
            {huangjiResult.fullTiyong && (
              <div className="mt-1.5 flex items-center gap-2">
                <span className="text-slate-500">综合判定:</span>
                <span className={`font-bold ${
                  huangjiResult.fullTiyong.overallFortune === "大吉" || huangjiResult.fullTiyong.overallFortune === "吉"
                    ? "text-emerald-400"
                    : huangjiResult.fullTiyong.overallFortune === "凶" || huangjiResult.fullTiyong.overallFortune === "大凶"
                      ? "text-rose-400"
                      : "text-amber-400"
                }`}>
                  {huangjiResult.fullTiyong.overallFortune}
                </span>
              </div>
            )}
          </div>

          {/* 变爻解读 */}
          {huangjiResult.bianYao > 0 && huangjiResult.yaoTexts && (
            <div className="p-2.5 rounded bg-slate-950/60 border border-rose-900/20">
              <div className="text-[11px] text-rose-400 font-bold mb-1.5">变爻解读（第{huangjiResult.bianYao}爻动）</div>
              {huangjiResult.yaoTexts
                .filter(yt => yt.yaoPosition === huangjiResult.bianYao)
                .map((yt, i) => (
                  <div key={i} className="space-y-1">
                    <p className="text-slate-300">{yt.originalText}</p>
                    <p className="text-slate-400 text-[10px]">{yt.interpretation}</p>
                  </div>
                ))}
            </div>
          )}

          {/* 领域影响（体用分析各维度） */}
          {huangjiResult.fullTiyong?.analysis && (
            <div className="p-2.5 rounded bg-slate-950/60 border border-slate-900/40">
              <div className="text-[11px] text-teal-400 font-bold mb-1.5">领域影响</div>
              <div className="grid grid-cols-1 gap-1.5 text-[10px]">
                <div className="flex items-start gap-1.5 p-1 rounded bg-slate-900/40">
                  <span className="text-amber-400 shrink-0">事业:</span>
                  <span className="text-slate-400">{huangjiResult.fullTiyong.analysis.career}</span>
                </div>
                <div className="flex items-start gap-1.5 p-1 rounded bg-slate-900/40">
                  <span className="text-sky-400 shrink-0">财运:</span>
                  <span className="text-slate-400">{huangjiResult.fullTiyong.analysis.wealth}</span>
                </div>
                <div className="flex items-start gap-1.5 p-1 rounded bg-slate-900/40">
                  <span className="text-teal-400 shrink-0">健康:</span>
                  <span className="text-slate-400">{huangjiResult.fullTiyong.analysis.health}</span>
                </div>
              </div>
            </div>
          )}

          {/* 详细卦运报告 */}
          {huangjiResult.guaReport && (
            <div className="p-2.5 rounded bg-slate-950/60 border border-indigo-900/20">
              <div className="text-[11px] text-indigo-400 font-bold mb-1.5">卦运报告</div>
              <p className="text-slate-300 leading-relaxed text-[10px]">{huangjiResult.guaReport}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── 子组件：多卦并排+卦变链 ──────────────────────────────────

function MultiHexagramView({
  huangjiResult,
  onSelectGua,
}: {
  huangjiResult: HuangjiResult;
  onSelectGua: (name: string) => void;
}) {
  const guas: { label: string; name: string; upper: string; lower: string; bianYao: number; color: string }[] = [];

  // 本命卦
  const natalHex = HEXAGRAM_MAP[huangjiResult.natalGua];
  guas.push({
    label: "本命卦",
    name: huangjiResult.natalGua,
    upper: natalHex?.upperTrigram || huangjiResult.upperTrigram,
    lower: natalHex?.lowerTrigram || huangjiResult.lowerTrigram,
    bianYao: 0,
    color: "rgba(59,130,246,0.4)",
  });

  // 值年卦
  guas.push({
    label: "值年卦",
    name: huangjiResult.annualGua,
    upper: huangjiResult.upperTrigram,
    lower: huangjiResult.lowerTrigram,
    bianYao: huangjiResult.bianYao,
    color: "rgba(249,115,22,0.35)",
  });

  // 值月卦
  if (huangjiResult.monthGua) {
    const monthHex = HEXAGRAM_MAP[huangjiResult.monthGua];
    guas.push({
      label: "值月卦",
      name: huangjiResult.monthGua,
      upper: monthHex?.upperTrigram || "",
      lower: monthHex?.lowerTrigram || "",
      bianYao: 0,
      color: "rgba(168,85,247,0.35)",
    });
  }

  // 大限卦
  if (huangjiResult.dayunSystem?.dayunHexagrams?.length) {
    const firstDy = huangjiResult.dayunSystem.dayunHexagrams[0];
    const dayunHex = HEXAGRAM_MAP[firstDy?.hexagram];
    guas.push({
      label: "大限卦",
      name: firstDy?.hexagram || "",
      upper: dayunHex?.upperTrigram || "",
      lower: dayunHex?.lowerTrigram || "",
      bianYao: 0,
      color: "rgba(34,197,94,0.35)",
    });
  }

  // 体用边框颜色：体卦蓝色，用卦橙色
  const tiBorderColor = "rgba(59,130,246,0.5)";
  const yongBorderColor = "rgba(249,115,22,0.5)";

  return (
    <div className="flex flex-col gap-2">
      {/* 标题行 */}
      <div className="flex items-center gap-2 text-[11px]">
        <span className="text-slate-500">本命卦</span>
        <span className="text-slate-700">──→</span>
        <span className="text-slate-500">值年卦</span>
        {huangjiResult.monthGua && (
          <>
            <span className="text-slate-700">──→</span>
            <span
              className="text-slate-500"
              title={huangjiResult.monthGuaBasis?.note ?? '月卦按「目标年 × 出生月日时」投影，不是任意流月卦'}
              data-testid="huangji-month-gua-basis"
            >值月卦{huangjiResult.monthGuaBasis?.arbitraryMonthlySupported === false ? '（投影）' : ''}</span>
          </>
        )}
        {huangjiResult.dayunSystem?.dayunHexagrams?.length && <><span className="text-slate-700">──→</span><span className="text-slate-500">大限卦</span></>}
      </div>
      {/* 多卦并排 + 箭头连接 */}
      <div className="flex items-start gap-1 overflow-x-auto custom-scrollbar pb-1">
        {guas.map((g, i) => {
          // 体卦=本命卦(index 0)，用卦=值年卦(index 1)
          const border = i === 0 ? tiBorderColor : i === 1 ? yongBorderColor : g.color;
          const bianLabel = g.bianYao > 0 ? `${g.bianYao}爻变` : "";
          const hex = HEXAGRAM_MAP[g.name];
          const desc = hex?.description ? hex.description.slice(0, 8) : "";
          return (
            <React.Fragment key={g.label}>
              <div className="flex flex-col items-center gap-0.5 shrink-0" style={{ width: 90 }}>
                <span className="text-[11px] text-slate-500 font-bold">{g.label}</span>
                <MiniHexagramSVG
                  upper={g.upper}
                  lower={g.lower}
                  bianYao={g.bianYao}
                  guaName={g.name}
                  guaDesc={desc}
                  borderColor={border}
                  compact
                  onClick={() => onSelectGua(g.name)}
                />
              </div>
              {i < guas.length - 1 && (
                <div className="flex flex-col items-center mt-5 shrink-0">
                  <span className="text-slate-600 text-lg">→</span>
                  {bianLabel && <span className="text-[11px] text-rose-400">{bianLabel}</span>}
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

// ── 子组件：体用分析面板 ──────────────────────────────────────

function TiyongPanel({ huangjiResult }: { huangjiResult: HuangjiResult }) {
  const tiElement = HEXAGRAM_MAP[huangjiResult.natalGua]?.element || TRIGRAM_ELEMENT[huangjiResult.upperTrigram] || "土";
  const annualHex = HEXAGRAM_MAP[huangjiResult.annualGua];
  const yongElement = annualHex?.element || TRIGRAM_ELEMENT[huangjiResult.upperTrigram] || "土";

  const ELEMENT_GEN: Record<string, string> = { "木": "火", "火": "土", "土": "金", "金": "水", "水": "木" };
  const ELEMENT_KE: Record<string, string> = { "木": "土", "土": "水", "水": "火", "火": "金", "金": "木" };
  let tiyongRel = "比和";
  let tiyongDesc = "平稳";
  let tiyongColor = "text-slate-400";
  if (ELEMENT_GEN[tiElement] === yongElement) { tiyongRel = "体生用（泄）"; tiyongDesc = "泄耗"; tiyongColor = "text-amber-400"; }
  else if (ELEMENT_GEN[yongElement] === tiElement) { tiyongRel = "用生体（益）"; tiyongDesc = "增益"; tiyongColor = "text-emerald-400"; }
  else if (ELEMENT_KE[tiElement] === yongElement) { tiyongRel = "体克用（得）"; tiyongDesc = "得势"; tiyongColor = "text-sky-400"; }
  else if (ELEMENT_KE[yongElement] === tiElement) { tiyongRel = "用克体（损）"; tiyongDesc = "受损"; tiyongColor = "text-rose-400"; }

  const score = huangjiResult.tiyong?.score ?? huangjiResult.finalScore ?? 0;
  const bianYaoPos = huangjiResult.bianYao;
  const bianYaoLabel = bianYaoPos > 0 ? YAO_LABELS[bianYaoPos - 1] + (bianYaoPos <= 3 ? "(阴爻动)" : "(阳爻动)") : "";
  const bianYaoText = huangjiResult.yaoTexts?.find(yt => yt.yaoPosition === bianYaoPos);

  return (
    <div className="p-2.5 rounded-lg bg-slate-950/50 border border-slate-800/40">
      <div className="text-[11px] text-amber-400 font-bold mb-1.5">┌── 体用分析 ───────────────┐</div>
      <div className="flex items-center gap-3 text-[10px] flex-wrap">
        <div className="p-1.5 rounded bg-blue-950/30 border border-blue-900/30">
          <span className="text-blue-400 font-bold">体卦：</span>
          <span className="text-slate-300">{huangjiResult.natalGua}({tiElement})</span>
        </div>
        <div className="p-1.5 rounded bg-orange-950/30 border border-orange-900/30">
          <span className="text-orange-400 font-bold">用卦：</span>
          <span className="text-slate-300">{huangjiResult.annualGua}({yongElement})</span>
        </div>
      </div>
      <div className="mt-1.5 text-[10px]">
        <span className="text-slate-500">关系：</span>
        <span className={`font-bold ${tiyongColor}`}>{tiyongRel}({tiElement}{yongElement})</span>
        <span className="text-slate-600 ml-1">→ {tiyongDesc}</span>
      </div>
      {score > 0 && (
        <div className="mt-1 text-[10px]">
          <span className="text-slate-500">评分：</span>
          <span className={`font-mono font-bold ${score >= 70 ? "text-emerald-400" : score >= 50 ? "text-amber-400" : "text-rose-400"}`}>
            {score}/100
          </span>
        </div>
      )}
      {bianYaoPos > 0 && (
        <div className="mt-1 text-[10px]">
          <span className="text-slate-500">变爻：</span>
          <span className="text-rose-400 font-bold">{bianYaoLabel}</span>
          {bianYaoText && (
            <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
              解读：{bianYaoText.interpretation?.slice(0, 30)}{/* trunc-ok: 解读文本裁剪到 30 字（非列表） */}...
            </div>
          )}
        </div>
      )}
      <div className="text-[11px] text-amber-400 font-bold mt-1">└──────────────────────┘</div>
    </div>
  );
}

// ── 主组件 ────────────────────────────────────────────────────

export default function HexagramVisualization({
  huangjiResult,
  currentYear = new Date().getFullYear(),
}: HexagramVisualizationProps) {
  const [mode, setMode] = useState<GuaMode>("compare");
  const [selectedYao, setSelectedYao] = useState<number | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [analysisGua, setAnalysisGua] = useState<string>("");

  // 根据模式确定卦数据
  const guaInfo = useMemo(() => {
    if (mode === "natal") {
      const hex = HEXAGRAM_MAP[huangjiResult.natalGua];
      return {
        name: huangjiResult.natalGua,
        upper: hex?.upperTrigram || huangjiResult.upperTrigram,
        lower: hex?.lowerTrigram || huangjiResult.lowerTrigram,
        bianYao: 0,
      };
    }
    if (mode === "monthly" && huangjiResult.monthGua) {
      const hex = HEXAGRAM_MAP[huangjiResult.monthGua];
      return { name: huangjiResult.monthGua, upper: hex?.upperTrigram || "", lower: hex?.lowerTrigram || "", bianYao: 0 };
    }
    if (mode === "dayun" && huangjiResult.dayunSystem?.dayunHexagrams?.length) {
      const firstDy = huangjiResult.dayunSystem.dayunHexagrams[0];
      const dayunHex = HEXAGRAM_MAP[firstDy?.hexagram];
      return { name: firstDy?.hexagram || "", upper: dayunHex?.upperTrigram || "", lower: dayunHex?.lowerTrigram || "", bianYao: 0 };
    }
    // annual (default for single view)
    return {
      name: huangjiResult.annualGua,
      upper: huangjiResult.upperTrigram,
      lower: huangjiResult.lowerTrigram,
      bianYao: huangjiResult.bianYao,
    };
  }, [mode, huangjiResult]);

  const lines = useMemo(() => getHexagramLines(guaInfo.upper, guaInfo.lower), [guaInfo.upper, guaInfo.lower]);

  // 体用关系判定
  const tiElement = useMemo(() => {
    const natalHex = HEXAGRAM_MAP[huangjiResult.natalGua];
    return natalHex?.element || TRIGRAM_ELEMENT[huangjiResult.upperTrigram] || "土";
  }, [huangjiResult]);

  const yongElement = useMemo(() => {
    const hex = HEXAGRAM_MAP[guaInfo.name];
    return hex?.element || TRIGRAM_ELEMENT[guaInfo.upper] || "土";
  }, [guaInfo]);

  // 爻辞查找
  const yaoTexts = huangjiResult.yaoTexts || [];
  const expandedYaoTexts = huangjiResult.expandedYaoTexts || [];

  const selectedYaoText = useMemo(() => {
    if (selectedYao === null) return null;
    return yaoTexts.find((yt) => yt.yaoPosition === selectedYao) || null;
  }, [selectedYao, yaoTexts]);

  const selectedExpandedText = useMemo(() => {
    if (selectedYao === null) return null;
    return expandedYaoTexts.find((eyt) => eyt.yaoPosition === selectedYao) || null;
  }, [selectedYao, expandedYaoTexts]);

  const handleYaoClick = useCallback((pos: number) => {
    setSelectedYao(pos);
  }, []);

  const handleOpenAnalysis = useCallback((guaName: string) => {
    setAnalysisGua(guaName);
    setShowAnalysis(true);
  }, []);

  // 多卦对比模式
  if (mode === "compare") {
    return (
      <div className="flex flex-col gap-3">
        {/* 模式切换 */}
        <div className="flex items-center gap-2 flex-wrap">
          {(["compare", "natal", "annual", "monthly", "dayun"] as GuaMode[]).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setSelectedYao(null); }}
              className={`text-[10px] px-2.5 py-1 rounded-full border transition-colors ${
                mode === m
                  ? "bg-violet-950/50 border-violet-700/60 text-violet-300"
                  : "bg-slate-950/40 border-slate-800/60 text-slate-500 hover:text-slate-400"
              }`}
            >
              {m === "compare" ? "多卦总览" : m === "dayun" ? "大限卦" : MODE_LABELS[m]}
            </button>
          ))}
        </div>

        {/* 多卦并排 + 卦变链 */}
        <MultiHexagramView huangjiResult={huangjiResult} onSelectGua={handleOpenAnalysis} />

        {/* 体用分析面板 */}
        <TiyongPanel huangjiResult={huangjiResult} />

        {/* 时间轴 */}
        <TimelineAxis yearlyScores={huangjiResult.yearlyScores} currentYear={currentYear} />

        {/* 完整分析面板 */}
        {showAnalysis && (
          <GuaAnalysisPanel
            guaName={analysisGua}
            huangjiResult={huangjiResult}
            mode={mode}
            onClose={() => setShowAnalysis(false)}
          />
        )}
      </div>
    );
  }

  // 单卦详细模式
  return (
    <div className="flex flex-col gap-3">
      {/* 模式切换 */}
      <div className="flex items-center gap-2 flex-wrap">
        {(["compare", "natal", "annual", "monthly", "dayun"] as GuaMode[]).map((m) => (
          <button
            key={m}
            onClick={() => { setMode(m); setSelectedYao(null); }}
            className={`text-[10px] px-2.5 py-1 rounded-full border transition-colors ${
              mode === m
                ? "bg-violet-950/50 border-violet-700/60 text-violet-300"
                : "bg-slate-950/40 border-slate-800/60 text-slate-500 hover:text-slate-400"
            }`}
          >
            {m === "compare" ? "多卦总览" : m === "dayun" ? "大限卦" : MODE_LABELS[m]}
          </button>
        ))}
        <span className="ml-auto text-[10px] text-slate-500 font-mono">{guaInfo.name}</span>
      </div>

      {/* 卦象 + 阴阳条 */}
      <div className="flex items-start gap-3">
        <div className="relative">
          <div
            className="absolute -left-1 -top-1 -right-1 -bottom-1 rounded-lg border-2 pointer-events-none"
            style={{
              borderColor:
                mode === "natal"
                  ? "rgba(59,130,246,0.4)"
                  : tiElement === yongElement
                    ? "rgba(148,163,184,0.2)"
                    : "rgba(249,115,22,0.35)",
            }}
          />
          <svg width={SVG_W} height={SVG_H}>
            {lines.map((line, idx) => (
              <g key={`yao-${idx}`}>
                <YaoLine
                  position={idx + 1}
                  isYang={line === 1}
                  isBianYao={guaInfo.bianYao === idx + 1}
                  onClick={() => handleYaoClick(idx + 1)}
                />
              </g>
            ))}
          </svg>
          <button
            onClick={() => handleOpenAnalysis(guaInfo.name)}
            className="absolute -right-1 top-1/2 -translate-y-1/2 translate-x-full px-1.5 py-0.5 rounded bg-violet-950/40 border border-violet-900/30 cursor-pointer hover:bg-violet-900/40 transition-colors"
          >
            <span className="text-[11px] text-violet-300 font-bold writing-vertical">{guaInfo.name}</span>
          </button>
        </div>

        <YinyangBar lines={lines} />

        <div className="flex flex-col gap-1.5 text-[10px] ml-2">
          <div className="p-1.5 rounded bg-blue-950/20 border border-blue-900/30">
            <span className="text-blue-400">体</span>
            <span className="text-slate-400 ml-1">{huangjiResult.natalGua}</span>
            <span className="text-slate-600 ml-1">({tiElement})</span>
          </div>
          <div className="p-1.5 rounded bg-orange-950/20 border border-orange-900/30">
            <span className="text-orange-400">用</span>
            <span className="text-slate-400 ml-1">{guaInfo.name}</span>
            <span className="text-slate-600 ml-1">({yongElement})</span>
          </div>
          {huangjiResult.tiyong && (
            <div className="p-1.5 rounded bg-slate-950/40 border border-slate-900/40 text-[11px]">
              <span className="text-slate-500">关系：</span>
              <span className="text-slate-300">{huangjiResult.tiyong.relation}</span>
            </div>
          )}
          {huangjiResult.fullTiyong && (
            <div className="p-1.5 rounded bg-slate-950/40 border border-slate-900/40 text-[11px]">
              <span className={`font-bold ${
                huangjiResult.fullTiyong.overallFortune === "大吉" || huangjiResult.fullTiyong.overallFortune === "吉"
                  ? "text-emerald-400"
                  : huangjiResult.fullTiyong.overallFortune === "凶" || huangjiResult.fullTiyong.overallFortune === "大凶"
                    ? "text-rose-400"
                    : "text-amber-400"
              }`}>
                {huangjiResult.fullTiyong.overallFortune}
              </span>
            </div>
          )}
          {/* 打开完整分析面板按钮 */}
          <button
            onClick={() => handleOpenAnalysis(guaInfo.name)}
            className="text-[11px] px-2 py-1 rounded border border-violet-800/30 bg-violet-950/20 text-violet-400 hover:bg-violet-950/30 cursor-pointer transition-colors mt-1"
          >
            完整分析 ▸
          </button>
        </div>
      </div>

      {/* 时间轴 */}
      <TimelineAxis yearlyScores={huangjiResult.yearlyScores} currentYear={currentYear} />

      {/* 爻辞弹窗 */}
      {selectedYao !== null && (
        <YaoDetailModal
          yaoText={selectedYaoText}
          expandedText={selectedExpandedText}
          onClose={() => setSelectedYao(null)}
        />
      )}

      {/* 完整分析面板 */}
      {showAnalysis && (
        <GuaAnalysisPanel
          guaName={analysisGua}
          huangjiResult={huangjiResult}
          mode={mode}
          onClose={() => setShowAnalysis(false)}
        />
      )}
    </div>
  );
}

// ── 子组件：单爻SVG (大尺寸) ──────────────────────────────────

function YaoLine({
  position,
  isYang,
  isBianYao,
  onClick,
}: {
  position: number;
  isYang: boolean;
  isBianYao: boolean;
  onClick: () => void;
}) {
  const y = SVG_H - START_Y - (position - 1) * GAP_Y;
  const color = isBianYao ? BIAN_COLOR : isYang ? YANG_COLOR : YIN_COLOR;
  const halfW = (LINE_W - BROKEN_GAP) / 2;

  return (
    <g className={`cursor-pointer ${isBianYao ? "yao-pulse" : ""}`} onClick={onClick}>
      <style>{`@keyframes yaoPulse{0%,100%{opacity:1}50%{opacity:0.5}}.yao-pulse{animation:yaoPulse 1.2s ease-in-out infinite}`}</style>
      {isYang ? (
        <line x1={START_X} y1={y} x2={START_X + LINE_W} y2={y} stroke={color} strokeWidth={LINE_H} strokeLinecap="round" />
      ) : (
        <>
          <line x1={START_X} y1={y} x2={START_X + halfW} y2={y} stroke={color} strokeWidth={LINE_H} strokeLinecap="round" />
          <line x1={START_X + halfW + BROKEN_GAP} y1={y} x2={START_X + LINE_W} y2={y} stroke={color} strokeWidth={LINE_H} strokeLinecap="round" />
        </>
      )}
      <text x={START_X - 14} y={y + 1} textAnchor="middle" dominantBaseline="middle" fontSize="9" fill="#64748b" className="select-none pointer-events-none">
        {YAO_LABELS[position - 1]}
      </text>
    </g>
  );
}

