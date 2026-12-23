/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字冲克刑害关系图 — SVG可视化
 * 显示四柱天干地支间的生克刑冲合害关系
 * 天干关系线画在四柱上方，地支关系线画在四柱下方，避免交叉
 * 大运信息放在侧边独立区域，用不同背景色区分
 */

import React, { useState, useMemo, useEffect, useRef } from "react";
import type { BaziChart } from "../engine/bazi/bazi_engine.ts";
import { getTenGod, findGanzhiIndex, get60Ganzhi, ZHI_CANG_GAN } from "../engine/bazi/bazi_engine.ts";
import type { SishiWangxiangResult } from "../engine/bazi/bazi_sishi_wangxiang.ts";
import type { BaziScoring } from "../engine/bazi/bazi_scoring.ts";
import { computeWuxingStrength, buildYearCompositeCached } from "../engine/bazi/bazi_year_composite.ts";
import { analyzeGejuDayunImpact, TENGOD_JI, TENGOD_XIONG, resolveCoreElement } from "../engine/bazi/geju_dayun_interaction.ts";
import { calcShensha, type ShenshaResult } from "../engine/bazi/shensha_calc.ts";
import { splitDayunHalves } from "../engine/bazi/bazi_dayun_split.ts";
import { ShenshaBadges } from "./BaziRelationGraphViews.tsx";
import { WUXING_COLORS } from "../constants/colors.ts";
import { loadGraphStyle, DEFAULT_GRAPH_STYLE, GRAPH_STYLE_CHANGE_EVENT, type GraphStyleConfig } from "../engine/graph_style.ts";
import GraphStylePanel from "./common/GraphStylePanel.tsx";

// ── 关系常量表 ──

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
const ZHI_SANHE: { z: string[]; el: string; name: string }[] = [
  { z: ["申", "子", "辰"], el: "水", name: "申子辰合水" },
  { z: ["寅", "午", "戌"], el: "火", name: "寅午戌合火" },
  { z: ["巳", "酉", "丑"], el: "金", name: "巳酉丑合金" },
  { z: ["亥", "卯", "未"], el: "木", name: "亥卯未合木" },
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

/**
 * 五行生克链：给定元素，返回 生它者/它生者/克它者/它克者 四要素。
 * 非法输入返回全 null 链（供五行环节点点击高亮使用，纯函数便于 node 环境单测）。
 */
export function getElementShengKeChain(el: string): {
  el: string;
  shengMe: string | null;
  iSheng: string | null;
  keMe: string | null;
  iKe: string | null;
} {
  if (!SHENG[el]) return { el, shengMe: null, iSheng: null, keMe: null, iKe: null };
  const shengMe = Object.keys(SHENG).find((k) => SHENG[k] === el) ?? null;
  const iSheng = SHENG[el] ?? null;
  const keMe = Object.keys(KE).find((k) => KE[k] === el) ?? null;
  const iKe = KE[el] ?? null;
  return { el, shengMe, iSheng, keMe, iKe };
}

// ── 四时旺相休囚死 ──

type WuxingStatus = '旺' | '相' | '休' | '囚' | '死';
const SEASON_MONTHS: Record<string, string[]> = {
  '春': ['寅', '卯', '辰'], '夏': ['巳', '午', '未'],
  '秋': ['申', '酉', '戌'], '冬': ['亥', '子', '丑'],
};
const SEASON_WANG: Record<string, Record<string, WuxingStatus>> = {
  '春': { '木': '旺', '火': '相', '水': '休', '金': '囚', '土': '死' },
  '夏': { '火': '旺', '土': '相', '木': '休', '水': '囚', '金': '死' },
  '秋': { '金': '旺', '水': '相', '土': '休', '火': '囚', '木': '死' },
  '冬': { '水': '旺', '木': '相', '金': '休', '土': '囚', '火': '死' },
};
const TUWANG_LV: Record<string, WuxingStatus> = {
  '土': '旺', '金': '相', '火': '休', '木': '囚', '水': '死',
};
const STATUS_CFG: Record<WuxingStatus, { color: string; glow: boolean }> = {
  '旺': { color: '#ffd700', glow: true },
  '相': { color: '#51cf66', glow: false },
  '休': { color: '#4a9eff', glow: false },
  '囚': { color: '#ff6b6b', glow: false },
  '死': { color: '#ffa94d', glow: false },
};
function getSeason(mz: string): { season: string; isTW: boolean } {
  for (const [s, ms] of Object.entries(SEASON_MONTHS))
    if (ms.includes(mz)) return { season: s, isTW: false };
  return { season: '四季', isTW: true };
}
function getWuxingStatus(el: string, season: string, isTW: boolean): WuxingStatus {
  if (isTW) return TUWANG_LV[el] ?? '休';
  return SEASON_WANG[season]?.[el] ?? '休';
}
const SHENG_OF: Record<string, string> = { '木': '水', '火': '木', '土': '火', '金': '土', '水': '金' };
const SHENG_TO: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
const KE_OF: Record<string, string> = { '木': '金', '火': '水', '土': '木', '金': '火', '水': '土' };
const KE_TO: Record<string, string> = { '木': '土', '火': '金', '土': '水', '金': '木', '水': '火' };

/** 根据 target 五行与日主五行的生克关系给出大运吉凶指示色 */
function dayunElScoreColor(dayEl: string, targetEl: string): string {
  if (!dayEl || !targetEl) return '#888';
  if (targetEl === dayEl) return '#4a9eff'; // 比和
  if (SHENG_OF[dayEl] === targetEl) return '#51cf66'; // 生我（印）- 吉
  if (KE_OF[dayEl] === targetEl) return '#ef4444'; // 克我（官杀）- 凶
  if (KE_TO[dayEl] === targetEl) return '#ffa94d'; // 我克（财）- 平/财
  if (SHENG_TO[dayEl] === targetEl) return '#4a9eff'; // 我生（食伤）- 平
  return '#888';
}

// ── 关系详细解释 ──

const REL_EXPLANATIONS: Record<string, string> = {
  "合": "天干五合，主合作、姻缘、和谐，合力强",
  "生": "五行相生，主帮扶、滋养，顺遂之象",
  "克": "五行相克，主制约、压制、冲突",
  "冲": "地支六冲，主变动、分离、突发变故",
  "三合": "地支三合局，力量强大，主聚合、稳定",
  "刑": "地支相刑，主纠纷、官司、健康问题",
  "害": "地支相害，主暗算、小人、背后损害",
  "破": "地支相破，主破坏、损耗、不完美",
  "自刑": "自刑主内耗、自我折磨、反复纠结",
};

function getRelExplanation(name: string, desc: string): string {
  if (name.includes("自刑")) return REL_EXPLANATIONS["自刑"];
  for (const key of ["三合", "刑", "害", "破", "冲", "合", "克", "生"]) {
    if (name.includes(key) || desc.includes(key)) return REL_EXPLANATIONS[key] || desc;
  }
  return desc;
}

// ── 关系类型 ──

interface Rel {
  from: number; to: number;
  type: "gan" | "zhi";
  name: string; desc: string;
  color: string; lineStyle: "solid" | "dashed" | "dotted"; thick: boolean; zigzag: boolean;
}

// ── 大运数据接口 ──

interface DayunItem {
  ganzhi: string;
  age: number; // startAge
}

// ── 颜色与线型 ──
// 合：绿色实线  冲：红色实线  刑：橙色虚线  害：紫色点线

const COLORS = {
  he:   "#51cf66", // 合 - 绿色实线
  sheng:"#4a9eff", // 生 - 蓝色实线
  ke:   "#ff6b6b", // 克 - 红色实线
  chong:"#ff4444", // 冲 - 红色实线
  sanhe:"#ffa94d", // 三合 - 橙色虚线
  xing: "#ffa94d", // 刑 - 橙色虚线
  hai:  "#9b59b6", // 害 - 紫色点线
  po:   "#f783ac", // 破 - 粉色点线
};

const DASH_ARRAYS: Record<string, string | undefined> = {
  solid: undefined,
  dashed: "6,3",
  dotted: "2,3",
};

// ── 布局常量 ──

const COLS = [75, 225, 375, 525];
const GAN_Y = 95;
const ZHI_Y = 205;
const R = 22;
const W = 600;
const H = 440;
const DAYUN_X = 645;
const DAYUN_BG_X = 585;

// ── 格局状态徽章 ──

const ACTION_COLORS: Record<string, string> = {
  "成格": "#4ade80", "引动": "#60a5fa", "变格": "#ffa94d", "破格": "#ef4444", "无涉": "#9ca3af",
};

/** 格局状态徽章（成格/引动/变格/破格/无涉） */
function GejuBadge({ cx, action }: { cx: number; action: string }) {
  const color = ACTION_COLORS[action] || "#9ca3af";
  return (
    <g pointerEvents="none">
      <rect x={cx - 15} y={GAN_Y - R - 36} width={30} height={12} rx={2} fill="rgba(10,10,30,0.85)" stroke={color} strokeWidth={0.6} />
      <text x={cx} y={GAN_Y - R - 26} textAnchor="middle" fill={color} fontSize={8} fontFamily="sans-serif" fontWeight="bold">{action}</text>
    </g>
  );
}

/** 流年格局徽章推断：从 liunianGejuLayer.gejuImpact 文本判定（analyzeDayunLiunianInteraction 分支规则） */
function inferLiunianAction(impact: string): "成格" | "引动" | "变格" | "破格" | "无涉" {
  if (!impact) return "无涉";
  if (impact.includes("直冲") || impact.includes("格局受制")) return "破格";
  if (impact.includes("格局成势")) return "成格";
  if (impact.includes("向吉")) return "引动";
  if (impact.includes("冲击格局")) return "变格";
  return "无涉";
}

/** 五行环相生弧线：中点沿径向向外偏移的二次贝塞尔 */
function ringArcPath(x1: number, y1: number, x2: number, y2: number, cx: number, cy: number, offset = 16): string {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const dx = mx - cx, dy = my - cy;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  return `M ${x1} ${y1} Q ${mx + (dx / len) * offset} ${my + (dy / len) * offset} ${x2} ${y2}`;
}

/**
 * 生克弧/线是否属于选中节点的生克链：
 * 生弧 A→B 命中 选中生它(它生) / 克线 A→B 命中 选中克它(它克) 时高亮，其余淡化。
 * 未选中时（ringActive 为 null）一律正常显示。
 */
function isInRingChain(elA: string, elB: string, ringActive: string | null): boolean {
  if (!ringActive) return true;
  const chain = getElementShengKeChain(ringActive);
  return (
    (elA === ringActive && (elB === chain.iSheng || elB === chain.iKe)) ||
    (elB === ringActive && (elA === chain.shengMe || elA === chain.keMe))
  );
}

// ── 关系检测 ──

function detectAll(chart: BaziChart): Rel[] {
  const p = [chart.year, chart.month, chart.day, chart.hour];
  const gans = p.map(x => x.gan);
  const zhis = p.map(x => x.zhi);
  const rels: Rel[] = [];

  // 天干五合 — 绿色实线
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++)
      for (const [a, b] of GAN_HE)
        if ((gans[i] === a && gans[j] === b) || (gans[i] === b && gans[j] === a))
          rels.push({ from: i, to: j, type: "gan", name: `${gans[i]}${gans[j]}合`, desc: "天干五合", color: COLORS.he, lineStyle: "solid", thick: false, zigzag: false });

  // 天干相克 — 红色实线
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++) {
      const ei = EL[gans[i]], ej = EL[gans[j]];
      if (KE[ei] === ej) rels.push({ from: i, to: j, type: "gan", name: `${gans[i]}克${gans[j]}`, desc: `${ei}克${ej}`, color: COLORS.ke, lineStyle: "solid", thick: false, zigzag: false });
      else if (KE[ej] === ei) rels.push({ from: i, to: j, type: "gan", name: `${gans[j]}克${gans[i]}`, desc: `${ej}克${ei}`, color: COLORS.ke, lineStyle: "solid", thick: false, zigzag: false });
    }

  // 天干相生 — 蓝色实线
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++) {
      const ei = EL[gans[i]], ej = EL[gans[j]];
      if (SHENG[ei] === ej) rels.push({ from: i, to: j, type: "gan", name: `${gans[i]}生${gans[j]}`, desc: `${ei}生${ej}`, color: COLORS.sheng, lineStyle: "solid", thick: false, zigzag: false });
      else if (SHENG[ej] === ei) rels.push({ from: i, to: j, type: "gan", name: `${gans[j]}生${gans[i]}`, desc: `${ej}生${ei}`, color: COLORS.sheng, lineStyle: "solid", thick: false, zigzag: false });
    }

  // 地支六合 — 绿色实线
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++)
      for (const [a, b] of ZHI_LIUHE)
        if ((zhis[i] === a && zhis[j] === b) || (zhis[i] === b && zhis[j] === a))
          rels.push({ from: i, to: j, type: "zhi", name: `${zhis[i]}${zhis[j]}合`, desc: "地支六合", color: COLORS.he, lineStyle: "solid", thick: false, zigzag: false });

  // 地支六冲 — 红色实线
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++)
      for (const [a, b] of ZHI_LIUCHONG)
        if ((zhis[i] === a && zhis[j] === b) || (zhis[i] === b && zhis[j] === a))
          rels.push({ from: i, to: j, type: "zhi", name: `${zhis[i]}${zhis[j]}冲`, desc: "地支六冲", color: COLORS.chong, lineStyle: "solid", thick: true, zigzag: false });

  // 地支三合 — 橙色虚线
  for (const grp of ZHI_SANHE) {
    const hits: number[] = [];
    for (let i = 0; i < 4; i++) if (grp.z.includes(zhis[i])) hits.push(i);
    if (hits.length >= 3) {
      for (let a = 0; a < hits.length; a++)
        for (let b = a + 1; b < hits.length; b++)
          rels.push({ from: hits[a], to: hits[b], type: "zhi", name: grp.name, desc: `三合局·${grp.el}`, color: COLORS.sanhe, lineStyle: "dashed", thick: true, zigzag: false });
    }
  }

  // 地支三刑 — 橙色虚线
  for (const grp of ZHI_SANXING) {
    const hits: number[] = [];
    for (let i = 0; i < 4; i++) if (grp.z.includes(zhis[i])) hits.push(i);
    if (hits.length >= 3)
      for (let a = 0; a < hits.length; a++)
        for (let b = a + 1; b < hits.length; b++)
          rels.push({ from: hits[a], to: hits[b], type: "zhi", name: grp.name, desc: "三刑", color: COLORS.xing, lineStyle: "dashed", thick: false, zigzag: true });
  }

  // 子卯刑 — 橙色虚线
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++)
      for (const [a, b] of ZHI_XING2)
        if ((zhis[i] === a && zhis[j] === b) || (zhis[i] === b && zhis[j] === a))
          rels.push({ from: i, to: j, type: "zhi", name: `${zhis[i]}${zhis[j]}刑`, desc: "无礼之刑", color: COLORS.xing, lineStyle: "dashed", thick: false, zigzag: true });

  // 自刑 — 橙色虚线
  for (const z of ZHI_ZIXING) {
    const hits: number[] = [];
    for (let i = 0; i < 4; i++) if (zhis[i] === z) hits.push(i);
    if (hits.length >= 2)
      rels.push({ from: hits[0], to: hits[1], type: "zhi", name: `${z}${z}自刑`, desc: "自刑", color: COLORS.xing, lineStyle: "dashed", thick: false, zigzag: true });
  }

  // 地支相害 — 紫色点线
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++)
      if (ZHI_HAI[zhis[i]] === zhis[j])
        rels.push({ from: i, to: j, type: "zhi", name: `${zhis[i]}${zhis[j]}害`, desc: "地支相害", color: COLORS.hai, lineStyle: "dotted", thick: false, zigzag: false });

  // 地支相破 — 粉色点线
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++)
      for (const [a, b] of ZHI_LIUPO)
        if ((zhis[i] === a && zhis[j] === b) || (zhis[i] === b && zhis[j] === a))
          rels.push({ from: i, to: j, type: "zhi", name: `${zhis[i]}${zhis[j]}破`, desc: "地支相破", color: COLORS.po, lineStyle: "dotted", thick: false, zigzag: false });

  return rels;
}

