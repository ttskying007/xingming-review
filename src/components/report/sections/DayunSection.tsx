/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * §4 百年大运流年 — DayunSection
 *
 * 4.1 大运时间轴可视化（SVG横向时间轴 + 色块编码）
 * 4.2 当前大运展开（逐年详批表格）
 */

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, ChevronRight, Star, Calendar } from "lucide-react";
import ScoreDisplay from "../shared/ScoreDisplay.tsx";
import type { DayunDetail } from "../../../engine/bazi/bazi_dayun_detail.ts";
import type { LifecycleReport, DayunAnalysis } from "../../../engine/lifecycle_engine.ts";
import type { BaziScoring } from "../../../engine/bazi/bazi_scoring.ts";

// ============================================================
// Props
// ============================================================

export interface DayunSectionProps {
  dayunDetails?: DayunDetail[];
  lifecycleReport?: LifecycleReport;
  /** B5101：已移除 —— 调用方已直接传 `dayunDetails={baziScoring?.dayunDetails}`，本节从不读整个对象 */
  currentAge?: number;
}

// ============================================================
// 色块编码
// ============================================================

const YONGSHEN_BG: Record<string, string> = {
  喜: "rgba(34,197,94,0.12)",
  忌: "rgba(239,68,68,0.12)",
  闲: "rgba(148,163,184,0.06)",
  仇: "rgba(168,85,247,0.10)",
};

const YONGSHEN_BORDER: Record<string, string> = {
  喜: "rgba(34,197,94,0.3)",
  忌: "rgba(239,68,68,0.3)",
  闲: "rgba(148,163,184,0.1)",
  仇: "rgba(168,85,247,0.25)",
};

const YONGSHEN_TEXT: Record<string, string> = {
  喜: "#51cf66",
  忌: "#ff6b6b",
  闲: "#94a3b8",
  仇: "#c084fc",
};

function scoreColor(score: number): string {
  if (score >= 70) return "#51cf66";
  if (score >= 50) return "#ffd43b";
  if (score >= 35) return "#fb923c";
  return "#ff6b6b";
}

function starCount(score: number): number {
  if (score >= 80) return 4;
  if (score >= 65) return 3;
  if (score >= 45) return 2;
  return 1;
}

function starString(count: number): string {
  return "★".repeat(count) + "☆".repeat(Math.max(0, 4 - count));
}

// ============================================================
// 4.1 SVG 横向时间轴
// ============================================================

