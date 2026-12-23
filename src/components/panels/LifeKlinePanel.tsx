/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * K线面板：100年综合分走势 + 多线叠加切换 + 缩放时间轴 + 关键节点
 */

import React, { useMemo, useState } from "react";
import { TrendingUp, Activity, ZoomIn, ZoomOut } from "lucide-react";
import type {
  HuangjiResult,
  BaziScoring,
  ZiweiChartResult,
  TiebanResult,
  ShaoziResult,
  AstroChart,
} from "../../engine/types.ts";
import type { DadingResult } from "../../engine/runners/dading_runner.ts";
import type { TiebanYearlyResult } from "../../engine/tieban/index.ts";
import type { ShaoziYearlyResult } from "../../engine/shaozi/index.ts";
import type { FlowYearItem } from "../../engine/dading/dading_clauses.ts";
import { calculatePalaceScoreBreakdown } from "../../engine/ziwei/ziwei_scoring.ts";
import { finiteScoreOr, clampScore } from '../../utils/score_number_guard';
import { computeQizhengYearScoreDetailed } from "../../engine/qizheng/qizheng_year_score.ts";

interface LifeKlinePanelProps {
  huangjiResult?: HuangjiResult;
  baziScoring?: BaziScoring;
  ziweiChart?: ZiweiChartResult;
  tiebanResult?: TiebanResult;
  shaoziResult?: ShaoziResult;
  dadingResult?: DadingResult;
  astroChart?: AstroChart;
  birthYear?: number;
  isDeep: boolean;
}

interface YearPoint {
  age: number;
  score: number;
  huangji: number;
  bazi: number;
  ziwei: number;
  tieban: number;
  shaozi: number;
  dading: number;
  qizheng: number;
  /**
   * B5649（审计 SCORE-07 的可核对部分）—— **这一年的有效系统数**。
   * `used` 是真算出来的系统数，`backfilled` 是缺数据回填中性 50 的个数。
   * 只用于展示/诊断：**不改权重、不改分数**（方向与置信度混用仍待产品裁定）。
   */
  coverage?: { used: number; total: number; backfilled: number; missing: string[] };
}

interface SystemDelta {
  key: keyof YearPoint;
  label: string;
  from: number;
  to: number;
}

interface TurningPoint extends YearPoint {
  delta: number;
  systemDeltas: SystemDelta[];
}

type LineKey = "composite" | "huangji" | "bazi" | "ziwei" | "tieban" | "shaozi" | "dading" | "qizheng";

const LINE_CONFIG: Record<LineKey, { label: string; color: string }> = {
  composite: { label: "综合", color: "#10b981" },
  huangji: { label: "皇极卦运", color: "#9b59b6" },
  bazi: { label: "八字大运", color: "#ff6b6b" },
  ziwei: { label: "紫微大限", color: "#4a9eff" },
  tieban: { label: "铁板条文", color: "#f39c12" },
  shaozi: { label: "邵子条文", color: "#2ecc71" },
  dading: { label: "大定数", color: "#e84393" },
  qizheng: { label: "七政四余", color: "#00cec9" },
};

/** 综合权重：皇极0.2 + 八字0.2 + 紫微0.15 + 铁板0.12 + 邵子0.12 + 大定0.11 + 七政0.10 */
const COMPOSITE_WEIGHTS: Record<Exclude<LineKey, "composite">, number> = {
  huangji: 0.2, bazi: 0.2, ziwei: 0.15, tieban: 0.12, shaozi: 0.12, dading: 0.11, qizheng: 0.1,
};

/** 大定数等级 → 分数映射（与 lifecycle_engine 保持一致） */
const DADING_LEVEL_SCORE: Record<string, number> = { "吉": 85, "小吉": 70, "平": 50, "小凶": 35, "凶": 25 };

/** 条文领域关键词（用于转折点“影响了什么”聚合） */
const DOMAIN_KW: [RegExp, string][] = [
  [/财|禄|富|金/, "财运"], [/官|职|权|升|业|印/, "事业"], [/婚|姻|缘|配|妻/, "婚姻"],
  [/病|疾|寿|安|康/, "健康"], [/迁|移|行|旅/, "迁移"], [/学|考|名|文/, "学业"],
];

