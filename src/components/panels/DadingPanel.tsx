/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数面板 —— 五合一交付：本命大定 / 大运流年 / 九域详批 / 神煞 / 混天图729格。
 * 数据来自 processor 的 runDading（report.dadingResult），四柱复用 BaziChart 精确历法。
 */

import React, { Fragment, useMemo, useState } from "react";
import { Sparkles, BookOpen, Activity, Grid3X3, Compass, Calculator, Sigma, Hash, ListOrdered, Calendar } from "lucide-react";
import type { DadingResult } from "../../engine/runners/dading_runner.ts";
import { huntianLookup, calcDaDingLiuNian, gzOf, yearGz } from "../../engine/dading/index.ts";
import HexagramSVG from "../visualizations/HexagramSVG.tsx";
import StepChain from "../visualizations/StepChain.tsx";
import type { StepChainNode } from "../visualizations/StepChain.tsx";
import { dadingFlowToEventWindows } from "../../engine/dading/dading_yearly_events.ts";
import { dadingMonthlyToEventWindows } from "../../engine/dading/dading_monthly_events.ts";
import EventTimeline from "../visualizations/EventTimeline.tsx";

interface DadingPanelProps {
  dadingResult?: DadingResult;
  /** 引擎失败原因（区分"引擎报错"与"尚未排盘"） */
  dadingError?: string;
  /**
   * B5101：`isDeep` 已移除 —— 本面板**没有**专业/概览两档（传进来一次也没读）。
   * 若将来要做深度变体，需先定“深出来什么”（不要只为消除死 prop 而造开关）。
   */
}

type TabKey = "core" | "luck" | "nine" | "shensha" | "kinship" | "huntian" | "shaozi" | "tieban" | "calcSteps" | "retro" | "events";

const TABS: [TabKey, string][] = [
  ["core", "本命大定"],
  ["luck", "大运流年"],
  ["nine", "九域详批"],
  ["shensha", "神煞总表"],
  ["kinship", "六亲"],
  ["huntian", "混天图"],
  ["shaozi", "邵子神数"],
  ["tieban", "铁板神数"],
  ["calcSteps", "算法步骤"],
  ["retro", "断流年"],
  ["events", "事件应期"],
];

const LEVEL_COLOR: Record<string, string> = {
  good: "text-emerald-400 bg-emerald-950/30 border-emerald-800/40",
  bad: "text-rose-400 bg-rose-950/30 border-rose-800/40",
  mid: "text-amber-400 bg-amber-950/30 border-amber-800/40",
};

const FLOW_LEVEL_COLOR: Record<string, string> = {
  吉: "text-emerald-400 bg-emerald-950/30 border-emerald-800/40",
  小吉: "text-teal-400 bg-teal-950/30 border-teal-800/40",
  平: "text-slate-400 bg-slate-900/40 border-slate-800",
  小凶: "text-amber-400 bg-amber-950/30 border-amber-800/40",
  凶: "text-rose-400 bg-rose-950/30 border-rose-800/40",
};

const CARD_STYLE: React.CSSProperties = {
  backgroundColor: "rgba(255,255,255,0.02)",
  borderColor: "rgba(255,255,255,0.06)",
};

function EmptyState({ error }: { error?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-2">
      <Calculator className="w-8 h-8 opacity-30" />
      <p className="text-[12px]">大定神数数据暂不可用</p>
      {error ? (
        <p className="text-xs text-rose-400/80">引擎计算失败：{error}</p>
      ) : (
        <p className="text-xs text-slate-600">需先完成命盘排算（八字四柱就绪）</p>
      )}
    </div>
  );
}

