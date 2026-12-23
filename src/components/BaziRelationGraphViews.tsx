/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 五行生克关系图 · 多视图组件集 (BaziRelationGraphViews)
 *
 * 原局全景视图（BaziRelationGraph.tsx 保留）之外的三个独立 SVG 视图：
 *   1. DayunOverviewView  大运纵览：全部大运时间轴 + 上/下运分段 + 运↔命连线 + 神煞徽章
 *   2. LiunianDetailView  流年详析：流年↔大运↔原局三层互动 + 神煞/十神/评估面板
 *   3. ChongkeMatrixView  冲克总览：8 柱位 × 各步大运 关系色块矩阵
 *
 * 本文件不依赖 BaziRelationGraph.tsx 内部实现（避免循环依赖），
 * 关系常量表为等价复制，颜色体系与主图保持一致。
 */

import React, { useEffect, useMemo, useState } from "react";
import type { BaziChart } from "../engine/bazi/bazi_engine.ts";
import { getTenGod, findGanzhiIndex, get60Ganzhi } from "../engine/bazi/bazi_engine.ts";
import type { BaziScoring } from "../engine/bazi/bazi_scoring.ts";
import { splitDayunHalves, type DayunHalf } from "../engine/bazi/bazi_dayun_split.ts";
import { analyzeDayunLiunianInteraction, TENGOD_JI, TENGOD_XIONG } from "../engine/bazi/geju_dayun_interaction.ts";
import { calcShensha, type ShenshaResult } from "../engine/bazi/shensha_calc.ts";
import { WUXING_COLORS, SHISHEN_COLORS } from "../constants/colors.ts";
import { BRANCHES } from "../engine/constants.ts";

// ═══════════════════════════════════════════
// 关系常量表（与 BaziRelationGraph.tsx 等价）
// ═══════════════════════════════════════════

const SHENG: Record<string, string> = {
  "金": "水", "水": "木", "木": "火", "火": "土", "土": "金",
};
const KE: Record<string, string> = {
  "金": "木", "木": "土", "土": "水", "水": "火", "火": "金",
};
const GAN_HE: [string, string][] = [
  ["甲", "己"], ["乙", "庚"], ["丙", "辛"], ["丁", "壬"], ["戊", "癸"],
];
const ZHI_LIUHE: [string, string][] = [
  ["子", "丑"], ["寅", "亥"], ["卯", "戌"], ["辰", "酉"], ["巳", "申"], ["午", "未"],
];
const ZHI_LIUCHONG: [string, string][] = [
  ["子", "午"], ["丑", "未"], ["寅", "申"], ["卯", "酉"], ["辰", "戌"], ["巳", "亥"],
];
const ZHI_SANXING: { z: string[]; name: string }[] = [
  { z: ["寅", "巳", "申"], name: "寅巳申无恩之刑" },
  { z: ["丑", "戌", "未"], name: "丑戌未恃势之刑" },
];
const ZHI_XING2: [string, string][] = [["子", "卯"]];
const ZHI_ZIXING = ["辰", "午", "酉", "亥"];
const ZHI_HAI: Record<string, string> = {
  "子": "未", "丑": "午", "寅": "巳", "卯": "辰",
  "辰": "卯", "巳": "寅", "午": "丑", "未": "子",
  "申": "亥", "酉": "戌", "戌": "酉", "亥": "申",
};
const ZHI_LIUPO: [string, string][] = [
  ["子", "酉"], ["丑", "辰"], ["寅", "亥"], ["卯", "午"], ["巳", "申"], ["未", "戌"],
];
const EL: Record<string, string> = {
  "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土",
  "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水",
  "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土",
  "巳": "火", "午": "火", "未": "土", "申": "金", "酉": "金",
  "戌": "土", "亥": "水",
};

const COLORS = {
  he:   "#51cf66", // 合 - 绿色实线
  sheng:"#4a9eff", // 生 - 蓝色实线
  ke:   "#ff6b6b", // 克 - 红色实线
  chong:"#ff4444", // 冲 - 红色实线
  xing: "#ffa94d", // 刑 - 橙色虚线
  hai:  "#9b59b6", // 害 - 紫色点线
  po:   "#f783ac", // 破 - 粉色点线
};

const DASH_ARRAYS: Record<string, string | undefined> = {
  solid: undefined,
  dashed: "6,3",
  dotted: "2,3",
};

/** 五行色 */
function elColor(el: string): string {
  return WUXING_COLORS[el] || "#ccc";
}

// ═══════════════════════════════════════════
// 共享辅助
// ═══════════════════════════════════════════

/** 大运条目（与主图 DayunItem 等价） */
export interface DayunItem {
  ganzhi: string;
  age: number; // startAge
}

/** 单条关系信息 */
export interface RelInfo {
  name: string;
  desc: string;
  color: string;
  lineStyle: "solid" | "dashed" | "dotted";
  /** 关系类型 */
  kind: "he" | "chong" | "xing" | "zixing" | "hai" | "po" | "ke" | "sheng" | "bi" | "fuyin";
  /** 优先级（越小越强，用于连线取舍） */
  priority: number;
}

/** 天干两两关系（合/生/克/比） */
export function ganPairRel(g1: string, g2: string): RelInfo | null {
  if (!g1 || !g2) return null;
  if (g1 === g2) return { name: `${g1}${g2}比`, desc: "比和", color: "#9ca3af", lineStyle: "solid", kind: "bi", priority: 9 };
  for (const [a, b] of GAN_HE) {
    if ((g1 === a && g2 === b) || (g1 === b && g2 === a))
      return { name: `${g1}${g2}合`, desc: "天干五合", color: COLORS.he, lineStyle: "solid", kind: "he", priority: 2 };
  }
  const e1 = EL[g1], e2 = EL[g2];
  if (SHENG[e1] === e2) return { name: `${g1}生${g2}`, desc: "相生", color: COLORS.sheng, lineStyle: "solid", kind: "sheng", priority: 8 };
  if (SHENG[e2] === e1) return { name: `${g2}生${g1}`, desc: "相生", color: COLORS.sheng, lineStyle: "solid", kind: "sheng", priority: 8 };
  if (KE[e1] === e2) return { name: `${g1}克${g2}`, desc: "相克", color: COLORS.ke, lineStyle: "solid", kind: "ke", priority: 5 };
  if (KE[e2] === e1) return { name: `${g2}克${g1}`, desc: "相克", color: COLORS.ke, lineStyle: "solid", kind: "ke", priority: 5 };
  return null;
}