function computeLifeScores(
  huangjiResult: HuangjiResult | undefined,
  baziScoring: BaziScoring | undefined,
  ziweiChart: ZiweiChartResult | undefined,
  tiebanResult: TiebanResult | undefined,
  shaoziResult: ShaoziResult | undefined,
  dadingResult: DadingResult | undefined,
  astroChart: AstroChart | undefined,
  birthYear: number | undefined,
): YearPoint[] {
  const points: YearPoint[] = [];

  // 预索引年度数据（按公历年），O(1) 查询
  const tiebanByYear = new Map<number, TiebanYearlyResult>();
  (tiebanResult?.yearlyClauses ?? []).forEach((r) => tiebanByYear.set(r.year, r));
  const shaoziByYear = new Map<number, ShaoziYearlyResult>();
  (shaoziResult?.yearlyClauses ?? []).forEach((r) => shaoziByYear.set(r.year, r));
  const dadingByYear = new Map<number, FlowYearItem>();
  (dadingResult?.flow ?? []).forEach((r) => dadingByYear.set(r.year, r));
  /**
   * B5652：铁板/邵子的 `yearlyClauses` 只生成到「**当前年 + 10**」（引擎口径），
   * K 线却画到 100 岁 ⇒ 越往后这两系越必然回填。只说"缺数据"读者会以为是引擎坏了，
   * 这里把**实际覆盖上限**带进提示（`条文只到 2036`）。
   */
  const maxYearOf = (m: Map<number, unknown>): number | null => {
    let max: number | null = null;
    for (const y of m.keys()) if (max === null || y > max) max = y;
    return max;
  };
  const tiebanMaxYear = maxYearOf(tiebanByYear);
  const shaoziMaxYear = maxYearOf(shaoziByYear);

  for (let age = 0; age <= 100; age++) {
    const year = birthYear ? birthYear + age : undefined;
    let hScore = 50;
    if (huangjiResult?.yearlyScores?.length) {
      const sorted = [...huangjiResult.yearlyScores].sort((a, b) => a.year - b.year);
      if (birthYear) {
        const targetYear = birthYear + age;
        const exact = sorted.find((y) => y.year === targetYear);
        if (exact) {
          hScore = exact.finalScore;
        } else {
          const before = sorted.filter((y) => y.year < targetYear).pop();
          const after = sorted.find((y) => y.year > targetYear);
          if (before && after) {
            const t = (targetYear - before.year) / (after.year - before.year);
            hScore = before.finalScore + (after.finalScore - before.finalScore) * t;
          } else if (before) {
            hScore = before.finalScore;
          } else if (after) {
            hScore = after.finalScore;
          }
        }
      } else {
        const idx = Math.min(age, sorted.length - 1);
        hScore = sorted[idx]?.finalScore ?? 50;
      }
    }
    // B5649：`hScore` 是否真算出来（默认 50 且没有数据 ⇒ 回填）
    const hUsed = Number.isFinite(hScore) && !!huangjiResult?.yearlyScores?.length;

    let bScore = 50;
    let bUsed = false;
    if (baziScoring?.dayunScores) {
      const dy = baziScoring.dayunScores.find(
        (dayun) => age >= dayun.startAge && age <= dayun.endAge,
      );
      if (dy) {
        const maxIdx = dy.yearlyScores.length - 1;
        const idx = Math.max(0, Math.min(age - dy.startAge, maxIdx));
        bScore = finiteScoreOr(dy.yearlyScores[idx] ?? dy.score, 50);
        bUsed = Number.isFinite(dy.yearlyScores[idx] ?? dy.score);
      }
    }

    let zScore = 50;
    let zUsed = false;
    if (ziweiChart?.daxian) {
      const dx = ziweiChart.daxian.find(
        (limit) => age >= limit.startAge && age <= limit.endAge,
      );
      if (dx) {
        const palace = ziweiChart.palaces[dx.palace];
        if (palace) {
          const zRaw = calculatePalaceScoreBreakdown(palace).finalScore;
          zScore = finiteScoreOr(zRaw, 50);
          zUsed = Number.isFinite(zRaw);
        }
      }
    }

    // 铁板：条文置信度 → 分数（无条文取中性 50）
    let tScore = 50;
    const tb = year ? tiebanByYear.get(year) : undefined;
    // B5647：置信度缺失/NaN 时 `Math.max(0.35, NaN)` = NaN ⇒ 子项与综合分一起坏
    const tUsed = !!(tb?.clause && Number.isFinite(tb.confidence));
    if (tb?.clause) tScore = Math.round(finiteScoreOr(Math.max(0.35, tb.confidence), 0.35) * 100);

    // 邵子：条文置信度 → 分数
    let sScore = 50;
    const sz = year ? shaoziByYear.get(year) : undefined;
    const sUsed = !!(sz?.clause && Number.isFinite(sz.confidence));
    if (sz?.clause) sScore = Math.round(finiteScoreOr(Math.max(0.35, sz.confidence), 0.35) * 100);

    // 大定：等级映射
    let dScore = 50;
    const dd = year ? dadingByYear.get(year) : undefined;
    const dUsed = !!(dd?.level && DADING_LEVEL_SCORE[dd.level] !== undefined);
    if (dd?.level) dScore = DADING_LEVEL_SCORE[dd.level] ?? 50;

    // 七政：公共评分函数（与 QizhengLiunianPanel 同源）
    // B5649：用带元信息的版本区分"真 50 分"与"缺数据回填 50"
    const qDetail = year
      ? computeQizhengYearScoreDetailed(astroChart, year)
      : { score: 50, fallback: true as const };
    const qScore = finiteScoreOr(qDetail.score, 50);
    const qUsed = !qDetail.fallback;

    // B5647：七个入参逐一过护栏（hScore 来自皇极缺口/插值，同样可能非有限）
    const composite = Math.round(
      finiteScoreOr(hScore) * COMPOSITE_WEIGHTS.huangji + finiteScoreOr(bScore) * COMPOSITE_WEIGHTS.bazi +
      finiteScoreOr(zScore) * COMPOSITE_WEIGHTS.ziwei + finiteScoreOr(tScore) * COMPOSITE_WEIGHTS.tieban +
      finiteScoreOr(sScore) * COMPOSITE_WEIGHTS.shaozi + finiteScoreOr(dScore) * COMPOSITE_WEIGHTS.dading +
      finiteScoreOr(qScore) * COMPOSITE_WEIGHTS.qizheng,
    );
    // B5651：把"哪些系统缺数据"也带上（探针实测默认盘是 5/7 —— 铁板/邵子缺条文；
    // 只说"N/7"读者还得自己猜，缺项清单才能让人去补输入）
    const systemFlags: Array<[string, boolean]> = [
      ['皇极', hUsed], ['八字', bUsed], ['紫微', zUsed], ['铁板', tUsed],
      ['邵子', sUsed], ['大定', dUsed], ['七政', qUsed],
    ];
    const usedSystems = systemFlags.filter(([, ok]) => ok).length;
    const missingSystems = systemFlags.filter(([, ok]) => !ok).map(([label]) => {
      // 只有"该年超出条文覆盖上限"才附原因；其它缺失（如缺亲属）保持原名
      if (label === '铁板' && year && tiebanMaxYear !== null && year > tiebanMaxYear) {
        return `铁板（条文只到 ${tiebanMaxYear}）`;
      }
      if (label === '邵子' && year && shaoziMaxYear !== null && year > shaoziMaxYear) {
        return `邵子（条文只到 ${shaoziMaxYear}）`;
      }
      return label;
    });
    points.push({
      age,
      score: clampScore(composite),
      huangji: Math.round(hScore),
      bazi: Math.round(bScore),
      ziwei: Math.round(zScore),
      tieban: Math.round(tScore),
      shaozi: Math.round(sScore),
      dading: Math.round(dScore),
      qizheng: Math.round(qScore),
      coverage: { used: usedSystems, total: 7, backfilled: 7 - usedSystems, missing: missingSystems },
    });
  }

  return points;
}

