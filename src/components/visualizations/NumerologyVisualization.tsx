/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 铁板邵子条文匹配可视化组件
 * - 计算过程步骤卡片（太玄数→先天卦→后天卦→条文ID→匹配）
 * - 条文卡片（ID+卦象+原文+来源+验证状态）
 * - 条文按领域分组
 * - 铁板vs邵子交叉对比面板
 */

import React, { useState, useMemo } from "react";
import type { TiebanResult, ShaoziResult } from "../../engine/types.ts";
import { getAllTiebanClauses } from "../../engine/tieban/tieban_clause_index.ts";
import { getAllShaoziClauses } from "../../engine/shaozi/shaozi_clause_index.ts";
import { formatSourceVerification, type ClauseSourceVerification } from "../../utils/display_labels.ts";   // B5588：来源码不上屏、合成/改写要明示

// ── 类型 ──────────────────────────────────────────────────────

/** B5588：用引擎的**完整**码集（铁板 5 ∪ 邵子 6），不再用局部 4 成员 + `as` 强转。 */
type VerificationState = ClauseSourceVerification;

interface NumerologyVisualizationProps {
  tiebanResult?: TiebanResult;
  shaoziResult?: ShaoziResult;
}

type DomainGroup = "六亲" | "命运" | "流年" | "其他";

// ── 常量 ──────────────────────────────────────────────────────

const VERIFICATION_STYLES: Record<VerificationState, { bg: string; border: string; text: string }> = {
  verified: { bg: "bg-emerald-950/30", border: "border-emerald-800/40", text: "text-emerald-400" },
  traditional: { bg: "bg-sky-950/30", border: "border-sky-800/40", text: "text-sky-400" },
  unverified: { bg: "bg-orange-950/30", border: "border-orange-800/40", text: "text-orange-400" },
  // B5588：合成/改写/外推必须与"传统体系"在**颜色和文案上都分开**（红线 5：模拟必须明示）
  synthetic: { bg: "bg-rose-950/30", border: "border-rose-800/40", text: "text-rose-400" },
  paraphrased: { bg: "bg-amber-950/30", border: "border-amber-800/40", text: "text-amber-400" },
  systematic_extrapolation: { bg: "bg-violet-950/30", border: "border-violet-800/40", text: "text-violet-400" },
};

const DOMAIN_LABELS: Record<string, string> = {
  father: "父", mother: "母", spouse: "配偶", children: "子女", sibling: "兄弟",
  destiny: "命运", annual: "流年", special: "特殊",
};

function classifyDomain(domain: string): DomainGroup {
  if (["father", "mother", "spouse", "children", "sibling"].includes(domain)) return "六亲";
  if (domain === "destiny") return "命运";
  if (domain === "annual") return "流年";
  return "其他";
}

// ── 子组件：计算步骤卡片 ──────────────────────────────────────

function StepCard({
  step,
  label,
  value,
  active,
  color,
}: {
  step: number;
  label: string;
  value: string;
  active: boolean;
  color: string;
}) {
  return (
    <div
      className={`flex flex-col items-center gap-0.5 p-2 rounded-lg border transition-all ${
        active
          ? "bg-slate-950/60 border-slate-700/60"
          : "bg-slate-950/30 border-slate-900/40 opacity-50"
      }`}
    >
      <div className="text-[11px] text-slate-600">Step {step}</div>
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`text-xs font-mono font-bold ${active ? color : "text-slate-600"}`}>
        {value}
      </div>
    </div>
  );
}

// ── 子组件：步骤箭头 ──────────────────────────────────────────

function StepArrow() {
  return (
    <div className="flex items-center justify-center text-slate-700 text-lg">→</div>
  );
}

// ── 子组件：条文卡片 ──────────────────────────────────────────

