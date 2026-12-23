/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余大运流年面板（增强版）
 *
 * 展示每步大限与逐年流年分析，包含：
 * - 命度主转换、入限星曜、恩用仇难判断
 * - 流曜过宫、星曜强弱变化、事件预测
 * - 神煞折叠段
 * - 夹拱冲照关系色彩标注（夹=紫、拱=蓝、冲=红、照=金）
 * - 流曜过宫矩阵SVG、限内逐年时间线、双环对比图、事件时间轴、神煞横条
 */

import React, { useMemo, useState } from "react";
import { BRANCHES } from '../../engine/constants.ts';
import { roleStyle } from '../../constants/qizheng_role_styles.ts';
import type { AstroChart, EnnYongChouNan } from "../../engine/types.ts";
import {
  generateQizhengLiunianReport,
  type QizhengLiunianReport,
  type QizhengLiunianYear,
  type TransitHit,
} from "../../engine/qizheng/qizheng_liunian_engine.ts";
import { CLASH_MAP } from "../../engine/constants.ts";
import { evaluateQizhengClassics } from "../../engine/qizheng/qizheng_classic_link.ts";
import ClassicEvidenceSection from "../common/ClassicEvidenceSection.tsx";
import {
  TransitMatrixSVG,
  LimitTimelineBar,
  DualRingMiniChart,
  EventTimeline,
  ShenshaStrip,
} from "./QizhengVizEnhancements.tsx";

interface QizhengLiunianPanelProps {
  chart: AstroChart;
  currentYear?: number;
  maxYears?: number;
}

// ── 样式常量 ──

const DIRECTION_STYLES: Record<QizhengLiunianYear["direction"], string> = {
  吉: "text-emerald-400 bg-emerald-950/30 border-emerald-900/40",
  凶: "text-rose-400 bg-rose-950/30 border-rose-900/40",
  平: "text-slate-400 bg-slate-900/40 border-slate-800",
  "动而不稳": "text-amber-400 bg-amber-950/30 border-amber-900/40",
};

const DIRECTION_LABEL: Record<QizhengLiunianYear["direction"], string> = {
  吉: "吉",
  凶: "凶",
  平: "平",
  "动而不稳": "动",
};

// B1007：角色配色改由共享常量提供（单一来源，与 QizhengPanel 一致）
// 旧本地 ROLE_STYLES 与之等价，已移除避免双源漂移。

const RELATION_COLORS: Record<string, string> = {
  夹: "text-purple-400 border-purple-900/40 bg-purple-950/20",
  拱: "text-blue-400 border-blue-900/40 bg-blue-950/20",
  冲: "text-rose-400 border-rose-900/40 bg-rose-950/20",
  照: "text-amber-400 border-amber-900/40 bg-amber-950/20",
};

// B1008：改用引擎 `BRANCHES` 单一来源（原为本地重复数组，取值虽一致但属双源，
//   一旦引擎支序调整此处会静默漂移）。
const BRANCH_ORDER = BRANCHES;

const SANHE_GROUPS: Record<string, string[]> = {
  申: ["申", "子", "辰"], 子: ["申", "子", "辰"], 辰: ["申", "子", "辰"],
  寅: ["寅", "午", "戌"], 午: ["寅", "午", "戌"], 戌: ["寅", "午", "戌"],
  巳: ["巳", "酉", "丑"], 酉: ["巳", "酉", "丑"], 丑: ["巳", "酉", "丑"],
  亥: ["亥", "卯", "未"], 卯: ["亥", "卯", "未"], 未: ["亥", "卯", "未"],
};

const LIUHE_PAIRS: [string, string][] = [
  ["子", "丑"], ["寅", "亥"], ["卯", "戌"], ["辰", "酉"], ["巳", "申"], ["午", "未"],
];

function scoreColor(score: number): string {
  if (score >= 70) return "text-emerald-400";
  if (score >= 45) return "text-amber-400";
  return "text-rose-400";
}

// ── 大运主导框架（限运主线 → 流年叠加） ──

interface DayunMainline {
  palace: string;
  startYear: number;
  endYear: number;
  limitRuler: string;
  limitElement: string;
  relationText: string;
  score: number;
  avgYearScore: number;
  trend: "吉" | "凶" | "平";
  spanYears: number;
}

/** 由引擎大限步数据派生"限运吉凶主线"：以限内逐年均分为主线定性 */
function buildDayunMainlines(report: QizhengLiunianReport): DayunMainline[] {
  return report.dayunSteps.map((step) => {
    const stepYears = report.yearly.filter(
      (y) => y.year >= step.startYear && y.year <= step.endYear
    );
    const avg =
      stepYears.length > 0
        ? stepYears.reduce((acc, y) => acc + y.score, 0) / stepYears.length
        : step.score;
    const trend: DayunMainline["trend"] = avg >= 70 ? "吉" : avg <= 45 ? "凶" : "平";
    return {
      palace: step.palace,
      startYear: step.startYear,
      endYear: step.endYear,
      limitRuler: step.limitRuler,
      limitElement: step.limitElement,
      relationText: step.relationText,
      score: step.score,
      avgYearScore: Math.round(avg),
      trend,
      spanYears: step.endYear - step.startYear + 1,
    };
  });
}

/** B2623 限运 16 法四注记大限段汇总（L1096 同段警示流年→大限聚合视图） */
interface LimitWarningSummary {
  chongxianCount: number;
  huangquanCount: number;
  yunuCount: number;
  shaxingCount: number;
  daoxianCount: number;
  worstYear: { year: number; kinds: number } | null;
}

function summarizeLimitWarnings(
  report: QizhengLiunianReport,
  startYear: number,
  endYear: number
): LimitWarningSummary {
  const years = report.yearly.filter((y) => y.year >= startYear && y.year <= endYear);
  let chongxianCount = 0, huangquanCount = 0, yunuCount = 0, shaxingCount = 0, daoxianCount = 0;
  let worstYear: LimitWarningSummary["worstYear"] = null;
  for (const y of years) {
    const kinds =
      (y.taisuiChongxian ? 1 : 0) +
      (y.yunuFandu ? 1 : 0) +
      (y.shaxingJudao ? 1 : 0) +
      (y.suijunGansha?.daoxian ? 1 : 0);
    if (y.taisuiChongxian) {
      chongxianCount++;
      if (y.taisuiChongxian.level === "限值黄泉路" || y.taisuiChongxian.level === "限值鬼门关") huangquanCount++;
    }
    if (y.yunuFandu) yunuCount++;
    if (y.shaxingJudao) shaxingCount++;
    if (y.suijunGansha?.daoxian) daoxianCount++;
    if (kinds > 0 && (!worstYear || kinds > worstYear.kinds)) worstYear = { year: y.year, kinds };
  }
  return { chongxianCount, huangquanCount, yunuCount, shaxingCount, daoxianCount, worstYear };
}

