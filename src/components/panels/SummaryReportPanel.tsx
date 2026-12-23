/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 综合分析报告页面：一键整合所有系统输出
 * 八字概要 + 紫微概要 + 大运走势 + 交叉验证 + 人生维度 + 关键年份
 */

import React, { useEffect, useMemo, useState } from "react";
import { buildLifeDimensions } from './life_dimensions';
import {
  FileText, Printer, ChevronDown, ChevronRight, Star, Sparkles,
  Flame, Compass, TrendingUp, ShieldCheck, Download, Pencil, Calendar,
} from "lucide-react";
import { Card, CardContent } from "../ui/card.tsx";
import type { FullXMSYReport } from "../../engine/types.ts";
import ReportDataExplorerSection from "../report/ReportDataExplorerSection.tsx"; // B940：深度数据全量呈现
import { buildFullCrossValidation } from "../../engine/cross_system_integration.ts";
import type { YearlyAnalysis } from "../../engine/lifecycle_engine.ts";
import { buildSectionBlocks, __mlEventSections, needsAggregatorWarmup } from "../../utils/report_section_content.ts";
import { getSectionsByCategory } from "../report/v2/section_registry.ts";
import { setReportOverride, getReportOverrides } from "../../utils/report_editor_overrides.ts";
import { RichTextEditor, RichTextRenderer } from "../ui/RichTextEditor.tsx";
import { EXTRA_SUMMARY_SECTIONS, CORE_SYSTEMS, producedCoreSystems } from "./summary_report_extra_sections.tsx";
import "../../styles/print.css";   // B5275：打印样式此前从未被任何入口 import（死资产）⇒ 报告打印/转 PDF 只有 index.css 的粗规则
import { formatLuckStartMethod } from '../../utils/luck_start_label';   // B5335
import { formatPatternLevel } from '../../utils/display_labels';   // B5340

interface SummaryReportPanelProps {
  report: FullXMSYReport;
  birthYear?: number;
}

// ============================================================================
// 星级评分组件
// ============================================================================

function StarRating({ value, max = 5 }: { value: number; max?: number }) {
  const filled = Math.min(max, Math.max(0, Math.round(value)));
  const empty = max - filled;
  return (
    <span className="text-[11px] font-mono tracking-wider">
      <span className="text-amber-400">{"★".repeat(filled)}</span>
      <span className="text-slate-700">{"★".repeat(empty)}</span>
    </span>
  );
}

// ============================================================================
// 一致性星级（根据百分比）
// ============================================================================

function AgreementStars({ pct }: { pct: number }) {
  const stars = pct >= 80 ? 5 : pct >= 65 ? 4 : pct >= 50 ? 3 : pct >= 35 ? 2 : 1;
  const label = pct >= 80 ? "强一致" : pct >= 65 ? "较强" : pct >= 50 ? "中等一致" : pct >= 35 ? "弱一致" : "矛盾";
  const color = pct >= 65 ? "#51cf66" : pct >= 50 ? "#ffd700" : pct >= 35 ? "#ff9f43" : "#ff6b6b";
  return (
    <span className="flex items-center gap-1.5">
      <StarRating value={stars} />
      <span className="text-[10px] font-sans" style={{ color }}>{label}</span>
    </span>
  );
}

// ============================================================================
// 分段标题组件
// ============================================================================

function SectionHeader({
  icon, title, expanded, onToggle, id,
}: {
  icon: React.ReactNode;
  title: string;
  expanded: boolean;
  onToggle: () => void;
  id?: string;
}) {
  return (
    <button
      type="button"
      id={id}
      onClick={onToggle}
      className="flex items-center gap-2 w-full py-2 cursor-pointer group scroll-mt-20"
    >
      <span className="text-amber-400">{icon}</span>
      <span className="text-sm font-bold text-slate-200 font-sans group-hover:text-amber-300 transition-colors">
        {title}
      </span>
      <span className="text-slate-500 ml-auto">
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </span>
    </button>
  );
}

// ============================================================================
// 迷你五行力量条
// ============================================================================


// ============================================================================
// 迷你雷达图 SVG
// ============================================================================

function MiniRadar({ data, size = 120 }: { data: { label: string; value: number }[]; size?: number }) {
  const C = size / 2;
  const R = (size / 2) - 18;
  const N = data.length;
  const step = (Math.PI * 2) / N;
  const start = -Math.PI / 2;

  const pt = (i: number, r: number) => ({
    x: C + Math.cos(start + i * step) * r,
    y: C + Math.sin(start + i * step) * r,
  });

  const poly = data.map((d, i) => {
    const r = (Math.max(0, Math.min(100, d.value)) / 100) * R;
    const p = pt(i, r);
    return `${p.x},${p.y}`;
  }).join(" ");

  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      {[0.25, 0.5, 0.75, 1].map(lv => (
        <polygon key={lv} points={data.map((_, i) => { const p = pt(i, R * lv); return `${p.x},${p.y}`; }).join(" ")} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={0.5} />
      ))}
      <polygon points={poly} fill="rgba(74,158,255,0.1)" stroke="#4a9eff" strokeWidth={1.5} strokeLinejoin="round" />
      {data.map((d, i) => {
        const lp = pt(i, R + 12);
        return (
          <text key={i} x={lp.x} y={lp.y} textAnchor="middle" fill="#888" fontSize={7} fontFamily="sans-serif">
            {d.label}
          </text>
        );
      })}
    </svg>
  );
}

// ============================================================================
// 评分折线图 SVG
// ============================================================================

