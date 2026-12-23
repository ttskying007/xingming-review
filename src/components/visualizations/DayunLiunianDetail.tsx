/**
 * 大运流年详批面板
 * 每步大运展开显示：十神、神煞、用神匹配、与原局关系、逐年评分
 */

import React, { useMemo, useState } from "react";
import type { BaziScoring, DayunScore } from "../../engine/bazi/bazi_scoring.ts";
import type { DayunDetail } from "../../engine/bazi/bazi_dayun_detail.ts";
import type { DayunDetailEnhanced } from "../../engine/bazi/bazi_dayun_full_report.ts";
import type { BaziChart } from "../../engine/bazi/bazi_engine.ts";
import { splitDayunHalves } from "../../engine/bazi/bazi_dayun_split.ts";
import { analyzeDayunLiunianInteraction, type DayunLiunianInteraction } from "../../engine/bazi/geju_dayun_interaction.ts";
import { liunianPillarFanyinHits } from "../../engine/bazi/bazi_dayun_full_report.ts"; // B2636 四柱天克地冲单源
import type { ShenshaResult } from "../../engine/bazi/shensha_calc.ts";
import { calcDynamicShensha } from "../../engine/bazi/shensha_batch.ts";
import { LUCK_COLORS } from "../../constants/colors.ts";
import { SHENSHA_CATEGORY_COLORS } from "../BaziRelationGraphViews.tsx";
import ShenshaBatchView from "../common/ShenshaBatchView.tsx";

// ── 关系检测常量 ──
const EL: Record<string, string> = {
  "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土",
  "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水",
  "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土",
  "巳": "火", "午": "火", "未": "土", "申": "金", "酉": "金",
  "戌": "土", "亥": "水",
};
const SHENG: Record<string, string> = { "金": "水", "水": "木", "木": "火", "火": "土", "土": "金" };
const KE: Record<string, string> = { "金": "木", "木": "土", "土": "水", "水": "火", "火": "金" };
const GAN_HE: [string, string][] = [["甲", "己"], ["乙", "庚"], ["丙", "辛"], ["丁", "壬"], ["戊", "癸"]];
const ZHI_LIUHE: [string, string][] = [["子", "丑"], ["寅", "亥"], ["卯", "戌"], ["辰", "酉"], ["巳", "申"], ["午", "未"]];
const ZHI_CHONG: [string, string][] = [["子", "午"], ["丑", "未"], ["寅", "申"], ["卯", "酉"], ["辰", "戌"], ["巳", "亥"]];
const ZHI_HAI: Record<string, string> = { "子": "未", "丑": "午", "寅": "巳", "卯": "辰", "辰": "卯", "巳": "寅", "午": "丑", "未": "子", "申": "亥", "酉": "戌", "戌": "酉", "亥": "申" };
const ZHI_PO: [string, string][] = [["子", "酉"], ["丑", "辰"], ["寅", "亥"], ["卯", "午"], ["巳", "申"], ["未", "戌"]];
const ZHI_XING: { z: string[]; name: string }[] = [
  { z: ["寅", "巳", "申"], name: "无恩之刑" }, { z: ["丑", "戌", "未"], name: "恃势之刑" },
];
const ZHI_XING2: [string, string][] = [["子", "卯"]];

interface RelItem { label: string; type: string; color: string; }

function detectGanRel(g1: string, g2: string): string {
  for (const [a, b] of GAN_HE) if ((g1 === a && g2 === b) || (g1 === b && g2 === a)) return "合";
  const e1 = EL[g1], e2 = EL[g2];
  if (e1 && e2) {
    if (KE[e1] === e2) return "克";
    if (KE[e2] === e1) return "被克";
    if (SHENG[e1] === e2) return "生";
    if (SHENG[e2] === e1) return "被生";
  }
  return "比";
}

function detectZhiRel(z1: string, z2: string): string {
  for (const [a, b] of ZHI_CHONG) if ((z1 === a && z2 === b) || (z1 === b && z2 === a)) return "冲";
  for (const [a, b] of ZHI_LIUHE) if ((z1 === a && z2 === b) || (z1 === b && z2 === a)) return "六合";
  for (const grp of ZHI_XING) if (grp.z.includes(z1) && grp.z.includes(z2) && z1 !== z2) return "刑";
  for (const [a, b] of ZHI_XING2) if ((z1 === a && z2 === b) || (z1 === b && z2 === a)) return "刑";
  if (ZHI_HAI[z1] === z2) return "害";
  for (const [a, b] of ZHI_PO) if ((z1 === a && z2 === b) || (z1 === b && z2 === a)) return "破";
  if (z1 === z2) return "伏吟";
  return "";
}