// ── SVG 连线路径 ──

function linePath(x1: number, y1: number, x2: number, y2: number, zigzag: boolean, curveOff: number, curveDir: "up" | "down"): string {
  if (zigzag) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const segs = 6;
    let d = `M ${x1} ${y1}`;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const px = x1 + dx * t, py = y1 + dy * t;
      const off = (i % 2 === 1 ? 6 : -6);
      if (i < segs) d += ` L ${px + nx * off} ${py + ny * off}`;
      else d += ` L ${px} ${py}`;
    }
    return d;
  }
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + (curveDir === "up" ? -curveOff : curveOff);
  return `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
}

// ── 五行色 ──

function elColor(el: string): string {
  return WUXING_COLORS[el] || "#ccc";
}

// ── 大运/流年与原局关系检测 ──
// nodeIdx: 4=大运 5=流年；tag 用于关系名后缀（运/年）

function detectExtNodeRels(gz: string, nodeIdx: number, tag: string, chart: BaziChart): Rel[] {
  if (gz.length < 2) return [];
  const dGan = gz[0], dZhi = gz[1];
  const nodeName = nodeIdx === 4 ? "大运" : "流年";
  const p = [chart.year, chart.month, chart.day, chart.hour];
  const rels: Rel[] = [];
  for (let i = 0; i < 4; i++) {
    const gEl = EL[dGan], pEl = EL[p[i].gan];
    for (const [a, b] of GAN_HE)
      if ((dGan === a && p[i].gan === b) || (dGan === b && p[i].gan === a))
        rels.push({ from: nodeIdx, to: i, type: "gan", name: `${dGan}${p[i].gan}合(${tag})`, desc: `${nodeName}天干合原局`, color: COLORS.he, lineStyle: "solid", thick: false, zigzag: false });
    if (gEl && pEl) {
      if (KE[gEl] === pEl) rels.push({ from: nodeIdx, to: i, type: "gan", name: `${dGan}克${p[i].gan}(${tag})`, desc: `${nodeName}克原局`, color: COLORS.ke, lineStyle: "solid", thick: false, zigzag: false });
      else if (KE[pEl] === gEl) rels.push({ from: nodeIdx, to: i, type: "gan", name: `${p[i].gan}克${dGan}(${tag})`, desc: `原局克${nodeName}`, color: COLORS.ke, lineStyle: "solid", thick: false, zigzag: false });
      else if (SHENG[gEl] === pEl) rels.push({ from: nodeIdx, to: i, type: "gan", name: `${dGan}生${p[i].gan}(${tag})`, desc: `${nodeName}生原局`, color: COLORS.sheng, lineStyle: "solid", thick: false, zigzag: false });
      else if (SHENG[pEl] === gEl) rels.push({ from: nodeIdx, to: i, type: "gan", name: `${p[i].gan}生${dGan}(${tag})`, desc: `原局生${nodeName}`, color: COLORS.sheng, lineStyle: "solid", thick: false, zigzag: false });
    }
  }
  for (let i = 0; i < 4; i++) {
    for (const [a, b] of ZHI_LIUCHONG)
      if ((dZhi === a && p[i].zhi === b) || (dZhi === b && p[i].zhi === a))
        rels.push({ from: nodeIdx, to: i, type: "zhi", name: `${dZhi}${p[i].zhi}冲(${tag})`, desc: `${nodeName}冲原局`, color: COLORS.chong, lineStyle: "solid", thick: true, zigzag: false });
    for (const [a, b] of ZHI_LIUHE)
      if ((dZhi === a && p[i].zhi === b) || (dZhi === b && p[i].zhi === a))
        rels.push({ from: nodeIdx, to: i, type: "zhi", name: `${dZhi}${p[i].zhi}合(${tag})`, desc: `${nodeName}合原局`, color: COLORS.he, lineStyle: "solid", thick: false, zigzag: false });
    for (const grp of ZHI_SANXING) {
      if (grp.z.includes(dZhi) && grp.z.includes(p[i].zhi) && dZhi !== p[i].zhi)
        rels.push({ from: nodeIdx, to: i, type: "zhi", name: `${dZhi}${p[i].zhi}刑(${tag})`, desc: `${nodeName}刑原局`, color: COLORS.xing, lineStyle: "dashed", thick: false, zigzag: true });
    }
    for (const [a, b] of ZHI_XING2)
      if ((dZhi === a && p[i].zhi === b) || (dZhi === b && p[i].zhi === a))
        rels.push({ from: nodeIdx, to: i, type: "zhi", name: `${dZhi}${p[i].zhi}刑(${tag})`, desc: `${nodeName}刑原局`, color: COLORS.xing, lineStyle: "dashed", thick: false, zigzag: true });
    if (ZHI_ZIXING.includes(dZhi) && dZhi === p[i].zhi)
      rels.push({ from: nodeIdx, to: i, type: "zhi", name: `${dZhi}${p[i].zhi}自刑(${tag})`, desc: `${nodeName}自刑原局`, color: COLORS.xing, lineStyle: "dashed", thick: false, zigzag: true });
    if (ZHI_HAI[dZhi] === p[i].zhi)
      rels.push({ from: nodeIdx, to: i, type: "zhi", name: `${dZhi}${p[i].zhi}害(${tag})`, desc: `${nodeName}害原局`, color: COLORS.hai, lineStyle: "dotted", thick: false, zigzag: false });
    for (const [a, b] of ZHI_LIUPO)
      if ((dZhi === a && p[i].zhi === b) || (dZhi === b && p[i].zhi === a))
        rels.push({ from: nodeIdx, to: i, type: "zhi", name: `${dZhi}${p[i].zhi}破(${tag})`, desc: `${nodeName}破原局`, color: COLORS.po, lineStyle: "dotted", thick: false, zigzag: false });
  }
  return rels;
}

// ── 主组件 ──

export default function BaziRelationGraph({ chart, dayunGanZhi, liunianGanZhi, dayunList, sishiData, xiElements, jiElements, scoring, selectedDayun, onSelectDayun }: {
  chart: BaziChart; dayunGanZhi?: string; liunianGanZhi?: string; dayunList?: DayunItem[]; sishiData?: SishiWangxiangResult; xiElements?: string[]; jiElements?: string[]; scoring?: BaziScoring;
  /** 外部受控的大运选择（与大运纵览/流年详析视图联动，null=跟随当前大运） */
  selectedDayun?: { ganzhi: string; age: number } | null;
  /** 大运选择回调（null 表示复位为当前大运） */
  onSelectDayun?: (dy: { ganzhi: string; age: number } | null) => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [tip, setTip] = useState<{
    x: number; y: number; text: string; detail: string; color: string;
    fromLabel: string; toLabel: string; fromEl: string; toEl: string; impact: string;
    strength: string; tenGods: string; shensha: string;
  } | null>(null);
  const [showDayun, setShowDayun] = useState(true);
  const [hoveredRel, setHoveredRel] = useState<number | null>(null);
  const [selectedRel, setSelectedRel] = useState<{ rel: Rel; index: number } | null>(null);
  const [animProgress, setAnimProgress] = useState(0);
  /** 五行环选中节点（点击高亮其生克链，再点取消） */
  const [ringActive, setRingActive] = useState<string | null>(null);
  /** 上下小运视图（auto=按年龄自动判定；shang/xia=手动固定） */
  const [halfMode, setHalfMode] = useState<"auto" | "shang" | "xia">("auto");
  /** 手动指定流年干支（覆盖外部 liunianGanZhi，null=跟随当前流年） */
  const [manualLiunian, setManualLiunian] = useState<string | null>(null);
  /** 流年输入框文本（年份或干支） */
  const [liunianInput, setLiunianInput] = useState("");
  /** 未受控时的内部大运选择 */
  const [internalSelDayun, setInternalSelDayun] = useState<{ ganzhi: string; age: number } | null>(null);
  /** 图形样式配置（GraphStylePanel 调整后监听事件重读，localStorage 持久化） */
  const [styleCfg, setStyleCfg] = useState<GraphStyleConfig>(() => loadGraphStyle());
  useEffect(() => {
    const reload = () => setStyleCfg(loadGraphStyle());
    window.addEventListener(GRAPH_STYLE_CHANGE_EVENT, reload);
    return () => window.removeEventListener(GRAPH_STYLE_CHANGE_EVENT, reload);
  }, []);
  /** 图形样式面板展开状态（工具栏"样式"按钮控制） */
  const [showStyle, setShowStyle] = useState(false);

  // 受控/非受控大运选择统一入口
  const effSelectedDayun = selectedDayun !== undefined ? selectedDayun : internalSelDayun;
  const effSelectDayun = (dy: { ganzhi: string; age: number } | null) => {
    if (onSelectDayun) onSelectDayun(dy);
    else setInternalSelDayun(dy);
  };
  // 有效大运/流年干支：手动选择优先于外部传入
  const activeDayunGZ = effSelectedDayun?.ganzhi || dayunGanZhi;
  const activeLiunianGZ = manualLiunian || liunianGanZhi;

  const natalRels = useMemo(() => detectAll(chart), [chart]);
  const dayunRels = useMemo(() => activeDayunGZ ? detectExtNodeRels(activeDayunGZ, 4, "运", chart) : [], [chart, activeDayunGZ]);
  const liunianRels = useMemo(() => activeLiunianGZ ? detectExtNodeRels(activeLiunianGZ, 5, "年", chart) : [], [chart, activeLiunianGZ]);
  const rels = showDayun ? [...natalRels, ...dayunRels, ...liunianRels] : natalRels;
  const labels = ["年", "月", "日", "时"];
  const p = [chart.year, chart.month, chart.day, chart.hour];

  const { season, isTW } = getSeason(chart.month.zhi);
  const dayEl = chart.day.elementGan || EL[chart.day.gan] || '';
  const nodeStatus = (el: string): WuxingStatus => getWuxingStatus(el, season, isTW);
  type DayRef = '相' | '休' | '囚' | '死' | null;
  const dayRefFor = (el: string): DayRef => {
    if (!dayEl || el === dayEl) return null;
    if (el === SHENG_OF[dayEl]) return '相';
    if (el === SHENG_TO[dayEl]) return '休';
    if (el === KE_OF[dayEl]) return '囚';
    if (el === KE_TO[dayEl]) return '死';
    return null;
  };
  const DAYREF_COLOR: Record<string, string> = { '相': '#51cf66', '休': '#4a9eff', '囚': '#ff6b6b', '死': '#ffa94d' };
  const DAYREF_DASH: Record<string, boolean> = { '相': true, '休': true, '囚': false, '死': false };

  const visible = rels;

  // 大运/流年区域宽度计算
  const dayunItems = dayunList || [];
  const DAYUN_COL_W = 56;
  const dayunAreaW = dayunItems.length > 0 ? dayunItems.length * DAYUN_COL_W + 30 : (activeDayunGZ ? 85 : 0);
  const hasExt = Boolean(activeDayunGZ || activeLiunianGZ);
  const LIUNIAN_X = activeLiunianGZ ? (dayunAreaW > 0 ? DAYUN_X + dayunAreaW + 45 : DAYUN_X) : 0;
  const baseW = hasExt ? Math.max(DAYUN_BG_X + dayunAreaW, activeLiunianGZ ? LIUNIAN_X + 85 : 0) : W;
  // 五行本体环区（scoring 传入时在右侧横向扩展，原四柱区不动）
  const showRing = Boolean(scoring);
  const RING_W = 240;
  const RING_R = 72;
  const RING_CY = 210;
  const RING_X = baseW + 24;
  const RING_CX = RING_X + 100;
  const svgW = showRing ? baseW + 24 + RING_W : baseW;

  // 响应式：容器宽度驱动 viewBox 高度（修复移动端溢出）
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerW, setContainerW] = useState(0);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const en of entries) setContainerW(en.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const viewH = containerW > 0 && containerW < svgW ? Math.round((H * svgW) / containerW) : H;
  const bottomOffset = viewH - H;
  const legY = H - 92 + bottomOffset;
  const legY2 = H - 72 + bottomOffset;
  const legY3 = H - 52 + bottomOffset;
  const statY = H - 4 + bottomOffset;

  useEffect(() => {
    setAnimProgress(0);
    const start = performance.now();
    const duration = 800;
    function tick(now: number) {
      const t = Math.min(1, (now - start) / duration);
      setAnimProgress(t);
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }, [chart, activeDayunGZ, activeLiunianGZ]);

  // 流年公历年反推（由流年干支 → 出生年 + 虚岁）
  const liunianYear = useMemo(() => {
    if (!activeLiunianGZ || !chart?.majorLucks?.length) return null;
    const birthYear = chart.majorLucks[0].startYear - chart.majorLucks[0].age;
    if (birthYear == null || isNaN(birthYear)) return null;
    const age = ((findGanzhiIndex(activeLiunianGZ) - findGanzhiIndex(chart.year.ganzhi)) % 60 + 60) % 60 + 1;
    return birthYear + age - 1;
  }, [activeLiunianGZ, chart]);

  // 格局状态徽章：大运取 analyzeGejuDayunImpact 精确输出，流年由 liunianGejuLayer.gejuImpact 推断
  const gejuBadges = useMemo(() => {
    const dayunAction = activeDayunGZ && scoring
      ? (analyzeGejuDayunImpact(chart, scoring).find(im => im.dayunGanZhi === activeDayunGZ)?.gejuAction || "无涉")
      : null;
    const liunianAction = activeLiunianGZ && scoring && liunianYear != null
      ? inferLiunianAction(buildYearCompositeCached(chart, scoring, liunianYear)?.liunianGejuLayer.gejuImpact || "")
      : null;
    return { dayunAction, liunianAction };
  }, [chart, scoring, activeDayunGZ, activeLiunianGZ, liunianYear]);

  // ── 组件级五行强度（连线宽度与五行环半径共用） ──
  const wuxingStrength = useMemo(() => (scoring ? computeWuxingStrength(chart, scoring) : null), [chart, scoring]);
  const strengthMax = Math.max(1, ...Object.values(wuxingStrength || {}));

  // ── 神煞预计算（原局/大运/流年，供 hover 详情与节点徽章） ──
  const natalShenshaAll = useMemo(() => chart ? calcShensha({
    yearGan: chart.year.gan, yearZhi: chart.year.zhi,
    monthGan: chart.month.gan, monthZhi: chart.month.zhi,
    dayGan: chart.day.gan, dayZhi: chart.day.zhi,
    hourGan: chart.hour.gan, hourZhi: chart.hour.zhi,
  }).filter((r) => r.dim === "natal") : [], [chart]);
  const dayunShenshaMap = useMemo(() => {
    const map: Record<string, { shang: ShenshaResult[]; xia: ShenshaResult[] }> = {};
    if (!chart) return map;
    for (const dy of dayunList || []) {
      if (!dy.ganzhi || dy.ganzhi.length < 2) continue;
      // S13b 半运口径一致：上/下运共享同一组大运柱神煞（splitDayunHalves 内部 calcShensha dayun 维度），
      // 徽章按 halfActive 取对应半运字段——与"上运/下运"指示按钮同源，未来引擎若拆分半运独立神煞则渲染端无需再改
      const halves = splitDayunHalves(dy.ganzhi, chart);
      map[dy.ganzhi] = { shang: halves[0].shensha, xia: halves[1].shensha };
    }
    return map;
  }, [chart, dayunList]);
  const liunianShenshaAll = useMemo(() => {
    if (!chart || !activeLiunianGZ || activeLiunianGZ.length < 2) return [];
    return calcShensha({
      yearGan: chart.year.gan, yearZhi: chart.year.zhi,
      monthGan: chart.month.gan, monthZhi: chart.month.zhi,
      dayGan: chart.day.gan, dayZhi: chart.day.zhi,
      hourGan: chart.hour.gan, hourZhi: chart.hour.zhi,
      liunian: { gan: activeLiunianGZ[0], zhi: activeLiunianGZ[1] },
    }).filter((r) => r.dim === "liunian");
  }, [chart, activeLiunianGZ]);

  // ── 当前虚岁与上/下运判定（手动优先，否则按虚岁相对所选大运起运年龄取模） ──
  const currentAgeForHalf = useMemo(() => {
    if (!chart?.majorLucks?.length) return null;
    const birthYear = chart.majorLucks[0].startYear - chart.majorLucks[0].age;
    return new Date().getFullYear() - birthYear + 1;
  }, [chart]);
  const halfActive: "shang" | "xia" = halfMode !== "auto"
    ? halfMode
    : (() => {
        const base = effSelectedDayun?.age ?? null;
        const now = currentAgeForHalf;
        if (base != null && now != null) {
          const offset = ((now - base) % 10 + 10) % 10;
          return offset >= 5 ? "xia" : "shang";
        }
        return "shang";
      })();

  // 能量线宽：按两端五行强度均值映射 1-6px；流年线 ×0.55（大运主导流年次之）；
  // 大运干支关系按半运衰减（上运主干、下运主支）
  const relLineWidth = (r: Rel): number => {
    if (!wuxingStrength || !strengthMax) return r.thick ? 3 : 1.8;
    const charOf = (idx: number) => {
      if (idx === 4) return activeDayunGZ?.[r.type === "gan" ? 0 : 1];
      if (idx === 5) return activeLiunianGZ?.[r.type === "gan" ? 0 : 1];
      return r.type === "gan" ? p[idx].gan : p[idx].zhi;
    };
    const elA = EL[charOf(r.from) || ""] || "";
    const elB = EL[charOf(r.to) || ""] || "";
    const sA = wuxingStrength[elA] || 0;
    const sB = wuxingStrength[elB] || 0;
    let w = 1 + ((sA + sB) / 2 / strengthMax) * 5;
    if (r.from === 5 || r.to === 5) w *= 0.55;
    if (r.from === 4 || r.to === 4) {
      if (r.type === "gan" && halfActive === "xia") w *= 0.7;
      if (r.type === "zhi" && halfActive === "shang") w *= 0.7;
    }
    return Math.max(0.8, Math.min(6, w));
  };

  // 五行本体环：日主五行居中、其余四行环布，节点半径按全局五行强度占比
  const ring = useMemo(() => {
    if (!scoring || !dayEl || !wuxingStrength) return null;
    const strength = wuxingStrength;
    const max = strengthMax;
    const order: string[] = [];
    let cur = dayEl;
    for (let i = 0; i < 5; i++) { order.push(cur); cur = SHENG[cur] || cur; }
    const angleOffsets = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
    const pos = order.map((el, i) => {
      const r = 14 + ((strength[el] || 0) / max) * 16;
      if (i === 0) return { el, x: RING_CX, y: RING_CY, r, strength: strength[el] || 0, isDay: true };
      const a = angleOffsets[i - 1];
      return { el, x: RING_CX + RING_R * Math.cos(a), y: RING_CY + RING_R * Math.sin(a), r, strength: strength[el] || 0, isDay: false };
    });
    const coreEl = resolveCoreElement(chart, scoring);
    const shengArcs = pos.map((node, i) => ({ from: pos[i], to: pos[(i + 1) % 5] }));
    const keLines = pos.map((node, i) => ({ from: pos[i], to: pos[(i + 2) % 5] }));
    return { pos, coreEl, shengArcs, keLines };
  }, [chart, scoring, dayEl, wuxingStrength, strengthMax]);

  const isRelHighlight = (r: Rel, idx: number) => hoveredRel === idx;
  const isPillarHighlighted = (pillarIdx: number) => {
    if (hoveredRel === null) return false;
    const r = visible[hoveredRel];
    return r && (r.from === pillarIdx || r.to === pillarIdx);
  };

  return (
    <div ref={containerRef} style={{ width: '100%', background: styleCfg.background }}>
    {hasExt && (
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, flexWrap: "wrap", marginBottom: 2 }}>
        {dayunItems.length > 0 && (
          <select
            value={effSelectedDayun?.ganzhi || "current"}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "current") effSelectDayun(null);
              else {
                const item = dayunItems.find((d) => d.ganzhi === v);
                if (item) effSelectDayun({ ganzhi: item.ganzhi, age: item.age });
              }
            }}
            style={{ fontSize: 9, padding: "1px 4px", borderRadius: 4, border: "1px solid rgba(96,165,250,0.35)", background: "#0d0d1a", color: "#cbd5e1", cursor: "pointer", maxWidth: 130 }}
          >
            <option value="current">跟随当前 {dayunGanZhi || ""}</option>
            {dayunItems.map((d) => (
              <option key={d.ganzhi} value={d.ganzhi}>{d.ganzhi}（{d.age}岁起）</option>
            ))}
          </select>
        )}
        {(["auto", "shang", "xia"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setHalfMode(m)}
            style={{
              fontSize: 9, padding: "1px 6px", borderRadius: 4, cursor: "pointer",
              border: "1px solid rgba(255,215,0,0.3)",
              background: halfMode === m ? "rgba(255,215,0,0.18)" : "transparent",
              color: halfMode === m ? "#ffd700" : "#888",
            }}
          >
            {m === "auto" ? "半运·自动" : m === "shang" ? "上运" : "下运"}
          </button>
        ))}
        <input
          value={liunianInput}
          placeholder={activeLiunianGZ ? `流年 ${activeLiunianGZ}` : "流年干支/年份"}
          onChange={(e) => setLiunianInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            const v = liunianInput.trim();
            if (/^\d{4}$/.test(v)) {
              setManualLiunian(get60Ganzhi(((((parseInt(v, 10) - 4) % 60) + 60) % 60)));
            } else if (v.length === 2 && findGanzhiIndex(v) >= 0) {
              setManualLiunian(v);
            } else {
              setManualLiunian(null);
            }
            setLiunianInput("");
          }}
          style={{ width: 86, fontSize: 9, padding: "1px 6px", borderRadius: 4, border: "1px solid rgba(96,165,250,0.35)", background: "#0d0d1a", color: "#cbd5e1" }}
        />
        {(manualLiunian || effSelectedDayun) && (
          <button
            onClick={() => { setManualLiunian(null); setLiunianInput(""); effSelectDayun(null); }}
            style={{ fontSize: 9, padding: "1px 6px", borderRadius: 4, border: "1px solid rgba(239,68,68,0.3)", background: "transparent", color: "#f87171", cursor: "pointer" }}
          >
            复位
          </button>
        )}
        <button
          onClick={() => setShowDayun(!showDayun)}
          style={{
            fontSize: 9, padding: "1px 6px", borderRadius: 4,
            border: "1px solid rgba(255,215,0,0.3)", cursor: "pointer",
            background: showDayun ? "rgba(255,215,0,0.15)" : "transparent",
            color: showDayun ? "#ffd700" : "#666",
          }}
        >
          {showDayun ? "隐藏" : "显示"}大运·流年关系线
        </button>
        <button
          onClick={() => setShowStyle(!showStyle)}
          style={{
            fontSize: 9, padding: "1px 6px", borderRadius: 4,
            border: "1px solid rgba(129,140,248,0.3)", cursor: "pointer",
            background: showStyle ? "rgba(129,140,248,0.15)" : "transparent",
            color: showStyle ? "#a5b4fc" : "#666",
          }}
        >
          {showStyle ? "收起" : "样式"}
        </button>
      </div>
    )}
    {showStyle && (
      <div style={{ marginBottom: 4 }}>
        <GraphStylePanel />
      </div>
    )}
    <div style={{ width: '100%', overflowX: 'auto' }}>
    <svg viewBox={`0 0 ${svgW} ${viewH}`} width="100%" preserveAspectRatio="xMidYMid meet" style={{ maxHeight: viewH, display: 'block' }} onMouseLeave={() => { setHoveredRel(null); setTip(null); }}>
      <defs>
        <filter id="bzGlow"><feGaussianBlur stdDeviation="2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <style>{`
          @keyframes bzPulse { 0%, 100% { opacity: 0.12; } 50% { opacity: 0.38; } }
          @keyframes bzFlow { to { stroke-dashoffset: -16; } }
          @keyframes bzRingPulse { 0% { r: ${R}; opacity: 0.5; } 100% { r: ${R + 8}; opacity: 0; } }
          .bz-pulse-glow { animation: bzPulse 1.2s ease-in-out infinite; }
          .bz-flow-anim { animation: bzFlow 1s linear infinite; }
          .bz-ring-pulse { animation: bzRingPulse 1.5s ease-out infinite; }
          ${styleCfg.fontSize !== DEFAULT_GRAPH_STYLE.fontSize ? `text { font-size: ${styleCfg.fontSize}px; }` : ''}
        `}</style>
        {(['相', '休', '囚', '死'] as const).map(ref => (
          <marker key={ref} id={`arrow-${ref}`} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill={DAYREF_COLOR[ref]} />
          </marker>
        ))}
        <marker id="ringArrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="rgba(81,207,102,0.85)" />
        </marker>
      </defs>

      {/* ── 区域背景：天干关系层（上方） ── */}
      <rect x={0} y={0} width={hasExt ? DAYUN_BG_X : W} height={GAN_Y - R - 2} fill="rgba(81,207,102,0.025)" rx={4} />
      {/* ── 区域背景：地支关系层（下方） ── */}
      <rect x={0} y={ZHI_Y + R + 28} width={hasExt ? DAYUN_BG_X : W} height={70} fill="rgba(155,89,182,0.025)" rx={4} />
      {/* ── 大运独立区域背景 ── */}
      {activeDayunGZ && (
        <rect x={DAYUN_BG_X} y={5} width={baseW - DAYUN_BG_X - 5} height={H - 80} fill="rgba(255,215,0,0.04)" stroke="rgba(255,215,0,0.12)" strokeWidth={0.6} strokeDasharray="4,3" rx={6} />
      )}
      {activeLiunianGZ && (
        <rect x={LIUNIAN_X - 60} y={5} width={145} height={H - 80} fill="rgba(96,165,250,0.05)" stroke="rgba(96,165,250,0.15)" strokeWidth={0.6} strokeDasharray="4,3" rx={6} />
      )}
      {/* 分层标签 */}
      <text x={6} y={14} fill="rgba(81,207,102,0.35)" fontSize={8} fontFamily="sans-serif">天干关系层</text>
      <text x={6} y={ZHI_Y + R + 40} fill="rgba(155,89,182,0.35)" fontSize={8} fontFamily="sans-serif">地支关系层</text>

      {/* ── 连线层 ── */}
      {visible.map((r, i) => {
        const isGan = r.type === "gan";
        const y = isGan ? GAN_Y - R : ZHI_Y + R + 2;
        const curveDir: "up" | "down" = isGan ? "up" : "down";
        const getX = (idx: number) => idx === 4 ? DAYUN_X : idx === 5 ? LIUNIAN_X : COLS[idx];
        const x1 = getX(r.from), x2 = getX(r.to);
        const curveOff = Math.abs(r.from - r.to) > 1 ? 35 : 18;
        const d = linePath(x1, y, x2, y, r.zigzag, curveOff, curveDir);
        const highlighted = isRelHighlight(r, i);
        const dimmedByHover = hoveredRel !== null && !highlighted;
        const dimmedByActive = active !== null && r.from !== active && r.to !== active;
        const dimmed = dimmedByHover || (hoveredRel === null && dimmedByActive);
        const sw = Math.min(7, relLineWidth(r) * styleCfg.lineWidth + (highlighted ? 1 : 0));
        const isExt = r.from >= 4 || r.to >= 4;
        const animLen = 1000;
        const dashOffset = animLen * (1 - animProgress);
        const useAnim = !isExt && r.lineStyle === "solid";
        const dashArr = isExt ? "4,4" : DASH_ARRAYS[r.lineStyle];
        const apexY = isGan ? y - curveOff * 0.5 : y + curveOff * 0.5;
        const labelY = isGan ? apexY - 5 : apexY + 11;

        return (
          <g key={`r${i}`}>
            {highlighted && (
              <path d={d} fill="none" stroke={r.color} strokeWidth={sw + 4} opacity={0.15}
                strokeDasharray={dashArr} filter="url(#bzGlow)" className="bz-pulse-glow" />
            )}
            {/* 透明hit-area路径，便于鼠标检测 */}
            <path d={d} fill="none" stroke="transparent" strokeWidth={12} opacity={0}
              style={{ cursor: "pointer" }}
              onMouseEnter={(e) => {
                setHoveredRel(i);
                const svg = e.currentTarget.ownerSVGElement;
                if (!svg) return;
                const pt = svg.createSVGPoint();
                pt.x = e.clientX; pt.y = e.clientY;
                const sp = pt.matrixTransform(svg.getScreenCTM()?.inverse());
                const extGZOf = (idx: number) => idx === 4 ? activeDayunGZ : activeLiunianGZ;
                const extLabelOf = (idx: number) => idx === 4 ? "大运" : "流年";
                const fromLabel = r.from >= 4 ? extLabelOf(r.from) : labels[r.from] + "柱";
                const toLabel = r.to >= 4 ? extLabelOf(r.to) : labels[r.to] + "柱";
                const fromChar = r.from >= 4 ? (extGZOf(r.from)?.[r.type === "gan" ? 0 : 1] || "?") : (r.type === "gan" ? p[r.from].gan : p[r.from].zhi);
                const toChar = r.to >= 4 ? (extGZOf(r.to)?.[r.type === "gan" ? 0 : 1] || "?") : (r.type === "gan" ? p[r.to].gan : p[r.to].zhi);
                const fromEl = EL[fromChar] || "?";
                const toEl = EL[toChar] || "?";
                const impact = Math.abs(r.from - r.to) <= 1 || r.from >= 4 || r.to >= 4 ? "相邻柱位，影响力直接且强烈" : "隔柱关系，影响力较为缓和";
                let strengthText = "";
                if (wuxingStrength) {
                  const sA = wuxingStrength[fromEl] || 0;
                  const sB = wuxingStrength[toEl] || 0;
                  strengthText = `能量强度 ${relLineWidth(r).toFixed(1)}（${fromEl}${Math.round(sA)} · ${toEl}${Math.round(sB)}）`;
                }
                const tenGodOfChar = (ch: string) => {
                  const refGan = r.type === "gan" ? ch : (ZHI_CANG_GAN[ch]?.[0] || "");
                  return refGan ? getTenGod(chart.day.gan, refGan) : "";
                };
                const tenGodsText = `影响十神：${fromChar}（${tenGodOfChar(fromChar)}） ↔ ${toChar}（${tenGodOfChar(toChar)}）`;
                let relShensha: ShenshaResult[] = [];
                if (r.from === 5 || r.to === 5) relShensha = liunianShenshaAll.slice(0, 3);
                else if (r.from === 4 || r.to === 4) relShensha = (dayunShenshaMap[activeDayunGZ || ""]?.[halfActive] || []).slice(0, 3);
                else {
                  const labelsHit = [r.from, r.to].filter((i) => i < 4).map((i) => labels[i] + "柱");
                  relShensha = natalShenshaAll.filter((s) => s.trigger.some((t) => labelsHit.includes(t))).slice(0, 3);
                }
                const shenshaText = relShensha.length ? `相关神煞：${relShensha.map((s) => s.name).join("、")}` : "相关神煞：无";
                setTip({ x: sp.x, y: sp.y - 18, text: `${r.name}（${r.desc}）`, detail: getRelExplanation(r.name, r.desc), color: r.color, fromLabel, toLabel, fromEl, toEl, impact, strength: strengthText, tenGods: tenGodsText, shensha: shenshaText });
              }}
              onMouseLeave={() => { setHoveredRel(null); setTip(null); }}
              onClick={() => setSelectedRel(selectedRel?.index === i ? null : { rel: r, index: i })}
            />
            {/* 可见线条 */}
            <path d={d} fill="none" stroke={styleCfg.lineColorEnabled ? styleCfg.lineColor : r.color} strokeWidth={sw}
              strokeDasharray={useAnim ? `${animLen}` : dashArr}
              strokeDashoffset={useAnim ? dashOffset : 0}
              opacity={dimmed ? 0.08 : (highlighted ? 1 : (isExt ? 0.6 : 0.75))}
              className={highlighted && !useAnim ? "bz-flow-anim" : undefined}
              pointerEvents="none"
              style={{ transition: "opacity 0.25s, stroke-width 0.2s" }}
            />
            {/* 关系名标注 — 所有线均显示 */}
            {!dimmed && (
              <text x={(x1 + x2) / 2} y={labelY} textAnchor="middle" fill={r.color}
                fontSize={8} fontFamily="sans-serif" opacity={highlighted ? 1 : 0.65}
                fontWeight={highlighted ? "bold" : "normal"} pointerEvents="none"
                style={{ paintOrder: "stroke" }} stroke="rgba(10,10,31,0.8)" strokeWidth={2}>
                {r.name.replace(/[一二三四五六]/g, "")}
              </text>
            )}
          </g>
        );
      })}

      {/* ── 日主参考箭头 ── */}
      {dayEl && p.map((pillar, i) => {
        if (i === 2) return null;
        const items: { el: string; y: number; label: string }[] = [
          { el: pillar.elementGan || EL[pillar.gan] || '', y: GAN_Y, label: pillar.gan },
          { el: pillar.elementZhi || EL[pillar.zhi] || '', y: ZHI_Y, label: pillar.zhi },
        ];
        const dayCx = COLS[2];
        const targetCx = COLS[i];
        return items.map((item, ii) => {
          const ref = dayRefFor(item.el);
          if (!ref) return null;
          const col = DAYREF_COLOR[ref] || '#888';
          const dash = DAYREF_DASH[ref];
          const isToDay = ref === '相' || ref === '囚';
          const x1 = isToDay ? targetCx : dayCx;
          const x2 = isToDay ? dayCx : targetCx;
          const midX = (x1 + x2) / 2;
          const arrY = item.y + (ii === 0 ? -R - 22 : R + 22);
          return (
            <g key={`dayref-${i}-${ii}`} opacity={0.45}>
              <line x1={x1} y1={arrY} x2={x2} y2={arrY} stroke={col} strokeWidth={1.2}
                strokeDasharray={dash ? '4,3' : undefined} markerEnd={`url(#arrow-${ref})`} />
              <text x={midX} y={arrY - 4} textAnchor="middle" fill={col} fontSize={7} fontFamily="sans-serif">{ref}</text>
            </g>
          );
        });
      })}

      {/* ── 节点层 ── */}
      {p.map((pillar, i) => {
        const cx = COLS[i];
        const isDay = i === 2;
        const isAct = active === i;
        const isHighlighted = isPillarHighlighted(i);
        const ganEl = pillar.elementGan || EL[pillar.gan] || "";
        const zhiEl = pillar.elementZhi || EL[pillar.zhi] || "";
        const ganSt = nodeStatus(ganEl);
        const zhiSt = nodeStatus(zhiEl);
        const ganSC = STATUS_CFG[ganSt];
        const zhiSC = STATUS_CFG[zhiSt];
        const isXi = xiElements?.includes(ganEl);
        const isJi = jiElements?.includes(ganEl);
        // 空亡柱位标记（引擎 bazi_kongwang 已算，年/月/日/时四柱）
        const pillarKw = chart.kongwang?.pillarKongwang;
        const kw = pillarKw ? [pillarKw.year, pillarKw.month, pillarKw.day, pillarKw.hour][i] : false;
        // 日主自坐：日干对日支本气藏干的十神
        const selfSeat = isDay
          ? (ZHI_CANG_GAN[chart.day.zhi]?.[0] ? getTenGod(chart.day.gan, ZHI_CANG_GAN[chart.day.zhi][0]) : null)
          : null;

        return (
          <g key={i} style={{ cursor: "pointer" }} onClick={() => setActive(isAct ? null : i)}>
            <title>{`${labels[i]}柱 ${pillar.gan}${pillar.zhi} · 纳音${pillar.nayin || "—"} · 十二运${pillar.twelveChangsheng || "—"}${kw ? " · 落空亡" : ""}${isDay && selfSeat ? " · 自坐" + selfSeat : ""}`}</title>
            {/* 纳音（柱名上方小字） */}
            {pillar.nayin && (
              <text x={cx} y={GAN_Y - R - 27} textAnchor="middle" fill="#b45309" fontSize={6.5} fontFamily="monospace" pointerEvents="none" opacity={0.85}>{pillar.nayin}</text>
            )}
            {/* 空亡角标（地支圆右上） */}
            {kw && (
              <g pointerEvents="none">
                <circle cx={cx + R + 3} cy={ZHI_Y - R - 3} r={7} fill="rgba(148,163,184,0.16)" stroke="rgba(148,163,184,0.6)" strokeWidth={0.8} />
                <text x={cx + R + 3} y={ZHI_Y - R + 0.5} textAnchor="middle" fill="#94a3b8" fontSize={8} fontFamily="sans-serif" fontWeight="bold">空</text>
              </g>
            )}
            {/* 日主自坐（地支圆上方） */}
            {isDay && selfSeat && (
              <text x={cx} y={ZHI_Y - R - 7} textAnchor="middle" fill="#c084fc" fontSize={8} fontFamily="sans-serif" fontWeight="bold" style={{ paintOrder: "stroke" }} stroke="rgba(10,10,31,0.85)" strokeWidth={2}>自坐{selfSeat}</text>
            )}
            <text x={cx} y={GAN_Y - R - 15} textAnchor="middle" fill={isDay ? "#ffd700" : "#666"} fontSize={11} fontFamily="sans-serif" fontWeight={isDay ? "bold" : "normal"}>
              {labels[i]}柱{isDay ? " (元神)" : ""}
            </text>
            {isHighlighted && <circle cx={cx} cy={GAN_Y} r={R} fill="none" stroke="#51cf66" strokeWidth={1.5} opacity={0.5} className="bz-ring-pulse" pointerEvents="none" />}
            <circle cx={cx} cy={GAN_Y} r={R} fill={isAct || isHighlighted ? "rgba(81,207,102,0.12)" : "rgba(255,255,255,0.03)"} stroke={ganSt === '旺' ? '#ffd700' : isAct || isHighlighted ? "#51cf66" : isDay ? "#ffd700" : "#333"} strokeWidth={ganSt === '旺' ? 3 : isAct || isHighlighted ? 2 : 1} filter={ganSt === '旺' ? "url(#bzGlow)" : isAct || isHighlighted ? "url(#bzGlow)" : undefined} style={{ transition: "all 0.2s" }} />
            <text x={cx} y={GAN_Y + 6} textAnchor="middle" fill={elColor(ganEl)} fontSize={18} fontFamily="serif" fontWeight="bold">{pillar.gan}</text>
            <text x={cx} y={GAN_Y + R + 12} textAnchor="middle" fill="#555" fontSize={8} fontFamily="sans-serif">{ganEl}</text>
            <rect x={cx - 9} y={GAN_Y + R + 14} width={18} height={11} rx={2} fill="rgba(0,0,0,0.5)" stroke={ganSC.color} strokeWidth={0.6} />
            <text x={cx} y={GAN_Y + R + 23} textAnchor="middle" fill={ganSC.color} fontSize={8} fontFamily="sans-serif" fontWeight="bold">{ganSt}</text>
            {isXi && <circle cx={cx + R - 2} cy={GAN_Y - R + 2} r={3} fill="#22c55e" stroke="#0a0a1f" strokeWidth={0.8} />}
            {isJi && <circle cx={cx + R - 2} cy={GAN_Y - R + 2} r={3} fill="#ef4444" stroke="#0a0a1f" strokeWidth={0.8} />}
            <line x1={cx} y1={GAN_Y + R + 2} x2={cx} y2={ZHI_Y - R - 2} stroke="#1a1a2e" strokeWidth={1} />
            {isHighlighted && <circle cx={cx} cy={ZHI_Y} r={R} fill="none" stroke="#51cf66" strokeWidth={1.5} opacity={0.5} className="bz-ring-pulse" pointerEvents="none" />}
            <circle cx={cx} cy={ZHI_Y} r={R} fill={isAct || isHighlighted ? "rgba(81,207,102,0.12)" : "rgba(255,255,255,0.03)"} stroke={zhiSt === '旺' ? '#ffd700' : isAct || isHighlighted ? "#51cf66" : isDay ? "#ffd700" : "#333"} strokeWidth={zhiSt === '旺' ? 3 : isAct || isHighlighted ? 2 : 1} filter={zhiSt === '旺' ? "url(#bzGlow)" : isAct || isHighlighted ? "url(#bzGlow)" : undefined} style={{ transition: "all 0.2s" }} />
            <text x={cx} y={ZHI_Y + 6} textAnchor="middle" fill={elColor(zhiEl)} fontSize={18} fontFamily="serif" fontWeight="bold">{pillar.zhi}</text>
            <text x={cx} y={ZHI_Y + R + 12} textAnchor="middle" fill="#555" fontSize={8} fontFamily="sans-serif">{zhiEl}</text>
            <rect x={cx - 9} y={ZHI_Y + R + 14} width={18} height={11} rx={2} fill="rgba(0,0,0,0.5)" stroke={zhiSC.color} strokeWidth={0.6} />
            <text x={cx} y={ZHI_Y + R + 23} textAnchor="middle" fill={zhiSC.color} fontSize={8} fontFamily="sans-serif" fontWeight="bold">{zhiSt}</text>
            {pillar.tenDeityGan && <text x={cx} y={GAN_Y - R - 5} textAnchor="middle" fill="#888" fontSize={8} fontFamily="sans-serif">{pillar.tenDeityGan}</text>}
          </g>
        );
      })}

      {/* ── 悬浮提示 ── */}
      {tip && (
        <g pointerEvents="none">
          <rect x={tip.x - 110} y={tip.y - 76} width={220} height={128} rx={6} fill="rgba(10,10,30,0.96)" stroke={tip.color} strokeWidth={0.8} />
          <text x={tip.x} y={tip.y - 62} textAnchor="middle" fill={tip.color} fontSize={11} fontFamily="sans-serif" fontWeight="bold">{tip.text}</text>
          <text x={tip.x} y={tip.y - 48} textAnchor="middle" fill="#c0c0d0" fontSize={8.5} fontFamily="sans-serif">{tip.detail}</text>
          <line x1={tip.x - 90} y1={tip.y - 42} x2={tip.x + 90} y2={tip.y - 42} stroke="rgba(255,255,255,0.1)" strokeWidth={0.5} />
          <text x={tip.x} y={tip.y - 30} textAnchor="middle" fill="#888" fontSize={8} fontFamily="sans-serif">{tip.fromLabel}（{tip.fromEl}） ↔ {tip.toLabel}（{tip.toEl}）</text>
          <text x={tip.x} y={tip.y - 16} textAnchor="middle" fill="#e0b34d" fontSize={8} fontFamily="sans-serif">{tip.strength}</text>
          <text x={tip.x} y={tip.y - 2} textAnchor="middle" fill="#9ca3af" fontSize={8} fontFamily="sans-serif">{tip.tenGods}</text>
          <text x={tip.x} y={tip.y + 12} textAnchor="middle" fill="#c084fc" fontSize={8} fontFamily="sans-serif">{tip.shensha}</text>
          <line x1={tip.x - 90} y1={tip.y + 20} x2={tip.x + 90} y2={tip.y + 20} stroke="rgba(255,255,255,0.1)" strokeWidth={0.5} />
          <text x={tip.x} y={tip.y + 32} textAnchor="middle" fill="#666" fontSize={7.5} fontFamily="sans-serif">{tip.impact}</text>
        </g>
      )}

      {/* ── 大运节点区域（支持多柱+年龄标注） ── */}
      {dayunItems.length > 0 && showDayun && (() => {
        return (
          <g>
            <text x={DAYUN_BG_X + (dayunItems.length * DAYUN_COL_W) / 2 + 15} y={20} textAnchor="middle" fill="#ffd700" fontSize={11} fontFamily="sans-serif" fontWeight="bold">大运</text>
            {dayunItems.map((dy, di) => {
              const dGan = dy.ganzhi[0], dZhi = dy.ganzhi[1];
              const ganEl = EL[dGan] || "", zhiEl = EL[dZhi] || "";
              const cx = DAYUN_X + di * DAYUN_COL_W;
              const isCurrent = dy.ganzhi === activeDayunGZ;
              const isSelected = effSelectedDayun?.ganzhi === dy.ganzhi;
              const tenGodName = getTenGod(chart.day.gan, dGan);
              const tenGodColor = TENGOD_JI.includes(tenGodName) ? "#4ade80" : TENGOD_XIONG.includes(tenGodName) ? "#f87171" : "#9ca3af";
              const endAge = dy.age + 9;
              const scoreColor = dayunElScoreColor(dayEl, ganEl);
              return (
                <g key={`dy-${di}`} style={{ cursor: "pointer" }} onClick={() => effSelectDayun(isSelected ? null : { ganzhi: dy.ganzhi, age: dy.age })}>
                  {isSelected && <circle cx={cx} cy={GAN_Y} r={R + 4} fill="none" stroke="#60a5fa" strokeWidth={1.2} strokeDasharray="3,2" pointerEvents="none" />}
                  <circle cx={cx} cy={GAN_Y} r={R} fill={isCurrent ? "rgba(255,215,0,0.12)" : "rgba(255,215,0,0.15)"} stroke={isCurrent ? "#ffd700" : "rgba(255,215,0,0.6)"} strokeWidth={isCurrent ? 1.8 : 1.3}>
                    {isCurrent && <animate attributeName="stroke-opacity" values="1;0.55;1" dur="2.2s" repeatCount="indefinite" />}
                  </circle>
                  <text x={cx} y={GAN_Y + 6} textAnchor="middle" fill={elColor(ganEl)} fontSize={isCurrent ? 18 : 15} fontFamily="serif" fontWeight={isCurrent ? "bold" : "normal"}>{dGan}</text>
                  <text x={cx} y={GAN_Y + R + 14} textAnchor="middle" fill="#555" fontSize={7} fontFamily="sans-serif">{ganEl}</text>
                  <line x1={cx} y1={GAN_Y + R + 2} x2={cx} y2={ZHI_Y - R - 2} stroke="rgba(255,215,0,0.25)" strokeWidth={1} strokeDasharray="2,2" />
                  <circle cx={cx} cy={ZHI_Y} r={R} fill={isCurrent ? "rgba(255,215,0,0.12)" : "rgba(255,215,0,0.15)"} stroke={isCurrent ? "#ffd700" : "rgba(255,215,0,0.6)"} strokeWidth={isCurrent ? 1.8 : 1.3}>
                    {isCurrent && <animate attributeName="stroke-opacity" values="1;0.55;1" dur="2.2s" repeatCount="indefinite" />}
                  </circle>
                  <text x={cx} y={ZHI_Y + 6} textAnchor="middle" fill={elColor(zhiEl)} fontSize={isCurrent ? 18 : 15} fontFamily="serif" fontWeight={isCurrent ? "bold" : "normal"}>{dZhi}</text>
                  <text x={cx} y={ZHI_Y + R + 14} textAnchor="middle" fill="#555" fontSize={7} fontFamily="sans-serif">{zhiEl}</text>
                  {/* 年龄范围标注 */}
                  <text x={cx} y={ZHI_Y + R + 26} textAnchor="middle" fill="#666" fontSize={9} fontFamily="sans-serif">{dy.age}-{endAge}岁</text>
                  {/* 大运与日主关系吉凶指示条 */}
                  <rect x={cx - 8} y={ZHI_Y + R + 31} width={16} height={3} rx={1.5} fill={scoreColor} opacity={0.9} />
                  {isCurrent && <text x={cx} y={GAN_Y - R - 5} textAnchor="middle" fill="#ffd700" fontSize={7} fontFamily="sans-serif">{isSelected ? "已选" : "当前"}</text>}
                  <text x={cx} y={GAN_Y - R - 18} textAnchor="middle" fill={tenGodColor} fontSize={9} fontFamily="sans-serif">{tenGodName}</text>
                  {isCurrent && gejuBadges.dayunAction && <GejuBadge cx={cx} action={gejuBadges.dayunAction} />}
                  {/* S13b 半运口径一致：神煞徽章按 halfActive 取对应半运（上/下运共享大运柱神煞） */}
                  <ShenshaBadges items={dayunShenshaMap[dy.ganzhi]?.[halfActive] || []} cx={cx} y={ZHI_Y + R + 46} max={1} />
                </g>
              );
            })}
          </g>
        );
      })()}
      {/* 仅有当前大运（兼容旧接口） */}
      {!dayunItems.length && activeDayunGZ && showDayun && (() => {
        const dGan = activeDayunGZ[0], dZhi = activeDayunGZ[1];
        const ganEl = EL[dGan] || "", zhiEl = EL[dZhi] || "";
        const cx = DAYUN_X;
        const tenGodName = getTenGod(chart.day.gan, dGan);
        const tenGodColor = TENGOD_JI.includes(tenGodName) ? "#4ade80" : TENGOD_XIONG.includes(tenGodName) ? "#f87171" : "#9ca3af";
        return (
          <g style={{ cursor: "pointer" }} onClick={() => effSelectDayun(effSelectedDayun?.ganzhi === activeDayunGZ ? null : { ganzhi: activeDayunGZ, age: 0 })}>
            <text x={cx} y={20} textAnchor="middle" fill="#ffd700" fontSize={11} fontFamily="sans-serif" fontWeight="bold">大运</text>
            <text x={cx} y={33} textAnchor="middle" fill="rgba(255,215,0,0.5)" fontSize={8} fontFamily="sans-serif">{activeDayunGZ}</text>
            <circle cx={cx} cy={GAN_Y} r={R} fill="rgba(255,215,0,0.15)" stroke="rgba(255,215,0,0.6)" strokeWidth={1.3}>
              <animate attributeName="stroke-opacity" values="1;0.55;1" dur="2.2s" repeatCount="indefinite" />
            </circle>
            <text x={cx} y={GAN_Y + 6} textAnchor="middle" fill={elColor(ganEl)} fontSize={18} fontFamily="serif" fontWeight="bold">{dGan}</text>
            <text x={cx} y={GAN_Y + R + 14} textAnchor="middle" fill="#555" fontSize={8} fontFamily="sans-serif">{ganEl}</text>
            <line x1={cx} y1={GAN_Y + R + 2} x2={cx} y2={ZHI_Y - R - 2} stroke="rgba(255,215,0,0.25)" strokeWidth={1} strokeDasharray="2,2" />
            <circle cx={cx} cy={ZHI_Y} r={R} fill="rgba(255,215,0,0.15)" stroke="rgba(255,215,0,0.6)" strokeWidth={1.3}>
              <animate attributeName="stroke-opacity" values="1;0.55;1" dur="2.2s" repeatCount="indefinite" />
            </circle>
            <text x={cx} y={ZHI_Y + 6} textAnchor="middle" fill={elColor(zhiEl)} fontSize={18} fontFamily="serif" fontWeight="bold">{dZhi}</text>
            <text x={cx} y={ZHI_Y + R + 14} textAnchor="middle" fill="#555" fontSize={8} fontFamily="sans-serif">{zhiEl}</text>
            <text x={cx} y={GAN_Y - R - 18} textAnchor="middle" fill={tenGodColor} fontSize={9} fontFamily="sans-serif">{tenGodName}</text>
            {gejuBadges.dayunAction && <GejuBadge cx={cx} action={gejuBadges.dayunAction} />}
          </g>
        );
      })()}
      {/* 当前流年节点（单节点，蓝色区分大运） */}
      {activeLiunianGZ && showDayun && (() => {
        const lGan = activeLiunianGZ[0], lZhi = activeLiunianGZ[1];
        const ganEl = EL[lGan] || "", zhiEl = EL[lZhi] || "";
        const cx = LIUNIAN_X;
        const scoreColor = dayunElScoreColor(dayEl, ganEl);
        const isXi = xiElements?.includes(ganEl);
        const isJi = jiElements?.includes(ganEl);
        const tenGodName = getTenGod(chart.day.gan, lGan);
        const tenGodColor = TENGOD_JI.includes(tenGodName) ? "#4ade80" : TENGOD_XIONG.includes(tenGodName) ? "#f87171" : "#9ca3af";
        return (
          <g>
            <text x={cx} y={20} textAnchor="middle" fill="#60a5fa" fontSize={11} fontFamily="sans-serif" fontWeight="bold">流年</text>
            <text x={cx} y={33} textAnchor="middle" fill="rgba(96,165,250,0.6)" fontSize={8} fontFamily="sans-serif">{activeLiunianGZ}</text>
            <circle cx={cx} cy={GAN_Y} r={R} fill="rgba(96,165,250,0.12)" stroke="#60a5fa" strokeWidth={1.5}>
              <animate attributeName="stroke-opacity" values="1;0.5;1" dur="2s" repeatCount="indefinite" />
            </circle>
            <text x={cx} y={GAN_Y + 6} textAnchor="middle" fill={elColor(ganEl)} fontSize={18} fontFamily="serif" fontWeight="bold">{lGan}</text>
            <text x={cx} y={GAN_Y + R + 14} textAnchor="middle" fill="#555" fontSize={8} fontFamily="sans-serif">{ganEl}</text>
            {isXi && <circle cx={cx + R - 2} cy={GAN_Y - R + 2} r={3} fill="#22c55e" stroke="#0a0a1f" strokeWidth={0.8} />}
            {isJi && <circle cx={cx + R - 2} cy={GAN_Y - R + 2} r={3} fill="#ef4444" stroke="#0a0a1f" strokeWidth={0.8} />}
            <line x1={cx} y1={GAN_Y + R + 2} x2={cx} y2={ZHI_Y - R - 2} stroke="rgba(96,165,250,0.3)" strokeWidth={1} strokeDasharray="2,2" />
            <circle cx={cx} cy={ZHI_Y} r={R} fill="rgba(96,165,250,0.12)" stroke="#60a5fa" strokeWidth={1.5}>
              <animate attributeName="stroke-opacity" values="1;0.5;1" dur="2s" repeatCount="indefinite" />
            </circle>
            <text x={cx} y={ZHI_Y + 6} textAnchor="middle" fill={elColor(zhiEl)} fontSize={18} fontFamily="serif" fontWeight="bold">{lZhi}</text>
            <text x={cx} y={ZHI_Y + R + 14} textAnchor="middle" fill="#555" fontSize={8} fontFamily="sans-serif">{zhiEl}</text>
            {/* 十神吉凶指示条 + 当前标签 */}
            <rect x={cx - 8} y={ZHI_Y + R + 31} width={16} height={3} rx={1.5} fill={scoreColor} opacity={0.9} />
            <text x={cx} y={GAN_Y - R - 5} textAnchor="middle" fill="#60a5fa" fontSize={7} fontFamily="sans-serif">当前</text>
            <text x={cx} y={GAN_Y - R - 18} textAnchor="middle" fill={tenGodColor} fontSize={9} fontFamily="sans-serif">{tenGodName}</text>
            {gejuBadges.liunianAction && <GejuBadge cx={cx} action={gejuBadges.liunianAction} />}
            {liunianShenshaAll.length > 0 && <ShenshaBadges items={liunianShenshaAll} cx={cx} y={ZHI_Y + R + 46} max={2} />}
          </g>
        );
      })()}

      {/* ── 图例 ── */}
      <g transform={`translate(0, ${legY})`}>
        {[
          { l: "合", c: COLORS.he, ls: "solid" as const },
          { l: "生", c: COLORS.sheng, ls: "solid" as const },
          { l: "克", c: COLORS.ke, ls: "solid" as const },
          { l: "冲", c: COLORS.chong, ls: "solid" as const },
          { l: "三合", c: COLORS.sanhe, ls: "dashed" as const },
          { l: "刑", c: COLORS.xing, ls: "dashed" as const },
          { l: "害", c: COLORS.hai, ls: "dotted" as const },
          { l: "破", c: COLORS.po, ls: "dotted" as const },
        ].map((item, i) => (
          <g key={item.l} transform={`translate(${i * 82 + 10}, 0)`}>
            <line x1={0} y1={7} x2={18} y2={7} stroke={item.c} strokeWidth={2} strokeDasharray={DASH_ARRAYS[item.ls]} />
            <text x={22} y={11} fill="#777" fontSize={9} fontFamily="sans-serif">{item.l}</text>
          </g>
        ))}
      </g>

      {/* ── 五行状态图例 ── */}
      <g transform={`translate(0, ${legY2})`}>
        {(['旺', '相', '休', '囚', '死'] as WuxingStatus[]).map((st, i) => (
          <g key={st} transform={`translate(${i * 110 + 10}, 0)`}>
            <rect x={0} y={2} width={14} height={10} rx={2} fill="rgba(0,0,0,0.4)" stroke={STATUS_CFG[st].color} strokeWidth={0.8} />
            <text x={7} y={10} textAnchor="middle" fill={STATUS_CFG[st].color} fontSize={7} fontFamily="sans-serif" fontWeight="bold">{st}</text>
            <text x={20} y={10} fill="#666" fontSize={8} fontFamily="sans-serif">{st === '旺' ? '当令' : st === '相' ? '生我' : st === '休' ? '我生' : st === '囚' ? '克我' : '我克'}</text>
          </g>
        ))}
      </g>

      {/* ── 能量线宽图例 ── */}
      <g transform={`translate(0, ${legY3})`}>
        <text x={10} y={11} fill="#666" fontSize={8} fontFamily="sans-serif">线宽=五行能量强度</text>
        <line x1={100} y1={7} x2={112} y2={7} stroke="#666" strokeWidth={1} />
        <line x1={114} y1={7} x2={128} y2={7} stroke="#aaa" strokeWidth={3} />
        <line x1={130} y1={7} x2={142} y2={7} stroke="#eee" strokeWidth={6} />
        <text x={146} y={11} fill="#777" fontSize={8} fontFamily="sans-serif">弱→强</text>
        <text x={196} y={11} fill="#888" fontSize={8} fontFamily="sans-serif">上运看干 · 下运看支 · 流年减半</text>
      </g>

      {/* ── 五行本体环（日主居中、四行环布；生=绿弧、克=红虚线；点击节点高亮其生克链） ── */}
      {ring && (
        <g>
          <text x={RING_X + RING_W / 2} y={20} textAnchor="middle" fill="#e0b34d" fontSize={12} fontFamily="sans-serif" fontWeight="bold">五行本体环</text>
          <text x={RING_X + RING_W / 2} y={34} textAnchor="middle" fill="#777" fontSize={8} fontFamily="sans-serif">
            {ringActive
              ? `生它${getElementShengKeChain(ringActive).shengMe} · 它生${getElementShengKeChain(ringActive).iSheng} · 克它${getElementShengKeChain(ringActive).keMe} · 它克${getElementShengKeChain(ringActive).iKe}（再点取消）`
              : '生=绿弧线 · 克=红虚线 · 点击节点查生克链'}
          </text>
          <circle cx={RING_CX} cy={RING_CY} r={RING_R + 26} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={0.8} strokeDasharray="3,4" />
          {ring.shengArcs.map((a, i) => {
            const inChain = isInRingChain(a.from.el, a.to.el, ringActive);
            return (
              <path key={`sa${i}`} d={ringArcPath(a.from.x, a.from.y, a.to.x, a.to.y, RING_CX, RING_CY, 18)} fill="none"
                stroke={inChain ? "rgba(81,207,102,0.95)" : "rgba(81,207,102,0.08)"} strokeWidth={inChain ? 2 : 1.4}
                strokeDasharray="4,3" markerEnd="url(#ringArrow)" opacity={inChain ? 1 : 0.35}
                style={{ transition: "stroke 0.25s, stroke-width 0.25s, opacity 0.25s" }} />
            );
          })}
          {ring.keLines.map((a, i) => {
            const inChain = isInRingChain(a.from.el, a.to.el, ringActive);
            return (
              <line key={`kl${i}`} x1={a.from.x} y1={a.from.y} x2={a.to.x} y2={a.to.y}
                stroke={inChain ? "rgba(239,68,68,0.95)" : "rgba(239,68,68,0.08)"} strokeWidth={inChain ? 1.8 : 1.2}
                strokeDasharray="5,4" opacity={inChain ? 1 : 0.35}
                style={{ transition: "stroke 0.25s, stroke-width 0.25s, opacity 0.25s" }} />
            );
          })}
          {ring.pos.map((node) => {
            const nodeColor = WUXING_COLORS[node.el] || "#888";
            const isCore = ring.coreEl === node.el;
            const chain = ringActive ? getElementShengKeChain(ringActive) : null;
            let ringStroke = isCore || node.isDay ? "#ffd700" : nodeColor;
            let ringWidth = isCore || node.isDay ? 2.5 : 1.3;
            let useGlow = isCore || node.isDay;
            if (chain) {
              if (node.el === ringActive) { ringStroke = "#ffffff"; ringWidth = 3; useGlow = true; }
              else if (node.el === chain.shengMe) { ringStroke = "#51cf66"; ringWidth = 2; useGlow = false; }
              else if (node.el === chain.iSheng) { ringStroke = "#4a9eff"; ringWidth = 2; useGlow = false; }
              else if (node.el === chain.keMe) { ringStroke = "#ef4444"; ringWidth = 2; useGlow = false; }
              else if (node.el === chain.iKe) { ringStroke = "#ffa94d"; ringWidth = 2; useGlow = false; }
              else { ringStroke = nodeColor; ringWidth = 1.3; }
            }
            return (
              <g key={node.el} onClick={() => setRingActive((prev) => (prev === node.el ? null : node.el))} style={{ cursor: "pointer" }}>
                <circle cx={node.x} cy={node.y} r={node.r} fill={nodeColor + "26"} stroke={ringStroke} strokeWidth={ringWidth} filter={useGlow ? "url(#bzGlow)" : undefined} style={{ transition: "stroke 0.25s, stroke-width 0.25s" }} />
                <text x={node.x} y={node.y + 4} textAnchor="middle" fill="#e8e8f0" fontSize={node.r > 22 ? 15 : 13} fontFamily="serif" fontWeight="bold">{node.el}</text>
                {node.isDay && <text x={node.x} y={node.y - node.r - 7} textAnchor="middle" fill="#ffd700" fontSize={8} fontFamily="sans-serif" fontWeight="bold">日主</text>}
                <text x={node.x} y={node.y + node.r + 12} textAnchor="middle" fill="#888" fontSize={7.5} fontFamily="sans-serif">强度{Math.round(node.strength)}</text>
              </g>
            );
          })}
        </g>
      )}

      {/* 关系统计 */}
      <text x={svgW / 2} y={statY} textAnchor="middle" fill="#444" fontSize={9} fontFamily="sans-serif">
        {natalRels.length > 0 ? `原局 ${natalRels.length} 组关系` : "四柱间无特殊关系"}
        {activeDayunGZ && showDayun && dayunRels.length > 0 ? ` · 大运 ${dayunRels.length} 组关系` : ""}
        {activeLiunianGZ && showDayun && liunianRels.length > 0 ? ` · 流年 ${liunianRels.length} 组关系` : ""}
        {effSelectedDayun ? ` · 已选大运 ${effSelectedDayun.ganzhi}` : ""}
        {activeDayunGZ && showDayun ? ` · ${halfActive === "shang" ? "上" : "下"}运` : ""}
        {active !== null ? ` · 已选中${active < 4 ? labels[active] : active === 4 ? "大运" : "流年"}柱` : " · 点击柱位筛选"}
        {` · ${season}季${isTW ? '(土旺)' : ''}`}
      </text>
    </svg>
    </div>

    {/* ── 点击关系线展开的详细分析面板 ── */}
    {selectedRel && (
      <div style={{ marginTop: 8, padding: "10px 14px", borderRadius: 8, background: "rgba(10,10,30,0.95)", border: `1px solid ${selectedRel.rel.color}40` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <span style={{ color: selectedRel.rel.color, fontWeight: "bold", fontSize: 13 }}>{selectedRel.rel.name}</span>
          <button onClick={() => setSelectedRel(null)} style={{ background: "none", border: "none", color: "#666", cursor: "pointer", fontSize: 14 }}>✕</button>
        </div>
        <div style={{ color: "#a0a0b0", fontSize: 11, lineHeight: 1.6 }}>
          <div><strong style={{ color: "#ddd" }}>类型：</strong>{selectedRel.rel.desc}</div>
          <div><strong style={{ color: "#ddd" }}>涉及柱位：</strong>{selectedRel.rel.from >= 4 ? (selectedRel.rel.from === 4 ? "大运" : "流年") : labels[selectedRel.rel.from]}柱 {" ↔ "} {selectedRel.rel.to >= 4 ? (selectedRel.rel.to === 4 ? "大运" : "流年") : labels[selectedRel.rel.to]}柱</div>
          <div><strong style={{ color: "#ddd" }}>关系层：</strong>{selectedRel.rel.type === "gan" ? "天干层面（上方）" : "地支层面（下方）"}</div>
          <div style={{ marginTop: 4 }}><strong style={{ color: "#ddd" }}>命理释义：</strong>{getRelExplanation(selectedRel.rel.name, selectedRel.rel.desc)}</div>
          {selectedRel.rel.from < 4 && selectedRel.rel.to < 4 && (
            <div style={{ marginTop: 4 }}><strong style={{ color: "#ddd" }}>影响范围：</strong>{Math.abs(selectedRel.rel.from - selectedRel.rel.to) <= 1 ? "相邻柱位，影响力直接且强烈" : "隔柱关系，影响力较为缓和"}</div>
          )}
        </div>
      </div>
    )}
    </div>
  );
}