/** 地支两两关系（合/冲/刑/害/破/生/克/比/自刑/伏吟） */
export function zhiPairRel(z1: string, z2: string): RelInfo | null {
  if (!z1 || !z2) return null;
  if (z1 === z2) {
    if (ZHI_ZIXING.includes(z1)) return { name: `${z1}自刑`, desc: "自刑", color: COLORS.xing, lineStyle: "dashed", kind: "zixing", priority: 4 };
    return { name: `${z1}${z2}伏吟`, desc: "伏吟", color: "#9ca3af", lineStyle: "solid", kind: "fuyin", priority: 9 };
  }
  for (const [a, b] of ZHI_LIUCHONG)
    if ((z1 === a && z2 === b) || (z1 === b && z2 === a))
      return { name: `${z1}${z2}冲`, desc: "地支六冲", color: COLORS.chong, lineStyle: "solid", kind: "chong", priority: 1 };
  for (const [a, b] of ZHI_LIUHE)
    if ((z1 === a && z2 === b) || (z1 === b && z2 === a))
      return { name: `${z1}${z2}合`, desc: "地支六合", color: COLORS.he, lineStyle: "solid", kind: "he", priority: 2 };
  for (const grp of ZHI_SANXING)
    if (grp.z.includes(z1) && grp.z.includes(z2))
      return { name: `${z1}${z2}刑`, desc: "三刑", color: COLORS.xing, lineStyle: "dashed", kind: "xing", priority: 4 };
  for (const [a, b] of ZHI_XING2)
    if ((z1 === a && z2 === b) || (z1 === b && z2 === a))
      return { name: `${z1}${z2}刑`, desc: "子卯刑", color: COLORS.xing, lineStyle: "dashed", kind: "xing", priority: 4 };
  if (ZHI_HAI[z1] === z2)
    return { name: `${z1}${z2}害`, desc: "地支相害", color: COLORS.hai, lineStyle: "dotted", kind: "hai", priority: 6 };
  for (const [a, b] of ZHI_LIUPO)
    if ((z1 === a && z2 === b) || (z1 === b && z2 === a))
      return { name: `${z1}${z2}破`, desc: "地支相破", color: COLORS.po, lineStyle: "dotted", kind: "po", priority: 7 };
  const e1 = EL[z1], e2 = EL[z2];
  if (SHENG[e1] === e2) return { name: `${z1}生${z2}`, desc: "相生", color: COLORS.sheng, lineStyle: "solid", kind: "sheng", priority: 8 };
  if (SHENG[e2] === e1) return { name: `${z2}生${z1}`, desc: "相生", color: COLORS.sheng, lineStyle: "solid", kind: "sheng", priority: 8 };
  if (KE[e1] === e2) return { name: `${z1}克${z2}`, desc: "相克", color: COLORS.ke, lineStyle: "solid", kind: "ke", priority: 5 };
  if (KE[e2] === e1) return { name: `${z2}克${z1}`, desc: "相克", color: COLORS.ke, lineStyle: "solid", kind: "ke", priority: 5 };
  return null;
}

/** 十神吉凶色 */
export function tenGodColor(name: string): string {
  if (!name) return "#9ca3af";
  if (TENGOD_JI.includes(name)) return "#4ade80";
  if (TENGOD_XIONG.includes(name)) return "#f87171";
  return SHISHEN_COLORS[name] || "#9ca3af";
}

/** 神煞分类配色 */
export const SHENSHA_CATEGORY_COLORS: Record<string, string> = {
  ji: "#4ade80",
  xiong: "#f87171",
  neutral: "#9ca3af",
  marriage: "#f472b6",
  children: "#fb923c",
};

/** 神煞徽章（水平居中排布，超出上限显示 +N） */
export function ShenshaBadges({ items, cx, y, max = 3 }: { items: ShenshaResult[]; cx: number; y: number; max?: number }) {
  const shown = items.slice(0, max);
  const rest = items.length - shown.length;
  if (shown.length === 0) return null;
  return (
    <g pointerEvents="none">
      {shown.map((s, i) => (
        <g key={`${s.id}-${i}`} transform={`translate(${cx + (i - (shown.length - 1) / 2) * 42}, ${y})`}>
          <rect x={-20} y={-8} width={40} height={13} rx={2} fill="rgba(10,10,30,0.88)" stroke={SHENSHA_CATEGORY_COLORS[s.category] || "#888"} strokeWidth={0.5} />
          <text x={0} y={1.5} textAnchor="middle" fill={SHENSHA_CATEGORY_COLORS[s.category] || "#888"} fontSize={7} fontFamily="sans-serif">{s.name}</text>
        </g>
      ))}
      {rest > 0 && (
        <text x={cx + (shown.length / 2) * 42 + 8} y={y + 1.5} fill="#888" fontSize={7} fontFamily="sans-serif">+{rest}</text>
      )}
    </g>
  );
}

// ═══════════════════════════════════════════
// 夹拱检测（相邻柱地支环距=2 → 夹出中间字）
// ═══════════════════════════════════════════

/** 日主禄神地支 */
const LU_MAP: Record<string, string> = {
  甲: "寅", 乙: "卯", 丙: "巳", 丁: "午", 戊: "巳",
  己: "午", 庚: "申", 辛: "酉", 壬: "亥", 癸: "子",
};

/** 天乙贵人（甲戊庚牛羊、乙己鼠猴乡、丙丁猪鸡位、壬癸兔蛇藏、六辛逢马虎） */
const GUI_REN: Record<string, string[]> = {
  甲: ["丑", "未"], 戊: ["丑", "未"], 庚: ["丑", "未"],
  乙: ["子", "申"], 己: ["子", "申"],
  丙: ["亥", "酉"], 丁: ["亥", "酉"],
  壬: ["卯", "巳"], 癸: ["卯", "巳"],
  辛: ["寅", "午"],
};