/** 限运主线横条：按年限比例分块着色，展示"大运主导、流年叠加"的层次 */
function DayunMainlineBar({
  mainlines,
  currentYear,
}: {
  mainlines: DayunMainline[];
  currentYear?: number;
}) {
  return (
    <div className="flex w-full gap-[2px]">
      {mainlines.map((m) => {
        const active = currentYear !== undefined && currentYear >= m.startYear && currentYear <= m.endYear;
        return (
          <div
            key={m.palace}
            className={`relative flex flex-col items-center justify-center rounded py-1 px-0.5 min-w-0 ${active ? "ring-1 ring-indigo-400/70" : ""}`}
            style={{
              flexGrow: m.spanYears,
              flexBasis: 0,
              background:
                m.trend === "吉"
                  ? "rgba(16,185,129,0.16)"
                  : m.trend === "凶"
                  ? "rgba(244,63,94,0.16)"
                  : "rgba(100,116,139,0.12)",
              border:
                m.trend === "吉"
                  ? "1px solid rgba(52,211,153,0.5)"
                  : m.trend === "凶"
                  ? "1px solid rgba(251,113,133,0.5)"
                  : "1px solid rgba(148,163,184,0.4)",
            }}
            title={`${m.palace}限 ${m.startYear}-${m.endYear} · 限主${m.limitRuler}(${m.limitElement}) · ${m.relationText} · 限内年均${m.avgYearScore}分`}
          >
            <span className="text-[11px] font-bold text-slate-200 truncate w-full text-center">
              {m.palace}限
            </span>
            <span className="text-[11px] text-slate-400 truncate w-full text-center">
              {m.startYear}-{m.endYear}
            </span>
            <span className={`text-[11px] font-mono ${scoreColor(m.avgYearScore)}`}>
              {m.avgYearScore}分
            </span>
            {active && (
              <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 text-indigo-400 text-[11px]">▼</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function useQizhengReport(chart: AstroChart, maxYears: number) {
  return useMemo(() => {
    try {
      const birthYear = parseInt(chart.birthTime.split("-")[0]) || new Date().getFullYear();
      const endYear = birthYear + maxYears - 1;
      return generateQizhengLiunianReport(chart, { startYear: birthYear, endYear });
    } catch (e) {
      console.error("[QizhengLiunianPanel] 大运流年计算失败", e);
      return null;
    }
  }, [chart, maxYears]);
}

// ── 恩用仇难格式化 ──

function eycnGroups(eycn: EnnYongChouNan) {
  return [
    { label: "体", stars: [eycn.tiStar], element: eycn.tiElement, color: "text-indigo-400" },
    { label: "恩", stars: eycn.enStars, element: "", color: "text-emerald-400" },
    { label: "用", stars: eycn.yongStars, element: "", color: "text-cyan-400" },
    { label: "仇", stars: eycn.chouStars, element: "", color: "text-amber-400" },
    { label: "难", stars: eycn.nanStars, element: "", color: "text-rose-400" },
  ].filter((g) => g.stars.length > 0);
}

// ── 夹拱冲照计算 ──

interface StarRelation {
  type: "夹" | "拱" | "冲" | "照";
  starA: string;
  starB: string;
  branchA: string;
  branchB: string;
  description: string;
}

function isLiuhe(a: string, b: string): boolean {
  return LIUHE_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

function isSandwich(a: string, b: string): boolean {
  const ia = BRANCH_ORDER.indexOf(a);
  const ib = BRANCH_ORDER.indexOf(b);
  if (ia < 0 || ib < 0) return false;
  const diff = Math.abs(ia - ib);
  return diff === 2 || diff === 10;
}

function getMiddleBranch(a: string, b: string): string {
  const ia = BRANCH_ORDER.indexOf(a);
  const ib = BRANCH_ORDER.indexOf(b);
  const sorted = [ia, ib].sort((x, y) => x - y);
  const mid = Math.floor((sorted[0] + sorted[1]) / 2);
  return BRANCH_ORDER[mid] || "?";
}

function computeStarRelations(hits: TransitHit[]): StarRelation[] {
  const relations: StarRelation[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < hits.length; i++) {
    for (let j = i + 1; j < hits.length; j++) {
      const a = hits[i];
      const b = hits[j];
      const brA = a.branchPalace;
      const brB = b.branchPalace;
      if (!brA || !brB || brA === brB) continue;

      const key = [a.star, b.star].sort().join("-");
      if (seen.has(key)) continue;
      seen.add(key);

      // 冲：六冲
      if (CLASH_MAP[brA] === brB) {
        relations.push({
          type: "冲", starA: a.star, starB: b.star, branchA: brA, branchB: brB,
          description: `${a.star}(${brA})冲${b.star}(${brB})`,
        });
      }
      // 拱：三合
      else if (SANHE_GROUPS[brA]?.includes(brB)) {
        relations.push({
          type: "拱", starA: a.star, starB: b.star, branchA: brA, branchB: brB,
          description: `${a.star}(${brA})拱${b.star}(${brB})`,
        });
      }
      // 照：六合
      else if (isLiuhe(brA, brB)) {
        relations.push({
          type: "照", starA: a.star, starB: b.star, branchA: brA, branchB: brB,
          description: `${a.star}(${brA})照${b.star}(${brB})`,
        });
      }
      // 夹：两星夹一宫（相隔一位）
      else if (isSandwich(brA, brB)) {
        const middle = getMiddleBranch(brA, brB);
        relations.push({
          type: "夹", starA: a.star, starB: b.star, branchA: brA, branchB: brB,
          description: `${a.star}(${brA})与${b.star}(${brB})夹${middle}宫`,
        });
      }
    }
  }

  const order: Record<string, number> = { 冲: 0, 夹: 1, 拱: 2, 照: 3 };
  // B4605：**函数返回全量**，截断放到调用点并写清「共 N，列前 12」（原来在这里静默截到 12）
  return relations.sort((a, b) => order[a.type] - order[b.type]);
}

// ── 事件预测 ──

interface EventPrediction {
  event: string;
  category: string;
  likelihood: "高" | "中" | "低";
}

function inferEvents(hits: TransitHit[], mingduTransitHouse: string): EventPrediction[] {
  const predictions: EventPrediction[] = [];
  const houseStars: Record<string, TransitHit[]> = {};
  for (const h of hits) {
    if (!houseStars[h.derivedHouse]) houseStars[h.derivedHouse] = [];
    houseStars[h.derivedHouse].push(h);
  }

  const houseConfigs: {
    house: string;
    category: string;
    beneficEvent: (names: string[]) => string;
    maleficEvent?: (names: string[]) => string;
  }[] = [
    {
      house: "命宫", category: "整体",
      beneficEvent: (n) => `${n.join("、")}照命宫，运势上扬`,
      maleficEvent: (n) => `${n.join("、")}犯命宫，运势受阻`,
    },
    {
      house: "官禄", category: "事业",
      beneficEvent: (n) => `${n.join("、")}照官禄，升迁进职`,
      maleficEvent: (n) => `${n.join("、")}犯官禄，事业有阻`,
    },
    {
      house: "财帛", category: "财运",
      beneficEvent: (n) => `${n.join("、")}临财帛，进财之象`,
      maleficEvent: (n) => `${n.join("、")}耗财帛，防破财`,
    },
    {
      house: "夫妻", category: "感情",
      beneficEvent: (n) => `${n.join("、")}照夫妻，感情和顺`,
      maleficEvent: (n) => `${n.join("、")}扰夫妻，感情波折`,
    },
    {
      house: "疾厄", category: "健康",
      beneficEvent: (n) => `${n.join("、")}入疾厄，体质增强`,
      maleficEvent: (n) => `${n.join("、")}犯疾厄，注意健康`,
    },
  ];

  for (const cfg of houseConfigs) {
    const stars = houseStars[cfg.house];
    if (!stars) continue;
    const benefics = stars.filter((s) => s.effect === "auspicious");
    const malefics = stars.filter((s) => s.effect === "inauspicious");
    if (benefics.length > 0 && cfg.beneficEvent) {
      predictions.push({
        event: cfg.beneficEvent(benefics.map((s) => s.star)),
        category: cfg.category,
        likelihood: benefics.length >= 2 ? "高" : "中",
      });
    }
    if (malefics.length > 0 && cfg.maleficEvent) {
      predictions.push({
        event: cfg.maleficEvent(malefics.map((s) => s.star)),
        category: cfg.category,
        likelihood: "中",
      });
    }
  }

  // 迁移宫：任何星曜都主变动
  if (houseStars["迁移"]) {
    predictions.push({
      event: `${houseStars["迁移"].map((s) => s.star).join("、")}动迁移，外出奔波`,
      category: "出行", likelihood: "中",
    });
  }

  // 命度主星落宫
  if (["官禄", "财帛", "命宫"].includes(mingduTransitHouse)) {
    predictions.push({
      event: `命度主星入${mingduTransitHouse}，本气得地`,
      category: "整体", likelihood: "中",
    });
  } else if (["疾厄", "奴仆", "兄弟"].includes(mingduTransitHouse)) {
    predictions.push({
      event: `命度主星落${mingduTransitHouse}，本气受制`,
      category: "整体", likelihood: "中",
    });
  }

  return predictions.slice(0, 8); // trunc-ok: 返回前 8 条预测（数据出口，非直接展示）
}

// ── 星曜强弱变化 ──

interface StarStrengthChange {
  star: string;
  natalBrightness: string;
  natalPower: number;
  transitHouse: string;
  role: string;
  trend: "升" | "降" | "平";
}

function getStarStrengthChange(
  chart: AstroChart,
  hits: TransitHit[]
): StarStrengthChange[] {
  // B4605：返回全量（截断在调用点，并写出总数）
  return hits.map((h) => {
    const natalStar = chart.stars[h.star];
    const natalPower = chart.starPowers?.[h.star]?.totalPower ?? 50;
    const natalBrightness = natalStar?.brightness || "平";

    let trend: "升" | "降" | "平" = "平";
    if (h.effect === "auspicious") trend = "升";
    else if (h.effect === "inauspicious") trend = "降";

    return {
      star: h.star,
      natalBrightness,
      natalPower: Math.round(natalPower),
      transitHouse: h.derivedHouse,
      role: h.role,
      trend,
    };
  });
}

// ── 主组件 ──

export default function QizhengLiunianPanel({
  chart,
  currentYear,
  maxYears = 100,
}: QizhengLiunianPanelProps) {
  const report = useQizhengReport(chart, maxYears);
  // 古籍依据：《果老星宗》/《星学大成》条文触发（W5.2）
  const classicResult = useMemo(() => evaluateQizhengClassics(chart), [chart]);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [filterDirection, setFilterDirection] = useState<QizhengLiunianYear["direction"] | "all">(
    "all"
  );
  const [expandedLimit, setExpandedLimit] = useState<string | null>(null);
  const [showShensha, setShowShensha] = useState(true);
  const [showReasons, setShowReasons] = useState(false); // B303：评分依据折叠段

  if (!report) {
    return (
      <div className="rounded-lg border border-rose-900/30 bg-rose-950/20 p-3 text-[11px] text-rose-400">
        七政四余大运流年计算失败，请检查命盘数据。
      </div>
    );
  }

  const filteredYears =
    filterDirection === "all"
      ? report.yearly
      : report.yearly.filter((y) => y.direction === filterDirection);

  const selected = selectedYear ? report.yearly.find((y) => y.year === selectedYear) : null;

  // 大运主导框架：限运主线 + 逐年对主线的叠加偏移
  const mainlines = useMemo(() => buildDayunMainlines(report), [report]);
  const mainlineByYear = useMemo(() => {
    const map = new Map<number, { avg: number; delta: number; palace: string }>();
    for (const m of mainlines) {
      for (let y = m.startYear; y <= m.endYear; y++) {
        const yr = report.yearly.find((yy) => yy.year === y);
        map.set(y, { avg: m.avgYearScore, delta: yr ? yr.score - m.avgYearScore : 0, palace: m.palace });
      }
    }
    return map;
  }, [mainlines, report]);

  // 选中年的增强数据
  const strengthAll = selected ? getStarStrengthChange(chart, selected.hits) : [];
  /** B4605：只列前 10，但标题写出总数 */
  const selectedStrengthChanges = strengthAll.slice(0, 10);
  const strengthNote = strengthAll.length > selectedStrengthChanges.length ? `（共 ${strengthAll.length}，列前 ${selectedStrengthChanges.length}）` : '';
  const selectedEvents = selected ? inferEvents(selected.hits, selected.mingduTransitHouse) : [];
  const relationsAll = selected ? computeStarRelations(selected.hits) : [];
  /** B4605：只列前 12，但**标题写出总数**（原来静默截断） */
  const selectedRelations = relationsAll.slice(0, 12);
  const relationsNote = relationsAll.length > selectedRelations.length ? `（共 ${relationsAll.length}，列前 ${selectedRelations.length}）` : '';

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-indigo-900/30 bg-slate-950/40 p-3">
      {/* 头部总览 */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-indigo-300">七政四余·大运流年</h4>
          <span className="text-[10px] text-slate-500">
            命度主：{report.mingduRuler}（{report.mingduElement}）
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded border border-slate-800 bg-slate-900/40 p-2">
            <div className={`text-lg font-bold font-mono ${scoreColor(report.overallScore)}`}>
              {report.overallScore}
            </div>
            <div className="text-[11px] text-slate-500">百年综合评分</div>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/40 p-2">
            <div className="text-lg font-bold font-mono text-emerald-400">
              {report.yearly.reduce((acc, y) => (y.direction === "吉" ? acc + 1 : acc), 0)}
            </div>
            <div className="text-[11px] text-slate-500">吉年数</div>
          </div>
          <div className="rounded border border-slate-800 bg-slate-900/40 p-2">
            <div className="text-lg font-bold font-mono text-rose-400">
              {report.yearly.reduce((acc, y) => (y.direction === "凶" ? acc + 1 : acc), 0)}
            </div>
            <div className="text-[11px] text-slate-500">凶年数</div>
          </div>
        </div>
        <p className="text-[10px] text-slate-400 leading-relaxed">{report.summary}</p>
        {/* B844：引擎 sources（古籍引用）定向渲染修复（此前零消费） */}
        {report.sources?.length > 0 && (
          <div className="mt-1 border-t border-slate-800 pt-1">
            <div className="text-[11px] font-semibold text-slate-500">古籍依据</div>
            <ul className="mt-0.5 space-y-0.5">
              {report.sources.slice(0, 4).map((c, ci) => (
                <li key={ci} className="text-[11px] text-slate-600 italic">
                  {c.book}·{c.chapter}：「{c.quote}」
                </li>
              ))}
              {/* B4822：古籍依据只列 4 条 —— 必须明说还有更多 */}
              {report.sources.length > 4 && (
                <li className="text-[11px] text-slate-600 italic" data-testid="qizheng_sources_more">
                  …另有 {report.sources.length - 4} 条（共 {report.sources.length} 条）
                </li>
              )}
            </ul>
          </div>
        )}
      </div>

      {/* 逐年评分趋势（百年评分柱状图，点击定位当年详析） */}
      {report.yearly.length > 0 && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-amber-400 font-semibold">逐年评分趋势（{report.yearly[0].year}—{report.yearly[report.yearly.length - 1].year}）</span>
            <span className="text-[11px] text-slate-600">柱高=当年评分 · 点击柱子切换下方详析</span>
          </div>
          <div className="flex items-end gap-[1.5px] h-16 overflow-x-auto pb-1 custom-scrollbar" style={{ minWidth: 0 }}>
            {report.yearly.map((y) => {
              const isSel = selectedYear === y.year;
              const h = Math.max(6, Math.round((y.score / 100) * 56));
              return (
                <button
                  key={y.year}
                  onClick={() => setSelectedYear(prev => (prev === y.year ? null : y.year))}
                  title={`${y.year}年 ${y.score}分（${y.direction}）`}
                  className={`flex flex-col items-center justify-end shrink-0 rounded-sm transition-all ${isSel ? "ring-1 ring-indigo-300/80" : "opacity-80 hover:opacity-100"}`}
                  style={{
                    width: 7, height: h,
                    backgroundColor: y.direction === "吉" ? "rgba(16,185,129,0.75)" : y.direction === "凶" ? "rgba(244,63,94,0.75)" : "rgba(148,163,184,0.6)",
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

        {/* 推算过程展示 */}
        {(report as any)?.calculationSteps && (report as any).calculationSteps.length > 0 && (
          <div className="mt-3 p-2 bg-[#0a0a1a] rounded border border-slate-700/50">
            <h5 className="text-xs font-bold text-slate-300 mb-1.5">🔍 推算过程</h5>
            {(report as any).calculationSteps.map((step: string, i: number) => (
              <div key={i} className="text-[10px] text-slate-400 pl-2 border-l border-slate-600/30 mb-1">
                <span className="text-slate-500">{i+1}.</span> {step}
              </div>
            ))}
          </div>
        )}

      {/* 限运吉凶主线（大运主导 → 流年叠加） */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-amber-400 font-semibold">限运吉凶主线（大运主导）</span>
          <span className="text-[11px] text-slate-600">色块宽=限内年限比例 · ▼=当前所处大限</span>
        </div>
        <DayunMainlineBar mainlines={mainlines} currentYear={currentYear} />
      </div>

      {/* 大限概要（增强） */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[10px] text-amber-400 font-semibold">大限概要</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {report.dayunSteps.map((step) => {
            const isExpanded = expandedLimit === step.palace;
            const stepYears = report.yearly.filter(
              (y) => y.year >= step.startYear && y.year <= step.endYear
            );
            return (
              <div
                key={step.palace}
                className={`rounded border bg-slate-900/30 p-2 text-[10px] transition-colors ${
                  isExpanded ? "border-indigo-800/50" : "border-slate-800"
                }`}
              >
                {/* 折叠状态：基本信息 */}
                <div
                  className="cursor-pointer"
                  onClick={() => setExpandedLimit(isExpanded ? null : step.palace)}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-slate-300 font-bold">{step.palace}限</span>
                    <span className={`font-mono ${scoreColor(step.score)}`}>{step.score}分</span>
                  </div>
                  <div className="text-slate-500 text-[11px] mb-1">
                    {step.startYear}-{step.endYear}年 · 限主{step.limitRuler}({step.limitElement})
                    {step.progressedMingduRuler && step.progressedMingduRuler !== step.mingduRuler && (
                      <span className="ml-1 text-amber-500">
                        · 命度主转{step.progressedMingduRuler}({step.progressedMingduElement})
                      </span>
                    )}
                  </div>
                  <div className="text-slate-400 text-[11px] leading-relaxed line-clamp-2">
                    {step.relationText}。{step.analysis}
                  </div>
                  {/* B2623：限运 16 法四注记大限段汇总（冲限/黄泉鬼门/余奴/杀聚/倒限警示计数，无警示则不渲染） */}
                  {(() => {
                    const ws = summarizeLimitWarnings(report, step.startYear, step.endYear);
                    const total =
                      ws.chongxianCount + ws.huangquanCount + ws.yunuCount + ws.shaxingCount + ws.daoxianCount;
                    if (total === 0) return null;
                    return (
                      <div className="mt-1 flex flex-wrap gap-x-1.5 gap-y-0.5 text-[11px]">
                        {ws.chongxianCount > 0 && (
                          <span className="text-rose-400">冲限×{ws.chongxianCount}</span>
                        )}
                        {ws.huangquanCount > 0 && (
                          <span className="text-amber-400">黄泉鬼门×{ws.huangquanCount}</span>
                        )}
                        {ws.yunuCount > 0 && <span className="text-rose-400">余奴犯度×{ws.yunuCount}</span>}
                        {ws.shaxingCount > 0 && (
                          <span className="text-rose-400 font-medium">杀星聚到×{ws.shaxingCount}</span>
                        )}
                        {ws.daoxianCount > 0 && (
                          <span className="text-rose-400 font-medium">赶杀倒限×{ws.daoxianCount}</span>
                        )}
                        {ws.worstYear && (
                          <span className="text-slate-500">（最重 {ws.worstYear.year} 年）</span>
                        )}
                      </div>
                    );
                  })()}
                  <span className="text-[11px] text-indigo-500 mt-1 inline-block">
                    {isExpanded ? "▼ 收起" : "▶ 展开详情"}
                  </span>
                </div>

                {/* 展开状态：详细信息 */}
                {isExpanded && (
                  <div className="mt-2 pt-2 border-t border-slate-800 flex flex-col gap-2 animate-fade-in">
                    {/* 恩用仇难 */}
                    {step.limitEycn && (
                      <div>
                        <span className="text-[11px] text-amber-500 font-semibold block mb-1">
                          恩用仇难（以限主{step.limitRuler}为体）
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {eycnGroups(step.limitEycn).map((g) => (
                            <div key={g.label} className="flex items-center gap-0.5">
                              <span className={`text-[11px] font-bold ${g.color}`}>{g.label}</span>
                              <span className="text-[11px] text-slate-400">
                                {g.stars.join("、")}{g.element && `(${g.element})`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 入限星曜 */}
                    {step.starsInLimit && step.starsInLimit.length > 0 ? (
                      <div>
                        <span className="text-[11px] text-amber-500 font-semibold block mb-1">
                          入限星曜（{step.starsInLimit.length}曜）
                        </span>
                        <ul className="flex flex-col gap-0.5">
                          {step.starsInLimit.map((s) => (
                            <li key={s.star} className="text-[11px] flex items-center gap-1 flex-wrap">
                              <span className="text-slate-300 font-bold">{s.star}</span>
                              <span className={`px-1 rounded border text-[11px] ${roleStyle(s.role)}`}>
                                {s.role}
                              </span>
                              <span className="text-slate-500">亮度{s.brightness}</span>
                              <span className={`font-mono ${scoreColor(s.power)}`}>{s.power}</span>
                              <span className="text-slate-600 text-[11px]">{s.note}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-600">本限无星曜入垣。</span>
                    )}

                    {/* 流曜过宫矩阵 SVG */}
                    {step.allStarPositions && step.allStarPositions.length > 0 && (
                      <div>
                        <span className="text-[11px] text-amber-500 font-semibold block mb-1">
                          流曜过宫矩阵
                        </span>
                        <TransitMatrixSVG
                          allStarPositions={step.allStarPositions}
                          starsInLimit={step.starsInLimit}
                        />
                      </div>
                    )}

                    {/* 限内逐年时间线 */}
                    {stepYears.length > 0 && (
                      <div>
                        <span className="text-[11px] text-amber-500 font-semibold block mb-1">
                          限内逐年（{step.startYear}-{step.endYear}）
                        </span>
                        <LimitTimelineBar years={stepYears} currentYear={currentYear} />
                      </div>
                    )}
                  </div>
                )}

                    {/* B2560：恩用仇难完整矩阵（B303 恩用仇难体系，buildEycnMatrix 产出）——
                        此前引擎产 eycnMatrix 但 UI 零消费（⑥缺口），补齐限段矩阵条 */}
                    {step.eycnMatrix && (
                      <div className="rounded border border-violet-900/20 bg-violet-950/10 p-1.5 text-[11px]">
                        <span className="text-violet-400 font-semibold block mb-0.5">
                          恩用仇难矩阵（本限）
                        </span>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-slate-400">
                          <span>恩星：<span className="text-emerald-400">{step.eycnMatrix.enStar}</span></span>
                          <span>用星：<span className="text-sky-400">{step.eycnMatrix.yongStar}</span></span>
                          <span>仇星：<span className="text-amber-400">{step.eycnMatrix.chouStar}</span></span>
                          <span>难星：<span className="text-rose-400">{step.eycnMatrix.nanStar}</span></span>
                        </div>
                      </div>
                    )}
                    {/* 古籍引用 */}
                    {step.classic && (
                      <div className="rounded border border-amber-900/20 bg-amber-950/10 p-1.5 text-[11px]">
                        <span className="text-amber-500 block mb-0.5">
                          古籍 · {step.classic.book} {step.classic.chapter}
                        </span>
                        <p className="text-slate-400 italic leading-relaxed">{step.classic.quote}</p>
                      </div>
                    )}
                    {/* B1891 限说五线注记（统论限说）+ B1889 十忌条文（诸煞倒限） */}
                    {step.xianlunNotes && step.xianlunNotes.length > 0 && (
                      <div>
                        <span className="text-[11px] text-violet-400 font-semibold block mb-1">
                          统论限说注记
                        </span>
                        <div className="flex flex-col gap-1">
                          {step.xianlunNotes.map((n, ni) => (
                            <div key={ni} className="text-[11px] leading-relaxed">
                              <span className="text-violet-400 font-semibold">{n.rule}</span>
                              <span className="text-slate-500">（{n.ageRange}）</span>
                              <span className="text-slate-300"> {n.verdict}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {/* B3365：限运神煞·逐年（滚动） */}
                    {step.xianShenshaByYear && step.xianShenshaByYear.length > 0 && (
                      <div>
                        <span className="text-[11px] text-rose-300 font-semibold block mb-1">
                          限运神煞·逐年（{step.xianShenshaByYear.length} 年有注）
                        </span>
                        <div className="flex flex-col gap-1">
                          {step.xianShenshaByYear.map((y) => (
                            <div key={y.year} className="text-[11px] leading-relaxed">
                              <span className="text-slate-500">{y.year}：</span>
                              <span className="text-rose-400">{y.notes.map((n) => n.rule).join('／')}</span>
                              {/* B3366：逐年断语可能很长（10 年×多法）——显示前 60 字，title 挂全文 */}
                              <span
                                className="text-slate-300"
                                title={y.notes.map((n) => `【${n.rule}】${n.verdict}`).join(' ； ')}
                              >
                                {' '}
                                {(() => {
                                  const full = y.notes.map((n) => n.verdict).join(' ； ');
                                  return full.length > 60 ? `${full.slice(0, 60)}…` : full;
                                })()}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {/* B3360：限运神煞（空中空 / 太岁冲） */}
                    {step.xianShenshaNotes && step.xianShenshaNotes.length > 0 && (
                      <div>
                        <span className="text-[11px] text-rose-400 font-semibold block mb-1">限运神煞（空中空·太岁冲）</span>
                        <div className="flex flex-col gap-1">
                          {step.xianShenshaNotes.map((n, ni) => (
                            <div key={ni} className="text-[11px] leading-relaxed">
                              <span className="text-rose-400 font-semibold">{n.rule}</span>
                              <span className="text-slate-300"> {n.verdict}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {/* B2557：太阴倒限警示（B2225 引擎产 assessTaiyinDaoxian→daoxianNotes，
                        此前引擎产但前端零渲染出口——⑥数据完整性缺口，补齐展示） */}
                    {step.daoxianNotes && step.daoxianNotes.length > 0 && (
                      <div>
                        <span className="text-[11px] text-orange-400 font-semibold block mb-1">
                          太阴倒限警示
                        </span>
                        {step.daoxianNotes.map((n, ni) => (
                          <div key={ni} className="text-[11px] leading-relaxed">
                            <span className="text-orange-400 font-semibold">{n.rule}</span>
                            <span className="text-slate-300"> {n.verdict}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {step.zhushiClauses && step.zhushiClauses.length > 0 && (
                      <div>
                        <span className="text-[11px] text-rose-400 font-semibold block mb-1">
                          诸煞倒限·十忌条文
                        </span>
                        {step.zhushiClauses.map((c, ci) => (
                          <p key={ci} className="text-[11px] text-rose-300/80 leading-relaxed">{c}</p>
                        ))}
                      </div>
                    )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 筛选与表格 */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-amber-400 font-semibold">逐年流年</span>
          <div className="flex items-center gap-1">
            {(["all", "吉", "凶", "动而不稳", "平"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setFilterDirection(d)}
                className={`text-[11px] px-2 py-0.5 rounded border transition-colors ${
                  filterDirection === d
                    ? "bg-indigo-950/50 border-indigo-700/60 text-indigo-300"
                    : "border-slate-800 text-slate-500 hover:text-slate-400"
                }`}
              >
                {d === "all" ? "全部" : DIRECTION_LABEL[d]}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[800px] overflow-auto rounded border border-slate-800 custom-scrollbar">
          <table className="w-full text-[10px] border-collapse">
            <thead className="sticky top-0 bg-slate-950 z-10">
              <tr className="text-slate-500 text-left">
                <th className="px-2 py-1.5 font-medium border-b border-slate-800">年份</th>
                <th className="px-2 py-1.5 font-medium border-b border-slate-800">岁</th>
                <th className="px-2 py-1.5 font-medium border-b border-slate-800">干支</th>
                <th className="px-2 py-1.5 font-medium border-b border-slate-800">大限</th>
                <th className="px-2 py-1.5 font-medium border-b border-slate-800">小限</th>
                <th className="px-2 py-1.5 font-medium border-b border-slate-800">评分</th>
                <th className="px-2 py-1.5 font-medium border-b border-slate-800">吉凶</th>
                <th className="px-2 py-1.5 font-medium border-b border-slate-800">流曜摘要</th>
                <th className="px-2 py-1.5 font-medium border-b border-slate-800">神煞</th>
              </tr>
            </thead>
            <tbody>
              {filteredYears.map((y) => {
                const isCurrent = currentYear && y.year === currentYear;
                return (
                  <tr
                    key={y.year}
                    onClick={() => setSelectedYear(y.year)}
                    className={`cursor-pointer hover:bg-slate-900/60 transition-colors ${
                      isCurrent ? "bg-indigo-950/20" : ""
                    } ${selectedYear === y.year ? "bg-slate-900/80" : ""}`}
                  >
                    <td className="px-2 py-1.5 border-b border-slate-900 text-slate-300 font-mono">
                      {y.year}
                      {isCurrent && <span className="ml-1 text-indigo-400">*</span>}
                    </td>
                    <td className="px-2 py-1.5 border-b border-slate-900 text-slate-500 font-mono">
                      {y.age}
                    </td>
                    <td className="px-2 py-1.5 border-b border-slate-900 text-slate-400">
                      {y.ganZhi}
                    </td>
                    <td className="px-2 py-1.5 border-b border-slate-900 text-slate-400">
                      {y.limitPalace}
                    </td>
                    <td className="px-2 py-1.5 border-b border-slate-900 text-slate-400">
                      {y.xiaoxianBranch ?? "—"}
                    </td>
                    <td className={`px-2 py-1.5 border-b border-slate-900 font-mono ${scoreColor(y.score)}`}>
                      <div className="flex items-center gap-1">
                        <span>{y.score}</span>
                        {(() => {
                          const ml = mainlineByYear.get(y.year);
                          if (!ml) return null;
                          const isBias = ml.delta > 8 || ml.delta < -8;
                          return (
                            <span
                              title={`本限(${ml.palace})年均${ml.avg}分 · 流年偏移${ml.delta > 0 ? "+" : ""}${ml.delta}`}
                              className={`text-[11px] font-mono ${isBias ? (ml.delta > 0 ? "text-emerald-400" : "text-rose-400") : "text-slate-600"}`}
                            >
                              {ml.delta > 0 ? `+${ml.delta}` : ml.delta}
                            </span>
                          );
                        })()}
                      </div>
                    </td>
                    <td className="px-2 py-1.5 border-b border-slate-900">
                      <span
                        className={`text-[11px] px-1.5 py-0.5 rounded border ${DIRECTION_STYLES[y.direction]}`}
                      >
                        {DIRECTION_LABEL[y.direction]}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 border-b border-slate-900 text-slate-400 max-w-[200px] truncate">
                      {y.transitStarSummary}
                    </td>
                    <td className="px-2 py-1.5 border-b border-slate-900">
                      <div className="flex flex-wrap gap-0.5">
                        {/* B4823：只列前 3 个神煞 —— 提示放列表上方（放 map 之后差 15 行，超 ±14 窗口） */}
                        {y.shensha.length > 3 && (
                          <span className="text-[11px] text-slate-600">共 {y.shensha.length} 个</span>
                        )}
                        {y.shensha.slice(0, 3).map((s, si) => (
                          <span
                            key={`${s.name}_${si}`}
                            className={`text-[11px] px-1 py-0.5 rounded ${
                              s.type === "auspicious"
                                ? "bg-emerald-950/30 text-emerald-400"
                                : s.type === "inauspicious"
                                ? "bg-rose-950/30 text-rose-400"
                                : "bg-slate-900/40 text-slate-400"
                            }`}
                          >
                            {s.name}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 神煞变化标注横条 */}
      <div className="flex flex-col gap-1">
        <span className="text-[10px] text-amber-400 font-semibold">神煞变化标注（逐年）</span>
        <ShenshaStrip yearly={report.yearly} />
      </div>

      {/* 选中年度详情（增强） */}
      {selected && (
        <div className="rounded border border-indigo-900/30 bg-slate-950/60 p-3 flex flex-col gap-2 animate-fade-in">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-indigo-300">
                {selected.year}年（{selected.age}岁）
              </span>
              <span className="text-[10px] text-slate-500">{selected.ganZhi} · 太岁{selected.taiSuiBranch}{selected.xiaoxianBranch ? ` · 小限${selected.xiaoxianBranch}` : ""}</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedYear(null)}
              className="text-[10px] text-slate-500 hover:text-slate-300"
            >
              关闭
            </button>
          </div>

          {/* 大运主导小结 */}
          {(() => {
            const ml = mainlineByYear.get(selected.year);
            if (!ml) return null;
            const mainline = mainlines.find((m) => m.palace === ml.palace);
            const biasDesc =
              ml.delta > 8
                ? "显著高于限运主线（顺境加持，流年助运）"
                : ml.delta < -8
                ? "显著低于限运主线（流年压制，宜守不宜攻）"
                : "与限运主线基本一致（正常波动，随大运而迁）";
            return (
              <div className="rounded border border-amber-900/20 bg-amber-950/10 p-2 text-[10px]">
                <span className="text-amber-400 font-semibold block mb-1">
                  大运主导 · {ml.palace}限（{mainline ? mainline.startYear : ""}-{mainline ? mainline.endYear : ""}）
                </span>
                <p className="text-slate-400 leading-relaxed">
                  {mainline ? `限主${mainline.limitRuler}（${mainline.limitElement}）：${mainline.relationText}` : ""}
                  本限年均{ml.avg}分，本年{selected.score}分，{biasDesc}。
                </p>
                <div className="flex gap-1 mt-1 flex-wrap">
                  <span className="text-[11px] px-1 py-0.5 rounded border border-slate-800 text-slate-500">
                    限运主线：{ml.avg}分
                  </span>
                  <span className="text-[11px] px-1 py-0.5 rounded border border-slate-800 text-slate-500">
                    流年叠加：{selected.score}分（{ml.delta > 0 ? `+${ml.delta}` : ml.delta}）
                  </span>
                </div>
              </div>
            );
          })()}

          {/* 流曜过宫 + 星曜强弱变化（并排） */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px]">
            {/* 流曜过宫（增强：显示完整宫位信息） */}
            <div className="rounded border border-slate-800 bg-slate-900/30 p-2">
              <span className="text-slate-500 block mb-1">流曜过宫</span>
              <p className="text-slate-300 leading-relaxed mb-1">{selected.transitStarSummary}</p>
              <p className="text-slate-500 mb-1">命度主星落：{selected.mingduTransitHouse}</p>
              {/* B2612：太岁冲限注记直注（B2611 引擎产出；张果星宗 L1096） */}
              {selected.taisuiChongxian && (
                <p className={`text-[11px] leading-relaxed ${selected.taisuiChongxian.level === "冲限" ? "text-rose-400" : "text-amber-400"}`}>{selected.taisuiChongxian.note}</p>
              )}
              {/* B2614：余奴犯度注记直注（B2613 引擎产出；同段语证，入宫近似口径已自注） */}
              {selected.yunuFandu && (
                <p className="text-[11px] leading-relaxed text-rose-400">{selected.yunuFandu.note}</p>
              )}
              {/* B2619：杀星聚到注记直注（B2618 引擎产出；同段语证「更加杀星聚到其灾必没」） */}
              {selected.shaxingJudao && (
                <p className="text-[11px] leading-relaxed text-rose-400 font-medium">{selected.shaxingJudao.note}</p>
              )}
              {/* B2621：岁君赶杀注记直注（B2620 引擎产出；L1096/L1225 刑冲压逼，倒限升级 rose/记位 amber） */}
              {selected.suijunGansha && (
                <p className={`text-[11px] leading-relaxed ${selected.suijunGansha.daoxian ? "text-rose-400 font-medium" : "text-amber-400"}`}>{selected.suijunGansha.note}</p>
              )}
              {/* B2625：克限之星临限直注（B2624 引擎产出；L1096「但逢克限之星，便是兴灾之日」——克限主五行/natal 难星并集） */}
              {selected.keXianStars && (
                <p className="text-[11px] leading-relaxed text-rose-400">{selected.keXianStars.note}</p>
              )}
              {/* B2751：通元赋流年注记链直注补挂（B2706 向背/B2707 衰旺/B2708 掩蚀冲制/B2712 罗计四格/
                  B2713 日月坎离/B2714 连珠合壁/B2748 生克义/B2711 四元——引擎产但此前前端零渲染出口，
                  ⑥数据完整性「前端显示遗漏」补齐） */}
              {selected.xiangbei && (
                <p className="text-[11px] leading-relaxed text-violet-400">{selected.xiangbei.note}</p>
              )}
              {selected.shengke && (
                <p className="text-[11px] leading-relaxed text-violet-400">{selected.shengke.note}</p>
              )}
              {selected.shengwang && (
                <p className="text-[11px] leading-relaxed text-sky-400">{selected.shengwang.note}</p>
              )}
              {selected.yanchichongzhi && (
                <p className="text-[11px] leading-relaxed text-amber-400">{selected.yanchichongzhi.note}</p>
              )}
              {selected.luojiSige && (
                <p className="text-[11px] leading-relaxed text-fuchsia-400">{selected.luojiSige.note}</p>
              )}
              {selected.riyueKanli && (
                <p className="text-[11px] leading-relaxed text-fuchsia-400">{selected.riyueKanli.note}</p>
              )}
              {selected.lianzhuHebi && (
                <p className="text-[11px] leading-relaxed text-emerald-400">{selected.lianzhuHebi.note}</p>
              )}
              {selected.siyuanLiunian && (
                <p className="text-[11px] leading-relaxed text-cyan-400">{selected.siyuanLiunian.note}</p>
              )}
              {/* B2779：通元赋流年注记链直注第二梯队补挂（B2715 文武两班君臣庆会/B2716 守一空一/
                  B2718 四余变格/B2721-2726 天地清宁群北上南八卦贵福无伤三元斗柄甲吉宫凶十恶记凶/
                  杀会凶/B2727 天狗华盖八形/B2728 杀重四角/B2729 妇人纲领/B2730 天元总束/
                  B2778 四耗侵凌——引擎产但前端零渲染出口，⑥数据完整性「前端显示遗漏」补齐） */}
              {selected.wenwuJunchen && (
                <p className="text-[11px] leading-relaxed text-emerald-400">{selected.wenwuJunchen.note}</p>
              )}
              {selected.shouyiJusan && (
                <p className="text-[11px] leading-relaxed text-emerald-400">{selected.shouyiJusan.note}</p>
              )}
              {selected.siyuBianGe && (
                <p className="text-[11px] leading-relaxed text-fuchsia-400">{selected.siyuBianGe.note}</p>
              )}
              {selected.tiandiQingning && (
                <p className="text-[11px] leading-relaxed text-sky-400">{selected.tiandiQingning.note}</p>
              )}
              {selected.qunbeiZhongnan && (
                <p className="text-[11px] leading-relaxed text-sky-400">{selected.qunbeiZhongnan.note}</p>
              )}
              {selected.baguaGe && (
                <p className="text-[11px] leading-relaxed text-violet-400">{selected.baguaGe.note}</p>
              )}
              {selected.guiFuWuShang && (
                <p className="text-[11px] leading-relaxed text-emerald-400">{selected.guiFuWuShang.note}</p>
              )}
              {selected.sanyuanDouBing && (
                <p className="text-[11px] leading-relaxed text-amber-400">{selected.sanyuanDouBing.note}</p>
              )}
              {selected.jiaJiGongXiong && (
                <p className="text-[11px] leading-relaxed text-amber-400">{selected.jiaJiGongXiong.note}</p>
              )}
              {selected.shiEJiXiong && (
                <p className="text-[11px] leading-relaxed text-rose-400">{selected.shiEJiXiong.note}</p>
              )}
              {selected.shaHuiXiong && (
                <p className="text-[11px] leading-relaxed text-rose-400">{selected.shaHuiXiong.note}</p>
              )}
              {selected.tiangouHuagai && (
                <p className="text-[11px] leading-relaxed text-amber-400">{selected.tiangouHuagai.note}</p>
              )}
              {selected.shaZhongSijiao && (
                <p className="text-[11px] leading-relaxed text-rose-400">{selected.shaZhongSijiao.note}</p>
              )}
              {selected.fuRenGangLing && (
                <p className="text-[11px] leading-relaxed text-fuchsia-400">{selected.fuRenGangLing.note}</p>
              )}
              {selected.sihaoQinling && (
                <p className={`text-[11px] leading-relaxed ${selected.sihaoQinling.ge.includes("八座空陷") ? "text-rose-400 font-medium" : "text-amber-400"}`}>{selected.sihaoQinling.note}</p>
              )}
              {selected.tianyuanZongshu && (
                <p className="text-[11px] leading-relaxed text-slate-400 italic">{selected.tianyuanZongshu.note}</p>
              )}
              {/* B2780：火罗计孛守四强直注（独立至贵 emerald/守四强 sky/混处交战 rose） */}
              {selected.huoLuoJiBeiSiQiang && (
                <p className={`text-[11px] leading-relaxed ${selected.huoLuoJiBeiSiQiang.ge.includes("独立至贵") ? "text-emerald-400" : selected.huoLuoJiBeiSiQiang.ge.some((g) => g.includes("混处") || g.includes("交战") || g.includes("夹身")) ? "text-rose-400" : "text-sky-400"}`}>{selected.huoLuoJiBeiSiQiang.note}</p>
              )}
              {/* B2785 通元赋后段六格直注：贵格 emerald/漏凶 rose/其他 sky */}
              {selected.houduan6 && (
                <p className={`text-[11px] leading-relaxed ${selected.houduan6.ge.includes("计罗截断漏凶") ? "text-rose-400" : selected.houduan6.ge.some((g) => g.includes("帝座") || g.includes("崇勋") || g.includes("夹于命垣") || g.includes("得局") || g.includes("漏吉") || g.includes("岁驾")) ? "text-emerald-400" : "text-sky-400"}`}>{selected.houduan6.note}</p>
              )}
              {selected.hits.length > 0 && (
                <ul className="flex flex-col gap-0.5 max-h-[150px] overflow-auto custom-scrollbar">
                  {selected.hits.map((h) => (
                    <li
                      key={h.star}
                      className={`text-[11px] flex items-center gap-1 flex-wrap ${
                        h.effect === "auspicious"
                          ? "text-emerald-400"
                          : h.effect === "inauspicious"
                          ? "text-rose-400"
                          : "text-slate-400"
                      }`}
                    >
                      <span className="font-bold">{h.star}</span>
                      <span className={`px-0.5 rounded border text-[11px] ${roleStyle(h.role)}`}>
                        {h.role}
                      </span>
                      <span className="text-slate-500">
                        {h.branchPalace}({h.mansionName}) → {h.derivedHouse}
                      </span>
                      {h.isRetrograde && <span className="text-amber-500">逆</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 星曜强弱变化 */}
            <div className="rounded border border-slate-800 bg-slate-900/30 p-2">
              <span className="text-slate-500 block mb-1">星曜强弱变化（与本命比较）{strengthNote}</span>
              {selectedStrengthChanges.length === 0 ? (
                <p className="text-slate-500">无显著变化。</p>
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {selectedStrengthChanges.map((s) => (
                    <li key={s.star} className="text-[11px] flex items-center gap-1 text-slate-400 flex-wrap">
                      <span className="font-bold text-slate-300">{s.star}</span>
                      <span className={`px-0.5 rounded border text-[11px] ${roleStyle(s.role)}`}>
                        {s.role}
                      </span>
                      <span className="text-slate-500">本命{s.natalBrightness}(力{s.natalPower})</span>
                      <span className="text-slate-600">→</span>
                      <span className="text-slate-500">{s.transitHouse}</span>
                      <span
                        className={`font-bold ${
                          s.trend === "升"
                            ? "text-emerald-400"
                            : s.trend === "降"
                            ? "text-rose-400"
                            : "text-slate-400"
                        }`}
                      >
                        {s.trend}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* 事件预测（本地推算 + 引擎输出 + 时间轴） */}
          {(selectedEvents.length > 0 || (selected.eventPredictions && selected.eventPredictions.length > 0)) && (
            <div className="rounded border border-indigo-900/20 bg-indigo-950/10 p-2 text-[10px]">
              <span className="text-indigo-400 font-semibold block mb-1">事件预测</span>
              {/* 引擎输出的事件预测 */}
              {selected.eventPredictions && selected.eventPredictions.length > 0 && (
                <div className="mb-1">
                  <span className="text-[11px] text-slate-600 block mb-0.5">引擎推算</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {selected.eventPredictions.map((ep, i) => (
                      <div key={`eng-${i}`} className="flex items-center gap-1 text-[11px] flex-wrap">
                        <span className="text-slate-500 shrink-0">[{ep.domain}]</span>
                        <span className="text-slate-300">{ep.description}</span>
                        <span
                          className={`px-0.5 rounded text-[11px] shrink-0 ${
                            ep.probability === "高"
                              ? "bg-rose-950/30 text-rose-400"
                              : ep.probability === "中"
                              ? "bg-amber-950/30 text-amber-400"
                              : "bg-slate-900/30 text-slate-500"
                          }`}
                        >
                          {ep.probability}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* 本地推断（补充） */}
              {selectedEvents.length > 0 && (
                <div>
                  {selected.eventPredictions && selected.eventPredictions.length > 0 && (
                    <span className="text-[11px] text-slate-600 block mb-0.5">辅助推断</span>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {selectedEvents.map((e, i) => (
                      <div key={i} className="flex items-center gap-1 text-[11px] flex-wrap">
                        <span className="text-slate-500 shrink-0">[{e.category}]</span>
                        <span className="text-slate-300">{e.event}</span>
                        <span
                          className={`px-0.5 rounded text-[11px] shrink-0 ${
                            e.likelihood === "高"
                              ? "bg-rose-950/30 text-rose-400"
                              : e.likelihood === "中"
                              ? "bg-amber-950/30 text-amber-400"
                              : "bg-slate-900/30 text-slate-500"
                          }`}
                        >
                          {e.likelihood}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* 事件预测时间轴 */}
              {selected.eventPredictions && selected.eventPredictions.length > 0 && (
                <div className="mt-1 pt-1 border-t border-slate-800/50">
                  <span className="text-[11px] text-slate-600 block mb-1">事件时间轴</span>
                  <EventTimeline predictions={selected.eventPredictions} />
                </div>
              )}
            </div>
          )}

          {/* 冲克关系（夹拱冲照） */}
          {selectedRelations.length > 0 && (
            <div className="rounded border border-slate-800 bg-slate-900/30 p-2 text-[10px]">
              <span className="text-slate-500 block mb-1">星曜关系 · 夹拱冲照{relationsNote}</span>
              <div className="flex flex-wrap gap-1">
                {selectedRelations.map((r, i) => (
                  <span
                    key={i}
                    className={`text-[11px] px-1.5 py-0.5 rounded border ${RELATION_COLORS[r.type]}`}
                    title={r.description}
                  >
                    {r.description}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 星曜与本命比较（引擎 starComparison + 双环小图） */}
          {selected.starComparison && selected.starComparison.length > 0 && (
            <div className="rounded border border-slate-800 bg-slate-900/30 p-2 text-[10px]">
              <span className="text-slate-500 block mb-1">星曜宫位变化（引擎数据）</span>
              <div className="flex items-start gap-2">
                <DualRingMiniChart starComparison={selected.starComparison} />
                <ul className="flex flex-col gap-0.5 flex-1">
                  {selected.starComparison.map((sc, i) => (
                    <li key={i} className="text-[11px] flex items-center gap-1 text-slate-400 flex-wrap">
                      <span className="font-bold text-slate-300">{sc.star}</span>
                      <span className="text-slate-500">本命{sc.natalPalace}</span>
                      <span className="text-slate-600">→</span>
                      <span className="text-slate-500">当前{sc.currentPalace}</span>
                      <span
                        className={`font-bold ${
                          sc.change === "升" ? "text-emerald-400" : sc.change === "降" ? "text-rose-400" : "text-slate-400"
                        }`}
                      >
                        {sc.change}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* 评分依据（B303：引擎 reasons 透出，展示判吉凶依据） */}
          {selected.reasons && selected.reasons.length > 0 && (
            <div className="rounded border border-slate-800 bg-slate-900/30 p-2 text-[10px]">
              <button
                type="button"
                onClick={() => setShowReasons(!showReasons)}
                className="text-slate-500 hover:text-slate-300 w-full text-left flex items-center justify-between"
              >
                <span>评分依据（{selected.reasons.length}条 · 恩用仇难/限宫照临/神煞落宫）</span>
                <span className="text-[11px]">{showReasons ? "▼" : "▶"}</span>
              </button>
              {showReasons && (
                <ul className="mt-1 flex flex-col gap-0.5 list-disc list-inside">
                  {selected.reasons.map((r, i) => (
                    <li key={i} className="text-[11px] text-slate-400 leading-relaxed">
                      {r}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* 神煞折叠段 */}
          <div className="rounded border border-slate-800 bg-slate-900/30 p-2 text-[10px]">
            <button
              type="button"
              onClick={() => setShowShensha(!showShensha)}
              className="text-slate-500 hover:text-slate-300 w-full text-left flex items-center justify-between"
            >
              <span>神煞影响（{selected.shensha.length}个）</span>
              <span className="text-[11px]">{showShensha ? "▼" : "▶"}</span>
            </button>
            {showShensha && (
              <div className="mt-1 flex flex-col gap-0.5">
                {selected.shensha.length === 0 ? (
                  <p className="text-slate-500">本年无明显神煞引动。</p>
                ) : (
                  selected.shensha.map((s, si) => (
                    <div
                      key={`${s.name}_${si}`}
                      className={`text-[11px] flex items-start gap-1 flex-wrap ${
                        s.type === "auspicious"
                          ? "text-emerald-400"
                          : s.type === "inauspicious"
                          ? "text-rose-400"
                          : "text-slate-400"
                      }`}
                    >
                      <span className="font-bold">{s.name}</span>
                      <span className="text-slate-500">
                        ({s.branch}·{s.derivedHouse}·{s.relation})
                      </span>
                      <span className="text-slate-400">{s.description}</span>
                      {s.effect !== 0 && (
                        <span className={`font-mono ${s.effect > 0 ? "text-emerald-400" : "text-rose-400"}`}>
                          {s.effect > 0 ? "+" : ""}{s.effect}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* 神煞详细（引擎 shenshaDetailed） */}
          {selected.shenshaDetailed && selected.shenshaDetailed.length > 0 && (
            <div className="rounded border border-slate-800 bg-slate-900/30 p-2 text-[10px]">
              <span className="text-slate-500 block mb-1">神煞详细（推算依据）</span>
              <div className="flex flex-col gap-1">
                {selected.shenshaDetailed.map((sd, i) => (
                  <div key={i} className="text-[11px] flex flex-col gap-0.5 p-1.5 rounded bg-slate-950/40 border border-slate-900/60">
                    <div className="flex items-center gap-1">
                      <span className="font-bold text-amber-400">{sd.name}</span>
                    </div>
                    <div className="text-slate-500">推算依据：<span className="text-slate-400">{sd.basis}</span></div>
                    <div className="text-slate-500">效果：<span className="text-slate-400">{sd.effect}</span></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 古籍引用 */}
          <div className="rounded border border-amber-900/20 bg-amber-950/10 p-2 text-[10px]">
            <span className="text-amber-500 block mb-1">
              古籍引用 · {selected.classic.book} {selected.classic.chapter}
            </span>
            <p className="text-slate-400 italic leading-relaxed">{selected.classic.quote}</p>
            <span className="text-[11px] text-slate-600 mt-1 block">
              来源可信度：{selected.classic.sourceVerification}
            </span>
          </div>
        </div>
      )}

      {/* 古籍依据（本命盘条文触发，W5.2） */}
      {classicResult.evidences.length > 0 && (
        <div className="rounded border border-slate-800 bg-slate-900/30 p-2">
          <ClassicEvidenceSection
            evidences={classicResult.evidences}
            title="古籍依据（本命）"
            netAdjustment={classicResult.netAdjustment}
          />
        </div>
      )}
    </div>
  );
}
