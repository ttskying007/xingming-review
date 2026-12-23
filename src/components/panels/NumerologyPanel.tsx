/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 神数面板：三栏并列（铁板/邵子/皇极）+ 交叉对比表 + 流年详批增强
 */

import React, { useMemo, useState } from "react";
import { BookOpen, Calculator, Compass, ChevronDown, ChevronUp, Sparkles, Info } from "lucide-react";
import { Card, CardContent } from "../ui/card.tsx";
import type { TiebanResult, ShaoziResult, HuangjiResult } from "../../engine/types.ts";
import type { TiebanYearlyResult } from "../../engine/tieban/tieban_engine.ts";
import type { ShaoziYearlyResult } from "../../engine/shaozi/shaozi_engine.ts";
import type { HuangjiYearScore } from "../../engine/huangji/huangji_engine.ts";
import { getAllTiebanClauses } from "../../engine/tieban/tieban_clause_index.ts";
import { lookupClauseEvents } from "../../engine/cross_system/clause_event_lookup.ts";
import { tiebanYearlyToEventWindows } from "../../engine/tieban/tieban_yearly_events.ts";
import { shaoziYearlyToEventWindows } from "../../engine/shaozi/shaozi_yearly_events.ts";
import { huangjiResultToEventWindows } from "../../engine/huangji/huangji_monthly_events.ts";
import EventTimeline from "../visualizations/EventTimeline.tsx";
import { EVENT_TYPE_LABELS } from "../../engine/cross_system/event_fusion.ts";
import { getAllShaoziClauses } from "../../engine/shaozi/shaozi_clause_index.ts";
import {
  groupByDomain,
  tiebanGroupOf,
  TIEBAN_GROUP_ORDER,
  TIEBAN_SUB_LABEL,
  shaoziGroupOf,
  SHAOZI_GROUP_ORDER,
} from "../../engine/numerology_domain_groups.ts";
import HexagramVisualization from "../visualizations/HexagramVisualization.tsx";
import NumerologyVisualization from "../visualizations/NumerologyVisualization.tsx";
import HexagramSVG from "../visualizations/HexagramSVG.tsx";
import StepChain from "../visualizations/StepChain.tsx";
import type { StepChainNode } from "../visualizations/StepChain.tsx";
import { evaluateHuangjiClassics } from "../../engine/huangji/huangji_classic_link.ts";
import ClassicEvidenceSection from "../common/ClassicEvidenceSection.tsx";
import { formatSourceVerification, type ClauseSourceVerification } from "../../utils/display_labels.ts";   // B5588

/** B5588：用引擎完整码集（铁板 5 ∪ 邵子 6），不再局部 4 成员 + `as` 强转。 */
type VerificationState = ClauseSourceVerification;

interface NumerologyPanelProps {
  tiebanResult?: TiebanResult;
  shaoziResult?: ShaoziResult;
  huangjiResult?: HuangjiResult;
  isDeep: boolean;
}

const VERIFICATION_STYLES: Record<VerificationState, string> = {
  verified: "text-emerald-400 bg-emerald-950/30 border-emerald-800/40",
  traditional: "text-amber-400 bg-amber-950/30 border-amber-800/40",
  unverified: "text-slate-400 bg-slate-900/40 border-slate-800",
  // B5588：合成/改写/外推与"传统体系"分开（红线 5：模拟必须明示）
  synthetic: "text-rose-400 bg-rose-950/30 border-rose-800/40",
  paraphrased: "text-amber-300 bg-amber-950/40 border-amber-700/40",
  systematic_extrapolation: "text-violet-400 bg-violet-950/30 border-violet-800/40",
};

/** 被视为"重要流年"的事项域 */
const IMPORTANT_DOMAINS = new Set(["婚姻", "事业", "财运", "健康", "子女", "官非", "迁移", "六亲"]);

/**
 * B1005：事项域**归一**。
 * 由来（显示缺口审计，B1003/B1004 同法）：铁板/邵子引擎产出的 `domain` 是**英文键**
 * （father/mother/sibling/spouse/children/destiny/annual/special）或**子分类单字**
 * （官/财/婚/病/行/讼…），而 `IMPORTANT_DOMAINS` 与筛选 chips 用**中文事项域**
 * （婚姻/事业/财运/健康/子女/官非/迁移/六亲）⇒ 原直接 `IMPORTANT_DOMAINS.has(row.tieban.domain)`
 * 与 `d === domainFilter` **恒为假**：「三系统重要域」高亮对铁板/邵子**永不生效**、
 * 事项域筛选**永远筛不出任何年份**。
 * 现统一经 `tiebanGroupOf` / `shaoziGroupOf`（引擎侧既有归一表）映射后再比较。
 */
/** 铁板/邵子条文的最小形状（引擎侧 id 可能缺省，缺省时由 id 推断域） */
type DomainSourceRow = {
  tieban?: { id?: number; domain?: string | null } | null;
  shaozi?: { domain?: string | null; subcategory?: string | null; category?: string | null } | null;
  huangji?: { domain?: string | null } | null;
};

/** 铁板域 → 中文事项域（英文键 father/spouse/children… 经引擎侧归一表映射） */
function tiebanDomainOf(item: { id?: number; domain?: string | null }): string {
  return tiebanGroupOf({ id: item.id ?? 0, domain: item.domain });
}

/** 邵子域：`mapShaoziDomain` 已产出中文事项域，优先原值；缺失时回退分组函数 */
function shaoziDomainOf(item: { domain?: string | null; subcategory?: string | null; category?: string | null }): string | null {
  return item.domain ?? shaoziGroupOf(item);
}

/** 该年份行涉及的全部事项域（归一为中文事项域后；导出供守门测试，见 B1005） */
export function domainGroupsOf(row: DomainSourceRow): string[] {
  const out: string[] = [];
  if (row.tieban) out.push(tiebanDomainOf(row.tieban));
  if (row.shaozi) {
    const d = shaoziDomainOf(row.shaozi);
    if (d) out.push(d);
  }
  if (row.huangji?.domain) out.push(row.huangji.domain);
  return out;
}

interface UnifiedYearly {
  year: number;
  age?: number;
  tieban?: {
    text: string;
    domain: string;
    formula: string;
    confidence: number;
    source?: string;
    id?: number;
    calculationSteps?: string;
    /** 引擎输出的逐步推算过程 */
    calculationStepsArr?: string[];
  };
  shaozi?: {
    text: string;
    domain: string;
    formula: string;
    confidence: number;
    source?: string;
    id?: number;
    liunianTaixuan?: number;
    calculationSteps?: string;
    /** 引擎输出的推导过程 */
    derivationProcess?: string[];
  };
  huangji?: {
    text: string;
    domain: string;
    formula: string;
    confidence: number;
    score: number;
    gua?: string;
    bianGua?: string;
    bianYao?: number;
    phrase?: string;
    energy?: number;
    /** 引擎输出的卦象推导步骤 */
    hexagramDerivation?: string[];
  };
}

function buildUnifiedYearly(
  tiebanResult?: TiebanResult,
  shaoziResult?: ShaoziResult,
  huangjiResult?: HuangjiResult,
): UnifiedYearly[] {
  const map = new Map<number, UnifiedYearly>();

  for (const y of tiebanResult?.yearlyClauses ?? []) {
    if (!map.has(y.year)) map.set(y.year, { year: y.year, age: y.age });
    map.get(y.year)!.tieban = {
      text: y.clause ?? "",
      domain: y.domain,
      formula: y.formula,
      confidence: y.confidence,
      id: y.clauseId ?? undefined,
      source: y.source,
      calculationSteps: y.formula || undefined,
      calculationStepsArr: y.calculationSteps,
    };
  }

  for (const y of shaoziResult?.yearlyClauses ?? []) {
    if (!map.has(y.year)) map.set(y.year, { year: y.year, age: y.age });
    const u = map.get(y.year)!;
    if (u.age === undefined) u.age = y.age;
    u.shaozi = {
      text: y.clause ?? "",
      domain: y.domain,
      formula: y.formula,
      confidence: y.confidence,
      id: y.clauseId ?? undefined,
      source: y.source,
      liunianTaixuan: y.liunianTaixuan,
      calculationSteps: y.formula || undefined,
      derivationProcess: y.derivationProcess,
    };
  }

  for (const y of huangjiResult?.yearlyScores ?? []) {
    if (!map.has(y.year)) map.set(y.year, { year: y.year });
    map.get(y.year)!.huangji = {
      text: y.phrase ?? `${y.gua}卦 · ${y.bianYao}爻动`,
      domain: y.domain,
      formula: y.formula,
      confidence: y.finalScore / 100,
      score: y.finalScore,
      gua: y.gua,
      bianGua: y.bianGua,
      bianYao: y.bianYao,
      phrase: y.phrase,
      energy: y.energy,
      hexagramDerivation: y.hexagramDerivation,
    };
  }

  return Array.from(map.values()).sort((a, b) => a.year - b.year);
}