export interface JiaGongInfo {
  type: "拱禄" | "拱贵" | "夹";
  mid: string;          // 夹/拱出的字
  left: string;         // 左侧地支
  right: string;        // 右侧地支
  leftPillar: number;   // 左侧柱索引
  rightPillar: number;  // 右侧柱索引
  el: string;           // 中间字五行
  name: string;         // 展示名（如 拱禄·寅）
}

/** 检测四柱相邻柱的拱禄/拱贵/夹字 */
export function detectJiaGong(chart: BaziChart): JiaGongInfo[] {
  const zhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const dayGan = chart.day.gan;
  const luZhi = LU_MAP[dayGan] || "";
  const guiZhis = GUI_REN[dayGan] || [];
  const result: JiaGongInfo[] = [];
  for (let i = 0; i < 3; i++) {
    const a = BRANCHES.indexOf(zhis[i]);
    const b = BRANCHES.indexOf(zhis[i + 1]);
    if (a < 0 || b < 0) continue;
    const diff = (b - a + 12) % 12;
    let mid: string | null = null;
    if (diff === 2) mid = BRANCHES[(a + 1) % 12];          // 顺时针夹
    else if (diff === 10) mid = BRANCHES[(a - 1 + 12) % 12]; // 逆时针夹
    if (!mid) continue;
    let type: JiaGongInfo["type"] = "夹";
    if (mid === luZhi) type = "拱禄";
    else if (guiZhis.includes(mid)) type = "拱贵";
    result.push({
      type,
      mid,
      left: zhis[i],
      right: zhis[i + 1],
      leftPillar: i,
      rightPillar: i + 1,
      el: EL[mid] || "",
      name: `${type === "夹" ? "夹" : type}${mid}`,
    });
  }
  return result;
}

/** 原局神煞（按柱分组） */
export function natalShenshaFor(chart: BaziChart): { perPillar: ShenshaResult[][]; all: ShenshaResult[] } {
  const all = calcShensha({
    yearGan: chart.year.gan, yearZhi: chart.year.zhi,
    monthGan: chart.month.gan, monthZhi: chart.month.zhi,
    dayGan: chart.day.gan, dayZhi: chart.day.zhi,
    hourGan: chart.hour.gan, hourZhi: chart.hour.zhi,
  }).filter((r) => r.dim === "natal");
  const labels = ["年柱", "月柱", "日柱", "时柱"];
  const perPillar = labels.map((lbl) => all.filter((r) => r.trigger.includes(lbl)));
  return { perPillar, all };
}

/** 出生年反推 */
export function birthYearOf(chart: BaziChart): number | null {
  const by = chart.majorLucks[0]?.startYear != null ? chart.majorLucks[0].startYear - chart.majorLucks[0].age : null;
  return by != null && !isNaN(by) ? by : null;
}

/** 流年干支 → 公历年（虚岁=干支距年柱+1） */
export function liunianYearOf(chart: BaziChart, gz: string): number | null {
  if (!gz || !chart.year.ganzhi) return null;
  const by = birthYearOf(chart);
  if (by == null) return null;
  const age = ((findGanzhiIndex(gz) - findGanzhiIndex(chart.year.ganzhi)) % 60 + 60) % 60 + 1;
  return by + age - 1;
}

/** 公历年 → 流年干支 */
export function yearToGanzhi(chart: BaziChart, year: number): string {
  const by = birthYearOf(chart);
  if (by == null || !chart.year.ganzhi) return "";
  return get60Ganzhi(findGanzhiIndex(chart.year.ganzhi) + (year - by));
}

// ═══════════════════════════════════════════
// 视图 1：大运纵览
// ═══════════════════════════════════════════

export interface DayunOverviewViewProps {
  chart: BaziChart;
  dayunList: DayunItem[];
  currentDayunGZ?: string;
  selectedDayun: { ganzhi: string; age: number } | null;
  onSelectDayun: (dy: { ganzhi: string; age: number }) => void;
}

const DOV_Y_GAN = 110;
const DOV_Y_ZHI = 190;
const DOV_BASE_Y = 430;
const DOV_BASE_ZHI_Y = 490;
const DOV_R = 20;
const DOV_SLOT_W = 150;
const DOV_START_X = 135;
const DOV_H = 560;
const PILLAR_LABELS = ["年", "月", "日", "时"];

/** 大运↔原局连线（三次贝塞尔，向外侧偏移避开运格文字） */
function extLinePath(x1: number, y1: number, x2: number, y2: number, bend: number): string {
  return `M ${x1} ${y1} C ${x1 + bend} ${y1 + (y2 - y1) * 0.35}, ${x1 + bend} ${y1 + (y2 - y1) * 0.65}, ${x2} ${y2}`;
}