function ScoreLineChart({
  points, highlightYear,
}: {
  points: { year: number; score: number }[];
  highlightYear?: number;
}) {
  if (points.length < 2) return null;
  const W = 500, H = 120, PX = 30, PY = 10;
  const minY = Math.min(...points.map(p => p.score)) - 5;
  const maxY = Math.max(...points.map(p => p.score)) + 5;
  const minX = points[0].year;
  const maxX = points[points.length - 1].year;

  const sx = (y: number) => PX + ((y - minX) / (maxX - minX || 1)) * (W - PX * 2);
  const sy = (s: number) => H - PY - ((s - minY) / (maxY - minY || 1)) * (H - PY * 2);

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.year).toFixed(1)},${sy(p.score).toFixed(1)}`).join(" ");
  const areaPath = linePath + ` L${sx(maxX).toFixed(1)},${H - PY} L${sx(minX).toFixed(1)},${H - PY} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} className="select-none">
      <defs>
        <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4a9eff" stopOpacity={0.2} />
          <stop offset="100%" stopColor="#4a9eff" stopOpacity={0} />
        </linearGradient>
      </defs>
      {/* 参考线 */}
      {[40, 50, 60, 70, 80].map(s => (
        <g key={s}>
          <line x1={PX} y1={sy(s)} x2={W - PX} y2={sy(s)} stroke="rgba(255,255,255,0.04)" strokeWidth={0.5} />
          <text x={PX - 4} y={sy(s) + 3} textAnchor="end" fill="#444" fontSize={7} fontFamily="monospace">{s}</text>
        </g>
      ))}
      <path d={areaPath} fill="url(#scoreGrad)" />
      <path d={linePath} fill="none" stroke="#4a9eff" strokeWidth={1.5} strokeLinejoin="round" />
      {/* 高亮年份 */}
      {highlightYear && points.find(p => p.year === highlightYear) && (() => {
        const p = points.find(pp => pp.year === highlightYear)!;
        return (
          <g>
            <circle cx={sx(p.year)} cy={sy(p.score)} r={3.5} fill="#ffd700" stroke="#0a0a1a" strokeWidth={1.5} />
            <text x={sx(p.year)} y={sy(p.score) - 8} textAnchor="middle" fill="#ffd700" fontSize={8} fontFamily="monospace" fontWeight="bold">
              {p.score}
            </text>
          </g>
        );
      })()}
      {/* X轴年份标签 */}
      {points.filter((_, i) => i % Math.max(1, Math.floor(points.length / 8)) === 0).map(p => (
        <text key={p.year} x={sx(p.year)} y={H - 1} textAnchor="middle" fill="#555" fontSize={7} fontFamily="monospace">
          {p.year}
        </text>
      ))}
    </svg>
  );
}

// ============================================================================
// 主组件
// ============================================================================

/** D4：编辑模式可编辑区块（对应导出章节 id，覆盖层按此注入导出正文） */
const EDITABLE_SECTION_IDS = ["ml_bazi", "ml_ziwei", "ml_dayun", "ml_cross", "ml_domain", "ml_keyyears"];

/**
 * B5275：目录/快捷导航（key 同时是折叠状态键与卡片 DOM id）。
 * B5294：每项加一句 `hint` —— 屏幕上是 tooltip，**打印目录页**里直接写在标题右侧，
 * 读者不必先翻到正文才知道这一章讲什么。
 */
const SUMMARY_TOC: Array<{ key: string; label: string; hint: string; print?: boolean }> = [
  // **顺序必须与正文卡片的 DOM 顺序一致**（B5300：此前 TOC 把神数/大定/奇门排在"大运"前，
  // 而正文把它们放在交叉验证之后 ⇒ 目录编号与阅读顺序对不上；由 b5300 锁按源码顺序对拍）
  { key: "bazi", label: "八字", hint: "四柱·十神·旺衰·格局" },
  { key: "ziwei", label: "紫微", hint: "十二宫·四化·大限" },
  { key: "qizheng", label: "七政四余", hint: "命身宫·星曜·限运神煞" },
  { key: "dayun", label: "大运走势", hint: "起运·交运·十步大运" },
  { key: "cross", label: "交叉验证", hint: "21 对一致性·冲突项" },
  { key: "numerology", label: "三大神数", hint: "铁板/邵子/皇极条文与元信息" },
  { key: "dading", label: "大定数", hint: "四宫·九域·全周期流年" },
  { key: "qimen", label: "奇门·六爻", hint: "时家盘·卦象·世应" },
  { key: "dimensions", label: "人生维度", hint: "六维评分与评级" },
  { key: "kinship", label: "六亲神煞", hint: "六亲·神煞·格局" },
  { key: "years", label: "关键年份", hint: "1-80 岁逐岁评分与论据" },
  // B5300：事件应期数据由聚合模块现算（首开约 8s）⇒ 屏显按需加载；打印/PDF 走「导出报告」勾选该章
  { key: "events", label: "事件应期", hint: "大运→流年→流月事件窗与多系印证", print: false },
  { key: "completeness", label: "完整性·口径", hint: "体系产出·报告闸门·未参与模块" },
];

const ALL_SECTION_KEYS = [...SUMMARY_TOC.map((t) => t.key), "explorer"];