function ClauseCard({
  id,
  text,
  source,
  verification,
  hexagram,
  domain,
}: {
  id: number;
  text: string;
  source: string;
  verification: VerificationState;
  hexagram?: string;
  domain?: string;
}) {
  const style = VERIFICATION_STYLES[verification] || VERIFICATION_STYLES["traditional"];
  return (
    <div className={`p-3 rounded-lg border ${style.bg} ${style.border} transition-all hover:scale-[1.01]`}>
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono text-slate-500">#{id}</span>
          {hexagram && (
            <span className="text-[11px] px-1 py-0.5 rounded bg-violet-950/30 border border-violet-900/30 text-violet-400">
              {hexagram}
            </span>
          )}
          {domain && (
            <span className="text-[11px] px-1 py-0.5 rounded bg-slate-900/40 border border-slate-800/40 text-slate-500">
              {DOMAIN_LABELS[domain] || domain}
            </span>
          )}
        </div>
        <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${style.bg} ${style.border} ${style.text}`}>
          {formatSourceVerification(verification)}
        </span>
      </div>
      <p className="text-slate-300 leading-relaxed text-[11px] font-sans">{text}</p>
      <p className="text-[11px] text-slate-600 font-mono truncate mt-1.5">来源：{source}</p>
    </div>
  );
}

// ── 子组件：交叉对比面板 ──────────────────────────────────────

function CrossComparePanel({
  tiebanResult,
  shaoziResult,
}: {
  tiebanResult: TiebanResult;
  shaoziResult: ShaoziResult;
}) {
  // 按领域分组条文
  const tbByDomain = useMemo(() => {
    const map = new Map<string, typeof tiebanResult.clauses>();
    for (const c of tiebanResult.clauses) {
      const group = classifyDomain(c.domain);
      if (!map.has(group)) map.set(group, []);
      map.get(group)!.push(c);
    }
    return map;
  }, [tiebanResult.clauses]);

  const szByCategory = useMemo(() => {
    const map = new Map<string, typeof shaoziResult.clauses>();
    for (const c of shaoziResult.clauses) {
      const group = classifyDomain(c.category);
      if (!map.has(group)) map.set(group, []);
      map.get(group)!.push(c);
    }
    return map;
  }, [shaoziResult.clauses]);

  const allGroups = Array.from(new Set([...tbByDomain.keys(), ...szByCategory.keys()]));

  return (
    <div className="space-y-2">
      <h4 className="text-[11px] font-bold text-slate-300">铁板 vs 邵子 领域交叉对比</h4>
      {allGroups.map((group) => {
        const tbClauses = tbByDomain.get(group) || [];
        const szClauses = szByCategory.get(group) || [];
        // 简单一致性判定：同领域都有条文=一致，仅一方有=缺位
        const bothHave = tbClauses.length > 0 && szClauses.length > 0;
        return (
          <div
            key={group}
            className="p-2 rounded-lg border border-slate-900/40 bg-slate-950/30"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-slate-400">{group}</span>
              <span className={`text-[11px] px-1.5 py-0.5 rounded border ${
                bothHave
                  ? "bg-emerald-950/30 border-emerald-800/40 text-emerald-400"
                  : "bg-orange-950/30 border-orange-800/40 text-orange-400"
              }`}>
                {bothHave ? "✓ 一致" : "△ 缺位"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div>
                <div className="text-amber-400 font-bold text-[11px] mb-1">铁板 ({tbClauses.length}条)</div>
                {tbClauses.slice(0, 3).map((c) => (
                  <div key={c.id} className="text-slate-400 truncate">#{c.id} {c.clause.slice(0, 20)}…</div>
                ))}
              </div>
              <div>
                <div className="text-sky-400 font-bold text-[11px] mb-1">邵子 ({szClauses.length}条)</div>
                {szClauses.slice(0, 3).map((c) => (
                  <div key={c.id} className="text-slate-400 truncate">#{c.id} {c.clause.slice(0, 20)}…</div>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── 主组件 ────────────────────────────────────────────────────

export default function NumerologyVisualization({
  tiebanResult,
  shaoziResult,
}: NumerologyVisualizationProps) {
  const [activeTab, setActiveTab] = useState<"tieban" | "shaozi" | "compare">("tieban");
  const [domainFilter, setDomainFilter] = useState<DomainGroup | "all">("all");

  // 验证状态映射
  const tbVerificationMap = useMemo(() => {
    const map = new Map<number, VerificationState>();
    for (const c of getAllTiebanClauses()) {
      map.set(c.id, c.sourceVerification);
    }
    return map;
  }, []);

  const szVerificationMap = useMemo(() => {
    const map = new Map<number, VerificationState>();
    for (const c of getAllShaoziClauses()) {
      map.set(c.id, c.sourceVerification);
    }
    return map;
  }, []);

  // 铁板条文按领域过滤
  const filteredTbClauses = useMemo(() => {
    if (!tiebanResult?.clauses) return [];
    if (domainFilter === "all") return tiebanResult.clauses;
    return tiebanResult.clauses.filter((c) => classifyDomain(c.domain) === domainFilter);
  }, [tiebanResult, domainFilter]);

  // 邵子条文按领域过滤
  const filteredSzClauses = useMemo(() => {
    if (!shaoziResult?.clauses) return [];
    if (domainFilter === "all") return shaoziResult.clauses;
    return shaoziResult.clauses.filter((c) => classifyDomain(c.category) === domainFilter);
  }, [shaoziResult, domainFilter]);

  return (
    <div className="flex flex-col gap-3">
      {/* Tab切换 */}
      <div className="flex items-center gap-2">
        {([
          ["tieban", "铁板计算", "amber"],
          ["shaozi", "邵子计算", "sky"],
          ["compare", "交叉对比", "violet"],
        ] as const).map(([tab, label, color]) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`text-[10px] px-2.5 py-1 rounded-full border transition-colors ${
              activeTab === tab
                ? `bg-${color}-950/50 border-${color}-700/60 text-${color}-300`
                : "bg-slate-950/40 border-slate-800/60 text-slate-500 hover:text-slate-400"
            }`}
          >
            {label}
          </button>
        ))}

        {/* 领域过滤 */}
        {activeTab !== "compare" && (
          <div className="ml-auto flex items-center gap-1">
            {(["all", "六亲", "命运", "流年"] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDomainFilter(d)}
                className={`text-[11px] px-1.5 py-0.5 rounded border transition-colors ${
                  domainFilter === d
                    ? "bg-slate-800/60 border-slate-700/60 text-slate-300"
                    : "bg-transparent border-slate-800/40 text-slate-600 hover:text-slate-500"
                }`}
              >
                {d === "all" ? "全部" : d}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 铁板计算过程 */}
      {activeTab === "tieban" && tiebanResult && (
        <>
          <div className="p-3 rounded-xl border border-[#1a1a3e] bg-[rgba(255,255,255,0.02)]">
            <div className="text-[10px] text-slate-500 mb-2">铁板神数 · 计算步骤</div>
            <div className="flex items-center gap-1 overflow-x-auto custom-scrollbar pb-1">
              <StepCard step={1} label="太玄数" value={String(tiebanResult.taixuanTotal)} active color="text-amber-400" />
              <StepArrow />
              <StepCard step={2} label="先天卦" value={tiebanResult.xiantianGua} active color="text-amber-300" />
              <StepArrow />
              <StepCard step={3} label="后天卦" value={tiebanResult.houtianGua} active color="text-amber-300" />
              <StepArrow />
              <StepCard step={4} label="变爻位" value={String(tiebanResult.bianYao)} active color="text-amber-400" />
              <StepArrow />
              <StepCard step={5} label="匹配条文" value={`${tiebanResult.clauses?.length || 0}条`} active color="text-emerald-400" />
            </div>
          </div>

          {/* 铁板条文卡片 */}
          <div className="flex flex-col gap-2 max-h-[400px] overflow-y-auto custom-scrollbar pr-1">
            {filteredTbClauses.map((c) => (
              <div key={`tb-${c.id}`}>
                <ClauseCard
                  id={c.id}
                  text={c.clause}
                  source={c.source}
                  verification={tbVerificationMap.get(c.id) || "traditional"}
                  domain={c.domain}
                />
              </div>
            ))}
            {filteredTbClauses.length === 0 && (
              <div className="text-center text-[11px] text-slate-600 py-6">
                该领域无匹配条文
              </div>
            )}
          </div>
        </>
      )}

      {/* 邵子计算过程 */}
      {activeTab === "shaozi" && shaoziResult && (
        <>
          <div className="p-3 rounded-xl border border-[#1a1a3e] bg-[rgba(255,255,255,0.02)]">
            <div className="text-[10px] text-slate-500 mb-2">邵子神数 · 计算步骤</div>
            <div className="flex items-center gap-1 overflow-x-auto custom-scrollbar pb-1">
              <StepCard step={1} label="数取法" value={`${shaoziResult.factSum}`} active color="text-sky-400" />
              <StepArrow />
              <StepCard step={2} label="刻分基数" value={String(shaoziResult.minuteBase)} active color="text-sky-300" />
              <StepArrow />
              <StepCard step={3} label="邵子Base" value={String(shaoziResult.shaoziBase)} active color="text-sky-300" />
              <StepArrow />
              <StepCard step={4} label="元会运世" value={`${shaoziResult.yuanHuiYunShi.yuan}-${shaoziResult.yuanHuiYunShi.hui}-${shaoziResult.yuanHuiYunShi.yun}-${shaoziResult.yuanHuiYunShi.shi}`} active color="text-sky-400" />
              <StepArrow />
              <StepCard step={5} label="匹配条文" value={`${shaoziResult.clauses?.length || 0}条`} active color="text-emerald-400" />
            </div>
          </div>

          {/* 邵子条文卡片 */}
          <div className="flex flex-col gap-2 max-h-[400px] overflow-y-auto custom-scrollbar pr-1">
            {filteredSzClauses.map((c) => (
              <div key={`sz-${c.id}`}>
                <ClauseCard
                  id={c.id}
                  text={c.clause}
                  source={c.source}
                  verification={szVerificationMap.get(c.id) || "traditional"}
                  hexagram={c.hexagram}
                  domain={c.category}
                />
              </div>
            ))}
            {filteredSzClauses.length === 0 && (
              <div className="text-center text-[11px] text-slate-600 py-6">
                该领域无匹配条文
              </div>
            )}
          </div>
        </>
      )}

      {/* 交叉对比 */}
      {activeTab === "compare" && tiebanResult && shaoziResult && (
        <CrossComparePanel tiebanResult={tiebanResult} shaoziResult={shaoziResult} />
      )}

      {/* 空状态 */}
      {activeTab === "tieban" && !tiebanResult && (
        <div className="text-center text-[11px] text-slate-600 py-8">铁板神数数据暂不可用</div>
      )}
      {activeTab === "shaozi" && !shaoziResult && (
        <div className="text-center text-[11px] text-slate-600 py-8">邵子神数数据暂不可用</div>
      )}
      {activeTab === "compare" && (!tiebanResult || !shaoziResult) && (
        <div className="text-center text-[11px] text-slate-600 py-8">需要铁板和邵子数据均就绪才能进行交叉对比</div>
      )}
    </div>
  );
}