const REL_COLOR: Record<string, string> = {
  "合": "#51cf66", "六合": "#51cf66", "被生": "#4a9eff", "生": "#4a9eff",
  "克": "#ff6b6b", "被克": "#ff6b6b", "冲": "#ff4444", "刑": "#ffa94d",
  "害": "#868e96", "破": "#FF6B6B", "伏吟": "#9b59b6", "比": "#94a3b8",
};

function buildThreeLayerRels(
  lnGZ: string, dayunGZ: string, chart: BaziChart
): RelItem[] {
  if (lnGZ.length < 2 || dayunGZ.length < 2) return [];
  const lnGan = lnGZ[0], lnZhi = lnGZ[1];
  const dyGan = dayunGZ[0], dyZhi = dayunGZ[1];
  const pillars = [chart.year, chart.month, chart.day, chart.hour];
  const labels = ["年", "月", "日", "时"];
  const items: RelItem[] = [];

  // 流年 ↔ 原局
  for (let i = 0; i < 4; i++) {
    const gr = detectGanRel(lnGan, pillars[i].gan);
    const zr = detectZhiRel(lnZhi, pillars[i].zhi);
    if (gr && gr !== "比") items.push({ label: `${lnGan}与${labels[i]}干${pillars[i].gan}：${gr}`, type: gr, color: REL_COLOR[gr] || "#94a3b8" });
    if (zr) items.push({ label: `${lnZhi}与${labels[i]}支${pillars[i].zhi}：${zr}`, type: zr, color: REL_COLOR[zr] || "#94a3b8" });
  }
  // 流年 ↔ 大运
  const grDy = detectGanRel(lnGan, dyGan);
  const zrDy = detectZhiRel(lnZhi, dyZhi);
  if (grDy && grDy !== "比") items.push({ label: `${lnGan}与大运${dyGan}：${grDy}`, type: grDy, color: REL_COLOR[grDy] || "#94a3b8" });
  if (zrDy) items.push({ label: `${lnZhi}与大运${dyZhi}：${zrDy}`, type: zrDy, color: REL_COLOR[zrDy] || "#94a3b8" });
  return items;
}

