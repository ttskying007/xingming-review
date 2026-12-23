/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字综合分析报告面板
 *
 * 展示五大部分：
 *   一、日元分析（性格/人物画像/纳音）
 *   二、用神喜忌（五行生克/调候/刑冲合害/格局）
 *   三、人生八维度分析（雷达图+详细评分）
 *   四、大运阶段分析（时间轴+逐年概要）
 *   五、历史流年回顾（出生年到当前年，关键年份深批）
 */

import React, { useState, useMemo } from "react";
import {
  ChevronDown,
  ChevronRight,
  Flame,
  Star,
  TrendingUp,
  User,
  BookOpen,
  Briefcase,
  Heart,
  DollarSign,
  Activity,
  Home,
  Users,
  Target,
  Award,
  Clock,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import type { BaziChart } from "../../engine/bazi/bazi_engine.ts";
import type { BaziScoring } from "../../engine/bazi/bazi_scoring.ts";
import {
  generateComprehensiveReport,
  type ComprehensiveBaziReport,
  type DimensionAnalysis,
  type DayunPhaseAnalysis,
} from "../../engine/bazi/bazi_comprehensive_report.ts";
import {
  generateHistoricalReadings,
  type HistoricalReadingsResult,
  type HistoricalDayunSegment,
  type HistoricalYearItem,
  type AnnualReadingResult,
} from "../../engine/bazi/bazi_annual_reading.ts";
import { buildKeyYearInteractionText } from "../../engine/utils/key_year_text.ts";

interface ComprehensiveReportPanelProps {
  baziChart: BaziChart;
  baziScoring: BaziScoring;
  birthData?: any;
}

// ═══════════════════════════════════════════
// 通用折叠区块
// ═══════════════════════════════════════════

function CollapsibleSection({
  title,
  icon,
  defaultOpen = true,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        backgroundColor: "rgba(255,255,255,0.015)",
        borderColor: "rgba(255,255,255,0.07)",
      }}
    >
      <button
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-2">
          {icon}
          <span className="text-sm font-bold text-slate-200">{title}</span>
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-slate-500" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-500" />
        )}
      </button>
      {open && <div className="px-4 pb-4 border-t border-white/5">{children}</div>}
    </div>
  );
}

// ═══════════════════════════════════════════
// 星级评分
// ═══════════════════════════════════════════

function StarRating({ score }: { score: number }) {
  const stars = Math.round(score / 20);
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className="w-3 h-3"
          fill={i < stars ? "#fbbf24" : "transparent"}
          stroke={i < stars ? "#fbbf24" : "#334155"}
        />
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════
// 分数条
// ═══════════════════════════════════════════

function ScoreBar({ score, color }: { score: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 bg-slate-950 rounded-full h-2 overflow-hidden">
        <div
          className="h-2 rounded-full transition-all duration-500"
          style={{ width: `${Math.max(0, Math.min(100, score))}%`, backgroundColor: color }}
        />
      </div>
      <span className="text-[10px] font-mono font-bold min-w-[28px] text-right" style={{ color }}>
        {score}
      </span>
    </div>
  );
}

// ═══════════════════════════════════════════
// 八维度雷达图（SVG）
// ═══════════════════════════════════════════

const DIM_LABELS = [
  { key: "family", label: "家庭", icon: Home },
  { key: "character", label: "性格", icon: User },
  { key: "education", label: "学业", icon: BookOpen },
  { key: "work", label: "工作", icon: Briefcase },
  { key: "career", label: "事业", icon: Award },
  { key: "marriage", label: "姻缘", icon: Heart },
  { key: "wealth", label: "财富", icon: DollarSign },
  { key: "health", label: "健康", icon: Activity },
];

function LifeRadarChart({ report }: { report: ComprehensiveBaziReport }) {
  const SIZE = 220;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const R = 90;
  const dims = DIM_LABELS.map((d) => ({
    ...d,
    score: (report.lifeAnalysis as any)[d.key]?.score || 50,
  }));
  const n = dims.length;

  const polarToCart = (angle: number, r: number) => ({
    x: CX + r * Math.cos((angle - 90) * (Math.PI / 180)),
    y: CY + r * Math.sin((angle - 90) * (Math.PI / 180)),
  });

  const gridCircles = [25, 50, 75, 100].map((pct) => {
    const points = Array.from({ length: n }).map((_, i) => {
      const angle = (360 / n) * i;
      return polarToCart(angle, R * (pct / 100));
    });
    return points.map((p) => `${p.x},${p.y}`).join(" ");
  });

  const dataPoints = dims.map((d, i) => {
    const angle = (360 / n) * i;
    return polarToCart(angle, R * (d.score / 100));
  });
  const dataPath = dataPoints.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width="100%" height={SIZE} className="mx-auto max-w-[280px]">
      {/* 网格 */}
      {gridCircles.map((pts, i) => (
        <polygon key={i} points={pts} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.8" />
      ))}
      {/* 轴线 */}
      {Array.from({ length: n }).map((_, i) => {
        const angle = (360 / n) * i;
        const end = polarToCart(angle, R);
        return (
          <line key={i} x1={CX} y1={CY} x2={end.x} y2={end.y} stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
        );
      })}
      {/* 数据区域 */}
      <polygon points={dataPath} fill="rgba(251,191,36,0.12)" stroke="#fbbf24" strokeWidth="1.5" />
      {/* 数据点 */}
      {dataPoints.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3" fill="#fbbf24" />
      ))}
      {/* 标签 */}
      {dims.map((d, i) => {
        const angle = (360 / n) * i;
        const labelPos = polarToCart(angle, R + 18);
        return (
          <text
            key={i}
            x={labelPos.x}
            y={labelPos.y + 3}
            textAnchor="middle"
            fill="#94a3b8"
            fontSize="9"
            fontFamily="sans-serif"
          >
            {d.label}
          </text>
        );
      })}
    </svg>
  );
}