function DayunTimelineBar({
  dayunDetails,
  currentAge,
  onJumpTo,
}: {
  dayunDetails: DayunDetail[];
  currentAge: number;
  onJumpTo: (idx: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<SVGGElement>(null);

  // 滚动到当前大运
  useEffect(() => {
    if (currentRef.current && containerRef.current) {
      const svg = containerRef.current.querySelector("svg");
      if (!svg) return;
      const rect = currentRef.current.getBoundingClientRect();
      const svgRect = svg.getBoundingClientRect();
      const scrollLeft = rect.left - svgRect.left - svgRect.width / 2 + rect.width / 2;
      containerRef.current.scrollTo({ left: Math.max(0, scrollLeft), behavior: "smooth" });
    }
  }, [currentAge]);

  const BLOCK_W = 96;
  const BLOCK_H = 36;
  const GAP = 4;
  const PAD = 12;
  const INDICATOR_TOP = 8;
  const BLOCK_Y = 30;
  const totalW = dayunDetails.length * (BLOCK_W + GAP) + GAP;
  const SVG_H = BLOCK_Y + BLOCK_H + 36;

  return (
    <div
      ref={containerRef}
      className="w-full overflow-x-auto custom-scrollbar pb-2"
    >
      <svg
        width={Math.max(totalW + PAD * 2, 400)}
        height={SVG_H}
        viewBox={`0 0 ${Math.max(totalW + PAD * 2, 400)} ${SVG_H}`}
        className="select-none"
      >
        <style>{`@keyframes dayunPulse { 0%,100%{opacity:1} 50%{opacity:0.6} }`}</style>
        {dayunDetails.map((d, i) => {
          const x = PAD + i * (BLOCK_W + GAP);
          const isCurrent = currentAge >= d.startAge && currentAge <= d.endAge;
          const bg = YONGSHEN_BG[d.yongshenMatch] || YONGSHEN_BG["闲"];
          const borderColor = YONGSHEN_BORDER[d.yongshenMatch] || YONGSHEN_BORDER["闲"];

          return (
            <g
              key={i}
              ref={isCurrent ? currentRef : undefined}
              className="cursor-pointer"
              onClick={() => onJumpTo(i)}
            >
              {/* 色块：36px高，圆角4 */}
              <rect
                x={x}
                y={BLOCK_Y}
                width={BLOCK_W}
                height={BLOCK_H}
                rx={4}
                fill={bg}
                stroke={isCurrent ? "#F59E0B" : borderColor}
                strokeWidth={isCurrent ? 2 : 1}
                style={isCurrent ? { animation: "dayunPulse 2s ease-in-out infinite" } : undefined}
              />

              {/* 上行：干支 12px 白色 */}
              <text
                x={x + BLOCK_W / 2}
                y={BLOCK_Y + 14}
                textAnchor="middle"
                fill="white"
                fontSize={12}
                fontWeight="bold"
                fontFamily="serif"
              >
                {d.dayunGanZhi}
              </text>

              {/* 下行：年龄段 10px 半透明白色 */}
              <text
                x={x + BLOCK_W / 2}
                y={BLOCK_Y + 28}
                textAnchor="middle"
                fill="rgba(255,255,255,0.6)"
                fontSize={10}
              >
                {d.startAge}-{d.endAge}
              </text>
            </g>
          );
        })}

        {/* 当前年龄指示器：黄色虚线 + 三角形箭头 + 年龄数字标签 */}
        {dayunDetails.map((d, i) => {
          if (currentAge >= d.startAge && currentAge <= d.endAge) {
            const offsetInBlock = ((currentAge - d.startAge) / 10) * BLOCK_W;
            const ageX = PAD + i * (BLOCK_W + GAP) + offsetInBlock;
            return (
              <g key={`indicator-${i}`}>
                <line
                  x1={ageX}
                  y1={INDICATOR_TOP}
                  x2={ageX}
                  y2={BLOCK_Y + BLOCK_H}
                  stroke="#F59E0B"
                  strokeWidth={1.5}
                  strokeDasharray="4,2"
                />
                <circle cx={ageX} cy={INDICATOR_TOP} r={3} fill="#F59E0B" />
                <polygon
                  points={`${ageX - 4},${BLOCK_Y + BLOCK_H} ${ageX + 4},${BLOCK_Y + BLOCK_H} ${ageX},${BLOCK_Y + BLOCK_H + 6}`}
                  fill="#F59E0B"
                />
                <text
                  x={ageX}
                  y={BLOCK_Y + BLOCK_H + 18}
                  textAnchor="middle"
                  fill="#F59E0B"
                  fontSize={10}
                  fontWeight="bold"
                >
                  {currentAge}岁
                </text>
              </g>
            );
          }
          return null;
        })}
      </svg>
    </div>
  );
}

// ============================================================
// 逐年详批行
// ============================================================

function YearlyCard({
  year,
  age,
  ganZhi,
  shishenLabel,
  score,
  summary,
  isCurrent,
}: {
  year: number;
  age: number;
  ganZhi: string;
  shishenLabel: string;
  score: number;
  summary: string;
  isCurrent: boolean;
  key?: React.Key;
}) {
  const color = scoreColor(score);
  const isLowScore = score < 40;
  const isHighScore = score >= 75;

  return (
    <div
      className={`w-36 rounded-lg border p-3 flex-shrink-0 ${
        isCurrent
          ? "bg-amber-950/20 border-amber-800/30"
          : "bg-slate-800/50 border-slate-700/30"
      }`}
    >
      <div className="text-sm text-slate-200 font-bold">{year} <span className="text-amber-300 font-serif">{ganZhi}</span></div>
      <div className="text-base font-bold text-slate-100">{age}岁</div>
      <div className="text-xs text-slate-400 truncate mt-0.5">{shishenLabel}</div>
      <div className="h-2 rounded-full bg-slate-700 mt-1.5 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${Math.max(0, Math.min(100, score))}%`, backgroundColor: color }}
        />
      </div>
      <div className="flex items-center gap-1.5 mt-1">
        <span className="text-lg font-bold font-mono" style={{ color }}>{score}</span>
        <span className="text-xs text-slate-500">/100</span>
      </div>
      <div className="text-xs text-slate-300 truncate mt-1">
        {isLowScore && "⚠ "}
        {isHighScore && "★ "}
        {summary}
      </div>
    </div>
  );
}

// ============================================================
// 大运展开卡片
// ============================================================

function DayunCard({
  detail,
  isCurrent,
  defaultOpen,
  lifecycleAnalysis,
}: {
  detail: DayunDetail;
  isCurrent: boolean;
  defaultOpen: boolean;
  lifecycleAnalysis?: DayunAnalysis;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bg = YONGSHEN_BG[detail.yongshenMatch] || YONGSHEN_BG["闲"];
  const border = YONGSHEN_BORDER[detail.yongshenMatch] || YONGSHEN_BORDER["闲"];
  const yColor = YONGSHEN_TEXT[detail.yongshenMatch] || YONGSHEN_TEXT["闲"];

  // 关系摘要
  const relationParts = [
    detail.relations.withYear,
    detail.relations.withMonth,
    detail.relations.withDay,
    detail.relations.withHour,
  ].filter((r) => !r.includes("无特殊关系"));

  // 交叉验证星级
  const cv = lifecycleAnalysis?.crossValidation;

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{ backgroundColor: bg, borderColor: isCurrent ? "#fbbf24" : border }}
    >
      {/* 标题头 */}
      <button
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-base font-bold text-amber-300 font-serif">
            {detail.dayunGanZhi}大运
          </span>
          <span className="text-xs text-slate-400">
            ({detail.startAge}-{detail.endAge}岁)
          </span>
          <span className="text-xs px-1.5 py-0.5 rounded border" style={{ color: yColor, borderColor: border }}>
            {detail.yongshenMatch}
          </span>
          <span className="text-xs text-slate-400">
            {detail.dayunShishen}/{detail.dayunDizhiShishen}
          </span>
          <span className="text-xs text-slate-400">|</span>
          <span className="text-xs text-slate-300">
            十二长生：{detail.changshengStage}
          </span>
          <ScoreDisplay score={detail.score} mode="color" size="sm" />
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-slate-500 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4 border-t border-white/5">
          {/* 元信息行 */}
          <div className="flex flex-wrap gap-2 mt-3 mb-3">
            {/* 与原局关系 */}
            {relationParts.length > 0 && (
              <div className="text-xs text-slate-300 px-2 py-1 rounded bg-slate-800/30 border border-slate-700/30">
                与原局：{relationParts.join("；")}
              </div>
            )}
            {/* 神煞 */}
            {detail.dayunShensha.length > 0 && (
              <div className="text-xs text-slate-300 px-2 py-1 rounded bg-slate-800/30 border border-slate-700/30">
                神煞：{detail.dayunShensha.join("、")}
              </div>
            )}
            {/* 十二长生断语 */}
            <div className="text-xs text-purple-400/80 px-2 py-1 rounded bg-purple-950/20 border border-purple-900/20">
              {detail.changshengReading}
            </div>
          </div>

          {/* 逐年详批（卡片流） */}
          <div className="mt-2">
            <div className="text-xs text-slate-400 font-bold mb-2">逐年详批</div>
            <div className="flex flex-wrap gap-2">
              {detail.yearlyOverview.map((y, j) => (
                <YearlyCard
                  key={j}
                  year={y.year}
                  age={y.age}
                  ganZhi={y.liunianGanZhi}
                  shishenLabel={y.summary.split(/[，,]/)[0] || "—"}
                  score={y.score}
                  summary={y.summary}
                  isCurrent={false}
                />
              ))}
            </div>
          </div>

          {/* 交叉验证（从lifecycle获取） */}
          {cv && (
            <div className="flex items-center gap-3 mt-3 pt-2 border-t border-white/5">
              <span className="text-xs text-slate-400">交叉验证：</span>
              <span className="text-xs text-amber-400">
                八字{starString(starCount(lifecycleAnalysis?.dayunScore || 50))}
              </span>
              <span className="text-xs text-indigo-400">
                紫微{starString(starCount(Math.round((cv.agreement || 0.5) * 100)))}
              </span>
              <span className="text-xs text-emerald-400">
                皇极{starString(starCount(Math.round((cv.agreement || 0.5) * 100)))}
              </span>
              {cv.conflicts.length > 0 && (
                <span className="text-[11px] text-red-400">⚠ {cv.conflicts[0]}</span>
              )}
            </div>
          )}

          {/* 总结与建议 */}
          <div className="mt-3 space-y-2">
            <div className="text-xs text-slate-400 font-bold">大运总结</div>
            <p className="text-sm text-slate-300 leading-relaxed">{detail.summary}</p>
            <div className="text-xs text-slate-400 font-bold">建议</div>
            <p className="text-sm text-slate-300 leading-relaxed">{detail.advice}</p>
          </div>

          {/* 纳音五行分析 */}
          {detail.nayinAnalysis && (
            <div className="mt-2">
              <h4 className="text-sm font-medium text-amber-400">纳音五行分析</h4>
              <p className="text-sm text-gray-300">{detail.nayinAnalysis}</p>
            </div>
          )}

          {/* 反吟分析 */}
          {detail.fanyinAnalysis && (
            <div className="mt-2">
              <h4 className="text-sm font-medium text-red-400">反吟分析</h4>
              <p className="text-sm text-gray-300">{detail.fanyinAnalysis}</p>
            </div>
          )}

          {/* 暗合暗冲 */}
          {detail.hiddenRelations && (
            <div className="mt-2">
              <h4 className="text-sm font-medium text-purple-400">暗合暗冲</h4>
              <p className="text-sm text-gray-300">{detail.hiddenRelations}</p>
            </div>
          )}

          {/* 盖头说（B1593 神峰通考） */}
          {detail.gaotouAnalysis && (
            <div className="mt-2">
              <h4 className="text-sm font-medium text-amber-400">
                盖头说（{detail.gaotouAnalysis.verdict}）
              </h4>
              <p className="text-sm text-gray-300">{detail.gaotouAnalysis.reason}</p>
            </div>
          )}

          {/* 重点流年 */}
          {detail.keyYears && (
            <div className="mt-2">
              <h4 className="text-sm font-medium text-blue-400">重点流年</h4>
              <div className="text-sm text-gray-300">
                <p>最佳年份：{detail.keyYears.best?.year} - {detail.keyYears.best?.analysis}</p>
                <p>挑战年份：{detail.keyYears.worst?.year} - {detail.keyYears.worst?.analysis}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================
// 主组件
// ============================================================

export default function DayunSection({
  dayunDetails,
  lifecycleReport,
  currentAge = 0,
}: DayunSectionProps) {
  const [scrollToIdx, setScrollToIdx] = useState<number | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  // 如果 dayunDetails 为空则不渲染
  if (!dayunDetails || dayunDetails.length === 0) {
    return (
      <div className="p-4 rounded-xl border border-slate-800/50 bg-slate-950/30 text-center">
        <Calendar className="w-8 h-8 text-slate-600 mx-auto mb-2" />
        <p className="text-sm text-slate-500">暂无大运数据</p>
      </div>
    );
  }

  // 当前大运索引
  const currentIdx = dayunDetails.findIndex(
    (d) => currentAge >= d.startAge && currentAge <= d.endAge
  );

  const handleJumpTo = (idx: number) => {
    setScrollToIdx(idx);
    const el = cardRefs.current[idx];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // 从 lifecycleReport 映射 DayunAnalysis
  const lifecycleMap = new Map<string, DayunAnalysis>();
  if (lifecycleReport?.dayunAnalyses) {
    for (const da of lifecycleReport.dayunAnalyses) {
      lifecycleMap.set(da.dayunName, da);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* 标题 */}
      <div className="flex items-center gap-2 border-b border-[#1a1a3e] pb-3">
        <Calendar className="w-5 h-5 text-violet-400" />
        <h2 className="text-base font-bold text-slate-100">§4 百年大运流年</h2>
      </div>

      {/* 4.1 SVG 时间轴 */}
      <div className="rounded-xl border border-slate-800/50 bg-slate-950/30 p-4">
        <div className="text-xs text-slate-400 font-bold mb-2">大运时间轴</div>
        <DayunTimelineBar
          dayunDetails={dayunDetails}
          currentAge={currentAge}
          onJumpTo={handleJumpTo}
        />
        <div className="flex items-center gap-4 mt-3 text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: "rgba(34,197,94,0.3)" }} />
            喜用神
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: "rgba(239,68,68,0.3)" }} />
            忌神
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: "rgba(148,163,184,0.15)" }} />
            闲神
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: "rgba(168,85,247,0.2)" }} />
            仇神
          </span>
          {currentAge > 0 && (
            <span className="flex items-center gap-1 ml-auto">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-400" />
              当前 {currentAge}岁
            </span>
          )}
        </div>
      </div>

      {/* 4.2 各步大运展开卡片 */}
      <div className="flex flex-col gap-3">
        {dayunDetails.map((detail, i) => {
          const isCurrent = currentIdx === i;
          const la = lifecycleMap.get(detail.dayunGanZhi);
          return (
            <div
              key={i}
              ref={(el) => { cardRefs.current[i] = el; }}
            >
              <DayunCard
                detail={detail}
                isCurrent={isCurrent}
                defaultOpen={isCurrent}
                lifecycleAnalysis={la}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