function getOverallTag(rels: RelItem[]): { text: string; color: string } {
  const types = new Set(rels.map(r => r.type));
  if (types.has("冲") && types.has("克")) return { text: "天克地冲→动荡年", color: "#ff4444" };
  if (types.has("冲")) return { text: "逢冲→变动年", color: "#ff6b6b" };
  if (types.has("合") || types.has("六合")) return { text: "逢合→和谐年", color: "#51cf66" };
  if (types.has("刑")) return { text: "逢刑→纷争年", color: "#ffa94d" };
  return { text: "关系平和", color: "#94a3b8" };
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface DayunLiunianDetailProps {
  scoring: BaziScoring;
  chart: BaziChart;
}

// ── 神煞颜色 ─────────────────────────────────────────────────────────────────

const SHENSHA_COLOR: Record<string, { bg: string; border: string; text: string }> = {
  "天乙贵人": { bg: "rgba(34,197,94,0.12)",  border: "rgba(34,197,94,0.35)",  text: "#4ade80" },
  "驿马":    { bg: "rgba(59,130,246,0.12)", border: "rgba(59,130,246,0.35)", text: "#60a5fa" },
  "桃花":    { bg: "rgba(236,72,153,0.12)", border: "rgba(236,72,153,0.35)", text: "#f472b6" },
  "羊刃":    { bg: "rgba(239,68,68,0.12)",  border: "rgba(239,68,68,0.35)",  text: "#f87171" },
  "空亡":    { bg: "rgba(148,163,184,0.12)",border: "rgba(148,163,184,0.35)",text: "#94a3b8" },
  "华盖":    { bg: "rgba(168,85,247,0.12)", border: "rgba(168,85,247,0.35)", text: "#c084fc" },
  "禄神":    { bg: "rgba(234,179,8,0.12)",  border: "rgba(234,179,8,0.35)",  text: "#fbbf24" },
  "将星":    { bg: "rgba(249,115,22,0.12)", border: "rgba(249,115,22,0.35)", text: "#fb923c" },
  "文昌":    { bg: "rgba(14,165,233,0.12)", border: "rgba(14,165,233,0.35)", text: "#38bdf8" },
  "红鸾":    { bg: "rgba(244,114,182,0.12)",border: "rgba(244,114,182,0.35)",text: "#f472b6" },
  "天喜":    { bg: "rgba(251,146,60,0.12)", border: "rgba(251,146,60,0.35)", text: "#fb923c" },
};
const SHENSHA_DEFAULT = { bg: "rgba(148,163,184,0.08)", border: "rgba(148,163,184,0.2)", text: "#94a3b8" };

/** 神煞徽章（301 库分类配色，HTML 版） */
function ShenshaChip({ s }: { s: ShenshaResult }) {
  const c = SHENSHA_CATEGORY_COLORS[s.category] ?? "#94a3b8";
  return (
    <span
      className="text-[11px] px-1.5 py-0.5 rounded font-sans"
      style={{ backgroundColor: `${c}1c`, border: `1px solid ${c}4d`, color: c }}
    >
      {s.name}
    </span>
  );
}

// ── 用神匹配色 ───────────────────────────────────────────────────────────────

const YONGSHEN_COLOR: Record<string, { bg: string; text: string }> = {
  "喜": { bg: "rgba(34,197,94,0.15)",  text: "#4ade80" },
  "忌": { bg: "rgba(239,68,68,0.15)",  text: "#f87171" },
  "闲": { bg: "rgba(148,163,184,0.1)", text: "#94a3b8" },
  "仇": { bg: "rgba(251,146,60,0.12)", text: "#fb923c" },
};

// ── 评分颜色 ─────────────────────────────────────────────────────────────────

function scoreColor(score: number): string {
  if (score >= 70) return LUCK_COLORS['大吉'];
  if (score >= 55) return LUCK_COLORS['吉'];
  if (score >= 40) return LUCK_COLORS['平'];
  return LUCK_COLORS['大凶'];
}

// ── 流年关系展开面板 ──

function YearlyRelPanel({ lnGZ, dayunGZ, chart }: { lnGZ: string; dayunGZ: string; chart: BaziChart }) {
  const [open, setOpen] = useState(false);
  const rels = buildThreeLayerRels(lnGZ, dayunGZ, chart);
  if (rels.length === 0) return null;
  const overall = getOverallTag(rels);
  return (
    <div className="relative flex-shrink-0">
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        className="text-[10px] px-1.5 py-0.5 rounded border cursor-pointer transition-colors"
        style={{
          borderColor: open ? "rgba(255,215,0,0.4)" : "rgba(255,255,255,0.1)",
          color: open ? "#ffd700" : "#666",
          background: open ? "rgba(255,215,0,0.1)" : "transparent",
        }}
        title="查看三层关系"
      >
        {open ? "▲" : "▼"}
      </button>
      {open && (
        <div
          className="absolute right-0 top-full mt-1 z-50 rounded-lg border p-2 shadow-lg"
          style={{
            backgroundColor: "rgba(10,10,31,0.96)",
            borderColor: "rgba(255,215,0,0.15)",
            minWidth: 260,
          }}
        >
          <div className="text-[11px] font-bold text-amber-300 mb-1">
            流年{lnGZ} ←→ 大运{dayunGZ} ←→ 原局
          </div>
          <div className="flex flex-col gap-0.5">
            {rels.map((r, i) => (
              <div key={i} className="text-[11px] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: r.color }} />
                <span className="text-slate-200">{r.label}</span>
                <span className="text-[10px] px-1 rounded font-bold" style={{ color: r.color, backgroundColor: `${r.color}20` }}>
                  {r.type}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-1 pt-1 border-t border-slate-800 text-[11px] font-bold" style={{ color: overall.color }}>
            综合：{overall.text}
          </div>
        </div>
      )}
    </div>
  );
}

// ── 能量链徽章（0.7/0.3 合成评分相对大运分的能量增减，展开显示完整文字链） ──

function EnergyChainBadge({ inter, dayunScore }: { inter: DayunLiunianInteraction; dayunScore: number }) {
  const [open, setOpen] = useState(false);
  const delta = inter.score - dayunScore;
  const last = inter.relChain[inter.relChain.length - 1];
  if (!last) return null;
  const up = delta > 0;
  return (
    <div className="flex-shrink-0">
      <button
        className="text-[10px] px-1.5 py-0.5 rounded font-mono font-bold"
        style={{
          backgroundColor: up ? "rgba(34,197,94,0.12)" : delta < 0 ? "rgba(239,68,68,0.12)" : "rgba(148,163,184,0.1)",
          border: `1px solid ${up ? "rgba(34,197,94,0.35)" : delta < 0 ? "rgba(239,68,68,0.35)" : "rgba(148,163,184,0.2)"}`,
          color: up ? "#4ade80" : delta < 0 ? "#f87171" : "#94a3b8",
        }}
        onClick={() => setOpen(!open)}
        title={last}
      >
        ⚡{delta >= 0 ? "+" : ""}{delta}
      </button>
      {open && (
        <div className="mt-1 text-[10px] leading-relaxed text-slate-300 bg-slate-950/70 border border-slate-700 rounded px-2 py-1.5 whitespace-pre-wrap break-all">
          {inter.relChain.map((c, idx) => (
            <div key={idx} className={idx === inter.relChain.length - 1 ? "text-amber-300/90" : ""}>
              {c}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── 单步大运卡片 ─────────────────────────────────────────────────────────────

function DayunCard({
  detail,
  ds,
  stepIndex,
  defaultOpen,
  chart,
  interByYear,
}: {
  detail?: DayunDetail | DayunDetailEnhanced;
  ds: DayunScore;
  stepIndex: number;
  defaultOpen: boolean;
  chart: BaziChart;
  /** 逐年相互作用链（年份 → 引擎输出），含 0.7/0.3 合成评分与⑤能量链 */
  interByYear?: Map<number, DayunLiunianInteraction>;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const gz = detail?.dayunGanZhi ?? ds.ganZhi;
  const score = detail?.score ?? ds.score;
  const color = scoreColor(score);

  // 大运神煞（301 库）：上/下运共享同一组大运柱神煞（splitDayunHalves 内部 calcShensha dayun 维度）
  const halves = splitDayunHalves(gz, chart);
  const shang = halves[0];
  const xia = halves[1];
  const dayunShensha = shang?.shensha ?? [];

  // 逐年流年神煞（流年维度 301 库动态神煞）：干支 → 命中列表
  const liunianShenshaByYear = useMemo(() => {
    const map = new Map<string, ShenshaResult[]>();
    if (!detail) return map;
    for (const yr of detail.yearlyOverview) {
      if (yr.liunianGanZhi.length < 2) continue;
      map.set(
        yr.liunianGanZhi,
        calcDynamicShensha(chart, {
          liunian: { gan: yr.liunianGanZhi[0], zhi: yr.liunianGanZhi[1] },
        }).filter((r) => r.dim === "liunian"),
      );
    }
    return map;
  }, [detail, chart]);

  // B2636：流年对年/月/时柱天克地冲命中（引擎 liunianPillarFanyinHits 单源）——干支 → 命中列表
  const pillarFanyinByYear = useMemo(() => {
    const map = new Map<string, ReturnType<typeof liunianPillarFanyinHits>>();
    if (!detail) return map;
    for (const yr of detail.yearlyOverview) {
      if (yr.liunianGanZhi.length < 2) continue;
      const hits = liunianPillarFanyinHits(yr.liunianGanZhi[0], yr.liunianGanZhi[1], chart);
      if (hits.length > 0) map.set(yr.liunianGanZhi, hits);
    }
    return map;
  }, [detail, chart]);

  // 用神匹配
  const yMatch = detail?.yongshenMatch;
  const ysColor = yMatch ? (YONGSHEN_COLOR[yMatch] ?? YONGSHEN_COLOR["闲"]) : null;

  // 十神
  const shishen = detail
    ? `${detail.dayunShishen}/${detail.dayunDizhiShishen}`
    : "";

  // 关系摘要
  const relations = detail
    ? [detail.relations.withYear, detail.relations.withMonth, detail.relations.withDay, detail.relations.withHour]
        .filter(Boolean)
    : [];

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        borderColor: open ? "rgba(255,215,0,0.2)" : "rgba(255,255,255,0.06)",
        backgroundColor: "rgba(255,255,255,0.018)",
        transition: "border-color 0.2s",
      }}
    >
      {/* 标题栏（可折叠） */}
      <button
        className="w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-white/[0.03] transition-colors"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        {/* 步序号 */}
        <span
          className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold"
          style={{
            backgroundColor: "rgba(255,215,0,0.1)",
            color: "#ffd700",
            border: "1px solid rgba(255,215,0,0.25)",
          }}
        >
          {stepIndex + 1}
        </span>

        {/* 干支+年龄 */}
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold text-amber-300 font-serif">{gz}</span>
            <span className="text-xs text-slate-400 font-mono">
              {ds.startAge}-{ds.endAge}岁
            </span>
          </div>
          {/* 摘要行（折叠时可见） */}
          {!open && (
            <div className="flex items-center gap-1.5 mt-0.5 text-xs text-slate-400">
              {shishen && <span className="text-slate-300">十神:{shishen}</span>}
              {ysColor && (
                <span
                  className="px-1 py-px rounded font-bold"
                  style={{ backgroundColor: ysColor.bg, color: ysColor.text }}
                >
                  {yMatch}
                </span>
              )}
              {dayunShensha.slice(0, 3).map((s) => (
                <ShenshaChip key={s.id} s={s} />
              ))}
              {/* B4824：神煞只列前 3 个 —— +N 徽标 */}
              {dayunShensha.length > 3 && (
                <span className="text-[11px] text-slate-500 px-1" title={dayunShensha.slice(3).map((s) => s.name).join('、')} data-testid="dayun_shensha_more">
                  +{dayunShensha.length - 3}
                </span>
              )}
            </div>
          )}
        </div>

        {/* 评分 */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="flex flex-col items-end">
            <span className="text-2xl font-bold font-mono leading-none" style={{ color }}>
              {score}
            </span>
            <span className="text-[10px] text-slate-500">/100</span>
          </div>
          {/* 箭头 */}
          <span
            className="text-slate-500 text-xs transition-transform"
            style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}
          >
            ▸
          </span>
        </div>
      </button>

      {/* 展开内容 */}
      {open && (
        <div className="px-3 pb-3 border-t border-[#1a1a3e]">
          {/* 第一行：十神+神煞+用神 */}
          <div className="flex flex-wrap gap-1.5 py-2">
            {shishen && (
              <span className="text-xs px-2 py-0.5 rounded bg-amber-950/30 border border-amber-800/30 text-amber-300 font-bold">
                十神：{shishen}
              </span>
            )}
            {ysColor && yMatch && (
              <span
                className="text-xs px-2 py-0.5 rounded font-bold"
                style={{ backgroundColor: ysColor.bg, color: ysColor.text }}
              >
                用神：{yMatch}
              </span>
            )}
          </div>

          {/* 上运/下运细分：天干主前5年（上运）/ 地支主后5年（下运），大运神煞切 301 库 */}
          <div className="flex flex-col gap-1 py-2 border-t border-[#1a1a3e]">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/40 border border-emerald-700/40 text-emerald-400 font-bold">
                上运 {ds.startAge}-{ds.startAge + 4}岁
              </span>
              <span className="text-[10px] text-slate-400">天干{shang?.gan || "—"}主政</span>
              <span className="text-[10px] text-slate-300">
                主管十神：<span className="text-amber-300 font-bold">{shang?.dominantTenGod || "—"}</span>
              </span>
              {/* 上运神煞群批：十神+吉煞/凶煞/中性和（优先级排序） */}
              {dayunShensha.length > 0 && (
                <ShenshaBatchView hits={dayunShensha} compact showVerdict />
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-950/40 border border-purple-700/40 text-purple-400 font-bold">
                下运 {ds.startAge + 5}-{ds.endAge}岁
              </span>
              <span className="text-[10px] text-slate-400">地支{xia?.zhi || "—"}主政</span>
              <span className="text-[10px] text-slate-300">
                主管十神：<span className="text-amber-300 font-bold">{xia?.dominantTenGod || "—"}</span>
              </span>
            </div>
            {dayunShensha.length > 0 && (
              <div className="pt-0.5">
                <span className="text-[10px] text-slate-500 mr-1">大运神煞：</span>
                <ShenshaBatchView hits={dayunShensha} showVerdict showDesc />
              </div>
            )}
          </div>

          {/* 与原局关系 */}
          {relations.length > 0 && (
            <div className="mb-2">
              <div className="text-[11px] text-slate-400 mb-1">与原局关系</div>
              <div className="flex flex-wrap gap-1">
                {relations.map((r, i) => (
                  <span
                    key={i}
                    className="text-xs px-1.5 py-0.5 rounded bg-slate-900/60 border border-slate-800 text-slate-200 font-mono"
                  >
                    {r}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 十神组合分析 */}
          {detail?.shishenAnalysis && (
            <p className="text-sm text-slate-300 mb-2 leading-relaxed">
              {detail.shishenAnalysis}
            </p>
          )}

          {/* 逐年明细 */}
          {detail && detail.yearlyOverview.length > 0 && (
            <div className="mt-1">
              <div className="text-[11px] text-slate-400 mb-1.5">逐年流年</div>
              <div className="grid grid-cols-1 gap-1">
                {detail.yearlyOverview.map((yr, i) => {
                  const inter = interByYear?.get(yr.year);
                  const shownScore = inter?.score ?? yr.score;
                  const yrColor = scoreColor(shownScore);
                  return (
                    <div
                      key={i}
                      className="flex flex-col gap-1 text-xs px-2 py-1.5 rounded bg-slate-950/50 border border-slate-800"
                    >
                      <div className="flex items-center gap-2">
                        {/* 年份 */}
                        <span className="text-slate-300 font-mono w-12 flex-shrink-0 text-sm font-bold">{yr.year}</span>
                        {/* 流年干支 */}
                        <span className="text-amber-300 font-bold font-serif w-12 flex-shrink-0 text-sm">
                          {yr.liunianGanZhi}
                        </span>
                        {/* 年龄 */}
                        <span className="text-slate-400 font-mono w-10 flex-shrink-0">{yr.age}岁</span>
                        {/* 进度条 */}
                        <div className="flex-1 min-w-[40px] bg-slate-900 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-1.5 rounded-full transition-all"
                            style={{
                              width: `${Math.max(0, Math.min(100, shownScore))}%`,
                              backgroundColor: yrColor,
                            }}
                          />
                        </div>
                        {/* 评分（大运×0.7 + 流年×0.3 合成） */}
                        <span className="font-mono font-bold w-8 text-right flex-shrink-0 text-sm" style={{ color: yrColor }}>
                          {shownScore}
                        </span>
                        {/* 摘要 */}
                        <span className="text-slate-300 truncate flex-1 min-w-0 text-sm" title={yr.summary}>
                          {yr.summary}
                        </span>
                        {/* 能量链徽章（合成评分相对大运分的能量增减） */}
                        {inter && (
                          <EnergyChainBadge inter={inter} dayunScore={ds.score} />
                        )}
                        {/* 三层关系展开按钮 */}
                        <YearlyRelPanel
                          lnGZ={yr.liunianGanZhi}
                          dayunGZ={detail.dayunGanZhi}
                          chart={chart}
                        />
                      </div>
                      {/* 流年神煞（流年维度 301 库动态神煞） */}
                      {(() => {
                        const lnShensha = liunianShenshaByYear.get(yr.liunianGanZhi) ?? [];
                        if (lnShensha.length === 0) return null;
                        return (
                          <div className="pl-0.5">
                            <span className="text-[10px] text-slate-500 mr-1">流年神煞：</span>
                            <ShenshaBatchView hits={lnShensha} compact showVerdict />
                          </div>
                        );
                      })()}
                      {/* B2632：流年×大运天克地冲（反吟级）警示行 */}
                      {yr.dayunInteraction?.isTianKeDiChong && yr.dayunInteraction.fanyinNote && (
                        <div className="pl-0.5 text-[10px] text-rose-400 font-medium" title={yr.dayunInteraction.fanyinNote}>
                          ⚡ 反吟（天克地冲）：流年{yr.liunianGanZhi}与大运{detail.dayunGanZhi}干支互冲互克——返吟伏吟，哭泣淋淋（神峰通考）
                        </div>
                      )}
                      {/* B2636：流年对年/月/时柱天克地冲警示行（渊海子平提纲语证） */}
                      {(pillarFanyinByYear.get(yr.liunianGanZhi) ?? []).length > 0 && (
                        <div className="pl-0.5 text-[10px] text-rose-400/90">
                          ⚡ 天克地冲（四柱）：流年{yr.liunianGanZhi}
                          {(pillarFanyinByYear.get(yr.liunianGanZhi) ?? []).map((h) => (
                            <span key={h.pillar} className="ml-1">
                              冲{h.pillar}（{h.keDirection}{h.isTiGang ? '·提纲' : ''}）
                            </span>
                          ))}
                          ——冲破提纲多亏父母，防六亲宫位波动（渊海子平）
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 无detail时的yearlyScores降级 */}
          {!detail && ds.yearlyScores.length > 0 && (
            <div className="mt-1">
              <div className="text-[11px] text-slate-400 mb-1.5">逐年评分</div>
              <div className="flex gap-1 items-end h-12">
                {ds.yearlyScores.map((s, i) => {
                  const c = scoreColor(s);
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                      <span className="text-[11px] font-mono text-slate-400">{s}</span>
                      <div
                        className="w-full rounded-t"
                        style={{
                          height: `${Math.max(2, (s / 100) * 36)}px`,
                          backgroundColor: c,
                          opacity: 0.85,
                        }}
                      />
                      <span className="text-[11px] text-slate-500">
                        {ds.startAge + i}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 总结+建议 */}
          {detail && (
            <div className="mt-2 pt-2 border-t border-[#1a1a3e] grid grid-cols-1 gap-1.5">
              {detail.summary && (
                <p className="text-sm text-slate-200 leading-relaxed">{detail.summary}</p>
              )}
              {detail.advice && (
                <p className="text-sm text-amber-400/90 leading-relaxed italic">{detail.advice}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── 主组件 ────────────────────────────────────────────────────────────────────

export default function DayunLiunianDetail({ scoring, chart }: DayunLiunianDetailProps) {
  const dayunScores = scoring.dayunScores ?? [];
  const dayunDetails = scoring.dayunDetails ?? [];

  // 逐年相互作用链（大运×流年，含 0.7/0.3 合成评分与⑤能量链）：年份 → 引擎输出
  const interByYear = useMemo(() => {
    const map = new Map<number, DayunLiunianInteraction>();
    for (const d of dayunDetails) {
      for (const yr of d.yearlyOverview) {
        const r = analyzeDayunLiunianInteraction(chart, scoring, yr.year);
        if (r) map.set(yr.year, r);
      }
    }
    return map;
  }, [chart, scoring, dayunDetails]);

  // 当前年龄（估算：取第一步大运起始年龄推算出生年偏移）
  const currentAge = (() => {
    if (!chart.majorLucks || chart.majorLucks.length === 0) return -1;
    const now = new Date().getFullYear();
    // 用majorLucks[0]的startYear推算
    const birthYear = chart.majorLucks[0].startYear - chart.majorLucks[0].age;
    return now - birthYear;
  })();

  if (dayunScores.length === 0) {
    return (
      <div className="text-center text-slate-500 text-xs py-8">暂无大运流年数据</div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* 顶部图例 */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pb-1 border-b border-[#1a1a3e]">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> ≥70 吉
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-lime-400 inline-block" /> 55-69 平
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" /> 40-54 动
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> &lt;40 凶
        </span>
        {currentAge > 0 && (
          <span className="ml-auto text-slate-400 font-mono text-xs">当前 {currentAge} 岁</span>
        )}
      </div>

      {/* 各步大运卡片 */}
      {dayunScores.map((ds, i) => {
        const detail = dayunDetails.find(d => d.dayunGanZhi === ds.ganZhi) ?? dayunDetails[i];
        // 当前大运默认展开
        const isCurrent =
          currentAge > 0 && currentAge >= ds.startAge && currentAge <= ds.endAge;
        return (
          <React.Fragment key={i}>
            <DayunCard
              detail={detail}
              ds={ds}
              stepIndex={i}
              defaultOpen={isCurrent}
              chart={chart}
              interByYear={interByYear}
            />
          </React.Fragment>
        );
      })}
    </div>
  );
}