export default function SummaryReportPanel({ report, birthYear }: SummaryReportPanelProps) {
  const [sections, setSections] = useState<Record<string, boolean>>({
    bazi: true, ziwei: true, dayun: true, cross: true, dimensions: true, years: true,
    // B5275：补充体系默认展开（用户要求「全面」；折叠只作为阅读辅助）
    qizheng: true, numerology: true, dading: true, qimen: true, kinship: true, completeness: true,
    events: false,   // B5300：按需加载（聚合模块 import 约 8s）
  });

  const toggle = (key: string) => setSections(s => ({ ...s, [key]: !s[key] }));

  const setAllSections = (open: boolean) => {
    setSections(() => Object.fromEntries(ALL_SECTION_KEYS.map((k) => [k, open])) as Record<string, boolean>);
  };

  /**
   * B5300 —— **事件应期：屏显按需加载**。
   * `buildEventsBody` 依赖 `report_event_aggregator`（四系引擎，实测 7.2s；模块 import 8.3s），
   * 静态引会把这条链绑进综合报告首开。这里只在用户展开时动态 import + 现算一次。
   * 打印/PDF：本卡片 `no-print`（目录也过滤 `print:false`），要进 PDF 请在「导出报告」勾选「事件应期」章。
   */
  const [eventsHtml, setEventsHtml] = useState<string | null>(null);
  const [eventsError, setEventsError] = useState<string | null>(null);
  useEffect(() => {
    if (!sections.events || eventsHtml || eventsError) return;
    let alive = true;
    (async () => {
      try {
        const mod = await import('../../utils/report_mingli_event_sections.ts');
        if (alive) setEventsHtml(mod.buildEventsBody(report));
      } catch (e) {
        if (alive) setEventsError((e as Error)?.message || '事件聚合失败');
      }
    })();
    return () => { alive = false; };
  }, [sections.events, eventsHtml, eventsError, report]);

  /** 按 key 渲染补充体系卡片（B5275） */
  const renderExtraSection = (key: string) => {
    const sec = EXTRA_SUMMARY_SECTIONS.find((s) => s.key === key);
    if (!sec) return null;
    return (
      <Card id={`summary-${sec.key}`} className="bg-white/[0.02] ring-white/[0.06] scroll-mt-20 report-print-card">
        <CardContent className="flex flex-col gap-2">
          <SectionHeader icon={sec.icon} title={sec.title} expanded={!!sections[sec.key]} onToggle={() => toggle(sec.key)} />
          {sections[sec.key] && sec.render(report)}
        </CardContent>
      </Card>
    );
  };

  // ── 提取数据 ──
  const bazi = report.astrometricData?.bazi;
  const baziScoring = report.baziScoring;
  const ziwei = report.ziweiChart;
  const lifecycle = report.lifecycleReport;
  const cross = report.crossSystemReport;
  const synth = report.synthesisJudgement;

  // 出生信息
  const birthDT = report.inputData?.birthDateTime || report.astrometricData?.birthTime || "";
  const gender = report.astrometricData?.gender || "";

  // 八字概要
  const fourPillars = bazi ? `${bazi.year.gan}${bazi.year.zhi} ${bazi.month.gan}${bazi.month.zhi} ${bazi.day.gan}${bazi.day.zhi} ${bazi.hour.gan}${bazi.hour.zhi}` : "—";
  const dayMaster = bazi ? `${bazi.day.gan}${bazi.day.elementGan}` : "—";
  const geJuName = baziScoring?.geJuName || "—";
  const xiElements = baziScoring?.xiElements?.join("/") || "—";
  const jiElements = baziScoring?.jiElements?.join("/") || "—";

  // 五行力量 - use five scoring dimensions as proxy
  const wuxingData = useMemo((): { label: string; value: number; max: number; color: string }[] => {
    if (!baziScoring) return [];
    const colors = ["#66bb6a", "#ef5350", "#d4a056", "#9b59b6", "#42a5f5"];
    const entries: [string, number, number][] = [
      ["月令", baziScoring.yuelingScore, 30],
      ["根气", baziScoring.genqiScore, 30],
      ["透干", baziScoring.touganbangfuScore, 20],
      ["合冲", baziScoring.hechongxinghaiScore, 10],
      ["调候", baziScoring.tiaohouScore, 8],
    ];
    return entries.map(([el, val, max], i) => ({
      label: el,
      value: val,
      max,
      color: colors[i] || "#aaa",
    }));
  }, [baziScoring]);

  // 八字雷达
  const baziRadar = useMemo(() => {
    if (!baziScoring) return [];
    return [
      { label: "月令", value: (baziScoring.yuelingScore / 30) * 100 },
      { label: "根气", value: (baziScoring.genqiScore / 30) * 100 },
      { label: "透干", value: (baziScoring.touganbangfuScore / 20) * 100 },
      { label: "合冲", value: (baziScoring.hechongxinghaiScore / 10) * 100 },
      { label: "调候", value: (baziScoring.tiaohouScore / 8) * 100 },
    ];
  }, [baziScoring]);

  // 紫微概要
  const mingGongStar = ziwei?.palaces?.[ziwei.mingGong]?.mainStars?.[0] || "—";
  const shenGongStar = ziwei?.palaces?.[ziwei.shenGong]?.mainStars?.[0] || "—";
  /**
   * B5326 —— `mingGong/shenGong` 是 **地支宫索引 0–11**，不是宫名。
   * 旧实现把数字直接显示成「命宫 紫微(0)」；这里取该宫的**地支**（子/丑…）显示。
   */
  const mingGongBranch = ziwei?.palaces?.[ziwei.mingGong]?.dizhi || "—";
  const shenGongBranch = ziwei?.palaces?.[ziwei.shenGong]?.dizhi || "—";
  const mingGongName = mingGongBranch;
  /**
   * B5340 —— `gejuList` 此前声明为 `[]` 后从未赋值，整段「格局 chips」是**死代码**：
   * 真实报告有 5 条 `ziweiPatterns`，综合报告却一条都不显示。这里按真实字段生成。
   */
  const gejuList: string[] = (report.ziweiPatterns ?? []).map((p) => {
    const lv = p.level ? `·${formatPatternLevel(p.level)}` : '';
    return `${p.name}${lv}${p.broken ? '（破）' : ''}`;
  });

  // 大运走势数据
  const dayunPoints = useMemo(() => {
    if (lifecycle?.dayunAnalyses) {
      const pts: { year: number; score: number }[] = [];
      lifecycle.dayunAnalyses.forEach(dy => {
        dy.years.forEach(y => {
          pts.push({ year: y.year, score: y.overallScore });
        });
      });
      return pts;
    }
    if (baziScoring?.dayunScores && birthYear) {
      const pts: { year: number; score: number }[] = [];
      baziScoring.dayunScores.forEach(dy => {
        dy.yearlyScores.forEach((score: number, offset: number) => {
          pts.push({ year: birthYear + dy.startAge + offset, score });
        });
      });
      return pts;
    }
    return [];
  }, [lifecycle, baziScoring, birthYear]);

  // 当前大运
  const currentDayun = useMemo(() => {
    if (!birthYear || !lifecycle?.dayunAnalyses) return null;
    const currentYear = new Date().getFullYear();
    const currentAge = currentYear - birthYear;
    return lifecycle.dayunAnalyses.find(dy => currentAge >= dy.startAge && currentAge <= dy.endAge) || null;
  }, [lifecycle, birthYear]);

  // 交叉验证数据（R8：7系统两两 21 对全量，替代原硬编码 3 对假分）
  const fullCross = useMemo(() => buildFullCrossValidation(report), [report]);
  const crossPairs = fullCross.pairs;

  /**
   * B5341 —— 部分/旧报告里 `crossSystemReport` 可能存在但 `overallAgreement` 缺失：
   * `Math.round(undefined * 100)` ⇒ `NaN%`（真机 fixture 实测）。
   * 口径：三档来源只接受**有限数字**，否则回落「未定」，不再用 0/NaN 冒充。
   */
  const finite = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const overallConfidence = (() => {
    const fa = finite(fullCross.overallAgreement);
    if (fa != null) return Math.round(fa * 100);
    const ca = finite(cross?.overallAgreement);
    if (ca != null) return Math.round(ca * 100);
    return finite(synth?.confidenceScore);
  })();

  /**
   * 人生维度评分
   *
   * B4483 —— 旧实现用「家庭/姻缘/财富」去查引擎的「父母/夫妻/财运」⇒ **三项永远取不到**（一直显示"数据不足"）；
   * 且 `97.39999999999999` 会原样渲染成"…分"。映射与展示规则抽到 `life_dimensions.ts`（纯函数、可单测）。
   */
  const lifeDimensions = useMemo(
    () => buildLifeDimensions(report.domainReports as unknown as Record<string, { score?: number; rating?: string }>),
    [report],
  );

  // 关键年份预测（R8：1-80 岁全量 + 大运分组折叠 + 各系统论据）
  const keyYears = useMemo(() => {
    const rows: {
      age: number; year: number; ganzhi: string; dayun: string;
      score: number; trend: string; evidence: string; domain: string;
    }[] = [];
    const yearly = lifecycle?.yearlyAnalyses ?? [];
    for (const y of yearly) {
      if (y.age < 1 || y.age > 80) continue;
      const shishen = (y.shishenCombinations || []).slice(0, 2).map(s => s.name).join("+") || "—";
      const ev: string[] = [];
      if (y.tiebanClause) ev.push(`铁板「${y.tiebanClause.slice(0, 14)}${y.tiebanClause.length > 14 ? "…" : ""}」`);
      if (y.shaoziClause) ev.push(`邵子「${y.shaoziClause.slice(0, 14)}${y.shaoziClause.length > 14 ? "…" : ""}」`);
      if (y.dadingLevel) ev.push(`大定${y.dadingLevel}`);
      if (y.huangjiHexagram) ev.push(`皇极${y.huangjiHexagram}`);
      if (y.qizhengScore != null) ev.push(`七政${y.qizhengScore}分`);
      const events = [...(y.baziEvents || []).slice(0, 1), ...(y.ziweiEvents || []).slice(0, 1)];
      rows.push({
        age: y.age,
        year: y.year,
        ganzhi: y.baziLiunian,
        dayun: y.baziDayun || "—",
        score: y.overallScore,
        trend: y.overallTrend,
        evidence: ev.join(" · ") || "—",
        domain: events.length > 0 ? `${shishen}${events.length > 0 ? `；${events.join("；")}` : ""}` : (shishen !== "—" ? shishen : "—"),
      });
    }
    return rows;
  }, [lifecycle]);

  // 大运分组折叠（默认全部展开）
  const [collapsedDayuns, setCollapsedDayuns] = useState<Set<string>>(new Set());
  const dayunGroups = useMemo(() => {
    const groups: { dayun: string; rows: typeof keyYears }[] = [];
    for (const row of keyYears) {
      const last = groups[groups.length - 1];
      if (last && last.dayun === row.dayun) last.rows.push(row);
      else groups.push({ dayun: row.dayun, rows: [row] });
    }
    return groups;
  }, [keyYears]);

  // 七系统迷你评分条（1-80 岁均值对比）
  const systemAverages = useMemo(() => {
    const sys: { label: string; key: string; color: string }[] = [
      { label: "八字", key: "bazi", color: "#ff6b6b" },
      { label: "紫微", key: "ziwei", color: "#4a9eff" },
      { label: "皇极", key: "huangji", color: "#9b59b6" },
      { label: "铁板", key: "tieban", color: "#f39c12" },
      { label: "邵子", key: "shaozi", color: "#2ecc71" },
      { label: "大定", key: "dading", color: "#e84393" },
      { label: "七政", key: "qizheng", color: "#00cec9" },
    ];
    const yearly = lifecycle?.yearlyAnalyses ?? [];
    const getter = (y: YearlyAnalysis, k: string): number | undefined => ({
      bazi: y.baziScore, ziwei: y.ziweiScore, huangji: y.huangjiScore,
      tieban: y.tiebanScore, shaozi: y.shaoziScore, dading: y.dadingScore, qizheng: y.qizhengScore,
    } as Record<string, number | undefined>)[k];
    return sys.map((s) => {
      const vals = yearly.map((y) => getter(y, s.key)).filter((v): v is number => typeof v === "number");
      return { ...s, avg: vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null };
    });
  }, [lifecycle]);

  // ── D4：报告正文编辑模式（编辑结果写入 overrides 桥，导出时按 block.id 注入） ──
  const [editMode, setEditMode] = useState(false);
  const [editDrafts, setEditDrafts] = useState<Record<string, string>>({});
  const [editedIds, setEditedIds] = useState<Set<string>>(new Set());

  /**
   * B5339 —— 编辑草案与导出同源，但 `ml_cross` 依赖惰性聚合模块：
   * 未预热时 `buildSectionBlocks` 会返回 79 字节「正在加载聚合模块，请重新点击导出」。
   * 旧实现把这份占位当正文存进 overrides ⇒ 用户"编辑"一次，导出里的交叉验证章就永久变成占位。
   * 处置：①挂载后空闲预热；②进入编辑前 `await warmupAsync()` 并**重新构建**草案。
   */
  const buildEditableDrafts = () => {
    try {
      const defs = getSectionsByCategory("mingli").filter((s) => EDITABLE_SECTION_IDS.includes(s.id));
      const birthInfoLine = `命主：${gender || "未指定"} · 出生：${birthDT ? birthDT.replace("T", " ").slice(0, 16) : "未知"}`; // trunc-ok: ISO 时间戳取到分钟（文本裁剪）
      return buildSectionBlocks({
        sections: defs,
        mingli: { report, userName: "命主", birthInfo: birthInfoLine },
        yang: { data: null },
        yin: { data: null },
        imagesBySection: {},
      }).reduce<Record<string, string>>((acc, b) => {
        acc[b.id] = b.bodyHtml ?? "";
        return acc;
      }, {});
    } catch (err) {
      console.warn("[report-edit] 生成章节初始正文失败:", err);
      return {};
    }
  };

  // 与导出管线同源的章节正文（所见即所得：编辑的正是导出输出的内容）
  const initialDraftHtml = useMemo(buildEditableDrafts, [report, gender, birthDT]);

  useEffect(() => {
    const defs = getSectionsByCategory("mingli").filter((s) => EDITABLE_SECTION_IDS.includes(s.id));
    if (report && needsAggregatorWarmup(defs)) void __mlEventSections.warmupAsync();
  }, [report]);

  const startEditing = async () => {
    const defs = getSectionsByCategory("mingli").filter((s) => EDITABLE_SECTION_IDS.includes(s.id));
    if (needsAggregatorWarmup(defs)) await __mlEventSections.warmupAsync();
    const fresh = buildEditableDrafts();
    setEditDrafts((prev) => {
      const next: Record<string, string> = {};
      for (const id of EDITABLE_SECTION_IDS) next[id] = prev[id] ?? fresh[id] ?? "";
      return next;
    });
    setEditMode(true);
  };

  const stopEditing = () => setEditMode(false);

  const onDraftChange = (secId: string, html: string) => {
    setEditDrafts((prev) => ({ ...prev, [secId]: html }));
    if (html === (initialDraftHtml[secId] ?? "")) {
      // 与原文一致：清除覆盖，导出回落原始正文
      setEditedIds((prev) => {
        if (!prev.has(secId)) return prev;
        const next = new Set(prev);
        next.delete(secId);
        return next;
      });
      setReportOverride(secId, "");
    } else {
      setEditedIds((prev) => {
        if (prev.has(secId)) return prev;
        const next = new Set(prev);
        next.add(secId);
        return next;
      });
      setReportOverride(secId, html);
    }
  };

  // 区块正文渲染：编辑模式 → RichTextEditor；有覆盖 → 覆盖预览；否则原始 JSX
  const renderSectionBody = (secId: string, original: React.ReactNode) => {
    if (editMode) {
      return (
        <RichTextEditor
          value={editDrafts[secId] ?? ""}
          onChange={(h) => onDraftChange(secId, h)}
          minHeight={140}
          placeholder="编辑本区块正文（支持标题/加粗/列表/图片），结果随导出生效…"
          className="mt-1"
        />
      );
    }
    const overrideHtml = editedIds.has(secId) ? getReportOverrides()[secId] : undefined;
    if (overrideHtml) {
      return <RichTextRenderer html={overrideHtml} className="rte-render mt-1 text-[12px] leading-relaxed" />;
    }
    return original;
  };

  // 打印处理（B5275）：先把所有折叠区展平再打印 —— 否则「打印/导出 PDF」会漏掉折叠面板（用户看不到却以为报告没写）
  const handlePrint = () => {
    setEditMode(false);
    /**
     * B5301 —— 打印前展开所有折叠区，但**不展开 `print:false` 的屏显专章（事件应期）**。
     * 否则点一次「打印」会顺带触发一次 8.3s 模块 import + 7.2s 聚合构建，
     * 而那张卡在打印媒体里 `display:none` —— 纯白烧 CPU，还会拖慢打印对话框。
     */
    setSections((prev) => {
      const next = Object.fromEntries(ALL_SECTION_KEYS.map((k) => [k, true])) as Record<string, boolean>;
      next.events = prev.events;
      return next;
    });
    // 等 React 完成一次渲染再唤起打印；60ms 只用于让 DOM 更新，不影响数据
    window.setTimeout(() => window.print(), 60);
  };

  // B5275：报告编号（出生时间 + 性别稳定短 hash），与 ReportLayout 同口径
  const reportId = useMemo(() => {
    const src = `${birthDT}|${gender}`;
    let h = 0;
    for (let i = 0; i < src.length; i++) h = ((h << 5) - h + src.charCodeAt(i)) | 0;
    return `XMSY-${Math.abs(h).toString(36).toUpperCase().padStart(6, '0')}`;
  }, [birthDT, gender]);

  // B5278：与完整性面板共用 CORE_SYSTEMS —— 分母不再手写，避免「N/9 vs 10 行」
  const producedSystems = useMemo(() => producedCoreSystems(report), [report]);

  // B5277：`meta.generatedTime` 是 ISO（如 2026-11-29T09:20:30.621Z），直接上屏是一串机器时间；
  // 与 ReportLayout 同口径转本地时间，解析失败才回退原文。
  const generatedAtText = useMemo(() => {
    const raw = report.meta?.generatedTime;
    if (!raw) return '—';
    try {
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return raw;
      return d.toLocaleString('zh-CN', { hour12: false });
    } catch { return raw; }
  }, [report.meta?.generatedTime]);

  const jumpTo = (key: string) => {
    document.getElementById(`summary-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="summary-report flex flex-col gap-4">
      {/**
       * B5279 —— 打印/PDF 专用的**封面页 + 目录页**。
       * 屏幕上看不见（`.report-print-only` 默认 none），打印时各自占一页；
       * 目录项与屏幕上的 12 个 chip 同源（`SUMMARY_TOC`），避免两套目录漂移。
       */}
      <section className="report-print-only report-print-cover">
        <p className="cover-kicker">XINGMING YIXUE PLATFORM</p>
        <h1>星命易学平台 · 综合命理分析报告</h1>
        <p className="cover-subject">
          {gender || '未指定'} · {birthDT ? birthDT.replace("T", " ").slice(0, 16) : '出生时间未知'}{/* trunc-ok: ISO 时间戳取到分钟（文本裁剪） */}
        </p>
        <dl className="cover-meta">
          <div><dt>报告编号</dt><dd>{reportId}</dd></div>
          <div><dt>生成时间</dt><dd>{generatedAtText}</dd></div>
          <div><dt>体系完整度</dt><dd>{producedSystems.length}/{CORE_SYSTEMS.length}（{producedSystems.join('、') || '无'}）</dd></div>
        </dl>
        <p className="cover-foot">本报告由多引擎推演系统自动生成，仅供文化研究与参考，不构成医疗、投资或重大决策建议。</p>
      </section>

      <section className="report-print-only report-print-toc">
        <h2>目 录</h2>
        <ol>
          {SUMMARY_TOC.filter((t) => t.print !== false).map((t, i) => (
            <li key={t.key}>
              <span>{i + 1}. {t.label}</span>
              <span className="toc-hint">{t.hint}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* 标题栏（屏幕可见；打印时由封面页替代） */}
      <div className="no-print flex items-center justify-between border-b border-[#1a1a3e] pb-3 gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-bold text-amber-300 font-sans tracking-wide flex items-center gap-2">
            <FileText className="w-5 h-5" />
            星命易学平台综合分析报告
          </h2>
          <p className="text-[10px] text-slate-500 mt-0.5 font-mono">
            命主：{gender || "未指定"} · 出生：{birthDT ? birthDT.replace("T", " ").slice(0, 16) : "未知"}{/* trunc-ok: ISO 时间戳取到分钟（文本裁剪） */}
          </p>
          {/* B5275：报告编号/生成时间/体系完整度（导出件可追溯） */}
          <p className="text-[10px] text-slate-600 mt-0.5 font-mono">
            报告编号 {reportId} · 生成 {generatedAtText} · 体系 {producedSystems.length}/{CORE_SYSTEMS.length}（{producedSystems.join('/') || '无'}）
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => setAllSections(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2a2a4e] bg-[#1a1a2e] text-slate-300 hover:bg-[#222244] transition-colors text-xs cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
            全部展开
          </button>
          <button
            type="button"
            onClick={() => setAllSections(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2a2a4e] bg-[#1a1a2e] text-slate-300 hover:bg-[#222244] transition-colors text-xs cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
            全部收起
          </button>
          <button
            type="button"
            onClick={editMode ? stopEditing : startEditing}
            className={
              editMode
                ? "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/20 text-emerald-300 hover:bg-emerald-950/30 transition-colors text-xs cursor-pointer"
                : "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2a2a4e] bg-[#1a1a2e] text-slate-300 hover:bg-[#222244] transition-colors text-xs cursor-pointer"
            }
          >
            <Pencil className="w-3.5 h-3.5" />
            {editMode ? "完成编辑" : "编辑正文"}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2a2a4e] bg-[#1a1a2e] text-slate-300 hover:bg-[#222244] transition-colors text-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            打印
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/30 bg-amber-950/20 text-amber-300 hover:bg-amber-950/30 transition-colors text-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            导出
          </button>
        </div>
      </div>

      {/* B5275：目录/快捷导航（打印时隐藏，正文卡片带锚点） */}
      <nav className="no-print flex flex-wrap items-center gap-1.5 rounded-lg border border-[#1a1a3e] bg-[#0d0d1a] px-2.5 py-2" aria-label="报告目录">
        <span className="text-[10px] text-slate-500 mr-1">目录</span>
        {SUMMARY_TOC.map((t, i) => (
          <button
            key={t.key}
            type="button"
            onClick={() => jumpTo(t.key)}
            title={t.hint}
            className="text-[11px] px-2 py-0.5 rounded border border-[#2a2a4e] text-slate-400 hover:text-amber-300 hover:border-amber-600/50 transition-colors cursor-pointer"
          >
            {i + 1}. {t.label}
          </button>
        ))}
      </nav>

      {/* D4：编辑模式提示条 */}
      {editMode && (
        <div className="no-print rounded-lg border border-amber-500/25 bg-amber-950/15 px-3 py-2 text-[11px] text-amber-200/90">
          编辑模式：直接修改各区块正文（支持标题/加粗/列表/图片），完成后点击「完成编辑」恢复预览；编辑结果将注入导出报告对应章节。
        </div>
      )}

      {/* ▸ 八字概要 */}
      <Card className="bg-white/[0.02] ring-white/[0.06] report-print-card">
        <CardContent className="flex flex-col gap-2">
        <SectionHeader icon={<Flame className="w-4 h-4" />} id="summary-bazi" title="八字概要" expanded={sections.bazi} onToggle={() => toggle("bazi")} />
        {sections.bazi && renderSectionBody("ml_bazi", (
          <div className="flex flex-col gap-3 mt-1">
            {/* 四柱 */}
            <div className="text-[12px] text-slate-300 font-mono tracking-wider">
              <span className="text-amber-400 font-bold">{fourPillars}</span>
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
              <span>日元 <span className="text-amber-300 font-bold">{dayMaster}</span></span>
              <span>|</span>
              <span>格局 <span className="text-amber-300 font-bold">{geJuName}</span></span>
              <span>|</span>
              <span>用神 <span className="text-emerald-400 font-bold">{xiElements}</span></span>
              <span>|</span>
              <span>忌神 <span className="text-red-400 font-bold">{jiElements}</span></span>
            </div>
            {/* 五行力量图 + 雷达图 */}
            {baziScoring && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] text-slate-500 mb-1">五维评分分布</span>
                  {wuxingData.map((w, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-[10px]">
                      <span className="text-slate-500 w-8 text-right">{w.label}</span>
                      <div className="flex-1 h-1.5 bg-slate-900 rounded-full overflow-hidden min-w-[40px]">
                        <div className="h-full rounded-full transition-all" style={{ width: `${Math.round((w.value / w.max) * 100)}%`, backgroundColor: w.color }} />
                      </div>
                      <span className="font-mono text-slate-400 w-8">{w.value}/{w.max}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[10px] text-slate-500 mb-1">五维雷达</span>
                  <MiniRadar data={baziRadar} size={130} />
                </div>
              </div>
            )}
          </div>
        ))}
      </CardContent>
      </Card>

      {/* ▸ 紫微概要 */}
      <Card className="bg-white/[0.02] ring-white/[0.06] report-print-card">
        <CardContent className="flex flex-col gap-2">
        <SectionHeader icon={<Sparkles className="w-4 h-4" />} id="summary-ziwei" title="紫微概要" expanded={sections.ziwei} onToggle={() => toggle("ziwei")} />
        {sections.ziwei && renderSectionBody("ml_ziwei", (
          <div className="flex flex-col gap-3 mt-1">
            <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
              <span>命宫 <span className="text-sky-300 font-bold">{mingGongStar}</span>({mingGongName})</span>
              <span>|</span>
              <span>身宫 <span className="text-violet-300 font-bold">{shenGongStar}</span>({shenGongBranch})</span>
              {ziwei?.nayin && <><span>|</span><span>纳音 {ziwei.nayin}</span></>}
              {ziwei?.wuxingJu && <><span>|</span><span>{ziwei.wuxingJu}局</span></>}
            </div>
            {gejuList.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1">
                {/* B4749：只列 8 条时在**标题处**写明总数（与列表同一行，读者必然看到） */}
                <span className="text-[10px] text-slate-500 shrink-0">
                  格局{gejuList.length > 8 ? `（共 ${gejuList.length}，列前 8）` : ''}：
                </span>
                {gejuList.slice(0, 8).map((g: string, i: number) => (
                  <span key={i} className="text-[11px] px-1.5 py-0.5 rounded bg-sky-950/30 border border-sky-800/30 text-sky-300">
                    {g}
                  </span>
                ))}
              </div>
            )}
            {ziwei?.sihua && (
              <div className="flex flex-wrap gap-2 text-[10px] text-slate-500 mt-1">
                <span>四化：</span>
                <span className="text-emerald-400">禄 {ziwei.sihua.lu}</span>
                <span className="text-amber-400">权 {ziwei.sihua.quan}</span>
                <span className="text-sky-400">科 {ziwei.sihua.ke}</span>
                <span className="text-red-400">忌 {ziwei.sihua.ji}</span>
              </div>
            )}
          </div>
        ))}
      </CardContent>
      </Card>

      {/* ▸ 七政四余（B5275 补充） */}
      {renderExtraSection('qizheng')}

      {/* ▸ 大运走势 */}
      <Card className="bg-white/[0.02] ring-white/[0.06] report-print-card">
        <CardContent className="flex flex-col gap-2">
        <SectionHeader icon={<TrendingUp className="w-4 h-4" />} id="summary-dayun" title="大运走势" expanded={sections.dayun} onToggle={() => toggle("dayun")} />
        {sections.dayun && renderSectionBody("ml_dayun", (
          <div className="flex flex-col gap-3 mt-1">
            {dayunPoints.length > 1 && (
              <ScoreLineChart points={dayunPoints} highlightYear={new Date().getFullYear()} />
            )}
            {currentDayun && (
              <div className="text-[11px] text-slate-400 flex items-center gap-2">
                <span className="text-slate-500">当前大运：</span>
                <span className="text-amber-300 font-bold font-mono">{currentDayun.dayunName}</span>
                <span className="text-slate-500">({currentDayun.startAge}-{currentDayun.endAge}岁)</span>
                <span className="font-mono font-bold" style={{ color: currentDayun.dayunScore >= 65 ? "#51cf66" : currentDayun.dayunScore >= 45 ? "#ffd700" : "#ff6b6b" }}>
                  评分{currentDayun.dayunScore}
                </span>
              </div>
            )}
            {/* B5290：起运/交运/十步大运排布（此前只有曲线与"当前大运"一行） */}
            {bazi?.majorLucks?.length ? (
              <div className="flex flex-col gap-1.5 mt-1">
                <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
                  <span>起运 <span className="text-amber-300 font-bold">{bazi.luckStartAge} 岁</span>（{bazi.luckDirection}行）</span>
                  <span>交运时间 <span className="text-slate-300 font-mono">{bazi.luckStartDetails?.luckStartDate ?? '—'}</span></span>
                  <span className="text-slate-500">起运法 {formatLuckStartMethod(bazi.luckStartDetails?.luckStartMethod)}</span>
                </div>
                <p className="text-[10px] text-slate-500">大运排布（{bazi.majorLucks.length} 步）</p>
                <div className="flex flex-wrap gap-1.5">
                  {bazi.majorLucks.map((l, i) => (
                    <span
                      key={`${l.startYear}-${l.ganzhi}-${i}`}
                      className="text-[11px] px-1.5 py-0.5 rounded bg-slate-900/60 border border-slate-700/50 text-slate-300 font-mono"
                    >
                      {l.startYear}·{l.ganzhi}<span className="text-slate-500 ml-1">{l.age}岁</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {dayunPoints.length === 0 && (
              <p className="text-[10px] text-slate-500 italic">大运数据暂未生成，请先触发完整分析</p>
            )}
          </div>
        ))}
      </CardContent>
      </Card>

      {/* ▸ 交叉验证 */}
      <Card className="bg-white/[0.02] ring-white/[0.06] report-print-card">
        <CardContent className="flex flex-col gap-2">
        <SectionHeader icon={<ShieldCheck className="w-4 h-4" />} id="summary-cross" title="交叉验证" expanded={sections.cross} onToggle={() => toggle("cross")} />
        {sections.cross && renderSectionBody("ml_cross", (
          <div className="flex flex-col gap-3 mt-1">
            {/* R8：7系统两两 21 对全量卡（证据链 + 冲突项，无数据对显示待数据） */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {crossPairs.map((cp, i) => (
                <div key={i} className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1a] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400 font-mono">{cp.a} × {cp.b}</span>
                    {cp.agreement != null ? (
                      <AgreementStars pct={Math.round(cp.agreement * 100)} />
                    ) : (
                      <span className="text-[10px] text-slate-600 italic">待数据</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1.5 flex flex-col gap-0.5">
                    {cp.evidence.map((ev, j) => (
                      <span key={j} className="text-emerald-600/80">▸ {ev}</span>
                    ))}
                    {cp.conflicts.map((cf, j) => (
                      <span key={j} className="text-red-500/80">⚠ {cf}</span>
                    ))}
                    {cp.evidence.length === 0 && cp.conflicts.length === 0 && cp.agreement == null && (
                      <span className="italic text-slate-600">数据不足，待完整分析后补全</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="text-[11px] text-slate-600 font-mono">{fullCross.summary}</div>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-[11px] text-slate-500">综合置信度：</span>
              <div className="flex-1 h-2 bg-slate-900 rounded-full overflow-hidden max-w-[200px]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${overallConfidence ?? 0}%`,
                    backgroundColor: overallConfidence == null ? "#475569" : overallConfidence >= 70 ? "#51cf66" : overallConfidence >= 50 ? "#ffd700" : "#ff6b6b",
                  }}
                />
              </div>
              {/* B4482：无回测样本时置信度为 null ⇒ 显示"未定"，不许用 0% 冒充 */}
              <span
                className="font-mono font-bold text-sm"
                style={{ color: overallConfidence == null ? "#94a3b8" : overallConfidence >= 70 ? "#51cf66" : overallConfidence >= 50 ? "#ffd700" : "#ff6b6b" }}
              >
                {overallConfidence == null ? '未定' : `${overallConfidence}%`}
              </span>
            </div>
          </div>
        ))}
      </CardContent>
      </Card>

      {/* ▸ 三大神数 / 大定 / 奇门·六爻（B5275 补充） */}
      {renderExtraSection('numerology')}
      {renderExtraSection('dading')}
      {renderExtraSection('qimen')}

      {/* ▸ 人生维度 */}
      <Card className="bg-white/[0.02] ring-white/[0.06] report-print-card">
        <CardContent className="flex flex-col gap-2">
        <SectionHeader icon={<Star className="w-4 h-4" />} id="summary-dimensions" title="人生维度" expanded={sections.dimensions} onToggle={() => toggle("dimensions")} />
        {sections.dimensions && renderSectionBody("ml_domain", (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mt-1">
            {lifeDimensions.map((dim, i) => (
              <div key={i} className="flex flex-col items-center gap-1.5 rounded-lg border border-[#1a1a3e] bg-[#0d0d1a] p-3">
                <span className="text-lg">{dim.icon}</span>
                <span className="text-[11px] text-slate-400">{dim.label}</span>
                {dim.score !== null ? (
                  <>
                    <StarRating value={Math.round((dim.score / 100) * 5)} />
                    <span className="text-[11px] text-slate-600 font-mono" data-testid="life_dim_score">
                      {dim.score}分{dim.rating ? ` · ${dim.rating}` : ''}
                    </span>
                  </>
                ) : (
                  <span className="text-[11px] text-slate-600 font-mono italic" data-testid="life_dim_missing">
                    {dim.rating ? `${dim.rating}` : '数据不足'}
                  </span>
                )}
              </div>
            ))}
          </div>
        ))}
      </CardContent>
      </Card>

      {/* ▸ 六亲·神煞·格局（B5275 补充） */}
      {renderExtraSection('kinship')}

      {/* ▸ 关键年份预测 */}
      <Card className="bg-white/[0.02] ring-white/[0.06] report-print-card">
        <CardContent className="flex flex-col gap-2">
        <SectionHeader icon={<Compass className="w-4 h-4" />} id="summary-years" title="关键年份预测" expanded={sections.years} onToggle={() => toggle("years")} />
        {sections.years && renderSectionBody("ml_keyyears", (
          <div className="flex flex-col gap-3 mt-1">
            {/* R8：七系统迷你评分条（1-80 岁均值对比） */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] text-slate-500">七系统平均分（1-80 岁）</span>
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-1.5">
                {systemAverages.map((s) => (
                  <div key={s.key} className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-slate-500 w-7 shrink-0">{s.label}</span>
                    <div className="flex-1 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${s.avg ?? 0}%`, backgroundColor: s.color }} />
                    </div>
                    <span className="font-mono text-slate-400 w-7 text-right">{s.avg ?? "—"}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 全量曲线（1-80 岁综合分） */}
            {keyYears.length > 1 && (
              <ScoreLineChart points={keyYears.map((ky) => ({ year: ky.year, score: ky.score }))} highlightYear={new Date().getFullYear()} />
            )}

            {keyYears.length > 0 ? (
              <div className="flex flex-col gap-2">
                {/* R8：1-80 岁全量表，按大运分组折叠 */}
                {dayunGroups.map((g, gi) => {
                  const collapsed = collapsedDayuns.has(g.dayun);
                  return (
                    <div key={gi} className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1a] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          setCollapsedDayuns((prev) => {
                            const next = new Set(prev);
                            if (next.has(g.dayun)) next.delete(g.dayun);
                            else next.add(g.dayun);
                            return next;
                          });
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 hover:bg-[#15152a] transition-colors cursor-pointer"
                      >
                        <span className="text-[11px] text-amber-300 font-bold font-mono">{g.dayun}</span>
                        <span className="text-[11px] text-slate-500">
                          {g.rows[0].age}-{g.rows[g.rows.length - 1].age} 岁 · {g.rows.length} 年 {collapsed ? "▸" : "▾"}
                        </span>
                      </button>
                      {!collapsed && (
                        <div className="overflow-x-auto custom-scrollbar">
                          <table className="w-full text-[11px]">
                            <thead>
                              <tr className="text-slate-500 border-b border-[#1a1a3e] bg-[#111127]">
                                <th className="text-left py-1.5 px-2 font-sans">年龄</th>
                                <th className="text-left py-1.5 px-2 font-sans">年份</th>
                                <th className="text-center py-1.5 px-2 font-sans">综合分</th>
                                <th className="text-left py-1.5 px-2 font-sans">大运</th>
                                <th className="text-left py-1.5 px-2 font-sans">流年干支</th>
                                <th className="text-left py-1.5 px-2 font-sans">关键事件/趋势</th>
                                <th className="text-left py-1.5 px-2 font-sans">各系统论据</th>
                              </tr>
                            </thead>
                            <tbody>
                              {g.rows.map((ky, i) => {
                                const scoreColor = ky.score >= 65 ? "#51cf66" : ky.score >= 45 ? "#ffd700" : "#ff6b6b";
                                return (
                                  <tr key={i} className="border-b border-[#111127] hover:bg-[#15152a]">
                                    <td className="py-1.5 px-2 text-slate-400 font-mono">{ky.age}</td>
                                    <td className="py-1.5 px-2 text-amber-300 font-mono font-bold">{ky.year}</td>
                                    <td className="py-1.5 px-2 text-center">
                                      <span className="font-bold font-mono" style={{ color: scoreColor }}>{ky.score}</span>
                                    </td>
                                    <td className="py-1.5 px-2 text-slate-300 font-mono">{ky.dayun}</td>
                                    <td className="py-1.5 px-2 text-slate-300 font-mono">{ky.ganzhi}</td>
                                    <td className="py-1.5 px-2 text-slate-400">{ky.domain}</td>
                                    <td className="py-1.5 px-2 text-slate-500">{ky.evidence}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[10px] text-slate-500 italic">暂无年度预测数据</p>
            )}
          </div>
        ))}
      </CardContent>
      </Card>

      {/* ▸ 事件应期（B5300：屏显按需加载；打印/PDF 请到「导出报告」勾选该章） */}
      <Card id="summary-events" className="no-print bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-2">
          <SectionHeader
            icon={<Calendar className="w-4 h-4" />}
            id="summary-events-header"
            title="事件应期与多系印证（按需加载）"
            expanded={sections.events}
            onToggle={() => toggle("events")}
          />
          {sections.events && (
            eventsError ? (
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-[11px] text-amber-300/90">事件聚合加载失败：{eventsError}</p>
                <button
                  type="button"
                  onClick={() => setEventsError(null)}
                  className="text-[11px] px-2 py-0.5 rounded border border-amber-600/50 text-amber-300 hover:bg-amber-950/30 cursor-pointer"
                >
                  重新加载
                </button>
              </div>
            ) : eventsHtml ? (
              <div
                className="text-[11px] leading-relaxed report-events-body"
                style={{ ['--r-rule' as string]: '#334155', ['--r-accent' as string]: '#fbbf24' } as React.CSSProperties}
                dangerouslySetInnerHTML={{ __html: eventsHtml }}
              />
            ) : (
              <p className="text-[11px] text-slate-500">正在加载事件聚合模块…（首次约 8 秒，之后本页缓存）</p>
            )
          )}
          <p className="text-[10px] text-slate-600">说明：本章仅屏显；要进打印/PDF，请在「导出报告」勾选「事件应期与多系印证」。</p>
        </CardContent>
      </Card>

      {/* ▸ 数据可信度·推演口径·报告闸门（B5275 补充） */}
      {renderExtraSection('completeness')}

      {/* B940（用户指令③）：引擎已算但未进入图形化视图的产出（证据链/审计轨迹/
          融合与专项分析等 21 个报告字段）——通用渲染，登记即显示 */}
      <ReportDataExplorerSection report={report} />

      {/* 安全声明 */}
      <div className="text-[11px] text-slate-600 text-center mt-2 font-sans">
        本报告由星命易学平台自动生成，仅供学术研究参考，切勿沉迷迷信。
      </div>
    </div>
  );
}