/** 本命大定：元会运世四宫卦象 + 空缺格局 + 格局断诀 + 单宫详析 */
function CoreTab({ d }: { d: DadingResult }) {
  const { core, duanjue, nine } = d;
  // 大定数理推导链（展示层：四柱取数 → 先天元数 → 四宫卦 → 断流年）
  const chain: StepChainNode[] = [
    {
      label: "四柱取数",
      value: `${d.pillars.year} ${d.pillars.month} ${d.pillars.day} ${d.pillars.hour}`,
      sub: `${d.gender}命`,
    },
    {
      label: "先天元数",
      value: `${core.baseName}${core.base}`, sub: `总数 ${core.total}`,
    },
    {
      label: "四宫卦",
      value: core.guas.map((g) => g.gua ?? "〇").join(" ") || undefined,
      sub: core.lacks.length ? `缺 ${core.lacks.join("、")}` : "无缺",
    },
    {
      label: "断流年",
      value: d.liunian ? `${d.liunian.years.length} 年` : undefined,
      sub: d.liunian?.benMingGua ? `本命卦 ${d.liunian.benMingGua}` : undefined,
      highlight: true,
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      {/* 数理推导链（大定体系可视化） */}
      <StepChain title="大定神数 · 四柱取数命数链" steps={chain} accent="#818cf8" />
      {/* 四宫卦象 */}
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5 text-indigo-400" />
          元会运世四宫 · {core.baseName}{core.base} + 取数 = 总数 {core.total}
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {core.guas.map((g) => (
            <div key={g.seat} className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
              <div className="text-xs text-slate-500">{g.pos}宫 · {g.digitName}位 · {g.season}</div>
              {g.gua ? (
                <div className="flex justify-center my-0.5">
                  <HexagramSVG upper={g.gua} trigram size={46} accent="#818cf8" labelColor="#818cf8" />
                </div>
              ) : (
                <div className="text-2xl font-bold my-1 text-rose-400">〇</div>
              )}
              <div className="text-xs font-mono text-slate-400">数位 {g.digit}</div>
              <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">{g.manage}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 四柱取数明细 */}
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2">四柱大定取数（分宫照策法）</h4>
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-[11px] font-mono">
            <thead>
              <tr className="text-slate-500 border-b border-theme">
                <th className="text-left py-1.5 px-2 font-sans">柱</th>
                <th className="text-left py-1.5 px-2 font-sans">干支</th>
                <th className="text-left py-1.5 px-2 font-sans">卦名</th>
                <th className="text-center py-1.5 px-2 font-sans">京房宫</th>
                <th className="text-center py-1.5 px-2 font-sans">正数</th>
                <th className="text-center py-1.5 px-2 font-sans">大定数</th>
                <th className="text-left py-1.5 px-2 font-sans">纳音</th>
              </tr>
            </thead>
            <tbody>
              {core.items.map((it, i) => (
                <tr key={i} className="border-b border-theme-subtle">
                  <td className="py-1.5 px-2 text-slate-500">{["年", "月", "日", "时"][i]}</td>
                  <td className="py-1.5 px-2 text-slate-200">{it.gz}</td>
                  <td className="py-1.5 px-2 text-indigo-300">{it.gua}</td>
                  <td className="py-1.5 px-2 text-center text-slate-400">{it.gong}</td>
                  <td className="py-1.5 px-2 text-center text-slate-400">{it.zheng}</td>
                  <td className="py-1.5 px-2 text-center text-amber-400 font-bold">{it.n}</td>
                  <td className="py-1.5 px-2 text-slate-500">{it.nayin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 空缺格局 */}
      {core.lacks.length > 0 && (
        <div className="rounded-xl border p-3" style={CARD_STYLE}>
          <h4 className="text-xs font-bold text-rose-300 mb-2">空缺格局</h4>
          <div className="flex flex-col gap-1.5">
            {core.lacks.map((l, i) => (
              <div key={i} className="p-2 rounded-lg bg-rose-950/15 border border-rose-900/25">
                <span className="text-[11px] font-bold text-rose-300">{l.name}</span>
                <p className="text-xs text-slate-400 mt-0.5">{l.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 单宫详析 */}
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2">单宫纳音卦气生克</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {nine.seatAna.map((s) => (
            <div key={s.seat} className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-200">
                  {s.seat}宫 · {s.empty ? "空缺" : `${s.gua}(${s.gwx})`}
                </span>
                {s.rel && (
                  <span className={`text-[11px] px-1.5 py-0.5 rounded border ${LEVEL_COLOR[s.rel.level]}`}>
                    {s.rel.type}
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">配柱 {s.gz} 纳音 {s.ny}</div>
              {s.rel && <div className="text-xs text-slate-400 mt-0.5">{s.rel.verdict}</div>}
              {s.deshi && (
                <div className="text-[11px] text-slate-600 mt-0.5">
                  {s.deshi.ok ? `卦气当令（生于${s.deshi.s}）` : `${s.deshi.s}生非当令`}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 格局断诀 */}
      {duanjue.length > 0 && (
        <div className="rounded-xl border p-3" style={CARD_STYLE}>
          <h4 className="text-xs font-bold text-amber-300 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />格局断诀命中（{duanjue.length}）
          </h4>
          <div className="flex flex-col gap-2">
            {duanjue.map((dj, i) => (
              <div key={i} className="p-2 rounded-lg bg-amber-950/15 border border-amber-900/25">
                <div className="text-[11px] font-bold text-amber-300">{dj.name}</div>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed italic">{dj.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* B517：四宫互见生克接线（engine arch 此前无前端消费） */}
      {d.arch && d.arch.lines.length > 0 && (
        <div className="rounded-xl border p-3" style={CARD_STYLE}>
          <h4 className="text-xs font-bold text-indigo-300 mb-2 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-indigo-400" />元会运世四宫互见（生克关系）
          </h4>
          <div className="flex flex-col gap-1.5">
            {d.arch.lines.map((ln, i) => (
              <p key={i} className="text-[11px] text-slate-400 leading-relaxed">{ln}</p>
            ))}
          </div>
        </div>
      )}
      {/* B517：身卦恩用仇难接线（engine yongji 此前无前端消费） */}
      {d.yongji && d.yongji.yong.length > 0 && (
        <div className="rounded-xl border p-3" style={CARD_STYLE}>
          <h4 className="text-xs font-bold text-emerald-300 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />身卦五行 · 恩用仇难
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <div className="p-2 rounded-lg bg-emerald-950/15 border border-emerald-900/25 text-center">
              <div className="text-[10px] text-slate-500">用（生扶）</div>
              <div className="text-xs text-emerald-300 font-bold">{d.yongji.yong.join('、') || '—'}</div>
            </div>
            <div className="p-2 rounded-lg bg-rose-950/15 border border-rose-900/25 text-center">
              <div className="text-[10px] text-slate-500">忌（克我）</div>
              <div className="text-xs text-rose-300 font-bold">{d.yongji.ji.join('、') || '—'}</div>
            </div>
            <div className="p-2 rounded-lg bg-amber-950/15 border border-amber-900/25 text-center">
              <div className="text-[10px] text-slate-500">泄（我生）</div>
              <div className="text-xs text-amber-300 font-bold">{d.yongji.xie.join('、') || '—'}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
              <div className="text-[10px] text-slate-500">耗（我克）</div>
              <div className="text-xs text-slate-300 font-bold">{d.yongji.hao.join('、') || '—'}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** 大运四段 + 84年流年全量表（含条文/断语/推算步骤，逐岁直显） */
function LuckTab({ d }: { d: DadingResult }) {
  const [expandedSteps, setExpandedSteps] = useState<Set<number>>(new Set());
  const toggleSteps = (age: number) => {
    setExpandedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(age)) next.delete(age); else next.add(age);
      return next;
    });
  };
  const flow = d.flow ?? [];
  const YJ_LABEL: Record<string, string> = { 用神年: "宜进", 忌神年: "宜守", 泄气年: "宜缓", 耗财年: "宜省", 平气年: "宜平" };
  return (
    <div className="flex flex-col gap-4">
      {/* 大运四段 */}
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-indigo-400" />
          大运四段（元春 · 会夏 · 运秋 · 世冬）
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {d.luck.map((st, i) => (
            <div key={i} className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold text-slate-200">
                  {st.seat}宫 · {st.range[0]}-{st.range[1]}岁 · {st.season}
                </span>
                <span className={`text-[11px] px-1.5 py-0.5 rounded border ${LEVEL_COLOR[st.level]}`}>
                  {st.gua ?? "空"}
                </span>
              </div>
              <div className="text-xs text-indigo-300 mb-0.5">{st.verdict}</div>
              <p className="text-xs text-slate-400 leading-relaxed">{st.detail}</p>
              {st.archNote && <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{st.archNote}</p>}
              {st.ssNote && <p className="text-[11px] text-amber-500/80 mt-1 leading-relaxed">神煞：{st.ssNote}</p>}
              {st.domains.length > 0 && (
                <div className="text-[11px] text-slate-600 mt-1">主事：{st.domains.join("、")}</div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 流年全量表：岁 | 公历年 | 干支 | 值年卦 | 值宫 | 等级 | 阶段 | 卦气 | 宜/忌 | 条文 | 断语 | 推算步骤 */}
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-bold text-slate-300">流年逐岁批断（全量 {flow.length} 年）</h4>
          <span className="text-xs text-slate-500">吉/凶年整行高亮 · 推算步骤可逐行展开</span>
        </div>
        <div className="overflow-auto custom-scrollbar max-h-[560px]">
          <table className="w-full text-[11px] font-mono" style={{ minWidth: 1100 }}>
            <thead className="sticky top-0 bg-theme-card z-10">
              <tr className="text-slate-500 border-b border-theme">
                <th className="text-left py-1.5 px-2 font-sans">岁</th>
                <th className="text-left py-1.5 px-2 font-sans">公历年</th>
                <th className="text-left py-1.5 px-2 font-sans">流年干支</th>
                <th className="text-left py-1.5 px-2 font-sans">值年卦</th>
                <th className="text-left py-1.5 px-2 font-sans">值宫</th>
                <th className="text-center py-1.5 px-2 font-sans">等级</th>
                <th className="text-left py-1.5 px-2 font-sans">阶段</th>
                <th className="text-left py-1.5 px-2 font-sans">卦气</th>
                <th className="text-left py-1.5 px-2 font-sans">宜/忌</th>
                <th className="text-left py-1.5 px-2 font-sans">条文</th>
                <th className="text-left py-1.5 px-2 font-sans">断语</th>
                <th className="text-center py-1.5 px-2 font-sans">推算</th>
              </tr>
            </thead>
            <tbody>
              {flow.map((fy) => {
                const highlight = fy.level === "吉" || fy.level === "凶";
                const expanded = expandedSteps.has(fy.age);
                return (
                  <Fragment key={fy.age}>
                    <tr className={`border-b border-theme-subtle ${highlight ? (fy.level === "吉" ? "bg-emerald-950/20" : "bg-rose-950/20") : ""}`}>
                      <td className="py-1.5 px-2 text-slate-400">{fy.age}</td>
                      <td className="py-1.5 px-2 text-slate-500">{fy.year || "—"}</td>
                      <td className="py-1.5 px-2 text-slate-200 font-bold">{fy.gz}</td>
                      <td className="py-1.5 px-2 text-indigo-300">{fy.gua ?? "空"}</td>
                      <td className="py-1.5 px-2 text-slate-500">{fy.gong}宫</td>
                      <td className={`py-1.5 px-2 text-center ${FLOW_LEVEL_COLOR[fy.level]}`}>{fy.level}</td>
                      <td className="py-1.5 px-2 text-slate-500">{fy.stage}宫</td>
                      <td className="py-1.5 px-2 text-slate-500">{fy.qi}{fy.yjWhy && <span className="text-slate-600" title={fy.yjWhy}> *</span>}</td>
                      <td className={`py-1.5 px-2 ${fy.yjYear === "忌神年" ? "text-rose-400" : fy.yjYear === "用神年" ? "text-emerald-400" : "text-slate-500"}`}>
                        {fy.yjYear ? `${YJ_LABEL[fy.yjYear] ?? fy.yjYear}` : "—"}
                      </td>
                      <td className="py-1.5 px-2 text-slate-300 max-w-[320px]">{fy.clause}</td>
                      <td className="py-1.5 px-2 text-slate-400 max-w-[300px]">{fy.tips.join("；")}</td>
                      <td className="py-1.5 px-2 text-center">
                        <button
                          onClick={() => toggleSteps(fy.age)}
                          className={`text-[10px] px-1.5 py-0.5 rounded border cursor-pointer transition-colors ${expanded ? "bg-indigo-950/60 text-indigo-300 border-indigo-800/40" : "text-slate-500 border-slate-800 hover:text-slate-300"}`}
                        >
                          {expanded ? "收起" : "步骤"}
                        </button>
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="bg-slate-950/50 border-b border-theme-subtle">
                        <td colSpan={12} className="py-2 px-3">
                          <div className="text-[10px] text-slate-500 mb-1">推算过程（六神转换 → 卦变 → 宫位生克 → 用忌 → 神煞 → 条文匹配）</div>
                          {fy.steps.map((s, i) => (
                            <div key={i} className="text-[11px] text-slate-400 leading-relaxed flex gap-1">
                              <span className="text-slate-600 shrink-0">·</span>{s}
                            </div>
                          ))}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/** 九域详批 */
function NineTab({ d }: { d: DadingResult }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {d.nine?.domains?.map((dom, i) => (
        <div key={i} className="rounded-xl border p-3" style={CARD_STYLE}>
          <div className="flex items-center justify-between mb-1.5 pb-1.5 border-b border-theme">
            <span className="text-[12px] font-bold text-slate-200">{dom.name}</span>
            <span className={`text-[11px] px-1.5 py-0.5 rounded border ${LEVEL_COLOR[dom.level]}`}>
              {dom.level === "good" ? "吉" : dom.level === "bad" ? "凶" : "平"}
            </span>
          </div>
          <div className="text-[11px] text-slate-600 mb-1.5">{dom.seat}</div>
          <ul className="flex flex-col gap-1">
            {dom.lines.map((ln, j) => (
              <li key={j} className="text-xs text-slate-400 leading-relaxed flex gap-1">
                <span className="text-slate-600 shrink-0">·</span>{ln}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** 神煞总表（装神煞 + 全周期流年神煞） */
function ShenshaTab({ d }: { d: DadingResult }) {
  const rows = d.fullLife?.rows ?? [];
  return (
    <div className="flex flex-col gap-4">
      {/* 装神煞 */}
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2">装神煞（元会运世四卦 × 四柱）</h4>
        {d.nine.shensha.length === 0 ? (
          <p className="text-xs text-slate-500">未装出神煞。</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
            {d.nine.shensha.map((s, i) => (
              <div key={i} className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60">
                <div className="text-xs text-slate-300">
                  <span className="text-indigo-300 font-bold">{s.seat}宫{s.gua}</span> × {s.pillar}柱{s.char}（{s.part}）
                </div>
                {s.ji.length > 0 && <div className="text-[11px] text-emerald-400 mt-0.5">吉：{s.ji.join("、")}</div>}
                {s.xiong.length > 0 && <div className="text-[11px] text-rose-400 mt-0.5">凶：{s.xiong.join("、")}</div>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 全周期流年（《大定新编》体系①） */}
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-bold text-slate-300">全周期流年神煞（先天元数 {d.fullLife?.yuanShu?.total ?? '—'}）</h4>
          <span className="text-xs text-slate-500">{d.fullLife?.genderNote ?? ''}</span>
        </div>
        <div className="overflow-x-auto custom-scrollbar max-h-[520px]">
          <table className="w-full text-xs font-mono">
            <thead className="sticky top-0 bg-theme-card z-10">
              <tr className="text-slate-500 border-b border-theme">
                <th className="text-left py-1.5 px-2 font-sans">岁/年</th>
                <th className="text-left py-1.5 px-2 font-sans">太岁</th>
                <th className="text-center py-1.5 px-2 font-sans">流年数</th>
                <th className="text-left py-1.5 px-2 font-sans">相应</th>
                <th className="text-center py-1.5 px-2 font-sans">断语</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.age} className="border-b border-theme-subtle">
                  <td className="py-1 px-2 text-slate-400">{r.age}/{r.year}</td>
                  <td className="py-1 px-2 text-slate-300">{r.taiSui}</td>
                  <td className="py-1 px-2 text-center text-slate-500">{r.liuNianShu}</td>
                  <td className="py-1 px-2 text-slate-500">{r.xiangYing.join("；") || "—"}</td>
                  <td className={`py-1 px-2 text-center ${r.verdict.includes("吉") ? "text-emerald-400" : r.verdict.includes("凶") ? "text-rose-400" : "text-slate-400"}`}>
                    {r.verdict}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/** 混天图 729 格（首序 1-81 × 动爻 1-9） */
function HuntianTab({ d }: { d: DadingResult }) {
  const grid = useMemo(() => {
    const cells: { shou: number; dong: number; gua: string; guaNum: number }[] = [];
    for (let shou = 1; shou <= 81; shou++) {
      for (let dong = 1; dong <= 9; dong++) {
        const lk = huntianLookup(shou, dong);
        if (lk) cells.push({ shou, dong, gua: lk.gua, guaNum: lk.guaNum });
      }
    }
    return cells;
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
          <Grid3X3 className="w-3.5 h-3.5 text-indigo-400" />太玄玉景混天图
        </h4>
        <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 text-[11px] text-slate-300">
          身卦所属宫五行：<span className="text-indigo-300 font-bold">{d.huntian?.gongWx ?? '—'}</span>
          {d.huntian?.caiYaoGz && <span className="ml-2 text-slate-500">妻财爻 {d.huntian.caiYaoGz}</span>}
          {d.huntian?.guiYaoGz && <span className="ml-2 text-slate-500">官鬼爻 {d.huntian.guiYaoGz}</span>}
          <p className="text-[11px] text-slate-500 mt-1">{d.huntian?.note}</p>
        </div>
      </div>

      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-bold text-slate-300">729 格全图（首序×动爻 → 归藏卦）</h4>
          <span className="text-xs text-slate-500">共 {grid.length} 格</span>
        </div>
        <div className="overflow-auto custom-scrollbar max-h-[560px]">
          <div className="grid gap-0.5" style={{ gridTemplateColumns: "repeat(9, minmax(0, 1fr))", minWidth: 540 }}>
            {grid.map((c) => (
              <div
                key={`${c.shou}-${c.dong}`}
                className="p-1 rounded bg-slate-950/50 border border-slate-900/50 text-center"
                title={`首序${c.shou} · 动爻${c.dong} · 卦号${c.guaNum}`}
              >
                <div className="text-xs font-bold text-indigo-300">{c.gua}</div>
                <div className="text-[11px] font-mono text-slate-600">{c.shou}·{c.dong}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 六亲推演：混天图身卦六爻 → 父母/兄弟/妻财/官鬼/子孙用神爻缘分论断 */
function KinshipTab({ d }: { d: DadingResult }) {
  const k = d.kinship;
  if (!k) {
    return (
      <div className="rounded-xl border p-6 text-center" style={CARD_STYLE}>
        <Sparkles className="w-8 h-8 mx-auto mb-2 text-slate-600 opacity-30" />
        <p className="text-[12px] text-slate-500">六亲数据暂未生成</p>
        <p className="text-xs text-slate-600 mt-1">需先完成命盘排算（混天图身卦就绪）</p>
      </div>
    );
  }
  const STRENGTH_COLOR: Record<string, string> = {
    strong: "text-emerald-400 bg-emerald-950/30 border-emerald-800/40",
    weak: "text-amber-400 bg-amber-950/30 border-amber-800/40",
    absent: "text-slate-500 bg-slate-900/40 border-slate-800",
  };
  const STRENGTH_LABEL: Record<string, string> = { strong: "缘厚", weak: "缘平", absent: "缘薄" };
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />混天图六亲用神
        </h4>
        <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 text-[11px] text-slate-300 leading-relaxed">
          {k.summary}
        </div>
        <div className="mt-2 grid grid-cols-6 gap-0.5">
          {k.yaos.slice().reverse().map((y) => (
            <div key={y.pos} className="p-1 rounded bg-slate-950/50 border border-slate-900/50 text-center" title={`第${y.pos}爻 ${y.gz} ${y.wx}`}>
              <div className="text-[11px] font-bold text-indigo-300">{y.gz}</div>
              <div className="text-[11px] font-mono text-slate-600">{y.pos}爻·{y.wx}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {k.readings.map((r) => (
          <div key={r.relation} className="rounded-xl border p-3" style={CARD_STYLE}>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-200">{r.relation}</span>
                <span className="text-[11px] text-slate-500">{r.label}</span>
              </div>
              <span className={`text-[11px] px-1.5 py-0.5 rounded border ${STRENGTH_COLOR[r.strength]}`}>
                {STRENGTH_LABEL[r.strength]}{r.yaoGz ? ` · ${r.yaoGz}` : ""}
              </span>
            </div>
            <ul className="flex flex-col gap-0.5">
              {r.lines.map((line, i) => (
                <li key={i} className="text-[11px] text-slate-400 leading-relaxed">{line}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 邵子神数Tab：先天命数 + 天地人三才 + 性情祖业 */
function ShaoziTab({ d }: { d: DadingResult }) {
  const sz = d.shaozi;
  if (!sz) {
    return (
      <div className="rounded-xl border p-6 text-center" style={CARD_STYLE}>
        <Sigma className="w-8 h-8 mx-auto mb-2 text-slate-600 opacity-30" />
        <p className="text-[12px] text-slate-500">邵子神数数据未生成</p>
        <p className="text-xs text-slate-600 mt-1">需要四柱数据完成计算</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
          <Sigma className="w-3.5 h-3.5 text-indigo-400" />
          先天命数
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
            <div className="text-xs text-slate-500">天数</div>
            <div className="text-xl font-bold text-amber-400">{sz.xiantian.tian}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
            <div className="text-xs text-slate-500">地数</div>
            <div className="text-xl font-bold text-emerald-400">{sz.xiantian.di}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
            <div className="text-xs text-slate-500">天元卦</div>
            <div className="text-xl font-bold text-indigo-300">{sz.xiantian.tianGua}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
            <div className="text-xs text-slate-500">地元卦</div>
            <div className="text-xl font-bold text-indigo-300">{sz.xiantian.diGua}</div>
          </div>
        </div>
        <div className="mt-2 p-2 rounded-lg bg-slate-950/40 border border-slate-900/60">
          <span className="text-[11px] text-slate-300">本命卦：</span>
          <span className="text-[13px] font-bold text-indigo-300">{sz.xiantian.gua}</span>
          <span className="text-[11px] text-slate-500 ml-2">天元 {sz.xiantian.up} · 地元 {sz.xiantian.dn}</span>
        </div>
      </div>
      {sz.renMing && (
        <div className="rounded-xl border p-3" style={CARD_STYLE}>
          <h4 className="text-xs font-bold text-slate-300 mb-2">人命数</h4>
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
              <div className="text-xs text-slate-500">卦</div>
              <div className="text-lg font-bold text-indigo-300">{sz.renMing.gua}</div>
            </div>
          </div>
        </div>
      )}
      {sz.houTian && (
        <div className="rounded-xl border p-3" style={CARD_STYLE}>
          <h4 className="text-xs font-bold text-slate-300 mb-2">后天命卦</h4>
          <div className="text-[11px] text-slate-400">
            {sz.houTian.gua} · 天元 {sz.houTian.up} · 地元 {sz.houTian.dn} · 动爻 {sz.houTian.dong} · 变卦 {sz.houTian.bian}
          </div>
        </div>
      )}
      {sz.xingQing && (
        <div className="rounded-xl border p-3" style={CARD_STYLE}>
          <h4 className="text-xs font-bold text-slate-300 mb-2">性情</h4>
          <div className="text-[11px] text-slate-400">
            {sz.xingQing.sound || '暂无性情断语'}
          </div>
        </div>
      )}
      {sz.zuYe && (
        <div className="rounded-xl border p-3" style={CARD_STYLE}>
          <h4 className="text-xs font-bold text-slate-300 mb-2">祖业</h4>
          <div className="text-[11px] text-slate-400">
            {sz.zuYe.sound || '暂无祖业断语'}
          </div>
        </div>
      )}
    </div>
  );
}

/** 铁板神数Tab：先天命数 + 考刻 + 本命数 + 条文 */
function TiebanTab({ d }: { d: DadingResult }) {
  const tb = d.tieban;
  if (!tb) {
    return (
      <div className="rounded-xl border p-6 text-center" style={CARD_STYLE}>
        <Hash className="w-8 h-8 mx-auto mb-2 text-slate-600 opacity-30" />
        <p className="text-[12px] text-slate-500">铁板神数数据未生成</p>
        <p className="text-xs text-slate-600 mt-1">需要四柱 + 农历月日数据完成推算</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
          <Hash className="w-3.5 h-3.5 text-indigo-400" />
          先天命数
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
            <div className="text-xs text-slate-500">月命</div>
            <div className="text-lg font-bold text-amber-400">{tb.xianTianMing.yueMing}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
            <div className="text-xs text-slate-500">时命</div>
            <div className="text-lg font-bold text-emerald-400">{tb.xianTianMing.shiMing}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
            <div className="text-xs text-slate-500">先天命数</div>
            <div className="text-lg font-bold text-indigo-300">{tb.xianTianMing.num}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
            <div className="text-xs text-slate-500">备注</div>
            <div className="text-[11px] text-slate-400">{'—'}</div>
          </div>
        </div>
      </div>
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2">五音 · 考刻 · 本命数</h4>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
            <div className="text-xs text-slate-500">五音</div>
            <div className="text-lg font-bold text-amber-400">{tb.wuYin.yin}（{tb.wuYin.num}）</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
            <div className="text-xs text-slate-500">考刻</div>
            <div className="text-lg font-bold text-emerald-400">{tb.kaoKe.ke}（和={tb.kaoKe.he}）</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
            <div className="text-xs text-slate-500">本命数</div>
            <div className="text-lg font-bold text-indigo-300">{tb.benMingShu}</div>
          </div>
        </div>
      </div>
      {tb.benMing && (
        <div className="rounded-xl border p-3" style={CARD_STYLE}>
          <h4 className="text-xs font-bold text-slate-300 mb-2">本命条文</h4>
          <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60">
            <div className="text-[11px] text-slate-300">
              卦：{tb.benMing.gua || '空'} · 基数：{tb.benMing.base} · 序：{tb.benMing.xu}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** 算法步骤Tab：展示计算中间过程 */
function CalcStepsTab({ d }: { d: DadingResult }) {
  const steps = d.calcSteps;
  if (!steps || steps.length === 0) {
    return (
      <div className="rounded-xl border p-6 text-center" style={CARD_STYLE}>
        <ListOrdered className="w-8 h-8 mx-auto mb-2 text-slate-600 opacity-30" />
        <p className="text-[12px] text-slate-500">暂无算法步骤记录</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
          <ListOrdered className="w-3.5 h-3.5 text-indigo-400" />
          计算步骤（共 {steps.length} 步）
        </h4>
        <div className="flex flex-col gap-1.5">
          {steps.map((step, i) => (
            <div key={i} className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 flex items-start gap-2">
              <span className="text-xs font-mono text-slate-600 shrink-0 mt-0.5">#{i + 1}</span>
              <span className="text-[11px] text-slate-300 leading-relaxed">{step}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 断流年Tab：大定数理推流年（体系②马川断流年法诀）—— 世爻/动爻自动推导 + 逐流年 + 12流月 */
const SIXTY_JIAZI = Array.from({ length: 60 }, (_, i) => gzOf(i));

function RetroTab({ d }: { d: DadingResult }) {
  const ln = d.liunian;
  const [selGz, setSelGz] = useState<string | null>(null);
  const curGz = useMemo(() => yearGz(new Date().getFullYear()), []);
  const selected = selGz ?? curGz;

  // 优先取 runner 预计算的默认流年；未覆盖的 60 甲子按需即时重算（选流年联动重算）
  const computed = useMemo(() => {
    if (ln) {
      const pre = ln.years.find((y) => y.gz === selected);
      if (pre) return { base: ln, year: pre };
    }
    try {
      const r = calcDaDingLiuNian(d.pillars, d.gender, [selected]);
      return { base: r, year: r.years[0] ?? null };
    } catch {
      return null;
    }
  }, [ln, selected, d.pillars, d.gender]);

  if (!computed) {
    return (
      <div className="rounded-xl border p-6 text-center" style={CARD_STYLE}>
        <Calendar className="w-8 h-8 mx-auto mb-2 text-slate-600 opacity-30" />
        <p className="text-[12px] text-slate-500">断流年数据不可用</p>
        <p className="text-xs text-slate-600 mt-1">体系②（马川断流年法诀）推算失败，需先完成命盘排算</p>
      </div>
    );
  }
  const { base, year } = computed;
  const SY = base.shiYao;
  const DY = base.dongYao;

  return (
    <div className="flex flex-col gap-4">
      {/* 本命卦 + 世爻/动爻 + 本命数 */}
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-indigo-400" />
          大定数理推流年 · 体系②（马川《高级大定数理断流年法诀》· 严禁与体系①混用）
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60">
            <div className="text-xs text-slate-500">本命卦（河洛起卦）</div>
            <div className="text-2xl font-bold text-indigo-300 mt-0.5">{base.benMingGua}</div>
            <div className="text-[11px] font-mono text-slate-500">{base.benMingGuaUp}上{base.benMingGuaDn}下 · 六爻 {base.sixYao.join(" ")}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60">
            <div className="text-xs text-slate-500">世爻 · 动爻（自动推导）</div>
            <div className="text-[13px] font-bold text-amber-300 mt-0.5">世 {SY.pos}爻{SY.zhi}（{SY.wx}·配{SY.peiShu}）</div>
            <div className="text-[13px] font-bold text-emerald-300 mt-0.5">动 {DY.pos}爻{DY.zhi}（{DY.wx}·配{DY.peiShu}）</div>
            <div className="text-[11px] text-slate-600 mt-0.5">世爻=京房八宫{base.benMingGua}第{SY.pos}爻；动爻=日支{d.pillars.day[1]}定第{DY.pos}爻（马川规则）</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-900/60">
            <div className="text-xs text-slate-500">本命数</div>
            <div className="text-2xl font-bold text-amber-400 mt-0.5">{base.benMing}</div>
            <div className="text-[11px] font-mono text-slate-500">{base.benMingDetail}</div>
          </div>
        </div>
      </div>

      {/* 流年选择器 + 选定流年详批 */}
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
          <h4 className="text-xs font-bold text-slate-300">选定流年 · {selected}</h4>
          <select
            value={selected}
            onChange={(e) => setSelGz(e.target.value)}
            className="bg-slate-950/60 border border-slate-800 rounded-md text-xs px-2 py-1 text-slate-300 cursor-pointer outline-none"
            aria-label="流年干支选择"
          >
            {SIXTY_JIAZI.map((gz) => (
              <option key={gz} value={gz} className="bg-theme-card">{gz}</option>
            ))}
          </select>
        </div>
        {year ? (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
              <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
                <div className="text-[10px] text-slate-500">流命数</div>
                <div className="text-lg font-bold text-slate-200">{year.liuMing}</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
                <div className="text-[10px] text-slate-500">宫位</div>
                <div className="text-lg font-bold text-indigo-300">{year.gong}</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
                <div className="text-[10px] text-slate-500">流年秩数</div>
                <div className="text-lg font-bold text-amber-400">{year.zhiShu}</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
                <div className="text-[10px] text-slate-500">配天干</div>
                <div className="text-lg font-mono text-slate-200">{year.gan}</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
                <div className="text-[10px] text-slate-500">流年卦</div>
                <div className="text-lg font-bold text-indigo-300">{year.gua}</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60 text-center">
                <div className="text-[10px] text-slate-500">三元五音</div>
                <div className="text-lg font-bold text-emerald-300">{year.wuYin ?? "—"}</div>
              </div>
            </div>
            <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-900/60">
              <div className="text-[10px] text-slate-500 mb-1">大定流年数（偶吉奇凶 · 含义）</div>
              <div className="flex flex-wrap gap-1.5">
                {year.shu.length === 0 && <span className="text-[11px] text-slate-600">此流年无对应流年数（空）</span>}
                {year.shu.map((s) => (
                  <span
                    key={s.n}
                    className={`text-[11px] px-1.5 py-0.5 rounded border ${s.ji ? "text-emerald-400 bg-emerald-950/30 border-emerald-800/40" : "text-rose-400 bg-rose-950/30 border-rose-800/40"}`}
                    title={s.attr !== s.yi ? `属性：${s.attr}` : undefined}
                  >
                    {s.n}·{s.yi}
                    <span className="ml-1 opacity-70">{s.ji ? "吉" : "凶"}</span>
                  </span>
                ))}
              </div>
            </div>
            {year.shu.some((s) => s.attr !== s.yi) && (
              <div className="text-[10px] text-slate-600">注：24位组合属性 — {year.shu.filter((s) => s.attr !== s.yi).map((s) => `${s.n}=${s.attr}`).join("，")}</div>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500">该流年推算失败（{selected}）。</p>
        )}
      </div>

      {/* 12 流月断语表 */}
      <div className="rounded-xl border p-3" style={CARD_STYLE}>
        <h4 className="text-xs font-bold text-slate-300 mb-2">断流月（五虎遁年上起月，寅月起 · 流月秩数=流年秩数+流月错综数）</h4>
        {year ? (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-[11px] font-mono" style={{ minWidth: 860 }}>
              <thead>
                <tr className="text-slate-500 border-b border-theme">
                  <th className="text-left py-1.5 px-2 font-sans">流月</th>
                  <th className="text-center py-1.5 px-2 font-sans">秩数</th>
                  <th className="text-center py-1.5 px-2 font-sans">配天干</th>
                  <th className="text-center py-1.5 px-2 font-sans">流月卦</th>
                  <th className="text-center py-1.5 px-2 font-sans">大定流月数</th>
                  <th className="text-left py-1.5 px-2 font-sans">断流月诀</th>
                </tr>
              </thead>
              <tbody>
                {year.liuYue.map((m) => (
                  <tr key={m.yueGz} className="border-b border-theme-subtle">
                    <td className="py-1.5 px-2 text-slate-200 font-bold">{m.yueGz}</td>
                    <td className="py-1.5 px-2 text-center text-amber-400">{m.liuYueZhiShu}</td>
                    <td className="py-1.5 px-2 text-center text-slate-400">{m.gan}</td>
                    <td className="py-1.5 px-2 text-center text-indigo-300">{m.gua}</td>
                    <td className="py-1.5 px-2 text-center text-slate-300">
                      {m.liuYueShu.length ? m.liuYueShu.join("、") : "—"}
                    </td>
                    <td className="py-1.5 px-2 text-slate-400 leading-snug">
                      {m.jue.length > 0 ? (
                        m.jue.map((j, i) => <div key={i} className="text-rose-400/90">· {j}</div>)
                      ) : (
                        <span className="text-emerald-500/70">无关键凶诀命中（吉数主导）</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-slate-500">需先选定一个可推算的流年。</p>
        )}
      </div>
    </div>
  );
}

export default function DadingPanel({ dadingResult, dadingError }: DadingPanelProps) {
  const [tab, setTab] = useState<TabKey>("core");

  if (!dadingResult) {
    return (
      <div className="flex flex-col gap-4">
        <div className="border-b border-theme pb-2">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-indigo-400" />大定神数
          </h3>
        </div>
        <EmptyState error={dadingError} />
      </div>
    );
  }

  const d = dadingResult;
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const dadingEventWindows = useMemo(
    () => (d ? dadingFlowToEventWindows(d.flow) : []),
    [d],
  );
  const dadingMonthlyWindows = useMemo(
    // 多层同向口径：传入流年层事件窗，流月仅作同年同域流年窗的应期定位
    () => (d?.liunian ? dadingMonthlyToEventWindows(d.liunian, undefined, currentYear, dadingEventWindows) : []),
    [d, currentYear, dadingEventWindows],
  );

  return (
    <div className="flex flex-col gap-4">
      {/* 顶部标题 */}
      <div className="border-b border-theme pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-indigo-400" />
            大定神数 · 《大定新编》分宫照策法
          </h3>
          <div className="flex items-center gap-1 bg-slate-950/50 rounded-lg p-0.5 border border-slate-800/60">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`text-xs px-2 py-1 rounded-md transition-colors ${
                  tab === key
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
          四柱 {d.pillars.year} {d.pillars.month} {d.pillars.day} {d.pillars.hour} · {d.gender}命 · 五合一移植
        </p>
      </div>

      {tab === "core" && <CoreTab d={d} />}
      {tab === "luck" && <LuckTab d={d} />}
      {tab === "nine" && <NineTab d={d} />}
      {tab === "shensha" && <ShenshaTab d={d} />}
      {tab === "kinship" && <KinshipTab d={d} />}
      {tab === "huntian" && <HuntianTab d={d} />}
      {tab === "shaozi" && <ShaoziTab d={d} />}
      {tab === "tieban" && <TiebanTab d={d} />}
      {tab === "calcSteps" && <CalcStepsTab d={d} />}
      {tab === "retro" && <RetroTab d={d} />}
      {tab === "events" && (
        <div className="flex flex-col gap-3">
          <p className="text-[10px] text-slate-500 leading-relaxed">
            口径：大定流年判级为分级权威源，事件域由合成条文关键词即时映射（大定条文无独立 ID 打标通道）。
            流月级窗口基于断流月诀命中条文（权威规则库），概率在年级基础上乘 0.7 衰减。
          </p>
          <EventTimeline events={dadingEventWindows} title="🧭 大定流年应期（年级窗口·84 年全周期·渐进加载全量）" maxItems={36} loadStep={48} minProbability={0.45} />
          {dadingMonthlyWindows.length > 0 && (
            // 大定流月概率量程为 base×0.7（≤0.30），结构性低于融合出口线 0.45，故不设显示门槛；
            // 数量由多层同向口径控制（yearlySupport：仅同年同域流年窗的应期定位才出窗）
            <EventTimeline events={dadingMonthlyWindows} title="📅 大定三盘流月应期（月级窗口·10 年×12 月）" maxItems={36} />
          )}
        </div>
      )}
    </div>
  );
}