function ScoreRing({ score, label }: { score: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const color = clamped >= 70 ? "#10b981" : clamped >= 50 ? "#f59e0b" : "#ef4444";
  return (
    <div className="flex flex-col items-center gap-0.5">
      <div className={`text-lg font-bold font-mono`} style={{ color }}>
        {clamped}
      </div>
      <div className="text-[11px] text-slate-500">{label}</div>
    </div>
  );
}

/** 每个域分组最多渲染的条文数（防匹配条文过多时 DOM 爆炸，需求2 默认全部展开时尤其关键） */
const MAX_CLAUSES_PER_GROUP = 50;

function ClauseItem({
  id,
  text,
  source,
  verification,
  compact,
  subTag,
}: {
  id: number;
  text: string;
  source: string;
  verification: VerificationState;
  compact?: boolean;
  subTag?: string;
}) {
  return (
    <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 hover:border-slate-800 transition-colors">
      <div className="flex items-start justify-between gap-2 mb-0.5">
        <span className="flex items-center gap-1">
          {subTag && (
            <span className="text-[11px] font-bold text-amber-500/90 px-1 py-0.5 rounded bg-amber-950/20 border border-amber-900/30">
              {subTag}
            </span>
          )}
          <span className="text-[10px] font-mono text-slate-500">#{id}</span>
        </span>
        <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${VERIFICATION_STYLES[verification]}`}>
          {formatSourceVerification(verification)}
        </span>
      </div>
      <p className={`text-slate-300 leading-relaxed font-sans ${compact ? "text-[10px]" : "text-[11px]"}`}>
        {text}
      </p>
      <p className="text-[11px] text-slate-600 font-mono truncate mt-0.5">来源：{source}</p>
    </div>
  );
}

/** 域分组折叠区（需求7：神数条文分类展示） */
function DomainGroupSection({
  groupKey,
  title,
  count,
  collapsed,
  onToggle,
  accent,
  children,
}: {
  groupKey: string;
  title: string;
  count: number;
  collapsed: boolean;
  onToggle: () => void;
  accent: "amber" | "sky" | "violet";
  children: React.ReactNode;
}) {
  const accentText = accent === "amber" ? "text-amber-400" : accent === "sky" ? "text-sky-400" : "text-violet-400";
  const accentBorder = accent === "amber" ? "border-amber-900/30" : accent === "sky" ? "border-sky-900/30" : "border-violet-900/30";
  return (
    <div className={`rounded-lg border ${accentBorder} bg-slate-950/20 overflow-hidden`}>
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-2 py-1.5 text-[10px] text-slate-300 hover:text-slate-200 transition-colors"
      >
        <span className={`font-bold ${accentText}`}>{title}</span>
        <span className="flex items-center gap-1">
          <span className="text-[11px] font-mono text-slate-500">{count}条</span>
          {collapsed ? (
            <ChevronDown className="w-3 h-3 text-slate-500" />
          ) : (
            <ChevronUp className="w-3 h-3 text-slate-500" />
          )}
        </span>
      </button>
      {!collapsed && <div className="px-1.5 pb-1.5 flex flex-col gap-1.5">{children}</div>}
    </div>
  );
}

function EmptyColumn({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-slate-500 gap-2">
      <Calculator className="w-7 h-7 opacity-30" />
      <p className="text-[11px]">{title} 数据暂不可用</p>
    </div>
  );
}

function YearlyCell({
  entry,
  color,
  showScore,
}: {
  entry: { text: string; domain: string; confidence: number; score?: number; id?: number; formula?: string; calculationSteps?: string; liunianTaixuan?: number };
  color: "amber" | "sky" | "violet";
  showScore?: boolean;
}) {
  const badgeClass =
    color === "amber"
      ? "text-amber-400 bg-amber-950/30 border-amber-900/30"
      : color === "sky"
        ? "text-sky-400 bg-sky-950/30 border-sky-900/30"
        : "text-violet-400 bg-violet-950/30 border-violet-900/30";
  const formulaText = entry.formula || entry.calculationSteps;
  return (
    <div className="flex flex-col gap-0.5">
      {entry.id !== undefined && (
        <span className="text-[11px] font-mono text-slate-500">#{entry.id}</span>
      )}
      <div className="text-[10px] text-slate-300 leading-snug italic">
        {entry.text ? `"${entry.text}"` : "—"}
      </div>
      <div className="flex items-center gap-1 flex-wrap">
        <span className={`text-[11px] px-1 py-0.5 rounded border ${badgeClass}`}>{entry.domain}</span>
        {showScore && entry.score !== undefined && (
          <span className="text-[11px] font-mono text-slate-500">{entry.score}分</span>
        )}
        {!showScore && (
          <span className="text-[11px] font-mono text-slate-500">{(entry.confidence * 100).toFixed(0)}%</span>
        )}
        {entry.liunianTaixuan !== undefined && (
          <span className="text-[11px] font-mono text-slate-600">太玄{entry.liunianTaixuan}</span>
        )}
      </div>
      {/* 公式摘要直接展示 */}
      {formulaText && (
        <div className="text-[11px] font-mono text-slate-500 leading-snug truncate mt-0.5 opacity-80">
          {formulaText}
        </div>
      )}
    </div>
  );
}

/** 算法说明折叠区 */
function AlgorithmExplanation() {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="rounded-xl border"
      style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}
    >
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-2 text-xs text-slate-300 hover:text-slate-200 transition-colors"
      >
        <span className="flex items-center gap-1.5 font-bold">
          <Info className="w-3.5 h-3.5 text-indigo-400" />
          三大神数算法说明
        </span>
        {open ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
      </button>
      {open && (
        <div className="px-3 pb-3 grid grid-cols-1 md:grid-cols-3 gap-3 text-[10px]">
          {/* 铁板 */}
          <div className="p-2.5 rounded-lg bg-amber-950/15 border border-amber-900/20">
            <div className="text-amber-400 font-bold mb-1.5 text-[11px]">铁板神数</div>
            <div className="font-mono text-slate-400 leading-relaxed space-y-1">
              <p>太玄数 = Σ(四柱干支对应数)</p>
              <p>流年目标ID = 太玄总数 + 流年干支太玄数 + 变爻位 + 刻数</p>
              <p>→ 在条文表中取余/最近匹配 → 得条文ID</p>
              <p className="text-slate-500 mt-1">甲己合=9, 乙庚合=8, 丙辛合=7, 丁壬合=6, 戊癸合=5</p>
            </div>
          </div>
          {/* 邵子 */}
          <div className="p-2.5 rounded-lg bg-sky-950/15 border border-sky-900/20">
            <div className="text-sky-400 font-bold mb-1.5 text-[11px]">邵子神数</div>
            <div className="font-mono text-slate-400 leading-relaxed space-y-1">
              <p>生时刻数 × 周期 → 邵子基数(shaoziBase)</p>
              <p>流年目标ID = 邵子基数 + 流年干支太玄数</p>
              <p>→ 数取法归一化至条文区间(3159–3670)</p>
              <p>→ 最近条文匹配 → 条文ID</p>
            </div>
          </div>
          {/* 皇极 */}
          <div className="p-2.5 rounded-lg bg-violet-950/15 border border-violet-900/20">
            <div className="text-violet-400 font-bold mb-1.5 text-[11px]">皇极经世</div>
            <div className="font-mono text-slate-400 leading-relaxed space-y-1">
              <p>年支 → 先天卦(本命卦)</p>
              <p>流年 → 值年卦 + 变爻 → 后天卦(变卦)</p>
              <p>卦气基础分 + 爻变修正 = 流年综合分</p>
              <p>→ 爻辞/卦辞 → 条文</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** 可展开的推算步骤组件 */
function DerivationSteps({
  title,
  steps,
  color,
}: {
  title: string;
  steps: string[];
  color: "amber" | "sky" | "violet";
}) {
  const [open, setOpen] = useState(false);
  const borderColor =
    color === "amber" ? "border-amber-900/25" : color === "sky" ? "border-sky-900/25" : "border-violet-900/25";
  const titleColor =
    color === "amber" ? "text-amber-400" : color === "sky" ? "text-sky-400" : "text-violet-400";
  return (
    <div className={`mt-1.5 rounded border ${borderColor} bg-slate-950/40`}>
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        className="w-full flex items-center justify-between px-1.5 py-1 text-[11px] text-slate-400 hover:text-slate-300 transition-colors"
      >
        <span className={`font-bold ${titleColor}`}>{title}（{steps.length}步）</span>
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>
      {open && (
        <div className="px-1.5 pb-1.5 flex flex-col gap-0.5">
          {steps.map((step, i) => (
            <div key={i} className="flex items-start gap-1 text-[11px] font-mono">
              <span className="text-slate-600 shrink-0">{i + 1}.</span>
              <span className="text-slate-400 leading-relaxed">{step}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function YearlyDetailedPanel({
  unifiedYearly,
  expandedYear,
  setExpandedYear,
}: {
  unifiedYearly: UnifiedYearly[];
  expandedYear: number | null;
  setExpandedYear: (y: number | null) => void;
}) {
  // 按事项域筛选（需求7：婚姻/事业/财运/健康/子女/官非/迁移/六亲）
  const [domainFilter, setDomainFilter] = useState<string | null>(null);
  const filteredYearly = useMemo(
    () =>
      domainFilter
        ? unifiedYearly.filter((row) => domainGroupsOf(row).includes(domainFilter))
        : unifiedYearly,
    [unifiedYearly, domainFilter],
  );

  if (unifiedYearly.length === 0) {
    return <EmptyColumn title="流年详批" />;
  }

  return (
    <div className="flex flex-col gap-3">
      {/* 算法说明（顶部） */}
      <AlgorithmExplanation />

      <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-2">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-bold text-slate-300">三系统流年详批</h4>
          <span className="text-[10px] text-slate-500">
            共 {filteredYearly.length} 年 · <span className="text-amber-400">金色边框</span>=三系统一致 · 点击展开推算过程
          </span>
        </div>
        {/* 按事项域筛选 chips（需求7） */}
        <div className="flex items-center gap-1 flex-wrap mb-2">
          <span className="text-[11px] text-slate-500 mr-0.5">事项域：</span>
          {[null, ...Array.from(IMPORTANT_DOMAINS)].map((d) => (
            <button
              key={d ?? "all"}
              onClick={() => setDomainFilter(domainFilter === d ? null : d)}
              className={`text-[11px] px-1.5 py-0.5 rounded-full border transition-colors ${
                domainFilter === d
                  ? "bg-indigo-950/60 text-indigo-300 border-indigo-800/40"
                  : "bg-slate-950/40 border-slate-800/60 text-slate-500 hover:text-slate-400"
              }`}
            >
              {d ?? "全部"}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto custom-scrollbar max-h-[600px]">
          <table className="w-full text-[11px]">
            <thead className="sticky top-0 bg-theme-card z-10">
              <tr className="text-slate-500 border-b border-theme-subtle">
                <th className="text-left py-1.5 px-2 font-sans w-20">年份</th>
                <th className="text-left py-1.5 px-2 font-sans w-1/3">
                  <span className="text-amber-400">铁板神数</span>
                </th>
                <th className="text-left py-1.5 px-2 font-sans w-1/3">
                  <span className="text-sky-400">邵子神数</span>
                </th>
                <th className="text-left py-1.5 px-2 font-sans w-1/3">
                  <span className="text-violet-400">皇极经世</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredYearly.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-[10px] text-slate-500">
                    「{domainFilter}」域在流年详批中暂无匹配条文
                  </td>
                </tr>
              )}
              {filteredYearly.map((row) => {
                // 判断三系统重要域
                // B1005：域值先经引擎归一表映射为中文事项域，再判是否重要域（原直接比较恒假）
                const tiebanGrp = row.tieban ? tiebanDomainOf(row.tieban) : null;
                const shaoziGrp = row.shaozi ? shaoziDomainOf(row.shaozi) : null;
                const importantSystems = [
                  tiebanGrp && IMPORTANT_DOMAINS.has(tiebanGrp) ? "tieban" : null,
                  shaoziGrp && IMPORTANT_DOMAINS.has(shaoziGrp) ? "shaozi" : null,
                  row.huangji && ((row.huangji.domain && IMPORTANT_DOMAINS.has(row.huangji.domain)) || row.huangji.score >= 70) ? "huangji" : null,
                ].filter(Boolean) as string[];
                const allThreeImportant = importantSystems.length === 3;

                // 域一致性检测
                const domains: string[] = [];
                if (row.tieban?.domain) domains.push(row.tieban.domain);
                if (row.shaozi?.domain) domains.push(row.shaozi.domain);
                if (row.huangji?.domain) domains.push(row.huangji.domain);
                const domainCounts = domains.reduce(
                  (acc, d) => {
                    acc[d] = (acc[d] || 0) + 1;
                    return acc;
                  },
                  {} as Record<string, number>,
                );
                const consistentDomains = Object.entries(domainCounts)
                  .filter(([, count]) => count >= 2)
                  .map(([d]) => d);
                const isConsistent = consistentDomains.length > 0;

                // 三系统预测方向完全一致
                const allThreeSameDomain = allThreeImportant && consistentDomains.some(
                  (d) => domainCounts[d] === 3,
                );

                const expanded = expandedYear === row.year;

                return (
                  <React.Fragment key={row.year}>
                    <tr
                      onClick={() => setExpandedYear(expanded ? null : row.year)}
                      className={`border-b cursor-pointer transition-colors ${
                        allThreeSameDomain
                          ? "border-amber-600/50 bg-amber-950/25"
                          : allThreeImportant
                            ? "border-theme-subtle bg-amber-950/15"
                            : isConsistent
                              ? "border-theme-subtle bg-indigo-950/15"
                              : "border-theme-subtle"
                      } hover:bg-slate-900/40`}
                      style={allThreeSameDomain ? { outline: "1px solid rgba(217,169,56,0.35)", outlineOffset: "-1px" } : undefined}
                    >
                      <td className="py-2 px-2 align-top">
                        <div
                          className={`text-[11px] font-bold font-mono ${
                            allThreeImportant ? "text-amber-400" : "text-slate-300"
                          }`}
                        >
                          {row.year}年
                        </div>
                        {row.age !== undefined && (
                          <div className="text-[11px] text-slate-500">{row.age}岁</div>
                        )}
                        {allThreeSameDomain && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] text-amber-400 mt-0.5 font-bold">
                            <Sparkles className="w-3 h-3" />✓ 三系统一致
                          </span>
                        )}
                        {allThreeImportant && !allThreeSameDomain && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] text-amber-400 mt-0.5">
                            <Sparkles className="w-3 h-3" />重点年
                          </span>
                        )}
                        {isConsistent && !allThreeImportant && (
                          <span className="inline-block text-[11px] px-1 py-0.5 rounded bg-indigo-950/40 text-indigo-300 border border-indigo-800/30 mt-0.5">
                            多系统一致
                          </span>
                        )}
                        {expanded ? (
                          <ChevronUp className="w-3 h-3 text-slate-500 mt-1" />
                        ) : (
                          <ChevronDown className="w-3 h-3 text-slate-600 mt-1" />
                        )}
                      </td>
                      <td className="py-2 px-2 align-top">
                        {row.tieban ? (
                          <YearlyCell entry={row.tieban} color="amber" />
                        ) : (
                          <span className="text-slate-600 text-[10px]">—</span>
                        )}
                      </td>
                      <td className="py-2 px-2 align-top">
                        {row.shaozi ? (
                          <YearlyCell entry={row.shaozi} color="sky" />
                        ) : (
                          <span className="text-slate-600 text-[10px]">—</span>
                        )}
                      </td>
                      <td className="py-2 px-2 align-top">
                        {row.huangji ? (
                          <YearlyCell
                            entry={{ ...row.huangji, score: row.huangji.score, id: undefined }}
                            color="violet"
                            showScore
                          />
                        ) : (
                          <span className="text-slate-600 text-[10px]">—</span>
                        )}
                      </td>
                    </tr>

                    {/* 展开行：推算过程 */}
                    {expanded && (
                      <tr className={`border-b ${allThreeSameDomain ? "border-amber-900/30 bg-amber-950/10" : "border-theme-subtle bg-slate-950/30"}`}>
                        <td colSpan={4} className="py-3 px-3">
                          <div className="flex items-center gap-1.5 mb-2 text-[10px] text-slate-400">
                            <BookOpen className="w-3.5 h-3.5" />
                            <span className="font-bold">{row.year}年 推算过程与古籍引用</span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[10px]">
                            {/* 铁板神数列 */}
                            {row.tieban && (
                              <div className="p-2.5 rounded-lg bg-slate-900/50 border border-amber-900/20">
                                <div className="text-amber-400 font-bold mb-1.5 flex items-center gap-1">
                                  <BookOpen className="w-3 h-3" />
                                  铁板神数
                                  {row.tieban.id !== undefined && (
                                    <span className="text-[11px] font-mono text-slate-500 ml-auto">条文 #{row.tieban.id}</span>
                                  )}
                                </div>
                                {/* 条文原文 - 斜体引号 */}
                                <div className="text-slate-300 mb-2 italic leading-relaxed border-l-2 border-amber-900/30 pl-2">
                                  "{row.tieban.text}"
                                </div>
                                {/* 事件标签（关键词打标） */}
                                {(() => {
                                  const tags = row.tieban.id !== undefined ? lookupClauseEvents("tieban", row.tieban.id) : [];
                                  return tags.length > 0 ? (
                                    <div className="flex flex-wrap gap-1 mb-1.5">
                                      {tags.map(t => (
                                        <span key={t} className="text-[11px] px-1 py-0.5 rounded bg-amber-950/40 text-amber-300 border border-amber-900/30">
                                          {EVENT_TYPE_LABELS[t] ?? t}
                                        </span>
                                      ))}
                                    </div>
                                  ) : null;
                                })()}
                                {/* 可信度 */}
                                <div className="flex items-center gap-2 mb-1.5">
                                  <span className="text-[11px] text-slate-500">可信度</span>
                                  <div className="flex-1 h-1 rounded-full bg-slate-800 overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-amber-500"
                                      style={{ width: `${Math.round(row.tieban.confidence * 100)}%` }}
                                    />
                                  </div>
                                  <span className="text-[11px] font-mono text-amber-400">
                                    {(row.tieban.confidence * 100).toFixed(0)}%
                                  </span>
                                </div>
                                {/* 推算过程 */}
                                {row.tieban.calculationSteps && (
                                  <div className="mt-1.5">
                                    <div className="text-[11px] text-slate-500 mb-0.5">推算过程：</div>
                                    <div className="font-mono text-[11px] text-slate-400 bg-slate-950/60 rounded p-1.5 leading-relaxed border border-slate-800/40">
                                      {row.tieban.calculationSteps}
                                    </div>
                                  </div>
                                )}
                                {/* 逐步推算过程（引擎 calculationSteps 数组） */}
                                {row.tieban.calculationStepsArr && row.tieban.calculationStepsArr.length > 0 && (
                                  <DerivationSteps title="太玄数累加过程" steps={row.tieban.calculationStepsArr} color="amber" />
                                )}
                                {row.tieban.source && (
                                  <div className="text-[11px] text-slate-600 mt-1 truncate">古籍来源：{row.tieban.source}</div>
                                )}
                              </div>
                            )}

                            {/* 邵子神数列 */}
                            {row.shaozi && (
                              <div className="p-2.5 rounded-lg bg-slate-900/50 border border-sky-900/20">
                                <div className="text-sky-400 font-bold mb-1.5 flex items-center gap-1">
                                  <Calculator className="w-3 h-3" />
                                  邵子神数
                                  {row.shaozi.id !== undefined && (
                                    <span className="text-[11px] font-mono text-slate-500 ml-auto">条文 #{row.shaozi.id}</span>
                                  )}
                                </div>
                                {/* 刻数/数取法 */}
                                {row.shaozi.liunianTaixuan !== undefined && (
                                  <div className="text-[11px] text-slate-500 mb-1">
                                    流年太玄数：<span className="font-mono text-sky-400">{row.shaozi.liunianTaixuan}</span>
                                  </div>
                                )}
                                {/* 条文原文 */}
                                <div className="text-slate-300 mb-2 italic leading-relaxed border-l-2 border-sky-900/30 pl-2">
                                  "{row.shaozi.text}"
                                </div>
                                {/* 事件标签（关键词打标） */}
                                {(() => {
                                  const tags = row.shaozi.id !== undefined ? lookupClauseEvents("shaozi", row.shaozi.id) : [];
                                  return tags.length > 0 ? (
                                    <div className="flex flex-wrap gap-1 mb-1.5">
                                      {tags.map(t => (
                                        <span key={t} className="text-[11px] px-1 py-0.5 rounded bg-sky-950/40 text-sky-300 border border-sky-900/30">
                                          {EVENT_TYPE_LABELS[t] ?? t}
                                        </span>
                                      ))}
                                    </div>
                                  ) : null;
                                })()}
                                {/* 可信度 */}
                                <div className="flex items-center gap-2 mb-1.5">
                                  <span className="text-[11px] text-slate-500">可信度</span>
                                  <div className="flex-1 h-1 rounded-full bg-slate-800 overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-sky-500"
                                      style={{ width: `${Math.round(row.shaozi.confidence * 100)}%` }}
                                    />
                                  </div>
                                  <span className="text-[11px] font-mono text-sky-400">
                                    {(row.shaozi.confidence * 100).toFixed(0)}%
                                  </span>
                                </div>
                                {/* 推算过程 */}
                                {row.shaozi.calculationSteps && (
                                  <div className="mt-1.5">
                                    <div className="text-[11px] text-slate-500 mb-0.5">推算过程：</div>
                                    <div className="font-mono text-[11px] text-slate-400 bg-slate-950/60 rounded p-1.5 leading-relaxed border border-slate-800/40">
                                      {row.shaozi.calculationSteps}
                                    </div>
                                  </div>
                                )}
                                {/* 数取法推导步骤（引擎 derivationProcess 数组） */}
                                {row.shaozi.derivationProcess && row.shaozi.derivationProcess.length > 0 && (
                                  <DerivationSteps title="数取法步骤" steps={row.shaozi.derivationProcess} color="sky" />
                                )}
                                {row.shaozi.source && (
                                  <div className="text-[11px] text-slate-600 mt-1 truncate">古籍来源：{row.shaozi.source}</div>
                                )}
                              </div>
                            )}

                            {/* 皇极经世列 */}
                            {row.huangji && (
                              <div className="p-2.5 rounded-lg bg-slate-900/50 border border-violet-900/20">
                                <div className="text-violet-400 font-bold mb-1.5 flex items-center gap-1">
                                  <Compass className="w-3 h-3" />
                                  皇极经世
                                </div>
                                {/* 值年卦/变卦 */}
                                <div className="flex items-center gap-2 mb-1.5 text-[11px]">
                                  {row.huangji.gua && (
                                    <span className="text-slate-400">
                                      值年卦：<span className="text-violet-300 font-bold">{row.huangji.gua}</span>
                                    </span>
                                  )}
                                  {row.huangji.bianGua && (
                                    <span className="text-slate-400">
                                      → 变卦：<span className="text-violet-300 font-bold">{row.huangji.bianGua}</span>
                                    </span>
                                  )}
                                  {row.huangji.bianYao !== undefined && (
                                    <span className="text-slate-400">
                                      {row.huangji.bianYao}爻动
                                    </span>
                                  )}
                                </div>
                                {/* 卦气分 */}
                                <div className="flex items-center gap-2 mb-1.5">
                                  <span className="text-[11px] text-slate-500">综合分</span>
                                  <div className="flex-1 h-1 rounded-full bg-slate-800 overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-violet-500"
                                      style={{ width: `${row.huangji.score}%` }}
                                    />
                                  </div>
                                  <span className="text-[11px] font-mono text-violet-400">{row.huangji.score}</span>
                                </div>
                                {/* 条文原文 */}
                                <div className="text-slate-300 mb-1.5 italic leading-relaxed border-l-2 border-violet-900/30 pl-2">
                                  "{row.huangji.text}"
                                </div>
                                {/* 推算公式 */}
                                {row.huangji.formula && (
                                  <div className="mt-1.5">
                                    <div className="text-[11px] text-slate-500 mb-0.5">推导公式：</div>
                                    <div className="font-mono text-[11px] text-slate-400 bg-slate-950/60 rounded p-1.5 leading-relaxed border border-slate-800/40">
                                      {row.huangji.formula}
                                    </div>
                                  </div>
                                )}
                                {/* 卦象推导步骤（引擎 hexagramDerivation 数组） */}
                                {row.huangji.hexagramDerivation && row.huangji.hexagramDerivation.length > 0 && (
                                  <DerivationSteps title="值年卦推算过程" steps={row.huangji.hexagramDerivation} color="violet" />
                                )}
                                {row.huangji.energy !== undefined && (
                                  <div className="text-[11px] text-slate-600 mt-1">卦气能量：{row.huangji.energy}</div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* 一致性标注 */}
                          {allThreeSameDomain && (
                            <div className="mt-2 px-2 py-1.5 rounded bg-amber-950/20 border border-amber-800/30 text-[10px] text-amber-300 flex items-center gap-1">
                              <Sparkles className="w-3 h-3" />
                              三系统对该年均聚焦于「{consistentDomains.join("、")}」领域，预测方向高度一致
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function NumerologyPanel({
  tiebanResult,
  shaoziResult,
  huangjiResult,
  isDeep,
}: NumerologyPanelProps) {
  const [showViz, setShowViz] = useState<"none" | "hexagram" | "numerology">("none");
  const [activeTab, setActiveTab] = useState<"overview" | "yearly">("overview");
  const [expandedYear, setExpandedYear] = useState<number | null>(null);

  /** 域分组折叠状态（需求7修正）：Set 存"用户手动折叠"的组，默认全部展开；深度模式恒展开 */
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  /** 全部展开时解除条文容器高度限制：内容自然撑高随页面滚动，避免内层滚动条遮挡底部条文 */
  const [freeHeight, setFreeHeight] = useState(false);
  const isGroupCollapsed = (key: string, _idx: number) =>
    isDeep ? false : collapsedGroups.has(key);
  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    // 手动折叠单个分组：恢复受限高度（内部滚动）模式
    setFreeHeight(false);
  };
  /** 一键展开/收起全部域分组（需求2：三列内容全部可见；展开同时解除高度限制） */
  const expandAllGroups = () => {
    setCollapsedGroups(new Set());
    setFreeHeight(true);
  };
  const collapseAllGroups = () => {
    const keys = new Set<string>();
    for (const g of tiebanGroups) keys.add(`tb-${g.group}`);
    for (const g of shaoziGroups) keys.add(`sz-${g.group}`);
    if (huangjiResult?.yearlyScores?.length) keys.add("hj-yearly");
    if (huangjiResult?.matchedClauses?.length) keys.add("hj-clauses");
    setCollapsedGroups(keys);
    setFreeHeight(false);
  };

  const unifiedYearly = useMemo(
    () => buildUnifiedYearly(tiebanResult, shaoziResult, huangjiResult),
    [tiebanResult, shaoziResult, huangjiResult],
  );

  // 铁板流年条文 → 年级事件窗（P1 应期引擎）
  const tiebanEventWindows = useMemo(
    () => (tiebanResult ? tiebanYearlyToEventWindows(tiebanResult) : []),
    [tiebanResult],
  );

  // 邵子流年条文 → 年级事件窗（P1 应期引擎；matchMethod=none 不产出）
  const shaoziEventWindows = useMemo(
    () => (shaoziResult ? shaoziYearlyToEventWindows(shaoziResult) : []),
    [shaoziResult],
  );

  // 皇极值月卦 → 月级事件窗（P1；正统 6 卦优先，12 月历回退）
  const huangjiEventWindows = useMemo(
    () => (huangjiResult ? huangjiResultToEventWindows(huangjiResult) : []),
    [huangjiResult],
  );

  const tiebanVerificationMap = useMemo(() => {
    const map = new Map<number, VerificationState>();
    for (const c of getAllTiebanClauses()) {
      map.set(c.id, c.sourceVerification);
    }
    return map;
  }, []);

  const shaoziVerificationMap = useMemo(() => {
    const map = new Map<number, VerificationState>();
    for (const c of getAllShaoziClauses()) {
      map.set(c.id, c.sourceVerification);
    }
    return map;
  }, []);

  const huangjiTurningYears = useMemo(() => {
    if (!huangjiResult?.yearlyScores?.length) return [];
    const years: { year: number; age: number; score: number; delta: number }[] = [];
    for (let i = 1; i < huangjiResult.yearlyScores.length; i++) {
      const prev = huangjiResult.yearlyScores[i - 1];
      const cur = huangjiResult.yearlyScores[i];
      const delta = Math.abs(cur.finalScore - prev.finalScore);
      if (delta > 15) {
        const age = cur.year - huangjiResult.yearlyScores[0].year;
        years.push({ year: cur.year, age, score: cur.finalScore, delta });
      }
    }
    return years.slice(0, 5);
  }, [huangjiResult]);

  // 铁板/邵子条文按用户分类组聚合（需求7：铁板 六亲/婚姻/子女/命途/流年，邵子 事业/财运/…）
  const tiebanGroups = useMemo(
    () => groupByDomain(tiebanResult?.clauses ?? [], tiebanGroupOf, TIEBAN_GROUP_ORDER),
    [tiebanResult],
  );
  const shaoziGroups = useMemo(
    () => groupByDomain(shaoziResult?.clauses ?? [], shaoziGroupOf, SHAOZI_GROUP_ORDER),
    [shaoziResult],
  );

  // 皇极古籍条文证据链（W5.2 接线补全 A3-1）：仅展示，不影响引擎评分
  const huangjiClassic = useMemo(
    () => (huangjiResult ? evaluateHuangjiClassics(huangjiResult) : null),
    [huangjiResult],
  );

  return (
    <div className="flex flex-col gap-4">
      {/* 顶部标题 */}
      <div className="border-b border-theme-subtle pb-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-indigo-400" />
            数理神数综合
          </h3>
          <div className="flex items-center gap-1">
            <button
              onClick={expandAllGroups}
              className="text-[10px] px-2 py-1 rounded-md bg-slate-950/50 border border-slate-800/60 text-slate-400 hover:text-slate-200 hover:border-slate-600 transition-colors"
            >
              全部展开
            </button>
            <button
              onClick={collapseAllGroups}
              className="text-[10px] px-2 py-1 rounded-md bg-slate-950/50 border border-slate-800/60 text-slate-400 hover:text-slate-200 hover:border-slate-600 transition-colors"
            >
              全部收起
            </button>
          </div>
          <div className="flex items-center gap-1 bg-slate-950/50 rounded-lg p-0.5 border border-slate-800/60">
            {([
              ["overview", "综合"] as const,
              ["yearly", "流年详批"] as const,
            ]).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`text-[10px] px-2 py-1 rounded-md transition-colors ${
                  activeTab === key
                    ? "bg-indigo-950/60 text-indigo-300 border border-indigo-800/40"
                    : "text-slate-500 hover:text-slate-400"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-[11px] text-slate-500 mt-0.5">
          铁板神数 · 邵子神数 · 皇极经世 三系并行
        </p>
      </div>

      {activeTab === "overview" && (
        <div className="flex flex-col gap-4">
          {/* 神数事件应期（P1：铁板 + 邵子 + 皇极） */}
          {(tiebanEventWindows.length > 0 || shaoziEventWindows.length > 0 || huangjiEventWindows.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {tiebanEventWindows.length > 0 && (
                <EventTimeline events={tiebanEventWindows} title="📜 铁板流年应期（年级窗口·全周期渐进加载）" maxItems={36} loadStep={48} minProbability={0.45} />
              )}
              {shaoziEventWindows.length > 0 && (
                <EventTimeline events={shaoziEventWindows} title="🔔 邵子流年批算（年级窗口·全周期渐进加载）" maxItems={36} loadStep={48} minProbability={0.45} />
              )}
              {/* 皇极月窗概率量程 0.27-0.39（base≤0.48×qiFactor×tyFactor），结构性低于 0.45，不设显示门槛（Round 3 P2） */}
              {huangjiEventWindows.length > 0 && (
                <EventTimeline events={huangjiEventWindows} title="☯️ 皇极值月卦应期（月级窗口·全周期渐进加载）" maxItems={36} loadStep={48} />
              )}
              {(tiebanEventWindows.length > 0 || shaoziEventWindows.length > 0 || huangjiEventWindows.length > 0) && (
                <div className={"text-[10px] text-slate-500 leading-relaxed self-center px-2 " + (tiebanEventWindows.length === 0 || shaoziEventWindows.length === 0 ? "lg:col-span-1" : "lg:col-span-2")}>
                  口径：铁板/邵子流年条文为<strong>年级应期</strong>，皇极值月卦为<strong>月级窗口</strong>（6 卦每管两月）（无月级精度，邵子概念上无八字式大运）；概率 = 事件基础权重 × 条文置信度修正 × 匹配方式因子（exact 1.0 / nearest 0.85），属启发式估计。
                  条文出处与推算口径可在事件卡中展开查看；多体系印证见综合面板事件融合视图。
                </div>
              )}
            </div>
          )}
          {/* 三栏并列 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* 铁板神数 */}
        <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
          <CardContent className="flex flex-col gap-2">
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-theme-subtle">
            <div className="p-1.5 rounded bg-amber-950/30 border border-amber-900/30">
              <BookOpen className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-200">铁板神数</h4>
              <p className="text-[11px] text-slate-500">太玄数推六亲刻应</p>
            </div>
          </div>

          {!tiebanResult ? (
            <EmptyColumn title="铁板神数" />
          ) : (
            <>
              <div className="flex items-center justify-between mb-2">
                <ScoreRing score={tiebanResult.score} label="综合评分" />
                <div className="text-[10px] text-slate-500 font-mono leading-relaxed text-right">
                  <div>先天卦：{tiebanResult.xiantianGua}</div>
                  <div>后天卦：{tiebanResult.houtianGua}</div>
                  <div>变爻：{tiebanResult.bianYao}</div>
                  <div className="text-amber-400 mt-0.5">太玄数：{tiebanResult.taixuanTotal}</div>
                </div>
              </div>

              {/* 考刻 · 六亲反推 */}
              {tiebanResult.kaoKe && (
                <div className="rounded border border-slate-900/60 bg-slate-950/40 p-2 mb-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-bold text-amber-400">考刻 · 六亲反推</span>
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded border ${
                        tiebanResult.kaoKe.verified
                          ? "bg-emerald-950/30 text-emerald-400 border-emerald-800/40"
                          : "bg-amber-950/30 text-amber-400 border-amber-800/40"
                      }`}
                    >
                      {tiebanResult.kaoKe.verified ? "已核验" : "待核验"}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 mb-1.5 text-center">
                    <div className="p-1 rounded bg-slate-950/50 border border-slate-900/60">
                      <div className="text-[11px] text-slate-500">刻数</div>
                      <div className="text-[10px] font-bold text-slate-300 font-mono">
                        {tiebanResult.kaoKe.keNumber}
                      </div>
                    </div>
                    <div className="p-1 rounded bg-slate-950/50 border border-slate-900/60 col-span-2">
                      <div className="text-[11px] text-slate-500">定刻方法</div>
                      <div className="text-[10px] font-bold text-amber-400">
                        {tiebanResult.kaoKe.method}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {([
                      ["父", tiebanResult.kaoKe.kinshipMatch.father],
                      ["母", tiebanResult.kaoKe.kinshipMatch.mother],
                      ["配偶", tiebanResult.kaoKe.kinshipMatch.spouse],
                    ] as const).map(([label, matched]) => (
                      <span
                        key={label}
                        className={`text-[11px] px-1.5 py-0.5 rounded border ${
                          matched
                            ? "bg-emerald-950/30 text-emerald-400 border-emerald-800/40"
                            : "bg-slate-900/40 text-slate-500 border-slate-800"
                        }`}
                      >
                        {label}·{matched ? "已匹配" : "未输入或未匹配"}
                      </span>
                    ))}
                  </div>
                  {tiebanResult.kaoKe.method === "六亲反推法" ? (
                    <p className="text-[11px] text-emerald-300 mt-1.5 leading-relaxed">
                      已使用六亲属相反推考刻，结果已核验
                    </p>
                  ) : tiebanResult.kaoKe.method === "太玄数配柱法(回退)" ? (
                    <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                      已填写六亲属相但未匹配到条文，已回退太玄数配柱法定刻；可调整生肖后重新批算
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                      未输入六亲属相，使用查八刻数表/太玄数配柱法定刻；填写六亲属相后重新批算可启用六亲反推
                    </p>
                  )}
                </div>
              )}

              {/* B518：六亲精细化分析接线（engine kinshipAnalysis 此前仅报告导出消费，面板未展示） */}
              {tiebanResult.kinshipAnalysis && (
                <div className="rounded border border-slate-900/60 bg-slate-950/40 p-2 mb-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-bold text-amber-400">六亲精细化分析</span>
                    <span className="text-[11px] text-slate-500 font-mono">综合 {tiebanResult.kinshipAnalysis.overallScore}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {(["father", "mother", "spouse", "children", "sibling"] as const).map((rel) => {
                      const p = tiebanResult.kinshipAnalysis?.[rel];
                      if (!p) return null;
                      const labels = { father: "父", mother: "母", spouse: "配偶", children: "子女", sibling: "兄弟" };
                      const top = p.zodiac?.ranked?.[0];
                      return (
                        <div key={rel} className="p-1.5 rounded bg-slate-950/50 border border-slate-900/60">
                          <div className="text-[11px] text-slate-500">{labels[rel]}</div>
                          {top && (
                            <div className="text-[10px] text-amber-400 font-mono">{top.zodiac}
                              <span className="text-slate-600 ml-1">{(top.confidence * 100).toFixed(0)}%</span>
                            </div>
                          )}
                          {p.affinity && <div className="text-[11px] text-slate-400 leading-snug mt-0.5">{p.affinity}</div>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="text-[10px] text-slate-500 mb-1.5">
                匹配条文 {tiebanResult.clauses?.length || 0} 条 · 按
                <span className="text-amber-400"> 六亲/婚姻/子女/命途/流年 </span>分类
              </div>
              <div className={`flex flex-col gap-1.5 custom-scrollbar pr-1 ${isDeep || freeHeight ? "" : "overflow-y-auto max-h-[55vh] min-h-[240px]"}`}>
                {tiebanGroups.map((g, gi) => (
                  <DomainGroupSection
                    key={`tb-${g.group}`}
                    groupKey={`tb-${g.group}`}
                    title={g.group}
                    count={g.items.length}
                    collapsed={isGroupCollapsed(`tb-${g.group}`, gi)}
                    onToggle={() => toggleGroup(`tb-${g.group}`)}
                    accent="amber"
                  >
                    {g.items.slice(0, MAX_CLAUSES_PER_GROUP).map((c) => (
                      <div key={`tieban-${c.id}`}>
                        <ClauseItem
                          id={c.id}
                          text={c.clause}
                          source={c.source}
                          verification={tiebanVerificationMap.get(c.id) || "traditional"}
                          compact
                          subTag={g.group === "六亲" ? TIEBAN_SUB_LABEL[c.domain] : undefined}
                        />
                      </div>
                    ))}
                    {g.items.length > MAX_CLAUSES_PER_GROUP && (
                      <div className="text-[11px] text-slate-500 text-center py-1">
                        该组共 {g.items.length} 条，仅展示前 {MAX_CLAUSES_PER_GROUP} 条
                      </div>
                    )}
                  </DomainGroupSection>
                ))}
              </div>

              {/* B2580 锚：天四声·字母流年序列出口（TiebanResult.flowTiansisheng B214 交付包数据，引擎产 UI 零消费） */}
              {tiebanResult.flowTiansisheng?.years && tiebanResult.flowTiansisheng.years.length > 0 && (
                <details className="rounded border border-amber-900/25 bg-amber-950/10 p-2">
                  <summary className="cursor-pointer text-[11px] font-bold text-amber-400">
                    天四声·字母流年序列（{tiebanResult.flowTiansisheng.years.length} 年·考刻分数据源）
                  </summary>
                  <div className="mt-1.5 max-h-40 overflow-y-auto space-y-0.5">
                    {tiebanResult.flowTiansisheng.years.map((fy, fi) => (
                      <div key={fi} className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400" title={fy.tiaowen ?? undefined}>
                        <span className="text-slate-500 w-8">{fy.age}岁</span>
                        <span className="w-12">{fy.gz}</span>
                        <span className="text-amber-400/80 w-10">{fy.sheng}</span>
                        <span className="text-sky-400/80 w-8">{fy.zimu ?? '—'}</span>
                        <span className="text-slate-300 w-8">{fy.num ?? '—'}</span>
                        <span className="text-slate-500 truncate flex-1">{fy.tiaowen ?? ''}</span>
                      </div>
                    ))}
                  </div>
                  {tiebanResult.flowTiansisheng.houTianMing != null && (
                    <p className="text-[11px] text-slate-500 mt-1">后天命数：{tiebanResult.flowTiansisheng.houTianMing}{tiebanResult.flowTiansisheng.tianSiSheng ? ` · 天四声：${tiebanResult.flowTiansisheng.tianSiSheng.join('、')}` : ''}</p>
                  )}
                </details>
              )}
            </>
          )}
          </CardContent>
        </Card>

        {/* 邵子神数 */}
        <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
          <CardContent className="flex flex-col gap-2">
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-theme-subtle">
            <div className="p-1.5 rounded bg-sky-950/30 border border-sky-900/30">
              <Calculator className="w-4 h-4 text-sky-400" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-200">邵子神数</h4>
              <p className="text-[11px] text-slate-500">元会运世数理象</p>
            </div>
          </div>

          {!shaoziResult ? (
            <EmptyColumn title="邵子神数" />
          ) : (
            <>
              <div className="flex items-center justify-between mb-2">
                <ScoreRing score={shaoziResult.score} label="综合评分" />
                <div className="text-[10px] text-slate-500 font-mono leading-relaxed text-right">
                  <div>
                    元会运世：
                    <br />
                    {shaoziResult.yuanHuiYunShi.yuan}-{shaoziResult.yuanHuiYunShi.hui}-
                    {shaoziResult.yuanHuiYunShi.yun}-{shaoziResult.yuanHuiYunShi.shi}
                  </div>
                  <div className="text-sky-400 mt-0.5">FactSum：{shaoziResult.factSum}</div>
                  <div>刻分基数：{shaoziResult.minuteBase}</div>
                </div>
              </div>

              <div className="text-[10px] text-slate-500 mb-1.5">
                匹配条文 {shaoziResult.clauses?.length || 0} 条 · 按
                <span className="text-sky-400"> 事业/财运/婚姻/健康/迁移/官非/六亲/子女/大运/流月 </span>分类
              </div>
              <div className={`flex flex-col gap-1.5 custom-scrollbar pr-1 ${isDeep || freeHeight ? "" : "overflow-y-auto max-h-[55vh] min-h-[240px]"}`}>
                {shaoziGroups.map((g, gi) => (
                  <DomainGroupSection
                    key={`sz-${g.group}`}
                    groupKey={`sz-${g.group}`}
                    title={g.group}
                    count={g.items.length}
                    collapsed={isGroupCollapsed(`sz-${g.group}`, gi)}
                    onToggle={() => toggleGroup(`sz-${g.group}`)}
                    accent="sky"
                  >
                    {g.items.slice(0, MAX_CLAUSES_PER_GROUP).map((c) => (
                      <ClauseItem
                        key={`shaozi-${c.id}`}
                        id={c.id}
                        text={c.clause}
                        source={c.source}
                        verification={shaoziVerificationMap.get(c.id) || "traditional"}
                        compact
                      />
                    ))}
                    {g.items.length > MAX_CLAUSES_PER_GROUP && (
                      <div className="text-[11px] text-slate-500 text-center py-1">
                        该组共 {g.items.length} 条，仅展示前 {MAX_CLAUSES_PER_GROUP} 条
                      </div>
                    )}
                  </DomainGroupSection>
                ))}

                {/* B941 显示补建：邵子混天四推（huntianResult，此前零组件消费） */}
                {shaoziResult.huntianResult && (() => {
                  const ht = shaoziResult.huntianResult!;
                  const yaoTxt = (y?: { pos: number; gz: string; wx: string; trigram: string }) =>
                    y ? `${y.pos}爻 ${y.gz}（${y.wx}·${y.trigram}）` : '—';
                  const dedTxt = (d?: { tiaowen?: number | null; gua?: string; note?: string | null; err?: string }) => {
                    if (!d) return '—';
                    if (d.err) return `未成：${d.err}`;
                    const parts: string[] = [];
                    if (d.gua) parts.push(`卦 ${d.gua}`);
                    if (d.tiaowen != null) parts.push(`条文 ${d.tiaowen}`);
                    if (d.note) parts.push(d.note);
                    return parts.length > 0 ? parts.join(' · ') : '（无推演结果）';
                  };
                  return (
                    <div className="rounded border border-sky-900/30 bg-sky-950/20 p-2">
                      <div className="text-[10px] font-bold text-sky-300 mb-1">混天四推（京房宫·妻财/官鬼爻）</div>
                      <div className="text-[11px] text-slate-400 flex flex-col gap-0.5">
                        <span>宫：<span className="text-slate-200">{ht.gong}（{ht.gongWx}）</span></span>
                        <span>妻财爻：<span className="text-slate-300">{yaoTxt(ht.caiYao)}</span></span>
                        <span>官鬼爻：<span className="text-slate-300">{yaoTxt(ht.guiYao)}</span></span>
                        <span>财运推演：<span className="text-amber-300">{dedTxt(ht.cai)}</span></span>
                        <span>职业推演：<span className="text-amber-300">{dedTxt(ht.zhi)}</span></span>
                        {ht.shouMing && (
                          <span>
                            寿元推演：
                            <span className="text-rose-300">
                              {ht.shouMing.err
                                ? `未成：${ht.shouMing.err}`
                                : ht.shouMing.shouYear != null
                                  ? `${ht.shouMing.shouYear} 岁${ht.shouMing.exact ? '（整除·定寿）' : '（非整除·参考）'}`
                                  : `术数合 ${ht.shouMing.sum ?? '—'}${ht.shouMing.tiaowen != null ? ` · 条文 ${ht.shouMing.tiaowen}` : ''}`}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* B516：混天二期收口接线——寿元扫描 + 流年死位（引擎 shoumingScan/liunianScan，此前无前端消费） */}
                {shaoziResult.shoumingScan && (
                  <div className="rounded border border-sky-900/30 bg-sky-950/20 p-2">
                    <div className="text-[10px] font-bold text-sky-300 mb-1">寿元扫描（交付包寿命卡语义）</div>
                    {shaoziResult.shoumingScan.hits.length > 0 ? (
                      <div className="flex flex-col gap-1">
                        {shaoziResult.shoumingScan.hits.slice(0, 3).map((h, i) => (
                          <div key={`sm-${i}`} className="text-[10px] text-slate-300">
                            <span className="text-sky-400 font-mono">{h.shouYear} 岁</span>
                            {h.tiaowen != null && <span className="text-slate-500"> · 条文 {h.tiaowen}</span>}
                            <span className="text-slate-500"> · {h.hexName}{h.line}爻 {h.gz}</span>
                            {h.verse && <div className="text-[11px] text-slate-400 mt-0.5">{h.verse}</div>}
                          </div>
                        ))}
                        {/* B4801：寿元命中超过 3 条必须自曝总数（B516 混天二期） */}
                        {shaoziResult.shoumingScan.hits.length > 3 && (
                          <div className="text-[11px] text-slate-500 italic" data-testid="shouming_scan_more">
                            …共 {shaoziResult.shoumingScan.hits.length} 个寿元命中，已列前 3 个
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-400">{shaoziResult.shoumingScan.note}</div>
                    )}
                  </div>
                )}
                {shaoziResult.liunianScan && (
                  <div className={`rounded border p-2 ${shaoziResult.liunianScan.deathPositions.length > 0 ? "border-rose-900/40 bg-rose-950/20" : "border-slate-800/40 bg-slate-900/20"}`}>
                    <div className="text-[10px] font-bold text-slate-300 mb-1">流年扫描 · 36 死位预警（交付包流年卡语义）</div>
                    {shaoziResult.liunianScan.deathPositions.length > 0 ? (
                      <div className="flex flex-col gap-1">
                        {shaoziResult.liunianScan.deathPositions.slice(0, 6).map((d, i) => (
                          <div key={`lp-${i}`} className="text-[10px] text-rose-300/90">
                            <span className="font-mono">{d.ageStart}-{d.ageEnd} 岁</span>
                            {d.gua && <span className="text-slate-400"> · {d.gua}</span>}
                            {d.tiaowen != null && <span className="text-slate-500"> · 条文 {d.tiaowen}</span>}
                          </div>
                        ))}
                        {shaoziResult.liunianScan.deathPositions.length > 6 && (
                          <div className="text-[11px] text-slate-500 text-center">共 {shaoziResult.liunianScan.deathPositions.length} 段死位，仅示前 6</div>
                        )}
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-400">扫描范围内无 36 死位段</div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
          </CardContent>
        </Card>

        {/* 皇极经世 */}
        <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
          <CardContent className="flex flex-col gap-2">
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-theme-subtle">
            <div className="p-1.5 rounded bg-violet-950/30 border border-violet-900/30">
              <Compass className="w-4 h-4 text-violet-400" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-200">皇极经世</h4>
              <p className="text-[11px] text-slate-500">值年卦气与爻变修正</p>
            </div>
          </div>

          {!huangjiResult ? (
            <EmptyColumn title="皇极经世" />
          ) : (
            <>
              <div className="flex items-center justify-between mb-2">
                <ScoreRing score={huangjiResult.score} label="综合评分" />
                <div className="text-[10px] text-slate-500 font-mono leading-relaxed text-right">
                  <div>本命卦：{huangjiResult.natalGua}</div>
                  <div>值年卦：{huangjiResult.annualGua}</div>
                  <div>方位：{huangjiResult.direction}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 mb-2">
                <div className="p-1.5 rounded bg-slate-950/40 border border-slate-900/60 text-center">
                  <div className="text-[11px] text-slate-500">卦气基础分</div>
                  <div className="text-sm font-bold text-slate-200 font-mono">{huangjiResult.guaEnergy}</div>
                </div>
                <div className="p-1.5 rounded bg-slate-950/40 border border-slate-900/60 text-center">
                  <div className="text-[11px] text-slate-500">爻变修正</div>
                  <div className="text-sm font-bold text-slate-200 font-mono">
                    {huangjiResult.bianYaoEffect > 0 ? "+" : ""}{huangjiResult.bianYaoEffect}
                  </div>
                </div>
              </div>

              {/* B941 显示补建：皇极已算未显的 5 项（用户指令③） */}
              {huangjiResult.natalGuaCiAndDaxiang && (
                <div className="rounded border border-violet-900/30 bg-violet-950/15 p-2">
                  <div className="text-[10px] font-bold text-violet-300 mb-1">本命卦卦辞·大象传</div>
                  <p className="text-[10px] text-slate-300 leading-relaxed">{huangjiResult.natalGuaCiAndDaxiang.guaCi}</p>
                  <p className="text-[10px] text-slate-400 leading-relaxed mt-0.5">{huangjiResult.natalGuaCiAndDaxiang.daxiang}</p>
                  {huangjiResult.natalGuaCiAndDaxiang.guaCiReading && (
                    <p className="text-[11px] text-slate-500 leading-relaxed mt-1">卦辞解：{huangjiResult.natalGuaCiAndDaxiang.guaCiReading}</p>
                  )}
                  {huangjiResult.natalGuaCiAndDaxiang.daxiangReading && (
                    <p className="text-[11px] text-slate-500 leading-relaxed">大象解：{huangjiResult.natalGuaCiAndDaxiang.daxiangReading}</p>
                  )}
                  {huangjiResult.natalGuaCiAndDaxiang.source && (
                    <p className="text-[11px] text-slate-600 mt-0.5">出处：{huangjiResult.natalGuaCiAndDaxiang.source}</p>
                  )}
                </div>
              )}
              {huangjiResult.personalizedReading && (
                <div className="rounded border border-violet-900/30 bg-violet-950/15 p-2">
                  <div className="text-[10px] font-bold text-violet-300 mb-1">个人化解读</div>
                  <p className="text-[10px] text-slate-300 leading-relaxed whitespace-pre-wrap">{huangjiResult.personalizedReading}</p>
                </div>
              )}
              {(huangjiResult.cosmicFitScore !== undefined || huangjiResult.baziGuaScore !== undefined) && (
                <div className="rounded border border-violet-900/30 bg-violet-950/15 p-2">
                  <div className="text-[10px] font-bold text-violet-300 mb-1">评分分解</div>
                  <div className="flex gap-4 text-[10px] text-slate-300">
                    {huangjiResult.cosmicFitScore !== undefined && (
                      <span>元会运世契合度 <span className="font-mono font-bold">{huangjiResult.cosmicFitScore}</span><span className="text-slate-500">/20</span></span>
                    )}
                    {huangjiResult.baziGuaScore !== undefined && (
                      <span>四柱干支×值年卦 <span className="font-mono font-bold">{huangjiResult.baziGuaScore}</span><span className="text-slate-500">/20</span></span>
                    )}
                  </div>
                </div>
              )}
              {huangjiResult.sixMonthlyCalendar && (
                <div className="rounded border border-violet-900/30 bg-violet-950/15 p-2">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold text-violet-300">正统六值月卦（每卦管两月，冬至起）</span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {huangjiResult.sixMonthlyCalendar.year}年 · {huangjiResult.sixMonthlyCalendar.yearHexagram}
                      ｜均分 {huangjiResult.sixMonthlyCalendar.averageScore}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {(huangjiResult.sixMonthlyCalendar.months || []).map((m, i) => (
                      <div key={`sm${i}`} className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">
                          {m.monthPair}　<span className="text-slate-600">{m.startSolarTerm}→{m.endSolarTerm}</span>
                        </span>
                        <span className="text-slate-300 font-mono">
                          {m.hexagram}（{m.hexagramNumber}）变{m.changingYao}爻
                          <span className={`ml-1 font-bold ${m.score >= 70 ? 'text-emerald-400' : m.score >= 50 ? 'text-amber-400' : 'text-rose-400'}`}>{m.score}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                  {(huangjiResult.sixMonthlyCalendar.months || []).some((m) => m.interpretation) && (
                    <div className="mt-1 flex flex-col gap-0.5">
                      {(huangjiResult.sixMonthlyCalendar.months || []).filter((m) => m.interpretation).map((m, i) => (
                        <span key={`smi${i}`} className="text-[11px] text-slate-500 leading-relaxed">{m.monthPair}：{m.interpretation}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {huangjiResult.yearDerivation && (
                <div className="rounded border border-slate-800/60 bg-slate-950/40 p-2">
                  <div className="text-[10px] font-bold text-slate-400 mb-1">
                    原法值年卦推导链
                    <span className="ml-1 text-[11px] px-1 rounded bg-slate-800/60 text-slate-500">已弃用·仅参考</span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    会卦 {huangjiResult.yearDerivation.huiGua} → 运卦 {huangjiResult.yearDerivation.yunGua}
                    → 世卦 {huangjiResult.yearDerivation.shiGua} → 值年卦 {huangjiResult.yearDerivation.nianGua}
                    （变{huangjiResult.yearDerivation.changingYao}爻 · {huangjiResult.yearDerivation.method === 'original' ? '原法' : '简化法'}）
                  </div>
                </div>
              )}

              <DomainGroupSection
                groupKey="hj-yearly"
                title="逐年卦气"
                count={huangjiResult.yearlyScores?.length || 0}
                collapsed={isGroupCollapsed("hj-yearly", 0)}
                onToggle={() => toggleGroup("hj-yearly")}
                accent="violet"
              >
                <div className={`flex flex-col gap-1 custom-scrollbar pr-1 ${isDeep || freeHeight ? "" : "overflow-y-auto max-h-[300px]"}`}>
                  {(huangjiResult.yearlyScores || []).slice(0, 120).map((ys) => (
                    <div key={ys.year} className="flex items-center justify-between p-1.5 rounded bg-slate-950/40 border border-slate-900/60">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-slate-300 font-mono">{ys.year}年</span>
                        <span className="text-[10px] text-slate-500">{ys.gua}</span>
                      </div>
                      <span className={`text-[10px] font-bold font-mono ${ys.finalScore >= 70 ? "text-emerald-400" : ys.finalScore >= 50 ? "text-amber-400" : "text-rose-400"}`}>
                        {ys.finalScore}
                      </span>
                    </div>
                  ))}
                  {/* B4824：只列前 120 年 —— 必须明说还有更多 */}
                  {(huangjiResult.yearlyScores || []).length > 120 && (
                    <div className="text-[11px] text-slate-500 italic" data-testid="num_yearly_more">
                      共 {(huangjiResult.yearlyScores || []).length} 年，列前 120 年
                    </div>
                  )}
                </div>

                {huangjiTurningYears.length > 0 && (
                  <div className="pt-2 border-t border-theme-subtle">
                    <div className="text-[10px] text-slate-500 mb-1">关键转折年份</div>
                    <div className="flex flex-wrap gap-1">
                      {huangjiTurningYears.map((t) => (
                        <span key={t.year} className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-violet-950/30 text-violet-300 border border-violet-900/30">
                          {t.year}({t.age}岁) {t.score}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </DomainGroupSection>
              {/* 皇极天书个性化条文（需求7：折叠组） */}
              {huangjiResult.matchedClauses && huangjiResult.matchedClauses.length > 0 && (
                <div className="mt-2 pt-2 border-t border-theme-subtle">
                  <DomainGroupSection
                    groupKey="hj-clauses"
                    title="天书条文"
                    count={huangjiResult.matchedClauses.length}
                    collapsed={isGroupCollapsed("hj-clauses", 1)}
                    onToggle={() => toggleGroup("hj-clauses")}
                    accent="violet"
                  >
                    <div className={`flex flex-col gap-1.5 custom-scrollbar pr-1 ${isDeep || freeHeight ? "" : "overflow-y-auto max-h-[220px]"}`}>
                      {huangjiResult.matchedClauses.map((mc) => (
                        <div key={`hj-clause-${mc.clauseId}`} className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 hover:border-violet-800/40 transition-colors">
                          <div className="flex items-start justify-between gap-2 mb-0.5">
                            <span className="text-[10px] font-mono text-violet-400">#{mc.clauseId}</span>
                            <span className="text-[11px] font-bold px-1.5 py-0.5 rounded border shrink-0 text-violet-300 bg-violet-950/30 border-violet-900/30">
                              {mc.guaSource}
                            </span>
                          </div>
                          <p className="text-slate-300 leading-relaxed font-sans text-[10px]">
                            {mc.clauseText}
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            置信度 {(mc.confidence * 100).toFixed(0)}%
                          </p>
                          {mc.contextReading && (
                            <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed border-l-2 border-violet-900/30 pl-1.5">
                              {mc.contextReading}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </DomainGroupSection>
                </div>
              )}
              {/* 皇极古籍条文证据链（A3-1 接线：观物内/外篇 + 系述条文） */}
              {huangjiClassic && huangjiClassic.evidences.length > 0 && (
                <div className="mt-2 pt-2 border-t border-theme-subtle">
                  <ClassicEvidenceSection
                    evidences={huangjiClassic.evidences}
                    title="皇极经世古籍条文"
                    netAdjustment={huangjiClassic.netAdjustment}
                  />
                </div>
              )}

              {/* B520：皇极古籍/结构化字段接线（guaCiAndDaxiang/guaBian/cosmicCycle 此前前端零消费） */}
              {huangjiResult.guaCiAndDaxiang && (
                <div className="mt-2 pt-2 border-t border-theme-subtle">
                  <div className="rounded border border-violet-900/30 bg-violet-950/15 p-2">
                    <div className="text-[10px] font-bold text-violet-300 mb-1">本命卦辞 · 大象传（《周易》通行本）</div>
                    <p className="text-[10px] text-slate-300 leading-relaxed italic">卦辞：{huangjiResult.guaCiAndDaxiang.guaCi}</p>
                    <p className="text-[10px] text-slate-400 leading-relaxed mt-1">象曰：{huangjiResult.guaCiAndDaxiang.daxiang}</p>
                    {huangjiResult.guaCiAndDaxiang.guaCiReading && (
                      <p className="text-[11px] text-slate-500 leading-relaxed mt-1">命理：{huangjiResult.guaCiAndDaxiang.guaCiReading}</p>
                    )}
                    {huangjiResult.guaCiAndDaxiang.source && (
                      <p className="text-[11px] text-slate-600 mt-1">来源：{huangjiResult.guaCiAndDaxiang.source}</p>
                    )}
                  </div>
                </div>
              )}
              {huangjiResult.guaBian && huangjiResult.guaBian.singleChanges?.length > 0 && (
                <div className="mt-2 pt-2 border-t border-theme-subtle">
                  <div className="rounded border border-slate-900/60 bg-slate-950/40 p-2">
                    <div className="text-[10px] font-bold text-slate-300 mb-1">本命卦卦变（{huangjiResult.guaBian.originalHexagram} · 一爻变之卦）</div>
                    <div className="flex flex-col gap-0.5">
                      {huangjiResult.guaBian.singleChanges.slice(0, 3).map((sc) => (
                        <div key={`gb-${sc.yao}`} className="text-[11px] text-slate-400 leading-snug">
                          <span className="text-violet-400 font-mono">{sc.yao}爻变</span>
                          <span className="text-slate-300"> → {sc.resultHexagram}</span>
                          {sc.interpretation && <span className="text-slate-600"> · {sc.interpretation}</span>}
                        </div>
                      ))}
                      {/* B4801：一爻变之卦超过 3 个必须自曝总数 */}
                      {huangjiResult.guaBian.singleChanges.length > 3 && (
                        <div className="text-[11px] text-slate-500 italic" data-testid="guabian_changes_more">
                          …共 {huangjiResult.guaBian.singleChanges.length} 个变卦，已列前 3 个
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {huangjiResult.cosmicCycle && (
                <div className="mt-2 pt-2 border-t border-theme-subtle">
                  <div className="text-[10px] text-slate-500 font-mono">
                    元会运世：第{huangjiResult.cosmicCycle.yuan}元 · 第{huangjiResult.cosmicCycle.hui}会 · 第{huangjiResult.cosmicCycle.yunInHui}运 · 第{huangjiResult.cosmicCycle.shiInYun}世（世内第{huangjiResult.cosmicCycle.yearInShi}年）
                  </div>
                </div>
              )}
              {/* B524：皇极天运交互层接线（worldFortune/personalWorld 此前前端零消费） */}
              {huangjiResult.worldFortune && (
                <div className="mt-2 pt-2 border-t border-theme-subtle">
                  <div className="rounded border border-violet-900/30 bg-violet-950/15 p-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold text-violet-300">皇极天运（元会运世层级卦运）</span>
                      <span className="text-[11px] text-slate-500 font-mono">天运分 {huangjiResult.worldFortune.worldFortune}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono mb-1">
                      会卦 {huangjiResult.worldFortune.hexagrams?.huiGuaName}（正卦 {huangjiResult.worldFortune.hexagrams?.huiZhengGuaName}） · 运卦 {huangjiResult.worldFortune.hexagrams?.yunGuaName} · 世卦 {huangjiResult.worldFortune.hexagrams?.shiGuaName}
                    </div>
                    <div className="flex gap-2 text-[11px] text-slate-500 font-mono mb-1">
                      <span>会运 {huangjiResult.worldFortune.huiFortune}</span>
                      <span>运运 {huangjiResult.worldFortune.yunFortune}</span>
                      <span>世运 {huangjiResult.worldFortune.shiFortune}</span>
                    </div>
                    {huangjiResult.worldFortune.description && (
                      <p className="text-[11px] text-slate-400 leading-relaxed">{huangjiResult.worldFortune.description}</p>
                    )}
                  </div>
                </div>
              )}
              {huangjiResult.personalWorld && (
                <div className="mt-2 pt-2 border-t border-theme-subtle">
                  <div className="rounded border border-slate-900/60 bg-slate-950/40 p-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold text-slate-300">命卦×天运交互</span>
                      <span className="text-[11px] text-slate-500 font-mono">交互分 {huangjiResult.personalWorld.interactionScore} · 叠加分 {huangjiResult.personalWorld.combinedFortune}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono mb-0.5">
                      命卦 {huangjiResult.personalWorld.personalGua} × 世卦 {huangjiResult.personalWorld.worldGua} · {huangjiResult.personalWorld.elementRelation} · 协同 {huangjiResult.personalWorld.synergyLevel}/10
                    </div>
                    {huangjiResult.personalWorld.description && (
                      <p className="text-[11px] text-slate-400 leading-relaxed">{huangjiResult.personalWorld.description}</p>
                    )}
                  </div>
                </div>
              )}
              {/* B529：本命卦/值年卦阴阳消长（卦气说：孟喜十二消息卦义，皇极经世以元会运世配卦气）——此前前端零消费 */}
              {(huangjiResult.natalYinyang || huangjiResult.annualYinyang) && (
                <div className="mt-2 pt-2 border-t border-theme-subtle">
                  <div className="rounded border border-cyan-900/40 bg-cyan-950/15 p-2">
                    <span className="text-[10px] font-bold text-cyan-300">阴阳消长（卦气）</span>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      {[['本命卦', huangjiResult.natalYinyang], ['值年卦', huangjiResult.annualYinyang]].map(([tag, yy]) =>
                        yy ? (
                          <div key={tag as string} className="rounded bg-theme-inset p-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] text-slate-400 font-mono">{(tag as string)}·{(yy as any).hexagram}</span>
                              <span className="text-[11px] text-slate-500 font-mono">阳{(yy as any).yangPower} 阴{(yy as any).yinPower}</span>
                            </div>
                            <div className="flex h-1 rounded overflow-hidden mt-0.5">
                              <div className="bg-orange-500" style={{ width: `${(yy as any).yangPower}%` }} />
                              <div className="bg-indigo-500" style={{ width: `${(yy as any).yinPower}%` }} />
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {(yy as any).balance} · {(yy as any).season} · {(yy as any).phase}
                            </div>
                          </div>
                        ) : null,
                      )}
                    </div>
                    {(huangjiResult.natalYinyang?.description || huangjiResult.annualYinyang?.description) && (
                      <p className="text-[11px] text-slate-400 leading-relaxed mt-1">
                        {[
                          huangjiResult.natalYinyang?.description,
                          huangjiResult.annualYinyang?.description,
                        ].filter(Boolean).join('；')}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
          </CardContent>
        </Card>
      </div>

      {/* 可视化切换按钮 */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10px] text-slate-500">可视化：</span>
        {([
          ["hexagram", "卦象图", "violet"],
          ["numerology", "条文卡", "amber"],
        ] as const).map(([key, label, color]) => (
          <button
            key={key}
            onClick={() => setShowViz(showViz === key ? "none" : key)}
            className={`text-[10px] px-2.5 py-1 rounded-full border transition-colors ${
              showViz === key
                ? `bg-${color}-950/50 border-${color}-700/60 text-${color}-300`
                : "bg-slate-950/40 border-slate-800/60 text-slate-500 hover:text-slate-400"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 卦象可视化 */}
      {showViz === "hexagram" && huangjiResult && (
        <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
          <CardContent>
            <HexagramVisualization huangjiResult={huangjiResult} />
          </CardContent>
        </Card>
      )}

      {/* 条文匹配可视化 */}
      {showViz === "numerology" && (
        <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
          <CardContent>
            <NumerologyVisualization tiebanResult={tiebanResult} shaoziResult={shaoziResult} />
          </CardContent>
        </Card>
      )}

      {/* 三系统交叉对比表 */}
      <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-2">
        <h4 className="text-xs font-bold text-slate-300 mb-2">三系统交叉对比</h4>
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-[11px] font-mono">
            <thead>
              <tr className="text-slate-500 border-b border-theme-subtle">
                <th className="text-left py-1.5 px-2 font-sans">系统</th>
                <th className="text-center py-1.5 px-2 font-sans">综合分</th>
                <th className="text-left py-1.5 px-2 font-sans">核心参数</th>
                <th className="text-center py-1.5 px-2 font-sans">条文数</th>
                <th className="text-center py-1.5 px-2 font-sans">验证状态</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-theme-subtle">
                <td className="py-1.5 px-2 text-amber-300 font-bold">铁板</td>
                <td className="py-1.5 px-2 text-center text-slate-300">{tiebanResult?.score ?? "—"}</td>
                <td className="py-1.5 px-2 text-slate-500">太玄 {tiebanResult?.taixuanTotal ?? "—"}</td>
                <td className="py-1.5 px-2 text-center text-slate-400">{tiebanResult?.clauses?.length ?? 0}</td>
                <td className="py-1.5 px-2 text-center text-emerald-400">校勘</td>
              </tr>
              <tr className="border-b border-theme-subtle">
                <td className="py-1.5 px-2 text-sky-300 font-bold">邵子</td>
                <td className="py-1.5 px-2 text-center text-slate-300">{shaoziResult?.score ?? "—"}</td>
                <td className="py-1.5 px-2 text-slate-500">FactSum {shaoziResult?.factSum ?? "—"}</td>
                <td className="py-1.5 px-2 text-center text-slate-400">{shaoziResult?.clauses?.length ?? 0}</td>
                <td className="py-1.5 px-2 text-center text-emerald-400">校勘</td>
              </tr>
              <tr className="border-b border-theme-subtle">
                <td className="py-1.5 px-2 text-violet-300 font-bold">皇极</td>
                <td className="py-1.5 px-2 text-center text-slate-300">{huangjiResult?.score ?? "—"}</td>
                <td className="py-1.5 px-2 text-slate-500">卦气 {huangjiResult?.guaEnergy ?? "—"}</td>
                <td className="py-1.5 px-2 text-center text-slate-400">{huangjiResult?.matchedClauses?.length ?? 0}</td>
                <td className="py-1.5 px-2 text-center text-amber-400">传统</td>
              </tr>
            </tbody>
          </table>
        </div>
        </CardContent>
      </Card>

      {/* 深度模式：计算过程 */}
      {isDeep && (
        <>
        <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
          <CardContent className="flex flex-col gap-2">
          <h4 className="text-xs font-bold text-slate-300 mb-2">计算过程明细</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[10px] font-mono text-slate-400">
            <div className="flex flex-col gap-1">
              <span className="text-amber-400 font-sans text-[11px] font-bold mb-1">铁板神数</span>
              <span>太玄总数：{tiebanResult?.taixuanTotal ?? "—"}</span>
              <span>先天卦：{tiebanResult?.xiantianGua ?? "—"}</span>
              <span>后天卦：{tiebanResult?.houtianGua ?? "—"}</span>
              <span>变爻位：{tiebanResult?.bianYao ?? "—"}</span>
              {tiebanResult && (
                <div className="flex gap-2 items-end mt-1">
                  <HexagramSVG name={tiebanResult.xiantianGua} size={56} accent="#d97706" />
                  <HexagramSVG name={tiebanResult.houtianGua} size={56} accent="#94a3b8" labelColor="#94a3b8" />
                  <span className="text-[11px] text-slate-500 pb-1">先天 / 后天（变爻 {tiebanResult.bianYao}）</span>
                </div>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sky-400 font-sans text-[11px] font-bold mb-1">邵子神数</span>
              <span>FactSum：{shaoziResult?.factSum ?? "—"}</span>
              <span>刻分基数：{shaoziResult?.minuteBase ?? "—"}</span>
              <span>邵子Base：{shaoziResult?.shaoziBase ?? "—"}</span>
              <span>
                元会运世：
                {shaoziResult
                  ? `${shaoziResult.yuanHuiYunShi.yuan}-${shaoziResult.yuanHuiYunShi.hui}-${shaoziResult.yuanHuiYunShi.yun}-${shaoziResult.yuanHuiYunShi.shi}`
                  : "—"}
              </span>
              {shaoziResult && (
                <div className="flex gap-2 items-end mt-1">
                  <HexagramSVG
                    upper={shaoziResult.xiantianMingGua?.upper}
                    lower={shaoziResult.xiantianMingGua?.lower}
                    size={56} accent="#6366f1"
                  />
                  <HexagramSVG
                    upper={shaoziResult.houtianMingGua?.upper}
                    lower={shaoziResult.houtianMingGua?.lower}
                    dongYao={shaoziResult.houtianMingGua?.dongYao}
                    size={56} accent="#818cf8" labelColor="#94a3b8"
                  />
                  <span className="text-[11px] text-slate-500 pb-1">先天命卦 / 后天命卦
                    {shaoziResult.houtianMingGua?.dongYao ? `（动爻${shaoziResult.houtianMingGua.dongYao}）` : ''}
                  </span>
                </div>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-violet-400 font-sans text-[11px] font-bold mb-1">皇极经世</span>
              <span>本命卦：{huangjiResult?.natalGua ?? "—"}</span>
              <span>值年卦：{huangjiResult?.annualGua ?? "—"}</span>
              <span>卦序：{huangjiResult?.guaSequence ?? "—"}</span>
              <span>上/下卦：{huangjiResult?.upperTrigram ?? "—"}/{huangjiResult?.lowerTrigram ?? "—"}</span>
              <span>变爻：{huangjiResult?.bianYao ?? "—"}</span>
              {huangjiResult && (
                <div className="flex gap-2 items-end mt-1">
                  <HexagramSVG
                    upper={huangjiResult.upperTrigram}
                    lower={huangjiResult.lowerTrigram}
                    size={56} accent="#8b5cf6"
                  />
                  <HexagramSVG
                    name={huangjiResult.annualGua}
                    dongYao={huangjiResult.bianYao}
                    size={56} accent="#a78bfa" labelColor="#94a3b8"
                  />
                  <span className="text-[11px] text-slate-500 pb-1">本命卦 / 值年卦（动爻 {huangjiResult.bianYao ?? "—"}）</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 神数体系可视化：每种体系一条数理推导链（展示层，字段拼接自引擎结果） */}
      <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-3">
          <h4 className="text-xs font-bold text-slate-300 mb-1">神数数理推导链</h4>
          <ShenshuChains
            tiebanResult={tiebanResult}
            shaoziResult={shaoziResult}
            huangjiResult={huangjiResult}
          />
        </CardContent>
      </Card>
        </>
      )}
      </div>
      )}

      {activeTab === "yearly" && (
        <YearlyDetailedPanel
          unifiedYearly={unifiedYearly}
          expandedYear={expandedYear}
          setExpandedYear={setExpandedYear}
        />
      )}
    </div>
  );
}



// ═══════════════════════════════════════════
// 神数体系可视化：每种体系一条数理推导链（展示层）
// 数据全部来自引擎已有结果字段，缺失字段显示「—」，不参与任何计算。
// ═══════════════════════════════════════════

function ShenshuChains({
  tiebanResult, shaoziResult, huangjiResult,
}: {
  tiebanResult?: TiebanResult;
  shaoziResult?: ShaoziResult;
  huangjiResult?: HuangjiResult;
}) {
  const hasAny = !!(tiebanResult || shaoziResult || huangjiResult);
  if (!hasAny) {
    return (
      <p className="text-[11px] text-slate-500 italic">暂无神数排盘数据，先完成分析后此处展示各体系数理推导链。</p>
    );
  }

  // 铁板：考刻 → 先天命数 → 先天卦 → 后天卦 → 条文命中
  const tiebanSteps: StepChainNode[] = tiebanResult
    ? [
        {
          label: "考刻",
          value: tiebanResult.kaoKe ? `刻${tiebanResult.kaoKe.keNumber}` : undefined,
          sub: tiebanResult.kaoKe?.method,
        },
        {
          label: "先天命数",
          value: tiebanResult.taixuanTotal,
          sub: "太玄总数",
        },
        {
          label: "先天卦",
          value: tiebanResult.xiantianGua || undefined,
          hex: { name: tiebanResult.xiantianGua, size: 40, accent: "#d97706" },
        },
        {
          label: "后天卦",
          value: tiebanResult.houtianGua || undefined,
          hex: { name: tiebanResult.houtianGua, size: 40, accent: "#94a3b8", dongYao: tiebanResult.bianYao },
          sub: tiebanResult.bianYao ? `动爻 ${tiebanResult.bianYao}` : undefined,
        },
        {
          label: "条文命中",
          value: `${tiebanResult.clauses?.length ?? 0} 条`,
          sub: tiebanResult.clauses?.[0] ? `#${tiebanResult.clauses[0].id}` : undefined,
          highlight: true,
        },
      ]
    : [];

  // 邵子：河洛起卦（天数/地数）→ 先天命卦 → 后天命卦 → 元会运世 → 条文命中
  const shaoziSteps: StepChainNode[] = shaoziResult
    ? [
        {
          label: "河洛起卦",
          value: shaoziResult.tianshuDishu ? `天${shaoziResult.tianshuDishu.tianshu}·地${shaoziResult.tianshuDishu.dishu}` : undefined,
          sub: shaoziResult.tianshuDishu ? `和 ${shaoziResult.tianshuDishu.total}` : undefined,
        },
        {
          label: "先天命卦",
          hex: {
            upper: shaoziResult.xiantianMingGua?.upper,
            lower: shaoziResult.xiantianMingGua?.lower,
            size: 40, accent: "#6366f1",
          },
          value: shaoziResult.xiantianMingGua ? `${shaoziResult.xiantianMingGua.upper}${shaoziResult.xiantianMingGua.lower}` : undefined,
        },
        {
          label: "后天命卦",
          hex: {
            upper: shaoziResult.houtianMingGua?.upper,
            lower: shaoziResult.houtianMingGua?.lower,
            dongYao: shaoziResult.houtianMingGua?.dongYao,
            size: 40, accent: "#818cf8",
          },
          value: shaoziResult.houtianMingGua ? `${shaoziResult.houtianMingGua.upper}${shaoziResult.houtianMingGua.lower}` : undefined,
          sub: shaoziResult.houtianMingGua?.dongYao ? `动爻 ${shaoziResult.houtianMingGua.dongYao}` : undefined,
        },
        {
          label: "元会运世",
          value: shaoziResult.yuanHuiYunShi ? `${shaoziResult.yuanHuiYunShi.yuan}-${shaoziResult.yuanHuiYunShi.hui}-${shaoziResult.yuanHuiYunShi.yun}-${shaoziResult.yuanHuiYunShi.shi}` : undefined,
        },
        {
          label: "条文命中",
          value: `${shaoziResult.clauses?.length ?? 0} 条`,
          sub: shaoziResult.clauses?.[0] ? `#${shaoziResult.clauses[0].id}` : undefined,
          highlight: true,
        },
      ]
    : [];

  // 皇极：本命卦 → 卦序 → 值年卦 → 天书条文
  const huangjiSteps: StepChainNode[] = huangjiResult
    ? [
        {
          label: "本命卦",
          value: huangjiResult.natalGua || undefined,
          hex: {
            upper: huangjiResult.upperTrigram,
            lower: huangjiResult.lowerTrigram,
            name: huangjiResult.natalGua,
            size: 40, accent: "#8b5cf6",
          },
        },
        {
          label: "卦序",
          value: huangjiResult.guaSequence,
          sub: huangjiResult.bianYao ? `变爻 ${huangjiResult.bianYao}` : undefined,
        },
        {
          label: "值年卦",
          value: huangjiResult.annualGua || undefined,
          hex: { name: huangjiResult.annualGua, dongYao: huangjiResult.bianYao, size: 40, accent: "#a78bfa" },
        },
        {
          label: "天书条文",
          value: `${huangjiResult.matchedClauses?.length ?? 0} 条`,
          sub: huangjiResult.matchedClauses?.[0] ? `#${huangjiResult.matchedClauses[0].clauseId}` : undefined,
          highlight: true,
        },
      ]
    : [];

  return (
    <div className="flex flex-col gap-3">
      {tiebanResult && <StepChain title="铁板神数 · 考刻安星命数链" steps={tiebanSteps} accent="#d97706" />}
      {shaoziResult && <StepChain title="邵子神数 · 河洛起卦命卦链" steps={shaoziSteps} accent="#6366f1" />}
      {huangjiResult && <StepChain title="皇极经世 · 本命值年卦气链" steps={huangjiSteps} accent="#8b5cf6" />}
      {!tiebanResult && !shaoziResult && !huangjiResult && (
        <p className="text-[11px] text-slate-500 italic">暂无神数排盘数据。</p>
      )}
    </div>
  );
}