export function DayunOverviewView({ chart, dayunList, currentDayunGZ, selectedDayun, onSelectDayun }: DayunOverviewViewProps) {
  // 原局四柱稳定化：避免每次渲染新建数组导致下方 useMemo 失效
  const pillars = useMemo(() => [chart.year, chart.month, chart.day, chart.hour], [chart]);
  const dayGan = chart.day.gan;
  const W = Math.max(880, DOV_START_X + dayunList.length * DOV_SLOT_W + 40);
  const pX = (i: number) => Math.round(W / 2 - 240 + i * 160);

  // 每运最佳关系（冲>合>刑>害>破>克>生，每运最多 4 条）
  const dayunRels = useMemo(() => dayunList.map((dy) => {
    const dGan = dy.ganzhi[0] ?? "";
    const dZhi = dy.ganzhi[1] ?? "";
    const list: { pillar: number; kind: "gan" | "zhi"; rel: RelInfo }[] = [];
    pillars.forEach((pillar, i) => {
      const gRel = ganPairRel(dGan, pillar.gan);
      if (gRel) list.push({ pillar: i, kind: "gan", rel: gRel });
      const zRel = zhiPairRel(dZhi, pillar.zhi);
      if (zRel) list.push({ pillar: i, kind: "zhi", rel: zRel });
    });
    list.sort((a, b) => a.rel.priority - b.rel.priority);
    return { dy, rels: list.slice(0, 4) };
  }), [dayunList, pillars]);

  // 每运上下半运 + 大运神煞（301 库）缓存：splitDayunHalves 内部 calcShensha 遍历 301 条 × 5 柱，仅在 dayunList/chart 变化时重算
  const halvesMap = useMemo(
    () => new Map(dayunList.map((dy) => [dy.ganzhi, splitDayunHalves(dy.ganzhi, chart)])),
    [dayunList, chart],
  );

  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      <svg viewBox={`0 0 ${W} ${DOV_H}`} width="100%" preserveAspectRatio="xMidYMid meet" style={{ maxHeight: DOV_H, display: "block" }}>
        <text x={W / 2} y={26} textAnchor="middle" fill="#ffd700" fontSize={12} fontFamily="sans-serif" fontWeight="bold">大运纵览</text>
        <text x={W / 2} y={42} textAnchor="middle" fill="#777" fontSize={8.5} fontFamily="sans-serif">每格=一步大运(10年) · 上运=天干主前5年 · 下运=地支主后5年 · 金框=当前大运 · 蓝框=已选中（点击联动流年详析）</text>

        {/* ── 运↔命连线层 ── */}
        {dayunRels.map(({ dy, rels }, di) => {
          const cx = DOV_START_X + di * DOV_SLOT_W;
          const bend = 34;
          return (
            <g key={`ovr-${di}`}>
              {rels.map((item, ri) => {
                const x2 = pX(item.pillar);
                const y1 = item.kind === "gan" ? DOV_Y_GAN : DOV_Y_ZHI;
                const y2 = item.kind === "gan" ? DOV_BASE_Y : DOV_BASE_ZHI_Y;
                const d = extLinePath(cx, y1, x2, y2, bend);
                return (
                  <g key={`ovr-${di}-${ri}`} opacity={0.5}>
                    <path d={d} fill="none" stroke={item.rel.color} strokeWidth={1.4} strokeDasharray={DASH_ARRAYS[item.rel.lineStyle]} />
                    <title>{`${dy.ganzhi}大运 · ${item.rel.name}（${item.rel.desc}）→ ${PILLAR_LABELS[item.pillar]}柱`}</title>
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* ── 原局四柱区 ── */}
        {pillars.map((pillar, i) => {
          const cx = pX(i);
          const isDay = i === 2;
          const ganEl = pillar.elementGan || EL[pillar.gan] || "";
          const zhiEl = pillar.elementZhi || EL[pillar.zhi] || "";
          return (
            <g key={`ovr-base-${i}`}>
              <text x={cx} y={DOV_BASE_Y - DOV_R - 22} textAnchor="middle" fill={isDay ? "#ffd700" : "#666"} fontSize={10} fontFamily="sans-serif" fontWeight={isDay ? "bold" : "normal"}>{PILLAR_LABELS[i]}柱{isDay ? " (元神)" : ""}</text>
              <circle cx={cx} cy={DOV_BASE_Y} r={DOV_R - 2} fill={isDay ? "rgba(255,215,0,0.10)" : "rgba(255,255,255,0.03)"} stroke={isDay ? "#ffd700" : "#333"} strokeWidth={isDay ? 1.6 : 1} />
              <text x={cx} y={DOV_BASE_Y + 5} textAnchor="middle" fill={elColor(ganEl)} fontSize={15} fontFamily="serif" fontWeight="bold">{pillar.gan}</text>
              <text x={cx} y={DOV_BASE_Y - DOV_R - 6} textAnchor="middle" fill={tenGodColor(pillar.tenDeityGan || "")} fontSize={8} fontFamily="sans-serif">{pillar.tenDeityGan || "—"}</text>
              <line x1={cx} y1={DOV_BASE_Y + DOV_R - 4} x2={cx} y2={DOV_BASE_ZHI_Y - DOV_R + 4} stroke="#1a1a2e" strokeWidth={1} />
              <circle cx={cx} cy={DOV_BASE_ZHI_Y} r={DOV_R - 2} fill={isDay ? "rgba(255,215,0,0.10)" : "rgba(255,255,255,0.03)"} stroke={isDay ? "#ffd700" : "#333"} strokeWidth={isDay ? 1.6 : 1} />
              <text x={cx} y={DOV_BASE_ZHI_Y + 5} textAnchor="middle" fill={elColor(zhiEl)} fontSize={15} fontFamily="serif" fontWeight="bold">{pillar.zhi}</text>
              <text x={cx} y={DOV_BASE_ZHI_Y - DOV_R - 6} textAnchor="middle" fill="#666" fontSize={7} fontFamily="sans-serif">{zhiEl}</text>
            </g>
          );
        })}

        {/* ── 大运格 ── */}
        {dayunList.map((dy, di) => {
          const dGan = dy.ganzhi[0] ?? "";
          const dZhi = dy.ganzhi[1] ?? "";
          const ganEl = EL[dGan] || "";
          const zhiEl = EL[dZhi] || "";
          const cx = DOV_START_X + di * DOV_SLOT_W;
          const isCurrent = dy.ganzhi === currentDayunGZ;
          const isSel = selectedDayun !== null && selectedDayun.ganzhi === dy.ganzhi && selectedDayun.age === dy.age;
          const halves = halvesMap.get(dy.ganzhi);
          const dayunShensha = halves?.[0]?.shensha || [];
          const endAge = dy.age + 9;
          return (
            <g
              key={`ovr-dy-${di}`}
              style={{ cursor: "pointer" }}
              onClick={() => onSelectDayun({ ganzhi: dy.ganzhi, age: dy.age })}
            >
              {/* 选中/当前高亮背景 */}
              {(isCurrent || isSel) && (
                <rect x={cx - DOV_SLOT_W / 2 + 12} y={DOV_Y_GAN - DOV_R - 34} width={DOV_SLOT_W - 24} height={DOV_BASE_ZHI_Y + DOV_R - (DOV_Y_GAN - DOV_R - 34)} rx={8} fill="none" stroke={isSel ? "#60a5fa" : "rgba(255,215,0,0.5)"} strokeWidth={isSel ? 1.5 : 1} strokeDasharray="4,3" opacity={0.55} />
              )}
              {isCurrent && (
                <text x={cx} y={DOV_Y_GAN - DOV_R - 40} textAnchor="middle" fill="#ffd700" fontSize={7.5} fontFamily="sans-serif" fontWeight="bold">当前</text>
              )}
              {isSel && (
                <text x={cx} y={DOV_Y_GAN - DOV_R - 40} textAnchor="middle" fill="#60a5fa" fontSize={7.5} fontFamily="sans-serif" fontWeight="bold">已选</text>
              )}
              {/* 天干（上运） */}
              <text x={cx} y={DOV_Y_GAN - DOV_R - 10} textAnchor="middle" fill={tenGodColor(halves?.[0]?.dominantTenGod || "")} fontSize={8.5} fontFamily="sans-serif">{halves?.[0]?.dominantTenGod || ""}</text>
              <circle cx={cx} cy={DOV_Y_GAN} r={DOV_R} fill={isCurrent ? "rgba(255,215,0,0.14)" : "rgba(255,255,255,0.03)"} stroke={isCurrent ? "#ffd700" : "rgba(255,215,0,0.55)"} strokeWidth={isCurrent ? 2 : 1.2}>
                {isCurrent && <animate attributeName="stroke-opacity" values="1;0.5;1" dur="2.2s" repeatCount="indefinite" />}
              </circle>
              <text x={cx} y={DOV_Y_GAN + 5} textAnchor="middle" fill={elColor(ganEl)} fontSize={15} fontFamily="serif" fontWeight="bold">{dGan}</text>
              <text x={cx} y={DOV_Y_GAN + DOV_R + 11} textAnchor="middle" fill="#666" fontSize={7} fontFamily="sans-serif">{ganEl}</text>
              {/* 干支连线：上段绿（上运）/下段紫（下运） */}
              <line x1={cx} y1={DOV_Y_GAN + DOV_R} x2={cx} y2={DOV_Y_GAN + DOV_R + 16} stroke="#4ade80" strokeWidth={3} opacity={0.75} />
              <line x1={cx} y1={DOV_Y_GAN + DOV_R + 16} x2={cx} y2={DOV_Y_ZHI - DOV_R} stroke="#a78bfa" strokeWidth={3} opacity={0.75} />
              <text x={cx + 11} y={DOV_Y_GAN + DOV_R + 11} fill="#4ade80" fontSize={7} fontFamily="sans-serif">上</text>
              <text x={cx + 11} y={DOV_Y_ZHI - DOV_R - 4} fill="#a78bfa" fontSize={7} fontFamily="sans-serif">下</text>
              {/* 地支（下运） */}
              <circle cx={cx} cy={DOV_Y_ZHI} r={DOV_R} fill={isCurrent ? "rgba(255,215,0,0.14)" : "rgba(255,255,255,0.03)"} stroke={isCurrent ? "#ffd700" : "rgba(255,215,0,0.55)"} strokeWidth={isCurrent ? 2 : 1.2}>
                {isCurrent && <animate attributeName="stroke-opacity" values="1;0.5;1" dur="2.2s" repeatCount="indefinite" />}
              </circle>
              <text x={cx} y={DOV_Y_ZHI + 5} textAnchor="middle" fill={elColor(zhiEl)} fontSize={15} fontFamily="serif" fontWeight="bold">{dZhi}</text>
              <text x={cx} y={DOV_Y_ZHI + DOV_R + 11} textAnchor="middle" fill="#666" fontSize={7} fontFamily="sans-serif">{zhiEl}</text>
              {/* 下运主管十神 */}
              <text x={cx} y={DOV_Y_ZHI + DOV_R + 22} textAnchor="middle" fill={tenGodColor(halves?.[1]?.dominantTenGod || "")} fontSize={8.5} fontFamily="sans-serif">{halves?.[1]?.dominantTenGod || ""}</text>
              {/* 年龄 */}
              <text x={cx} y={DOV_Y_ZHI + DOV_R + 36} textAnchor="middle" fill="#bbb" fontSize={9} fontFamily="sans-serif" fontWeight="bold">{dy.age}-{endAge}岁</text>
              {/* 上/下运分段条 */}
              <rect x={cx - 34} y={DOV_Y_ZHI + DOV_R + 40} width={34} height={7} rx={2} fill="rgba(74,222,128,0.55)" />
              <rect x={cx} y={DOV_Y_ZHI + DOV_R + 40} width={34} height={7} rx={2} fill="rgba(167,139,250,0.55)" />
              <text x={cx - 17} y={DOV_Y_ZHI + DOV_R + 46} textAnchor="middle" fill="#0a0a1f" fontSize={6} fontFamily="sans-serif" fontWeight="bold">上{dy.age}-{dy.age + 4}</text>
              <text x={cx + 17} y={DOV_Y_ZHI + DOV_R + 46} textAnchor="middle" fill="#0a0a1f" fontSize={6} fontFamily="sans-serif" fontWeight="bold">下{dy.age + 5}-{endAge}</text>
              {/* 大运神煞徽章 */}
              <ShenshaBadges items={dayunShensha} cx={cx} y={DOV_Y_ZHI + DOV_R + 62} max={2} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ═══════════════════════════════════════════
// 视图 2：流年详析
// ═══════════════════════════════════════════

/** 关系 kind → 色块颜色（冲克矩阵/连线共用） */
function relKindColor(kind: RelInfo["kind"]): string {
  switch (kind) {
    case "he": return COLORS.he;
    case "chong": return COLORS.chong;
    case "xing":
    case "zixing": return COLORS.xing;
    case "hai": return COLORS.hai;
    case "po": return COLORS.po;
    case "ke": return COLORS.ke;
    case "sheng": return COLORS.sheng;
    case "bi":
    case "fuyin": return "#9ca3af";
  }
}

/** 关系 kind → 简写名 */
const REL_SHORT: Record<RelInfo["kind"], string> = {
  he: "合", chong: "冲", xing: "刑", zixing: "刑", hai: "害",
  po: "破", ke: "克", sheng: "生", bi: "比", fuyin: "伏",
};

export interface LiunianDetailViewProps {
  chart: BaziChart;
  scoring: BaziScoring;
  dayunList: DayunItem[];
  currentDayunGZ?: string;
  currentLiunianGZ?: string;
  selectedDayun: { ganzhi: string; age: number } | null;
  onSelectDayun: (dy: { ganzhi: string; age: number }) => void;
}

const LDV_W = 960;
const LDV_H = 530;
const LDV_CY_GAN = 180;
const LDV_CY_ZHI = 262;

/**
 * 流年详析：大运（左）↔ 流年（中）↔ 日柱（右）三层互动图
 * + 流年神煞徽章 + 相互作用链文字 + 流年评估面板
 */
export function LiunianDetailView({ chart, scoring, dayunList, currentDayunGZ, currentLiunianGZ, selectedDayun, onSelectDayun }: LiunianDetailViewProps) {
  const birthYear = birthYearOf(chart);

  // 当前展示大运：选中 > 当前大运 > 首运
  const activeDayun = useMemo(() => {
    if (selectedDayun) {
      const hit = dayunList.find((d) => d.ganzhi === selectedDayun.ganzhi && d.age === selectedDayun.age);
      if (hit) return hit;
    }
    if (currentDayunGZ) {
      const hit = dayunList.find((d) => d.ganzhi === currentDayunGZ);
      if (hit) return hit;
    }
    return dayunList[0] ?? null;
  }, [dayunList, selectedDayun, currentDayunGZ]);

  // 大运 10 年内的流年干支（实岁对齐：startAge → 年柱偏移 startAge-1）
  const liunianList = useMemo(() => {
    if (!activeDayun || birthYear == null || !chart.year.ganzhi) return [];
    const startIdx = findGanzhiIndex(chart.year.ganzhi) + (activeDayun.age - 1);
    return Array.from({ length: 10 }, (_, i) => ({
      gz: get60Ganzhi(startIdx + i),
      year: birthYear + activeDayun.age - 1 + i,
    }));
  }, [activeDayun, birthYear, chart.year.ganzhi]);

  // 选中流年（null = 跟随当前流年）
  const [selLiunianGZ, setSelLiunianGZ] = useState<string | null>(null);
  const activeLiunianGZ = useMemo(() => {
    if (selLiunianGZ) return selLiunianGZ;
    if (currentLiunianGZ && liunianList.some((l) => l.gz === currentLiunianGZ)) return currentLiunianGZ;
    return liunianList[0]?.gz ?? "";
  }, [selLiunianGZ, currentLiunianGZ, liunianList]);

  // 流年神煞（liunian 维度完整结果，供徽章按分类配色）
  const liunianShensha = useMemo(() => {
    if (!activeLiunianGZ) return [] as ShenshaResult[];
    return calcShensha({
      yearGan: chart.year.gan, yearZhi: chart.year.zhi,
      monthGan: chart.month.gan, monthZhi: chart.month.zhi,
      dayGan: chart.day.gan, dayZhi: chart.day.zhi,
      hourGan: chart.hour.gan, hourZhi: chart.hour.zhi,
      liunian: { gan: activeLiunianGZ[0], zhi: activeLiunianGZ[1] },
    }).filter((r) => r.dim === "liunian");
  }, [chart, activeLiunianGZ]);

  // 大运×流年相互作用链（engine 口径）
  const interaction = useMemo(() => {
    if (!activeLiunianGZ || birthYear == null) return null;
    const year = liunianYearOf(chart, activeLiunianGZ);
    return year == null ? null : analyzeDayunLiunianInteraction(chart, scoring, year);
  }, [chart, scoring, activeLiunianGZ, birthYear]);

  const lnGan = activeLiunianGZ?.[0] ?? "";
  const lnZhi = activeLiunianGZ?.[1] ?? "";
  const dyGan = activeDayun?.ganzhi[0] ?? "";
  const dyZhi = activeDayun?.ganzhi[1] ?? "";

  // 三层关系：大运↔流年、流年↔日柱
  const dyLnGanRel = ganPairRel(dyGan, lnGan);
  const dyLnZhiRel = zhiPairRel(dyZhi, lnZhi);
  const lnDayGanRel = ganPairRel(lnGan, chart.day.gan);
  const lnDayZhiRel = zhiPairRel(lnZhi, chart.day.zhi);

  const halves = activeDayun ? splitDayunHalves(activeDayun.ganzhi, chart) : null;
  const dominantTenGod = interaction && halves
    ? (interaction.dayunHalf === "shang" ? halves[0]?.dominantTenGod : halves[1]?.dominantTenGod)
    : halves?.[0]?.dominantTenGod ?? "";

  if (!activeDayun) {
    return <div style={{ color: "#666", fontSize: 11, padding: 12 }}>暂无大运数据，无法展开流年详析</div>;
  }

  const columns = [
    { key: "dy", cx: 190, gz: activeDayun.ganzhi, label: "大运", sub: `${activeDayun.age}-${activeDayun.age + 9}岁`, god: dominantTenGod },
    { key: "ln", cx: 470, gz: activeLiunianGZ, label: "流年", sub: liunianYearOf(chart, activeLiunianGZ)?.toString() ?? "", god: "" },
    { key: "day", cx: 750, gz: chart.day.ganzhi, label: "日柱", sub: "元神", god: chart.day.tenDeityGan ?? "" },
  ];

  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      <svg viewBox={`0 0 ${LDV_W} ${LDV_H}`} width="100%" preserveAspectRatio="xMidYMid meet" style={{ maxHeight: LDV_H, display: "block" }}>
        <text x={LDV_W / 2} y={24} textAnchor="middle" fill="#ffd700" fontSize={12} fontFamily="sans-serif" fontWeight="bold">流年详析</text>
        <text x={LDV_W / 2} y={40} textAnchor="middle" fill="#777" fontSize={8.5} fontFamily="sans-serif">大运 {activeDayun.ganzhi}（{activeDayun.age}-{activeDayun.age + 9}岁） · 点击上方流年干支切换详析 · 再点一次回到本年</text>

        {/* ── 流年选择条 ── */}
        {liunianList.map((l, i) => {
          const cx = 62 + i * 88;
          const isActive = l.gz === activeLiunianGZ;
          const isCurrent = l.gz === currentLiunianGZ;
          return (
            <g key={`ldv-ln-${i}`} style={{ cursor: "pointer" }} onClick={() => setSelLiunianGZ(isActive ? null : l.gz)}>
              <rect x={cx - 38} y={54} width={76} height={30} rx={5}
                fill={isActive ? "rgba(255,215,0,0.14)" : "rgba(255,255,255,0.03)"}
                stroke={isActive ? "#ffd700" : isCurrent ? "#60a5fa" : "#333"}
                strokeWidth={isActive || isCurrent ? 1.4 : 1} />
              {isCurrent && <text x={cx} y={50} textAnchor="middle" fill="#60a5fa" fontSize={6.5} fontFamily="sans-serif">本年</text>}
              <text x={cx} y={69} textAnchor="middle" fill={isActive ? "#ffd700" : "#bbb"} fontSize={11} fontFamily="serif" fontWeight="bold">{l.gz}</text>
              <text x={cx} y={80} textAnchor="middle" fill="#666" fontSize={6.5} fontFamily="sans-serif">{l.year}</text>
            </g>
          );
        })}

        {/* ── 三层互动连线（大运 ↔ 流年 ↔ 日柱） ── */}
        {[
          { x1: 190, y1: LDV_CY_GAN, x2: 470, y2: LDV_CY_GAN, rel: dyLnGanRel },
          { x1: 190, y1: LDV_CY_ZHI, x2: 470, y2: LDV_CY_ZHI, rel: dyLnZhiRel },
          { x1: 470, y1: LDV_CY_GAN, x2: 750, y2: LDV_CY_GAN, rel: lnDayGanRel },
          { x1: 470, y1: LDV_CY_ZHI, x2: 750, y2: LDV_CY_ZHI, rel: lnDayZhiRel },
        ].map((seg, i) => seg.rel && (
          <g key={`ldv-line-${i}`}>
            <line x1={seg.x1} y1={seg.y1} x2={seg.x2} y2={seg.y2} stroke={seg.rel.color} strokeWidth={1.6} strokeDasharray={DASH_ARRAYS[seg.rel.lineStyle]} opacity={0.85} />
            <text x={(seg.x1 + seg.x2) / 2} y={seg.y1 - 8} textAnchor="middle" fill={seg.rel.color} fontSize={8} fontFamily="sans-serif">{seg.rel.name}</text>
          </g>
        ))}

        {/* ── 三柱（大运/流年/日柱） ── */}
        {columns.map((col) => (
          <g key={`ldv-col-${col.key}`}>
            <text x={col.cx} y={LDV_CY_GAN - 40} textAnchor="middle" fill={col.key !== "dy" ? "#ffd700" : "#666"} fontSize={9} fontFamily="sans-serif" fontWeight={col.key !== "dy" ? "bold" : "normal"}>{col.label}（{col.sub}）</text>
            <text x={col.cx} y={LDV_CY_GAN - 26} textAnchor="middle" fill={tenGodColor(col.god)} fontSize={8} fontFamily="sans-serif">{col.god || ""}</text>
            <circle cx={col.cx} cy={LDV_CY_GAN} r={20} fill={col.key !== "dy" ? "rgba(255,215,0,0.10)" : "rgba(255,255,255,0.03)"} stroke={col.key !== "dy" ? "#ffd700" : "#333"} strokeWidth={col.key !== "dy" ? 1.6 : 1} />
            <text x={col.cx} y={LDV_CY_GAN + 5} textAnchor="middle" fill={elColor(EL[col.gz[0]] || "")} fontSize={15} fontFamily="serif" fontWeight="bold">{col.gz[0]}</text>
            <line x1={col.cx} y1={LDV_CY_GAN + 22} x2={col.cx} y2={LDV_CY_ZHI - 22} stroke="#1a1a2e" strokeWidth={1} />
            <circle cx={col.cx} cy={LDV_CY_ZHI} r={20} fill={col.key !== "dy" ? "rgba(255,215,0,0.10)" : "rgba(255,255,255,0.03)"} stroke={col.key !== "dy" ? "#ffd700" : "#333"} strokeWidth={col.key !== "dy" ? 1.6 : 1} />
            <text x={col.cx} y={LDV_CY_ZHI + 5} textAnchor="middle" fill={elColor(EL[col.gz[1]] || "")} fontSize={15} fontFamily="serif" fontWeight="bold">{col.gz[1]}</text>
            <text x={col.cx} y={LDV_CY_ZHI + 22} textAnchor="middle" fill="#666" fontSize={7} fontFamily="sans-serif">{EL[col.gz[1]] || ""}{col.key === "ln" && interaction ? ` · ${interaction.dayunHalf === "shang" ? "上运" : "下运"}` : ""}</text>
          </g>
        ))}

        {/* ── 流年神煞徽章 ── */}
        <text x={470} y={LDV_CY_ZHI + 42} textAnchor="middle" fill="#888" fontSize={8} fontFamily="sans-serif">流年神煞</text>
        <ShenshaBadges items={liunianShensha} cx={470} y={LDV_CY_ZHI + 58} max={6} />

        {/* ── 相互作用链文字 ── */}
        <text x={20} y={LDV_H - 158} fill="#bbb" fontSize={9} fontFamily="sans-serif" fontWeight="bold">相互作用链</text>
        {(interaction?.relChain ?? []).slice(0, 5).map((line, i) => (
          <text key={`ldv-chain-${i}`} x={20} y={LDV_H - 142 + i * 14} fill="#999" fontSize={8} fontFamily="sans-serif">{line}</text>
        ))}

        {/* ── 流年评估面板 ── */}
        <g transform={`translate(${LDV_W - 320}, ${LDV_H - 158})`}>
          <text x={0} y={0} fill="#bbb" fontSize={9} fontFamily="sans-serif" fontWeight="bold">流年评估</text>
          <text x={0} y={16} fill="#bbb" fontSize={8.5} fontFamily="sans-serif">评分 {interaction?.score ?? "—"} 分 · 等级 {interaction?.level ?? "—"} · 领域 {(interaction?.eventTypes ?? []).join(" / ") || "—"}</text>
          <text x={0} y={32} fill="#999" fontSize={8} fontFamily="sans-serif">{interaction?.eventDesc || "选择流年后显示事件推断"}</text>
        </g>
      </svg>
    </div>
  );
}

// ═══════════════════════════════════════════
// 视图 3：冲克总览
// ═══════════════════════════════════════════

export interface ChongkeMatrixViewProps {
  chart: BaziChart;
  dayunList: DayunItem[];
}

const CMV_ROW_H = 34;
const CMV_LABEL_W = 66;
const CMV_COL_W = 74;
const CMV_H = 8 * CMV_ROW_H + 92;

/**
 * 冲克矩阵：原局 8 柱位（天干/地支）× 各步大运（天干/地支）关系色块矩阵
 */
export function ChongkeMatrixView({ chart, dayunList }: ChongkeMatrixViewProps) {
  const rows: { label: string; gz: string; kind: "gan" | "zhi" }[] = [
    { label: "年干", gz: chart.year.gan, kind: "gan" },
    { label: "年支", gz: chart.year.zhi, kind: "zhi" },
    { label: "月干", gz: chart.month.gan, kind: "gan" },
    { label: "月支", gz: chart.month.zhi, kind: "zhi" },
    { label: "日干", gz: chart.day.gan, kind: "gan" },
    { label: "日支", gz: chart.day.zhi, kind: "zhi" },
    { label: "时干", gz: chart.hour.gan, kind: "gan" },
    { label: "时支", gz: chart.hour.zhi, kind: "zhi" },
  ];
  const W = Math.max(760, CMV_LABEL_W + dayunList.length * CMV_COL_W + 30);
  const topY = 64;

  // 每运每柱位关系（数据量小，直接计算）
  const matrix = dayunList.map((dy) => {
    const dGan = dy.ganzhi[0] ?? "";
    const dZhi = dy.ganzhi[1] ?? "";
    return rows.map((row) => (row.kind === "gan" ? ganPairRel(dGan, row.gz) : zhiPairRel(dZhi, row.gz)));
  });

  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      <svg viewBox={`0 0 ${W} ${CMV_H}`} width="100%" preserveAspectRatio="xMidYMid meet" style={{ maxHeight: CMV_H, display: "block" }}>
        <text x={W / 2} y={22} textAnchor="middle" fill="#ffd700" fontSize={12} fontFamily="sans-serif" fontWeight="bold">冲克矩阵</text>
        <text x={W / 2} y={38} textAnchor="middle" fill="#777" fontSize={8.5} fontFamily="sans-serif">行=原局 8 柱位（天干/地支） · 列=各步大运 · 单元格=大运对原柱最强关系（合/冲/刑/害/破/克/生/比/伏吟）</text>

        {/* ── 列头：大运 ── */}
        {dayunList.map((dy, di) => {
          const cx = CMV_LABEL_W + di * CMV_COL_W + CMV_COL_W / 2;
          return (
            <g key={`cmv-col-${di}`}>
              <text x={cx} y={topY - 8} textAnchor="middle" fill="#ffd700" fontSize={9} fontFamily="serif" fontWeight="bold">{dy.ganzhi}</text>
              <text x={cx} y={topY + 6} textAnchor="middle" fill="#888" fontSize={7} fontFamily="sans-serif">{dy.age}岁起</text>
            </g>
          );
        })}

        {/* ── 行标签 + 单元格 ── */}
        {rows.map((row, ri) => {
          const y = topY + 16 + ri * CMV_ROW_H;
          const isDay = ri === 4 || ri === 5;
          return (
            <g key={`cmv-row-${ri}`}>
              <text x={CMV_LABEL_W - 8} y={y + 18} textAnchor="end" fill={isDay ? "#ffd700" : "#aaa"} fontSize={9} fontFamily="sans-serif" fontWeight={isDay ? "bold" : "normal"}>{row.label}</text>
              <text x={CMV_LABEL_W - 8} y={y + 28} textAnchor="end" fill={elColor(EL[row.gz] || "")} fontSize={10} fontFamily="serif" fontWeight="bold">{row.gz}</text>
              {dayunList.map((dy, di) => {
                const rel = matrix[di][ri];
                const cellX = CMV_LABEL_W + di * CMV_COL_W;
                const color = rel ? relKindColor(rel.kind) : undefined;
                return (
                  <g key={`cmv-cell-${di}-${ri}`}>
                    <rect x={cellX + 2} y={y + 8} width={CMV_COL_W - 8} height={24} rx={3}
                      fill={color ? `${color}22` : "rgba(255,255,255,0.02)"}
                      stroke={color ?? "#1c1c33"} strokeWidth={color ? 1 : 0.6}
                      strokeDasharray={rel ? DASH_ARRAYS[rel.lineStyle] : undefined} />
                    {rel && (
                      <text x={cellX + 2 + (CMV_COL_W - 8) / 2} y={y + 24} textAnchor="middle" fill={color} fontSize={9} fontFamily="sans-serif" fontWeight="bold">{REL_SHORT[rel.kind]}</text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* ── 图例 ── */}
        <g transform={`translate(20, ${CMV_H - 26})`}>
          {([["合", COLORS.he], ["冲", COLORS.chong], ["刑", COLORS.xing], ["害", COLORS.hai], ["破", COLORS.po], ["克", COLORS.ke], ["生", COLORS.sheng], ["比/伏吟", "#9ca3af"]] as [string, string][]).map(([label, color], i) => (
            <g key={`cmv-leg-${i}`} transform={`translate(${i * 92}, 0)`}>
              <rect x={0} y={-8} width={14} height={14} rx={2} fill="none" stroke={color} strokeWidth={1.2} />
              <text x={18} y={2.5} fill="#999" fontSize={8} fontFamily="sans-serif">{label}</text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