// ═══════════════════════════════════════════
// 五行力量柱状图
// ═══════════════════════════════════════════

const WUXING_COLORS: Record<string, string> = {
  "木": "#66bb6a", "火": "#ef5350", "土": "#d4a056", "金": "#ffd54f", "水": "#42a5f5",
};

function WuxingBarChart({ strengths }: { strengths: Record<string, number> }) {
  const entries = Object.entries(strengths);
  const max = Math.max(...entries.map(([, v]) => v), 1);
  return (
    <div className="flex items-end gap-2 h-[80px]">
      {entries.map(([el, val]) => {
        const pct = (val / max) * 100;
        return (
          <div key={el} className="flex flex-col items-center flex-1 gap-1">
            <span className="text-[11px] font-mono text-slate-400">{val}</span>
            <div className="w-full bg-slate-950 rounded-sm overflow-hidden" style={{ height: "60px" }}>
              <div
                className="w-full rounded-sm transition-all duration-500"
                style={{
                  height: `${pct}%`,
                  backgroundColor: WUXING_COLORS[el] || "#666",
                  marginTop: `${100 - pct}%`,
                }}
              />
            </div>
            <span className="text-[10px] font-bold" style={{ color: WUXING_COLORS[el] || "#aaa" }}>
              {el}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════
// 大运时间轴
// ═══════════════════════════════════════════

function DayunTimeline({ phases }: { phases: DayunPhaseAnalysis[] }) {
  const maxScore = Math.max(...phases.map((p) => p.score), 1);
  return (
    <div className="flex flex-col gap-2">
      {phases.map((phase, i) => {
        const color =
          phase.score >= 65 ? "#51cf66" : phase.score >= 45 ? "#ffd700" : "#ff6b6b";
        const pct = (phase.score / maxScore) * 100;
        return (
          <div key={i} className="flex flex-col gap-1 p-2.5 rounded-lg border border-slate-800/50 bg-slate-950/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-slate-500">{phase.ageRange}</span>
                <span className="text-sm font-bold text-amber-300">{phase.dayun}</span>
              </div>
              <div className="flex items-center gap-2">
                <StarRating score={phase.score} />
                <span className="text-[10px] font-mono font-bold" style={{ color }}>
                  {phase.score}分
                </span>
              </div>
            </div>
            {/* 分数条 */}
            <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
              <div
                className="h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, backgroundColor: color }}
              />
            </div>
            {/* 亮点/挑战 */}
            {(phase.highlights.length > 0 || phase.challenges.length > 0) && (
              <div className="flex flex-wrap gap-1 mt-1">
                {phase.highlights.slice(0, 2).map((h, j) => (
                  <span key={j} className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-950/30 border border-emerald-800/30 text-emerald-400">
                    ✦ {h}
                  </span>
                ))}
                {/* B4817：亮点只列前 2 —— +N 徽标（title 给全量，但可见文本必须有数） */}
                {phase.highlights.length > 2 && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-950/20 border border-emerald-800/20 text-emerald-500/70"
                    title={phase.highlights.slice(2).join('、')} data-testid="report_phase_highlights_more">
                    +{phase.highlights.length - 2}
                  </span>
                )}
                {phase.challenges.slice(0, 2).map((c, j) => (
                  <span key={j} className="text-[11px] px-1.5 py-0.5 rounded bg-red-950/30 border border-red-900/30 text-red-400">
                    ⚠ {c}
                  </span>
                ))}
                {/* B4817：挑战只列前 2 —— +N 徽标 */}
                {phase.challenges.length > 2 && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-red-950/20 border border-red-900/20 text-red-500/70"
                    title={phase.challenges.slice(2).join('、')} data-testid="report_phase_challenges_more">
                    +{phase.challenges.length - 2}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════
// 维度卡片
// ═══════════════════════════════════════════

function DimensionCard({
  label,
  icon,
  analysis,
}: {
  label: string;
  icon: React.ReactNode;
  analysis: DimensionAnalysis;
}) {
  const [expanded, setExpanded] = useState(false);
  const color =
    analysis.score >= 70 ? "#51cf66" : analysis.score >= 50 ? "#ffd700" : "#ff6b6b";

  return (
    <div
      className="rounded-lg border p-3 cursor-pointer hover:bg-white/3 transition-colors"
      style={{ borderColor: "rgba(255,255,255,0.07)" }}
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-slate-400">{icon}</span>
          <span className="text-xs font-bold text-slate-300">{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <StarRating score={analysis.score} />
          <span className="text-[10px] font-mono font-bold" style={{ color }}>
            {analysis.score}
          </span>
        </div>
      </div>
      <ScoreBar score={analysis.score} color={color} />
      <div className="flex flex-wrap gap-1 mt-2">
        {analysis.keyFactors.slice(0, 2).map((f, i) => (
          <span key={i} className="text-[11px] px-1.5 py-0.5 rounded bg-slate-800/60 text-slate-400 border border-slate-700/50">
            {f.slice(0, 20)}{f.length > 20 ? "…" : ""}
          </span>
        ))}
      </div>
      {expanded && (
        <div className="mt-3 pt-2 border-t border-white/5">
          <p className="text-[11px] text-slate-400 leading-relaxed whitespace-pre-line">{analysis.analysis}</p>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════
// 主面板组件
// ═══════════════════════════════════════════

export default function ComprehensiveReportPanel({
  baziChart,
  baziScoring,
  birthData,
}: ComprehensiveReportPanelProps) {
  const report = useMemo(
    () => generateComprehensiveReport(baziChart, baziScoring, birthData),
    [baziChart, baziScoring, birthData],
  );

  const { dayMaster, yongshenAnalysis, lifeAnalysis, dayunPhases } = report;

  return (
    <div className="flex flex-col gap-4">
      {/* 报告标题 */}
      <div className="flex items-center gap-2 border-b border-[#1a1a3e] pb-3">
        <Flame className="w-5 h-5 text-amber-400" />
        <h2 className="text-base font-bold text-slate-100">八字综合分析报告</h2>
      </div>

      {/* 本命格局总评 */}
      <div className="rounded-xl border border-indigo-900/40 bg-gradient-to-r from-indigo-950/30 to-slate-950/30 p-4 mb-2">
        <h4 className="text-sm font-bold text-amber-300 mb-3 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          本命格局总评
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-3">
          {/* 格局 */}
          <div className="p-2.5 rounded-lg border border-amber-900/30 bg-amber-950/15">
            <div className="text-[11px] text-amber-500/70 font-bold mb-1">格局类型</div>
            <div className="text-sm font-bold text-amber-300">{yongshenAnalysis.geju.patternName}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">{yongshenAnalysis.geju.category}</div>
          </div>
          {/* 日主 */}
          <div className="p-2.5 rounded-lg border border-sky-900/30 bg-sky-950/15">
            <div className="text-[11px] text-sky-500/70 font-bold mb-1">日主旺衰</div>
            <div className="text-sm font-bold text-sky-300">{dayMaster.stem}{dayMaster.element}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">{baziScoring?.wangshuaiLevel || '中和'}</div>
          </div>
          {/* 用神 */}
          <div className="p-2.5 rounded-lg border border-emerald-900/30 bg-emerald-950/15">
            <div className="text-[11px] text-emerald-500/70 font-bold mb-1">用神（喜用）</div>
            <div className="text-sm font-bold text-emerald-300">{yongshenAnalysis.yongshen}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">喜神：{yongshenAnalysis.xishen}</div>
          </div>
          {/* 忌神 */}
          <div className="p-2.5 rounded-lg border border-red-900/30 bg-red-950/15">
            <div className="text-[11px] text-red-500/70 font-bold mb-1">忌神（仇神）</div>
            <div className="text-sm font-bold text-red-400">{yongshenAnalysis.jishen}</div>
          </div>
        </div>
        {/* 总评段落 */}
        <p className="text-[11px] text-slate-400 leading-relaxed">
          本命属{yongshenAnalysis.geju.category}，{yongshenAnalysis.geju.patternName}。
          日主{dayMaster.stem}{dayMaster.element}{baziScoring?.wangshuaiLevel ? `，身${baziScoring.wangshuaiLevel}` : ''}。
          取{yongshenAnalysis.yongshen}为用神，{yongshenAnalysis.xishen}为喜神，
          忌{yongshenAnalysis.jishen}。
          {baziScoring?.score != null ? `命局综合评分${baziScoring.score}分。` : ''}
        </p>
        {/* B3306：《三命通会》卷六 源清流浊/源浊流清（年月→日时得气分布） */}
        {yongshenAnalysis.yuanQingLiuZhuo && yongshenAnalysis.yuanQingLiuZhuo.length > 0 && (
          <div className="mt-2 space-y-1">
            {yongshenAnalysis.yuanQingLiuZhuo.map((t, i) => (
              <p key={i} className="text-[10px] text-amber-300/80 leading-relaxed">【源流】{t}</p>
            ))}
          </div>
        )}
      </div>

      {/* ═══ 一、日元分析 ═══ */}
      <CollapsibleSection
        title="一、日元分析"
        icon={<User className="w-4 h-4 text-amber-400" />}
      >
        <div className="flex flex-col gap-4 pt-3">
          {/* 基本信息 */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500">日主</span>
              <span className="text-lg font-bold text-amber-300 font-serif">
                {dayMaster.stem}
              </span>
              <span className="text-xs text-slate-400">
                （{dayMaster.polarity}{dayMaster.element}）
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500">纳音</span>
              <span className="text-sm font-bold text-amber-500/80">{dayMaster.nayin}</span>
            </div>
          </div>

          {/* B544：李虚中命书卷上日柱逐柱断语 */}
          {dayMaster.lixuzhong && (
            <div>
              <div className="text-[10px] text-slate-500 mb-1 font-bold">李虚中断语 · {dayMaster.stem}{dayMaster.lixuzhong.alias}</div>
              <p className="text-[10px] text-slate-400/90 leading-relaxed italic">{dayMaster.lixuzhong.text}</p>
            </div>
          )}

          {/* 性格描述 */}
          <div>
            <div className="text-[10px] text-slate-500 mb-1.5 font-bold">性格描述</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{dayMaster.personality}</p>
          </div>

          {/* B1747 化气/合局/三刑主客/禄变体/禄格注记（B1741-B1746 六批语证渲染出口） */}
          {dayMaster.huaqiNotes && dayMaster.huaqiNotes.length > 0 && (
            <div>
              <div className="text-[10px] text-slate-500 mb-1.5 font-bold">干支关系与禄格注记</div>
              <ul className="space-y-1">
                {dayMaster.huaqiNotes.map((n, i) => (
                  <li key={i} className="text-[11px] text-slate-400 leading-relaxed">· {n}</li>
                ))}
              </ul>
            </div>
          )}

          {/* 人物画像 */}
          <div>
            <div className="text-[10px] text-slate-500 mb-1.5 font-bold">人物画像</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{dayMaster.portrait}</p>
          </div>

          {/* 优缺点 */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-[10px] text-emerald-500 mb-1.5 font-bold">✦ 优点</div>
              <div className="flex flex-wrap gap-1">
                {dayMaster.strengths.map((s, i) => (
                  <span key={i} className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/30 border border-emerald-800/30 text-emerald-400">
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-red-500 mb-1.5 font-bold">⚠ 缺点</div>
              <div className="flex flex-wrap gap-1">
                {dayMaster.weaknesses.map((s, i) => (
                  <span key={i} className="text-[10px] px-2 py-0.5 rounded bg-red-950/30 border border-red-900/30 text-red-400">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </CollapsibleSection>

      {/* B545/B547：纳音柱对关系（含 jinglun 柱对喜忌 pairNote） */}
      {baziChart.nayin?.relations && baziChart.nayin.relations.length > 0 && (
        <CollapsibleSection
          title="纳音柱对"
          icon={<Sparkles className="w-4 h-4 text-amber-400" />}
        >
          <div className="flex flex-col gap-1.5 pt-3">
            {baziChart.nayin.relations.map((r, i) => (
              <div key={i} className="text-[10px] leading-relaxed">
                <span className="text-slate-500">{r.from}→{r.to}</span>
                <span className="text-slate-300 ml-2 font-mono">{r.fromNayin}</span>
                <span className={
                  `mx-1 font-bold ${r.relation === '生' ? 'text-emerald-400' : r.relation === '克' ? 'text-red-400' : 'text-slate-400'}`
                }>{r.relation}</span>
                <span className="text-slate-300 font-mono">{r.toNayin}</span>
                {r.description && <span className="text-slate-500 ml-2">{r.description}</span>}
                {r.pairNote && (
                  <span className={`ml-2 ${r.pairNote.startsWith('【喜】') ? 'text-amber-400/90' : 'text-red-400/90'}`}>{r.pairNote}</span>
                )}
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* ═══ 二、用神喜忌 ═══ */}
      <CollapsibleSection
        title="二、用神喜忌"
        icon={<Target className="w-4 h-4 text-sky-400" />}
      >
        <div className="flex flex-col gap-4 pt-3">
          {/* 五行力量 */}
          <div>
            <div className="text-[10px] text-slate-500 mb-2 font-bold">五行力量分布</div>
            <WuxingBarChart strengths={yongshenAnalysis.wuxing.elementStrengths} />
            <p className="text-[10px] text-slate-500 mt-2">{yongshenAnalysis.wuxing.summary}</p>
            {/* B1757 渲染出口补齐：dayMasterElement + shengKeRelations */}
            <p className="text-[10px] text-amber-400 mt-1">日主五行：{yongshenAnalysis.wuxing.dayMasterElement}</p>
            {yongshenAnalysis.wuxing.shengKeRelations && yongshenAnalysis.wuxing.shengKeRelations.length > 0 && (
              <ul className="mt-1 space-y-0.5">
                {yongshenAnalysis.wuxing.shengKeRelations.map((r, i) => (
                  <li key={i} className="text-[10px] text-slate-400 leading-relaxed">· {r}</li>
                ))}
              </ul>
            )}
          </div>

          {/* 调候 */}
          <div className="p-3 rounded-lg border border-sky-900/30 bg-sky-950/10">
            <div className="text-[10px] text-sky-400 mb-1 font-bold">调候分析</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{yongshenAnalysis.tiaohou.description}</p>
            {/* B1757 渲染出口补齐：primaryYongshen */}
            <p className="text-[10px] text-sky-300 mt-1">主用神：{yongshenAnalysis.tiaohou.primaryYongshen}</p>
          </div>

          {/* 刑冲合害 */}
          <div className="p-3 rounded-lg border border-purple-900/30 bg-purple-950/10">
            <div className="text-[10px] text-purple-400 mb-1 font-bold">刑冲合害</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{yongshenAnalysis.xingchong.summary}</p>
            {yongshenAnalysis.xingchong.clashes.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {yongshenAnalysis.xingchong.clashes.map((c, i) => (
                  <span key={i} className="text-[11px] px-1.5 py-0.5 rounded bg-red-950/30 text-red-400 border border-red-900/30">冲: {c}</span>
                ))}
                {yongshenAnalysis.xingchong.combinations.map((c, i) => (
                  <span key={i} className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-950/30 text-emerald-400 border border-emerald-800/30">合: {c}</span>
                ))}
                {/* B1757 渲染出口补齐：harms + punishments */}
                {yongshenAnalysis.xingchong.harms.map((c, i) => (
                  <span key={`h${i}`} className="text-[11px] px-1.5 py-0.5 rounded bg-orange-950/30 text-orange-400 border border-orange-900/30">害: {c}</span>
                ))}
                {yongshenAnalysis.xingchong.punishments.map((c, i) => (
                  <span key={`p${i}`} className="text-[11px] px-1.5 py-0.5 rounded bg-rose-950/30 text-rose-400 border border-rose-900/30">刑: {c}</span>
                ))}
              </div>
            )}
          </div>

          {/* 格局 */}
          <div className="p-3 rounded-lg border border-amber-900/30 bg-amber-950/10">
            <div className="text-[10px] text-amber-400 mb-1 font-bold">
              格局：{yongshenAnalysis.geju.patternName}（{yongshenAnalysis.geju.category}）
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{yongshenAnalysis.geju.implications}</p>
          </div>

          {/* 用神喜忌结论 */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500">用神</span>
              <span className="text-sm font-bold text-amber-300">{yongshenAnalysis.yongshen}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500">喜神</span>
              <span className="text-sm font-bold text-emerald-400">{yongshenAnalysis.xishen}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500">忌神</span>
              <span className="text-sm font-bold text-red-400">{yongshenAnalysis.jishen}</span>
            </div>
          </div>

          {/* 取用理由 */}
          <div>
            <div className="text-[10px] text-slate-500 mb-1.5 font-bold">取用理由</div>
            <p className="text-[11px] text-slate-400 leading-relaxed whitespace-pre-line">{yongshenAnalysis.reasoning}</p>
          </div>
        </div>
      </CollapsibleSection>

      {/* ═══ 三、人生维度分析 ═══ */}
      <CollapsibleSection
        title="三、人生维度分析"
        icon={<TrendingUp className="w-4 h-4 text-emerald-400" />}
      >
        <div className="flex flex-col gap-4 pt-3">
          {/* 雷达图 */}
          <LifeRadarChart report={report} />

          {/* 维度卡片网格 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <DimensionCard label="家庭关系" icon={<Home className="w-3.5 h-3.5" />} analysis={lifeAnalysis.family} />
            <DimensionCard label="性格养成" icon={<User className="w-3.5 h-3.5" />} analysis={lifeAnalysis.character} />
            <DimensionCard label="学业" icon={<BookOpen className="w-3.5 h-3.5" />} analysis={lifeAnalysis.education} />
            <DimensionCard label="工作" icon={<Briefcase className="w-3.5 h-3.5" />} analysis={lifeAnalysis.work} />
            <DimensionCard label="事业" icon={<Award className="w-3.5 h-3.5" />} analysis={lifeAnalysis.career} />
            <DimensionCard label="姻缘" icon={<Heart className="w-3.5 h-3.5" />} analysis={lifeAnalysis.marriage} />
            <DimensionCard label="财富" icon={<DollarSign className="w-3.5 h-3.5" />} analysis={lifeAnalysis.wealth} />
            <DimensionCard label="健康" icon={<Activity className="w-3.5 h-3.5" />} analysis={lifeAnalysis.health} />
          </div>
        </div>
      </CollapsibleSection>

      {/* ═══ 四、大运阶段分析 ═══ */}
      <CollapsibleSection
        title="四、大运阶段分析"
        icon={<TrendingUp className="w-4 h-4 text-violet-400" />}
      >
        <div className="flex flex-col gap-4 pt-3">
          <DayunTimeline phases={dayunPhases} />

          {/* 大运详批展开 */}
          {dayunPhases.map((phase, i) => (
            <DayunPhaseDetail key={i} phase={phase} />
          ))}
        </div>
      </CollapsibleSection>

      {/* ═══ 五、历史流年回顾 ═══ */}
      <HistoricalFlowYearSection
        baziChart={baziChart}
        baziScoring={baziScoring}
        birthData={birthData}
      />

      {/* ═══ 六、结构判定与格局受化（Task 4.2）═══ */}
      <StructureJudgmentSection report={report} />

      {/* ═══ 七、流年详批摘要（Task 4.2）═══ */}
      <AnnualReadingSummarySection report={report} />
    </div>
  );
}

// ═══════════════════════════════════════════
// 历史流年回顾（Task #306）
// ═══════════════════════════════════════════

function ScoreTrendMini({ scores }: { scores: number[] }) {
  if (scores.length === 0) return null;
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const range = max - min || 1;
  const W = Math.max(scores.length * 18, 120);
  const H = 32;
  const pts = scores.map((s, i) => {
    const x = (i / Math.max(scores.length - 1, 1)) * (W - 4) + 2;
    const y = H - 2 - ((s - min) / range) * (H - 4);
    return `${x},${y}`;
  });
  const pathD = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} className="opacity-70">
      <path d={pathD} fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeLinejoin="round" />
      {pts.map((p, i) => {
        const [cx, cy] = p.split(",").map(Number);
        const color = scores[i] >= 65 ? "#51cf66" : scores[i] >= 45 ? "#ffd700" : "#ff6b6b";
        return <circle key={i} cx={cx} cy={cy} r="2" fill={color} />;
      })}
    </svg>
  );
}

function KeyYearDetailCard({ item, index = 0, wangshuaiLevel }: { item: HistoricalYearItem; index?: number; wangshuaiLevel?: string }) {
  const [open, setOpen] = useState(index < 3);
  const scoreColor = item.score >= 65 ? "#51cf66" : item.score >= 45 ? "#ffd700" : "#ff6b6b";

  return (
    <div
      className="rounded-lg border overflow-hidden"
      style={{
        borderColor: item.scoreDelta > 0 ? "rgba(251,191,36,0.4)" : "rgba(239,83,80,0.4)",
        backgroundColor: item.scoreDelta > 0 ? "rgba(251,191,36,0.04)" : "rgba(239,83,80,0.04)",
      }}
    >
      <button
        className="w-full flex items-center justify-between px-3 py-2 hover:bg-white/3 transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <Sparkles className="w-3 h-3" style={{ color: item.scoreDelta > 0 ? "#fbbf24" : "#ef5350" }} />
          <span className="text-xs font-mono text-slate-400">{item.year}年</span>
          <span className="text-sm font-bold text-amber-300">{item.ganzhi}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/60 text-slate-300 border border-slate-700/50">
            {item.tenGod}
          </span>
          <span className="text-xs font-mono font-bold" style={{ color: scoreColor }}>
            {item.score}分
          </span>
          <span
            className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded"
            style={{
              backgroundColor: item.scoreDelta > 0 ? "rgba(81,207,102,0.15)" : "rgba(255,107,107,0.15)",
              color: item.scoreDelta > 0 ? "#51cf66" : "#ff6b6b",
            }}
          >
            {item.scoreDelta > 0 ? "▲" : "▼"}{Math.abs(item.scoreDelta)}
          </span>
        </div>
        {open ? (
          <ChevronDown className="w-3 h-3 text-slate-500 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-3 h-3 text-slate-500 flex-shrink-0" />
        )}
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-white/5 flex flex-col gap-2 mt-1">
          {/* 关键原因 */}
          {item.keyReason && (
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="w-3 h-3 text-amber-400 mt-0.5 flex-shrink-0" />
              <p className="text-[10px] text-amber-300/80">{item.keyReason}</p>
            </div>
          )}
          {/* 简评 */}
          <p className="text-[11px] text-slate-400 leading-relaxed">{item.summary}</p>
          {/* 领域分析 */}
          {item.domainAnalysis && (
            <div className="grid grid-cols-2 gap-1.5">
              {([
                { label: "事业", text: item.domainAnalysis.career, color: "#60a5fa" },
                { label: "财运", text: item.domainAnalysis.wealth, color: "#fbbf24" },
                { label: "感情", text: item.domainAnalysis.love, color: "#f472b6" },
                { label: "健康", text: item.domainAnalysis.health, color: "#51cf66" },
              ] as const).map((d) => (
                <div key={d.label} className="p-2 rounded border border-slate-800/40 bg-slate-950/30">
                  <div className="text-[11px] font-bold mb-0.5" style={{ color: d.color }}>
                    {d.label}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{d.text}</p>
                </div>
              ))}
            </div>
          )}
          {/* 大运+流年交互分析 */}
          {item.dayunInteraction && (
            <div className="p-2 rounded border border-violet-900/30 bg-violet-950/10">
              <div className="text-[11px] text-violet-400 font-bold mb-1">大运·流年交互</div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {buildKeyYearInteractionText({
                  ganRelation: item.dayunInteraction.ganRelation,
                  zhiRelation: item.dayunInteraction.zhiRelation,
                  combinedEffect: item.dayunInteraction.combinedEffect,
                  score: item.score,
                  scoreDelta: item.scoreDelta,
                  tenGod: item.tenGod,
                  wangshuaiLevel,
                })}
              </p>
            </div>
          )}
          {/* 事件预测 */}
          <div className="p-2 rounded border border-cyan-900/30 bg-cyan-950/10">
            <div className="text-[11px] text-cyan-400 font-bold mb-0.5">事件预测</div>
            {item.domainAnalysis ? (
              <div className="flex flex-col gap-1">
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  综合各维度分析，该年主要事件倾向：
                </p>
                <ul className="text-[11px] text-slate-500 leading-relaxed list-disc list-inside space-y-0.5">
                  {item.domainAnalysis.career && <li>事业：{item.domainAnalysis.career}</li>}
                  {item.domainAnalysis.wealth && <li>财运：{item.domainAnalysis.wealth}</li>}
                  {item.domainAnalysis.love && <li>感情：{item.domainAnalysis.love}</li>}
                  {item.domainAnalysis.health && <li>健康：{item.domainAnalysis.health}</li>}
                </ul>
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {item.scoreDelta > 0
                  ? `该年运势上行（${item.score}分，较前年▲${Math.abs(item.scoreDelta)}），宜积极进取，把握事业与财运机遇。`
                  : item.scoreDelta < 0
                  ? `该年运势回落（${item.score}分，较前年▼${Math.abs(item.scoreDelta)}），宜稳健守成，注意健康与人际关系。`
                  : `该年运势平稳（${item.score}分），维持现状为主，不宜冒进。`}
              </p>
            )}
          </div>
          {/* 伏吟检测 */}
          {item.fuyinInfo?.isFuyin && (
            <div className="p-2 rounded border border-red-900/30 bg-red-950/10">
              <div className="text-[11px] text-red-400 font-bold mb-0.5">伏吟警示</div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{item.fuyinInfo.description}</p>
            </div>
          )}
          {/* 古籍引用 */}
          {item.classicalCitations && item.classicalCitations.length > 0 && (
            <div className="flex flex-col gap-1">
              {item.classicalCitations.slice(0, 2).map((c, i) => (
                <div key={i} className="p-1.5 rounded border border-amber-900/20 bg-amber-950/5">
                  <span className="text-[11px] text-amber-500/70 font-bold">{c.source}</span>
                  <p className="text-[11px] text-slate-500 italic">「{c.text}」</p>
                </div>
              ))}
              {/* B4817：古籍引用只列前 2 条 —— 必须明说还有更多 */}
              {item.classicalCitations.length > 2 && (
                <p className="text-[11px] text-slate-600 italic" data-testid="report_classical_more">
                  …另有 {item.classicalCitations.length - 2} 条（共 {item.classicalCitations.length} 条）
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function HistoricalDayunSegmentView({ segment, wangshuaiLevel }: { segment: HistoricalDayunSegment; wangshuaiLevel?: string }) {
  const [open, setOpen] = useState(false);
  const matchColor =
    segment.yongshenMatch === "喜" ? "#51cf66" :
    segment.yongshenMatch === "忌" ? "#ff6b6b" : "#94a3b8";
  const scoreColor =
    segment.dayunScore >= 65 ? "#51cf66" : segment.dayunScore >= 45 ? "#ffd700" : "#ff6b6b";
  const scores = segment.years.map((y) => y.score);
  const keyYears = segment.years.filter((y) => y.isKeyYear);

  return (
    <div className="rounded-xl border border-slate-800/50 bg-slate-950/20 overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/3 transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-amber-300">{segment.dayunGanzhi}</span>
          <span className="text-[10px] font-mono text-slate-500">
            {segment.startAge}-{segment.endAge}岁
          </span>
          <span
            className="text-[11px] px-1.5 py-0.5 rounded font-bold"
            style={{ backgroundColor: `${matchColor}20`, color: matchColor }}
          >
            {segment.yongshenMatch}
          </span>
          <span className="text-[10px] font-mono font-bold" style={{ color: scoreColor }}>
            {segment.dayunScore}分
          </span>
          {keyYears.length > 0 && (
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-950/30 text-amber-400 border border-amber-800/30">
              {keyYears.length}个关键年
            </span>
          )}
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-slate-500" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-500" />
        )}
      </button>
      {open && (
        <div className="px-4 pb-4 border-t border-slate-800/30 flex flex-col gap-3">
          {/* 趋势折线图 */}
          <div className="mt-2">
            <div className="text-[11px] text-slate-500 mb-1 font-bold">评分趋势</div>
            <ScoreTrendMini scores={scores} />
          </div>
          {/* 流年列表 */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1">
            {segment.years.map((y, j) => {
              const yColor = y.score >= 65 ? "#51cf66" : y.score >= 45 ? "#ffd700" : "#ff6b6b";
              return (
                <div
                  key={j}
                  className="flex flex-col items-center gap-0.5 p-1.5 rounded border text-center"
                  style={{
                    borderColor: y.isKeyYear
                      ? y.scoreDelta > 0 ? "rgba(251,191,36,0.5)" : "rgba(239,83,80,0.5)"
                      : "rgba(255,255,255,0.05)",
                    backgroundColor: y.isKeyYear
                      ? y.scoreDelta > 0 ? "rgba(251,191,36,0.06)" : "rgba(239,83,80,0.06)"
                      : "rgba(255,255,255,0.01)",
                  }}
                >
                  <span className="text-[11px] font-mono text-slate-500">{y.year}</span>
                  <span className="text-[10px] font-bold text-amber-300/80">{y.ganzhi}</span>
                  <span className="text-[11px] text-slate-500">{y.tenGod}</span>
                  <span className="text-xs font-mono font-bold" style={{ color: yColor }}>
                    {y.score}
                  </span>
                  {y.isKeyYear && (
                    <Sparkles
                      className="w-2.5 h-2.5"
                      style={{ color: y.scoreDelta > 0 ? "#fbbf24" : "#ef5350" }}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {/* 关键年份详批 */}
          {keyYears.length > 0 && (
            <div className="flex flex-col gap-2 mt-1">
              <div className="text-[10px] text-amber-400 font-bold flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                关键年份深批
              </div>
              {keyYears.map((ky, k) => (
                <KeyYearDetailCard key={k} item={ky} index={k} wangshuaiLevel={wangshuaiLevel} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function HistoricalFlowYearSection({
  baziChart,
  baziScoring,
  birthData,
}: {
  baziChart: BaziChart;
  baziScoring: BaziScoring;
  birthData?: any;
}) {
  const historicalData = useMemo<HistoricalReadingsResult | null>(() => {
    try {
      const currentYear = new Date().getFullYear();
      let birthYear: number;
      if (birthData?.birthDate) {
        birthYear = new Date(birthData.birthDate).getFullYear();
      } else if (baziChart.majorLucks.length > 0) {
        birthYear = baziChart.majorLucks[0].startYear - baziChart.majorLucks[0].age;
      } else {
        birthYear = currentYear - 30;
      }
      if (isNaN(birthYear) || birthYear < 1900 || birthYear > currentYear) {
        birthYear = currentYear - 40;
      }
      return generateHistoricalReadings(baziChart, baziScoring, birthYear, currentYear);
    } catch {
      return null;
    }
  }, [baziChart, baziScoring, birthData]);

  if (!historicalData || historicalData.segments.length === 0) return null;

  const totalYears = historicalData.segments.reduce((sum, s) => sum + s.years.length, 0);
  const keyCount = historicalData.keyYears.length;

  return (
    <CollapsibleSection
      title="五、历史流年回顾"
      icon={<Clock className="w-4 h-4 text-amber-400" />}
      defaultOpen={true}
    >
      <div className="flex flex-col gap-4 pt-3">
        {/* 概览 */}
        <div className="flex items-center gap-3 flex-wrap text-[10px]">
          <span className="text-slate-500">
            覆盖 <span className="text-amber-300 font-bold">{totalYears}</span> 个流年
          </span>
          {keyCount > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-950/30 text-amber-400 border border-amber-800/30">
              {keyCount} 个关键转折年
            </span>
          )}
        </div>
        {/* 大运分段列表 */}
        <div className="flex flex-col gap-2">
          {historicalData.segments.map((seg, i) => (
            <HistoricalDayunSegmentView key={i} segment={seg} wangshuaiLevel={baziScoring?.wangshuaiLevel} />
          ))}
        </div>
      </div>
    </CollapsibleSection>
  );
}

// ═══════════════════════════════════════════
// 大运阶段详批（折叠）
// ═══════════════════════════════════════════

function DayunPhaseDetail({ phase }: { phase: DayunPhaseAnalysis; key?: React.Key }) {
  const [open, setOpen] = useState(false);
  const color =
    phase.score >= 65 ? "#51cf66" : phase.score >= 45 ? "#ffd700" : "#ff6b6b";

  return (
    <div className="rounded-lg border border-slate-800/50 bg-slate-950/20 overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-3 py-2 hover:bg-white/3 transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-500">{phase.ageRange}</span>
          <span className="text-sm font-bold text-amber-300">{phase.dayun}</span>
          <span className="text-[10px] font-mono font-bold" style={{ color }}>{phase.score}分</span>
        </div>
        {open ? (
          <ChevronDown className="w-3 h-3 text-slate-500" />
        ) : (
          <ChevronRight className="w-3 h-3 text-slate-500" />
        )}
      </button>
      {open && (
        <div className="px-3 pb-3 border-t border-slate-800/30">
          <p className="text-[11px] text-slate-400 leading-relaxed mt-2 mb-3">{phase.analysis}</p>
          {/* 逐年概要 */}
          {phase.yearBreakdown.length > 0 && (
            <div>
              <div className="text-[10px] text-slate-500 mb-1.5 font-bold">逐年概要</div>
              <div className="grid grid-cols-2 gap-1">
                {phase.yearBreakdown.map((y, j) => {
                  const yColor = y.score >= 65 ? "#51cf66" : y.score >= 45 ? "#ffd700" : "#ff6b6b";
                  return (
                    <div key={j} className="flex items-center gap-1.5 text-[11px] p-1 rounded bg-slate-900/30">
                      <span className="text-slate-500 font-mono min-w-[32px]">
                        {y.year > 0 ? y.year : `${y.age}岁`}
                      </span>
                      {y.ganzhi && <span className="text-amber-300/80 font-bold">{y.ganzhi}</span>}
                      <span className="font-mono font-bold" style={{ color: yColor }}>{y.score}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════
// 六、结构判定与格局受化（Task 4.2）
// ═══════════════════════════════════════════

function StructureJudgmentSection({ report }: { report: ComprehensiveBaziReport }) {
  const sj = report.structureJudgment;
  if (!sj) return null;
  const impacts = report.gejuDayunImpacts ?? [];
  const cards = [
    { label: '失时得令', value: sj.shiShiDeLingLevel, note: sj.shiShiDeLing, color: '#60a5fa' },
    { label: '强弱旺衰败', value: '', note: sj.qiangRuoWangShuaiBai, color: '#fbbf24' },
    { label: '拱夹照全', value: '', note: sj.chaoGongFuJia, color: '#c084fc' },
    { label: '顺逆旺衰', value: '', note: sj.shunNiWangShuai, color: '#4ade80' },
  ];
  return (
    <CollapsibleSection
      title="六、结构判定与格局受化"
      icon={<Target className="w-4 h-4 text-violet-400" />}
      defaultOpen={false}
    >
      <div className="flex flex-col gap-4 pt-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {cards.map((c) => (
            <div key={c.label} className="p-2.5 rounded-lg border border-slate-800/50 bg-slate-950/30">
              <div className="text-[11px] font-bold mb-1" style={{ color: c.color }}>{c.label}</div>
              {c.value && <div className="text-sm font-bold text-slate-200 mb-0.5">{c.value}</div>}
              <p className="text-[10px] text-slate-400 leading-relaxed">{c.note}</p>
            </div>
          ))}
        </div>
        {impacts.length > 0 && (
          <div>
            <div className="text-[10px] text-violet-400 font-bold mb-1.5 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> 格局·大运受化矩阵
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[10px]">
                <thead>
                  <tr className="text-slate-500">
                    <th className="py-1 pr-2">大运</th>
                    <th className="py-1 pr-2">年龄</th>
                    <th className="py-1 pr-2">受化</th>
                    <th className="py-1 pr-2">判定</th>
                    <th className="py-1 pr-2">喜忌变化</th>
                    <th className="py-1 pr-2">评分</th>
                    <th className="py-1">吉凶</th>
                  </tr>
                </thead>
                <tbody>
                  {impacts.map((im, i) => (
                    <tr key={i} className="border-t border-slate-800/40">
                      <td className="py-1.5 pr-2 font-bold text-amber-300">{im.dayunGanZhi}</td>
                      <td className="py-1.5 pr-2 font-mono text-slate-500">{im.startAge}-{im.endAge}岁</td>
                      <td className="py-1.5 pr-2">
                        <span className="px-1.5 py-0.5 rounded text-[11px] font-bold" style={{
                          backgroundColor: im.gejuAction === '破格' ? 'rgba(255,107,107,0.15)' : im.gejuAction === '变格' ? 'rgba(251,191,36,0.15)' : 'rgba(81,207,102,0.15)',
                          color: im.gejuAction === '破格' ? '#ff6b6b' : im.gejuAction === '变格' ? '#ffd700' : '#51cf66',
                        }}>{im.gejuAction}</span>
                      </td>
                      <td className="py-1.5 pr-2 text-slate-400 max-w-[220px]">{im.gejuActionDesc}</td>
                      <td className="py-1.5 pr-2 text-slate-400">{im.xiJiShift}</td>
                      <td className="py-1.5 pr-2 font-mono font-bold" style={{ color: im.score >= 65 ? '#51cf66' : im.score >= 45 ? '#ffd700' : '#ff6b6b' }}>{im.score}</td>
                      <td className="py-1.5 font-mono" style={{ color: im.level === '吉' ? '#51cf66' : im.level === '凶' ? '#ff6b6b' : '#94a3b8' }}>{im.level}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}
// ═══════════════════════════════════════════
// 七、流年详批摘要（Task 4.2）
// ═══════════════════════════════════════════

function AnnualReadingSummarySection({ report }: { report: ComprehensiveBaziReport }) {
  const segs = report.annualReadings ?? [];
  if (segs.length === 0) return null;
  return (
    <CollapsibleSection
      title="七、流年详批摘要（逐年）"
      icon={<Clock className="w-4 h-4 text-cyan-400" />}
      defaultOpen={false}
    >
      <div className="flex flex-col gap-3 pt-3">
        {segs.map((seg, i) => (
          <AnnualSegmentCard key={i} seg={seg} />
        ))}
      </div>
    </CollapsibleSection>
  );
}

function AnnualSegmentCard({ seg }: { seg: AnnualReadingResult }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-slate-800/50 bg-slate-950/20 overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/3 transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-amber-300">{seg.dayunGanzhi}</span>
          <span className="text-[10px] font-mono text-slate-500">
            {seg.dayunAge}岁起 · {seg.annualReadings.length}年
          </span>
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-slate-500" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-500" />
        )}
      </button>
      {open && (
        <div className="px-4 pb-4 border-t border-slate-800/30 flex flex-col gap-2">
          {seg.annualReadings.map((ar, j) => {
            const c = ar.score >= 65 ? "#51cf66" : ar.score >= 45 ? "#ffd700" : "#ff6b6b";
            return (
              <details key={j} className="rounded-lg border border-slate-800/40 bg-slate-900/30">
                <summary className="flex items-center gap-2 px-3 py-1.5 cursor-pointer text-[10px]">
                  <span className="font-mono text-slate-500">{ar.year}年</span>
                  <span className="font-bold text-amber-300">{ar.ganzhi}</span>
                  <span className="text-slate-400">{ar.tenGod}</span>
                  <span className="font-mono font-bold" style={{ color: c }}>{ar.score}分</span>
                  {(ar.shenshaActive ?? []).length > 0 && (
                    <span className="text-[11px] text-slate-500">
                      {(ar.shenshaActive ?? []).slice(0, 4).join("、")}
                      {/* B4801：行内预览也要自曝总数（B4746/B4747 同一口径） */}
                      {(ar.shenshaActive ?? []).length > 4 ? `（共 ${(ar.shenshaActive ?? []).length} 个，列前 4）` : ""}
                    </span>
                  )}
                </summary>
                <p className="px-3 pb-2 text-[10px] text-slate-400 leading-relaxed whitespace-pre-line">{ar.reading}</p>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}