const WIDTH = 900;
const HEIGHT = 360;
const PADDING = { top: 30, right: 30, bottom: 50, left: 50 };

export default function LifeKlinePanel({
  huangjiResult,
  baziScoring,
  ziweiChart,
  tiebanResult,
  shaoziResult,
  dadingResult,
  astroChart,
  birthYear,
  isDeep,
}: LifeKlinePanelProps) {
  const data = useMemo(
    () => computeLifeScores(huangjiResult, baziScoring, ziweiChart, tiebanResult, shaoziResult, dadingResult, astroChart, birthYear),
    [huangjiResult, baziScoring, ziweiChart, tiebanResult, shaoziResult, dadingResult, astroChart, birthYear],
  );

  const [visibleLines, setVisibleLines] = useState<Set<LineKey>>(new Set(["composite"]));
  const [zoom, setZoom] = useState<{ start: number; end: number }>({ start: 0, end: 100 });
  const [hover, setHover] = useState<{ x: number; y: number; point: YearPoint } | null>(null);

  const visibleData = useMemo(() => {
    return data.filter((d) => d.age >= zoom.start && d.age <= zoom.end);
  }, [data, zoom]);

  const INNER_W = WIDTH - PADDING.left - PADDING.right;
  const INNER_H = HEIGHT - PADDING.top - PADDING.bottom;

  const xScale = (age: number) =>
    PADDING.left + ((age - zoom.start) / (zoom.end - zoom.start)) * INNER_W;
  const yScale = (score: number) =>
    PADDING.top + INNER_H - (score / 100) * INNER_H;

  const turningPoints = useMemo(() => {
    const pts: TurningPoint[] = [];
    const SYS_KEYS: { key: keyof YearPoint; label: string }[] = [
      { key: "huangji", label: "皇极" }, { key: "bazi", label: "八字" }, { key: "ziwei", label: "紫微" },
      { key: "tieban", label: "铁板" }, { key: "shaozi", label: "邵子" }, { key: "dading", label: "大定" },
      { key: "qizheng", label: "七政" },
    ];
    for (let i = 1; i < data.length; i++) {
      const delta = Math.round(data[i].score - data[i - 1].score);
      if (Math.abs(delta) <= 15) continue;
      const systemDeltas: SystemDelta[] = [];
      for (const s of SYS_KEYS) {
        const from = data[i - 1][s.key] as number;
        const to = data[i][s.key] as number;
        if (Math.abs(to - from) > 15) {
          systemDeltas.push({ key: s.key, label: s.label, from, to });
        }
      }
      pts.push({ ...data[i], delta, systemDeltas });
    }
    return pts;
  }, [data]);

  const toggleLine = (key: LineKey) => {
    setVisibleLines((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const buildLinePath = (key: LineKey) => {
    if (visibleData.length === 0) return "";
    return visibleData
      .map((d, i) => {
        const val = key === "composite" ? d.score : d[key];
        return `${i === 0 ? "M" : "L"} ${xScale(d.age)} ${yScale(val)}`;
      })
      .join(" ");
  };

  const buildAreaPath = () => {
    if (visibleData.length === 0) return "";
    const top = visibleData
      .map((d, i) => `${i === 0 ? "M" : "L"} ${xScale(d.age)} ${yScale(d.score)}`)
      .join(" ");
    const last = visibleData[visibleData.length - 1];
    const first = visibleData[0];
    return `${top} L ${xScale(last.age)} ${yScale(0)} L ${xScale(first.age)} ${yScale(0)} Z`;
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const age = Math.max(
      zoom.start,
      Math.min(zoom.end, Math.round(((x - PADDING.left) / INNER_W) * (zoom.end - zoom.start) + zoom.start)),
    );
    const point = data[age];
    if (point) {
      setHover({ x: xScale(point.age), y: yScale(point.score), point });
    }
  };

  const avgScore =
    data.length > 0 ? Math.round(data.reduce((a, b) => a + b.score, 0) / data.length) : 0;

  const zoomIn = () => {
    const range = zoom.end - zoom.start;
    const mid = (zoom.start + zoom.end) / 2;
    const newRange = Math.max(20, range * 0.6);
    setZoom({ start: Math.max(0, Math.round(mid - newRange / 2)), end: Math.min(100, Math.round(mid + newRange / 2)) });
  };
  const zoomOut = () => setZoom({ start: 0, end: 100 });

  return (
    <div className="flex flex-col gap-3">
      {/* 顶部标题 */}
      <div className="flex items-center justify-between border-b border-[#1a1a3e] pb-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            人生 K 线 · 百年综合评分走势
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            皇极20% + 八字20% + 紫微15% + 铁板12% + 邵子12% + 大定11% + 七政10% 加权合成（七系统）· 悬停看「有效系统数」
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-center">
            <div className="text-[10px] text-slate-500">百年均分</div>
            <div className="text-sm font-bold font-mono text-slate-200">{avgScore}</div>
          </div>
          <div className="text-center">
            <div className="text-[10px] text-slate-500">转折点</div>
            <div className="text-sm font-bold font-mono text-amber-400">{turningPoints.length}</div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={zoomIn}
              className="p-1 rounded border border-[#2a2a4e] bg-[#1a1a2e] hover:bg-[#222244] transition-colors cursor-pointer"
              title="放大"
            >
              <ZoomIn className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              onClick={zoomOut}
              className="p-1 rounded border border-[#2a2a4e] bg-[#1a1a2e] hover:bg-[#222244] transition-colors cursor-pointer"
              title="重置"
            >
              <ZoomOut className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        </div>
      </div>

      {/* 线条切换 */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10px] text-slate-500">显示：</span>
        {(Object.keys(LINE_CONFIG) as LineKey[]).map((key) => {
          const isActive = visibleLines.has(key);
          const cfg = LINE_CONFIG[key];
          return (
            <button
              key={key}
              onClick={() => toggleLine(key)}
              className="flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-sans cursor-pointer transition-colors"
              style={{
                backgroundColor: isActive ? `${cfg.color}15` : "transparent",
                border: `1px solid ${isActive ? `${cfg.color}40` : "#222244"}`,
                color: isActive ? cfg.color : "#555570",
              }}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cfg.color, opacity: isActive ? 1 : 0.3 }} />
              {cfg.label}
            </button>
          );
        })}
      </div>

      {/* 图表 */}
      <div className="w-full overflow-x-auto custom-scrollbar" data-report-capture="ml_keyyears:人生K线（七系统综合走势）">
        <div className="min-w-[700px]">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="w-full h-auto select-none"
            style={{ background: "#08081a", borderRadius: 12 }}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient id="klineArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
            </defs>

            {/* 背景网格 */}
            {[0, 25, 50, 75, 100].map((score) => (
              <g key={`h-${score}`}>
                <line
                  x1={PADDING.left}
                  y1={yScale(score)}
                  x2={WIDTH - PADDING.right}
                  y2={yScale(score)}
                  stroke={score === 50 ? "#374151" : "#1f2937"}
                  strokeWidth={score === 50 ? 1 : 0.5}
                  strokeDasharray={score === 50 ? "4 4" : "2 2"}
                  opacity={0.6}
                />
                <text x={PADDING.left - 8} y={yScale(score) + 3} textAnchor="end" fill="#6b7280" fontSize={10} fontFamily="monospace">
                  {score}
                </text>
              </g>
            ))}

            {/* 垂直年份网格 */}
            {[0, 20, 40, 60, 80, 100].map((age) => (
              <g key={`v-${age}`}>
                <line
                  x1={xScale(age)}
                  y1={PADDING.top}
                  x2={xScale(age)}
                  y2={HEIGHT - PADDING.bottom}
                  stroke="#1f2937"
                  strokeWidth={0.5}
                  strokeDasharray="2 2"
                  opacity={0.4}
                />
                <text x={xScale(age)} y={HEIGHT - PADDING.bottom + 18} textAnchor="middle" fill="#6b7280" fontSize={10} fontFamily="monospace">
                  {age}
                </text>
              </g>
            ))}

            {/* 轴标签 */}
            <text x={PADDING.left + INNER_W / 2} y={HEIGHT - 12} textAnchor="middle" fill="#9ca3af" fontSize={11} fontFamily="sans-serif">
              年龄
            </text>

            {/* 面积填充（仅综合线） */}
            {visibleLines.has("composite") && <path d={buildAreaPath()} fill="url(#klineArea)" />}

            {/* 各条线 */}
            {(Array.from(visibleLines) as LineKey[]).map((key) => (
              <path
                key={key}
                d={buildLinePath(key)}
                fill="none"
                stroke={LINE_CONFIG[key].color}
                strokeWidth={key === "composite" ? 2.5 : 1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={key === "composite" ? 1 : 0.7}
              />
            ))}

            {/* 转折点 */}
            {turningPoints.map((p) =>
              p.age >= zoom.start && p.age <= zoom.end ? (
                <g key={`turn-${p.age}`}>
                  <circle cx={xScale(p.age)} cy={yScale(p.score)} r={5} fill="#f59e0b" stroke="#02040a" strokeWidth={2} />
                  <text x={xScale(p.age)} y={yScale(p.score) - 10} textAnchor="middle" fill="#f59e0b" fontSize={9} fontFamily="monospace" fontWeight="bold">
                    {p.age}岁
                  </text>
                </g>
              ) : null,
            )}

            {/* hover 辅助线 */}
            {hover && (
              <g>
                <line x1={hover.x} y1={PADDING.top} x2={hover.x} y2={HEIGHT - PADDING.bottom} stroke="#6366f1" strokeWidth={1} strokeDasharray="4 4" opacity={0.8} />
                <circle cx={hover.x} cy={hover.y} r={5} fill="#6366f1" stroke="#02040a" strokeWidth={2} />
              </g>
            )}
          </svg>

          {hover && (
            <div className="mt-2 p-2 rounded-lg border border-slate-800 bg-[#0b0f1e]/95 backdrop-blur text-[10px] font-mono shadow-xl inline-block">
              <div className="text-slate-300 font-bold mb-1">{hover.point.age}岁</div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-slate-400">
                <span>综合分</span>
                <span className="text-emerald-400 font-bold" data-testid="lifekline-score">{hover.point.score}</span>
                {hover.point.coverage && (
                  <>
                    <span>有效系统</span>
                    <span
                      className={hover.point.coverage.backfilled > 0 ? "text-amber-400" : "text-slate-300"}
                      data-testid="lifekline-coverage"
                      title={hover.point.coverage.backfilled > 0
                        ? `缺数据：${hover.point.coverage.missing.join('、')} —— 按中性 50 计入综合分（${hover.point.coverage.backfilled} 项），不代表真实评分`
                        : '七系统均有当年数据'}
                    >
                      {hover.point.coverage.used}/7
                      {hover.point.coverage.backfilled > 0 ? `（回填 ${hover.point.coverage.backfilled}）` : ''}
                    </span>
                  </>
                )}
                {Array.from(visibleLines)
                  .filter((k) => k !== "composite")
                  .map((k) => (
                    <React.Fragment key={k}>
                      <span>{LINE_CONFIG[k].label}</span>
                      <span style={{ color: LINE_CONFIG[k].color }}>{hover.point[k]}</span>
                    </React.Fragment>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 权重说明（七系统） */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2">
        {(Object.keys(COMPOSITE_WEIGHTS) as (keyof typeof COMPOSITE_WEIGHTS)[]).map((key) => (
          <div
            key={key}
            className="rounded-lg border p-2.5 flex items-center gap-2.5"
            style={{ backgroundColor: `${LINE_CONFIG[key].color}0d`, borderColor: `${LINE_CONFIG[key].color}26` }}
          >
            <div className="p-1 rounded" style={{ backgroundColor: `${LINE_CONFIG[key].color}1a`, border: `1px solid ${LINE_CONFIG[key].color}4d` }}>
              <Activity className="w-3.5 h-3.5" style={{ color: LINE_CONFIG[key].color }} />
            </div>
            <div>
              <div className="text-[10px] text-slate-500">{LINE_CONFIG[key].label}权重</div>
              <div className="text-sm font-bold text-slate-200">{Math.round(COMPOSITE_WEIGHTS[key] * 100)}%</div>
            </div>
          </div>
        ))}
      </div>

      {/* 转折点详析（全量） */}
      {turningPoints.length > 0 && (
        <div className="rounded-xl border p-3" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
          <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
            关键转折点详析（综合分变化 &gt; 15 · 共 {turningPoints.length} 处）
          </h4>
          <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto custom-scrollbar pr-1">
            {turningPoints.map((p) => {
              const year = birthYear ? birthYear + p.age : p.age;
              const tb = tiebanResult?.yearlyClauses?.find((r) => r.year === year);
              const sz = shaoziResult?.yearlyClauses?.find((r) => r.year === year);
              const dd = dadingResult?.flow?.find((r) => r.year === year);
              const evidence: { system: string; text: string }[] = [];
              if (tb?.clause) evidence.push({ system: "铁板", text: tb.clause });
              if (sz?.clause) evidence.push({ system: "邵子", text: sz.clause });
              if (dd?.clause) evidence.push({ system: "大定", text: dd.clause });
              const domainMap = new Map<string, string[]>();
              for (const ev of evidence) {
                const hit = DOMAIN_KW.find(([re]) => re.test(ev.text));
                if (hit) {
                  const d = hit[1];
                  if (!domainMap.has(d)) domainMap.set(d, []);
                  domainMap.get(d)!.push(`${ev.system}：「${ev.text.slice(0, 26)}${ev.text.length > 26 ? "…" : ""}」`);
                }
              }
              return (
                <div key={p.age} className="rounded-lg border border-amber-900/30 bg-amber-950/10 p-2.5 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 text-[11px] flex-wrap">
                    <span className="font-mono font-bold text-amber-300">{p.age}岁</span>
                    {birthYear && <span className="text-slate-500 font-mono">{birthYear + p.age}年</span>}
                    <span className="ml-auto font-mono font-bold text-slate-200">综合 {p.score}分</span>
                    <span className={`font-mono font-bold ${p.delta > 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {p.delta > 0 ? "▲" : "▼"} {Math.abs(p.delta)}
                    </span>
                  </div>
                  {p.systemDeltas.length > 0 && (
                    <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1">
                      <span className="text-rose-400 font-bold">波动系统：</span>
                      {p.systemDeltas.map((s) => (
                        <span key={s.key} className="font-mono bg-slate-900/70 px-1.5 py-0.5 rounded">
                          {s.label} {s.from}→{s.to}
                        </span>
                      ))}
                    </div>
                  )}
                  {p.systemDeltas.length === 0 && (
                    <div className="text-[11px] text-slate-600">各系统分项波动均 ≤15，由加权合成波动触发</div>
                  )}
                  {domainMap.size > 0 && (
                    <div className="text-[11px] flex flex-col gap-0.5">
                      <span className="text-indigo-400 font-bold">
                        触发领域：{Array.from(domainMap.keys()).join("、")}
                      </span>
                      {Array.from(domainMap.entries()).map(([d, evs]) => (
                        <div key={d} className="text-slate-500 ml-1">
                          <span className="text-amber-500 font-bold mr-1">[{d}]</span>
                          {evs.join("；")}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 深度模式：逐年详批 */}
      {isDeep && (
        <div className="rounded-xl border p-3" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
          <h4 className="text-xs font-bold text-slate-300 mb-2">逐年评分明细（前30年）</h4>
          <div className="grid grid-cols-5 md:grid-cols-10 gap-1">
            {/* B4824：只画前 30 个年龄点 —— 必须明说还有更多 */}
            {data.length > 30 && (
              <div className="col-span-full text-[11px] text-slate-500 italic" data-testid="lifekline_points_more">
                共 {data.length} 个年龄点，列前 30 个
              </div>
            )}
            {data.slice(0, 30).map((p) => {
              const color = p.score >= 65 ? "#51cf66" : p.score >= 45 ? "#ffd700" : "#ff6b6b";
              return (
                <div key={p.age} className="text-center p-1 rounded" style={{ backgroundColor: `${color}10`, border: `1px solid ${color}20` }}>
                  <div className="text-[11px] text-slate-500">{p.age}岁</div>
                  <div className="text-[10px] font-mono font-bold" style={{ color }}>{p.score}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
