/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字神煞分布图 — 四柱纵向排列 + 吉神/凶煞/中性标签 + SVG 环形分布
 */

import React, { useMemo, useState } from "react";
import type { BaziChart } from "../../engine/bazi/bazi_engine.ts";
import type { PillarData } from "../../engine/bazi/bazi_engine.ts";
import { LUCK_COLORS } from "../../constants/colors.ts";
import { SHENSHA_CATEGORY_BY_NAME } from "../../engine/bazi/shensha_lib.ts";

// ── 神煞分类表 ──────────────────────────────────────────────

const JISHEN = new Set([
  "天乙贵人", "天德", "月德", "福德", "禄神", "禄勋", "驿马", "将星",
  "文昌", "太极贵人", "天医", "金舆", "华盖", "天喜", "红鸾", "国印",
  "天厨", "天贵", "玉贵", "岁合", "岁殿", "岁驾", "天德合", "紫微",
  "天赦", "天官", "福星",
]);

const XIONGSHA = new Set([
  // B1003：原含「桃花」，但 lib 为 n001·neutral（score +1）⇒ 已移除，分类改由
  //   SHENSHA_CATEGORY_BY_NAME 单一来源决定（本名单仅作 lib 未收录名的回落）。
  "羊刃", "阳刃", "劫煞", "劫杀", "亡神", "白虎", "天狗",
  "丧门", "吊客", "空亡", "岁破", "大耗", "病符", "灾煞", "孤辰",
  "寡宿", "三刑", "六害", "五鬼", "血刃", "飞刃", "阴刃", "飞廉",
  "贯索", "阑干", "死符", "小耗", "天耗", "地耗", "天厄", "天哭",
  "大杀", "勾神", "绞杀", "卷舌", "吞陷", "咸池", "豹尾", "黄幡",
  "披头", "擎天",
]);

// 核心神煞（大标签）
const CORE_SHENSHA = new Set([
  "天乙贵人", "羊刃", "阳刃", "空亡", "驿马", "禄神", "禄勋",
  "文昌", "桃花", "华盖", "劫煞", "劫杀", "天德", "月德", "将星",
]);

// 神煞影响力分值（用于排序和大小判定）
const SHENSHA_POWER: Record<string, number> = {
  "天乙贵人": 5, "天德": 4, "月德": 4, "禄神": 4, "禄勋": 4,
  "羊刃": 5, "阳刃": 5, "空亡": 6, "劫煞": 4, "劫杀": 4,
  "驿马": 3, "将星": 3, "文昌": 3, "桃花": 3, "华盖": 3,
  "白虎": 4, "岁破": 5, "大耗": 4, "亡神": 3,
};

// 神煞简介（用于环形图 hover tooltip）
const SHENSHA_INFO: Record<string, { meaning: string; auspicious: boolean }> = {
  "天乙贵人": { meaning: "至尊吉神，逢凶化吉，主聪明智慧", auspicious: true },
  "天德": { meaning: "天降之德，逢凶化吉", auspicious: true },
  "月德": { meaning: "月令之德，慈悲祥善", auspicious: true },
  "禄神": { meaning: "主食禄，衣禄丰足", auspicious: true },
  "驿马": { meaning: "奔波迁动，远行吉利", auspicious: true },
  "将星": { meaning: "主权柄，文武双全", auspicious: true },
  "文昌": { meaning: "主文才，聪明好学", auspicious: true },
  "华盖": { meaning: "孤寂聪明，宜艺术玄学", auspicious: true },
  "桃花": { meaning: "异性缘佳，须防因色生灾", auspicious: false },
  "羊刃": { meaning: "刚暴性急，须以官杀制之", auspicious: false },
  "阳刃": { meaning: "刚暴性急，须以官杀制之", auspicious: false },
  "空亡": { meaning: "虚而不实，事多难成", auspicious: false },
  "太极贵人": { meaning: "聪明好学，有玄学天赋", auspicious: true },
  "天医": { meaning: "有医学天赋，少病少灾", auspicious: true },
  "金舆": { meaning: "有车马之福，富贵之象", auspicious: true },
  "天喜": { meaning: "喜庆吉利，婚姻和合", auspicious: true },
  "红鸾": { meaning: "婚恋之兆，感情顺利", auspicious: true },
  "国印": { meaning: "有权印之象", auspicious: true },
  "亡神": { meaning: "心机深沉，易有是非", auspicious: false },
  "劫煞": { meaning: "突发变故，须防意外", auspicious: false },
  "劫杀": { meaning: "突发变故，须防意外", auspicious: false },
  "白虎": { meaning: "血光之灾，须防刑伤", auspicious: false },
  "丧门": { meaning: "丧服之忧", auspicious: false },
  "吊客": { meaning: "凶丧之事", auspicious: false },
  "灾煞": { meaning: "灾祸是非", auspicious: false },
  "孤辰": { meaning: "孤独寂寞", auspicious: false },
  "寡宿": { meaning: "孤独寂寞", auspicious: false },
  "大耗": { meaning: "破财耗损", auspicious: false },
};

// 已知神煞交互（用于绘制虚线）
const SHENSHA_INTERACTIONS: [string, string][] = [
  ["天乙贵人", "羊刃"],
  ["天乙贵人", "阳刃"],
  ["天乙贵人", "劫煞"],
  ["天乙贵人", "劫杀"],
  ["天乙贵人", "亡神"],
  ["天德", "羊刃"],
  ["天德", "劫煞"],
  ["月德", "羊刃"],
  ["月德", "劫煞"],
  ["文昌", "华盖"],
];

type ShenshaCategory = "ji" | "xiong" | "neutral";

/**
 * B1003：分类以**计分库为准**（单一来源，B640）。
 * 由来：本组件原自带 JISHEN/XIONGSHA 名单，与 `shensha_lib` 的 `category` 并行 ⇒ 出现分歧——
 * 例如「**桃花**」此处列为**凶**，而 lib 为 `n001 · neutral`（score +1，异性缘旺）⇒
 * 同一命盘在**面板**与**神煞图谱**中吉凶判定不一致。现优先取 lib 分类，
 * lib 未收录的名称（岁合/岁殿/岁驾/福星等本组件补充项）才回落到本地名单。
 * lib 的 marriage/children 归入本组件的 3 值口径（显示为「中」，语义由面板分类展示承载）。
 */
function categorize(name: string): ShenshaCategory {
  const lib = SHENSHA_CATEGORY_BY_NAME[name];
  if (lib === 'ji') return "ji";
  if (lib === 'xiong') return "xiong";
  if (lib === 'neutral' || lib === 'marriage' || lib === 'children') return "neutral";
  if (JISHEN.has(name)) return "ji";
  if (XIONGSHA.has(name)) return "xiong";
  return "neutral";
}

function powerLevel(name: string): number {
  return SHENSHA_POWER[name] ?? 2;
}

function categoryLabel(cat: ShenshaCategory): string {
  if (cat === "ji") return "吉";
  if (cat === "xiong") return "凶";
  return "中";
}

// ── 样式 ────────────────────────────────────────────────────

const CATEGORY_STYLES: Record<ShenshaCategory, { bg: string; border: string; text: string; label: string }> = {
  ji:      { bg: `${LUCK_COLORS['吉']}1F`,  border: `${LUCK_COLORS['吉']}59`,  text: LUCK_COLORS['吉'], label: "吉" },
  xiong:   { bg: `${LUCK_COLORS['大凶']}1F`,  border: `${LUCK_COLORS['大凶']}59`,  text: LUCK_COLORS['大凶'], label: "凶" },
  neutral: { bg: "rgba(96,165,250,0.12)", border: "rgba(96,165,250,0.35)", text: "#93c5fd", label: "中" },
};

const CATEGORY_COLORS: Record<ShenshaCategory, string> = {
  ji: "#4ade80",
  xiong: "#f87171",
  neutral: "#94a3b8",
};

// ── SVG 环形图辅助函数 ──────────────────────────────────────

const CX = 150;
const CY = 150;
const OUTER_R = 120;
const LABEL_R = 138;

function polarToSvg(radius: number, angleDeg: number) {
  // 0° 为顶部，顺时针增长
  const rad = (angleDeg - 90) * Math.PI / 180;
  return {
    x: CX + radius * Math.cos(rad),
    y: CY + radius * Math.sin(rad),
  };
}

function radiusForPower(power: number) {
  // 影响力越高越靠近中心
  const r = 115 - power * 12;
  return Math.max(48, Math.min(112, r));
}

function fontSpecForPower(power: number): { size: number; weight: number } {
  if (power >= 4) return { size: 10, weight: 700 };
  if (power === 3) return { size: 8, weight: 400 };
  return { size: 7, weight: 300 };
}

interface PlacedShensha {
  id: string;
  name: string;
  pillar: string;
  pillarIndex: number;
  category: ShenshaCategory;
  power: number;
  angle: number;
  radius: number;
  x: number;
  y: number;
}

// ── 单柱渲染 ────────────────────────────────────────────────

interface PillarShenshaProps {
  label: string;
  pillar: PillarData;
  isDay?: boolean;
}

function PillarShenshaColumn({ label, pillar, isDay }: PillarShenshaProps) {
  const shenshas = pillar.shensha ?? [];

  // 按力量排序（核心在前）
  const sorted = useMemo(
    () => [...shenshas].sort((a, b) => powerLevel(b) - powerLevel(a)),
    [shenshas],
  );

  const jiCount = sorted.filter(s => categorize(s) === "ji").length;
  const xiongCount = sorted.filter(s => categorize(s) === "xiong").length;

  return (
    <div
      className={`flex flex-col rounded-xl border p-3 gap-2 ${
        isDay ? "border-amber-500/25 bg-amber-950/10" : "border-[#222244] bg-[#0d0d1a]"
      }`}
    >
      {/* 柱头 */}
      <div className="flex items-center justify-between">
        <span className={`text-[10px] font-sans ${isDay ? "text-amber-500/70" : "text-slate-500"}`}>
          {label}
        </span>
        <span className={`text-lg font-bold font-sans ${isDay ? "text-amber-400" : "text-amber-300"}`}>
          {pillar.ganzhi}
        </span>
      </div>

      {/* 十神 */}
      {pillar.tenDeityGan && (
        <div className="text-[10px] text-center text-slate-400 font-mono">
          十神 <span className="text-sky-300">{pillar.tenDeityGan}</span>
        </div>
      )}

      {/* 分隔线 */}
      <div className="border-t border-[#1a1a3e]" />

      {/* 神煞标签列表 */}
      <div className="flex flex-col gap-1">
        {sorted.length === 0 && (
          <span className="text-[11px] text-slate-600 italic text-center py-1">无神煞</span>
        )}
        {sorted.map((name, i) => {
          const cat = categorize(name);
          const style = CATEGORY_STYLES[cat];
          const isCore = CORE_SHENSHA.has(name);
          const pw = powerLevel(name);
          return (
            <div
              key={`${name}-${i}`}
              className="flex items-center gap-1.5"
              title={`${style.label}神 · 力量 ${pw}`}
            >
              <span
                className="rounded px-1.5 py-0.5 font-sans font-bold leading-tight"
                style={{
                  backgroundColor: style.bg,
                  border: `1px solid ${style.border}`,
                  color: style.text,
                  fontSize: isCore ? 11 : 9,
                }}
              >
                {name}
              </span>
              <span className="text-[11px] font-mono" style={{ color: style.text, opacity: 0.6 }}>
                {pw >= 4 ? "★".repeat(Math.min(pw, 5)) : "·".repeat(pw)}
              </span>
            </div>
          );
        })}
      </div>

      {/* 柱底统计 */}
      {sorted.length > 0 && (
        <div className="border-t border-[#1a1a3e] pt-1 flex justify-between text-[11px] font-mono">
          {jiCount > 0 && <span className="text-emerald-400">吉 {jiCount}</span>}
          {xiongCount > 0 && <span className="text-red-400">凶 {xiongCount}</span>}
          <span className="text-slate-500">共 {sorted.length}</span>
        </div>
      )}
    </div>
  );
}

// ── SVG 环形神煞分布图 ──────────────────────────────────────

interface ShenshaRingChartProps {
  chart: BaziChart;
}

function ShenshaRingChart({ chart }: ShenshaRingChartProps) {
  const [hovered, setHovered] = useState<PlacedShensha | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  const { placed, lines, sectorLabelPositions } = useMemo(() => {
    const pillars = [
      { key: "year", label: "年柱", startAngle: 0 },
      { key: "month", label: "月柱", startAngle: 90 },
      { key: "day", label: "日柱", startAngle: 180 },
      { key: "hour", label: "时柱", startAngle: 270 },
    ] as const;

    const allPlaced: PlacedShensha[] = [];
    const sectorLabels: { label: string; x: number; y: number }[] = [];

    pillars.forEach((p, pillarIndex) => {
      const shenshas = (chart[p.key as keyof BaziChart] as PillarData).shensha ?? [];
      const sorted = [...shenshas].sort((a, b) => powerLevel(b) - powerLevel(a));

      // 扇区标签位置（扇区中间）
      const midAngle = p.startAngle + 45;
      sectorLabels.push({
        label: p.label,
        ...polarToSvg(LABEL_R, midAngle),
      });

      sorted.forEach((name, i) => {
        const power = powerLevel(name);
        const angle = p.startAngle + ((i + 0.5) / Math.max(sorted.length, 1)) * 90;
        const radius = radiusForPower(power);
        const pos = polarToSvg(radius, angle);
        allPlaced.push({
          id: `${p.key}-${name}-${i}`,
          name,
          pillar: p.label,
          pillarIndex,
          category: categorize(name),
          power,
          angle,
          radius,
          x: pos.x,
          y: pos.y,
        });
      });
    });

    // 计算交互连线
    const drawnPairs = new Set<string>();
    const connectionLines: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (const [aName, bName] of SHENSHA_INTERACTIONS) {
      const aDots = allPlaced.filter(d => d.name === aName);
      const bDots = allPlaced.filter(d => d.name === bName);
      for (const a of aDots) {
        for (const b of bDots) {
          if (a.pillarIndex === b.pillarIndex) continue;
          const pairKey = [a.id, b.id].sort().join("-");
          if (drawnPairs.has(pairKey)) continue;
          drawnPairs.add(pairKey);
          connectionLines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
        }
      }
    }

    return { placed: allPlaced, lines: connectionLines, sectorLabelPositions: sectorLabels };
  }, [chart]);

  const handleMouseEnter = (item: PlacedShensha) => (e: React.MouseEvent) => {
    setHovered(item);
    setTooltipPos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    setTooltipPos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseLeave = () => {
    setHovered(null);
    setTooltipPos(null);
  };

  return (
    <div className="relative w-full" style={{ height: 300 }}>
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 300 300"
        className="overflow-visible"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* 背景圆环 */}
        <circle cx={CX} cy={CY} r={OUTER_R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
        <circle cx={CX} cy={CY} r={80} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth={1} />
        <circle cx={CX} cy={CY} r={50} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth={1} />

        {/* 扇区分隔线 */}
        {[0, 90, 180, 270].map(angle => {
          const p = polarToSvg(OUTER_R, angle);
          return (
            <line
              key={`divider-${angle}`}
              x1={CX}
              y1={CY}
              x2={p.x}
              y2={p.y}
              stroke="rgba(255,255,255,0.08)"
              strokeWidth={1}
            />
          );
        })}

        {/* 扇区标签 */}
        {sectorLabelPositions.map(sector => (
          <text
            key={sector.label}
            x={sector.x}
            y={sector.y}
            textAnchor="middle"
            dominantBaseline="middle"
            className="fill-slate-400"
            style={{ fontSize: 11, fontWeight: 700 }}
          >
            {sector.label}
          </text>
        ))}

        {/* 交互连线 */}
        {lines.map((line, i) => (
          <line
            key={`line-${i}`}
            x1={line.x1}
            y1={line.y1}
            x2={line.x2}
            y2={line.y2}
            stroke="rgba(148,163,184,0.35)"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        ))}

        {/* 神煞点与标签 */}
        {placed.map(item => {
          const color = CATEGORY_COLORS[item.category];
          const spec = fontSpecForPower(item.power);
          return (
            <g
              key={item.id}
              className="cursor-pointer transition-opacity hover:opacity-90"
              onMouseEnter={handleMouseEnter(item)}
            >
              <circle
                cx={item.x}
                cy={item.y}
                r={item.power >= 4 ? 6 : item.power === 3 ? 5 : 4}
                fill={color}
                stroke="rgba(0,0,0,0.5)"
                strokeWidth={1}
              />
              <text
                x={item.x + 8}
                y={item.y + 3}
                className="fill-slate-300"
                style={{
                  fontSize: spec.size,
                  fontWeight: spec.weight,
                  pointerEvents: "none",
                }}
              >
                {item.name}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Tooltip */}
      {hovered && tooltipPos && (
        <div
          className="fixed z-50 pointer-events-none rounded-lg border px-3 py-2 shadow-lg"
          style={{
            left: tooltipPos.x + 12,
            top: tooltipPos.y + 12,
            backgroundColor: "rgba(13,13,26,0.96)",
            borderColor: "rgba(255,255,255,0.12)",
            maxWidth: 220,
          }}
        >
          <div className="flex items-center gap-2 mb-1">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: CATEGORY_COLORS[hovered.category] }}
            />
            <span className="text-xs font-bold text-slate-200">{hovered.name}</span>
            <span
              className="text-[10px] px-1 rounded"
              style={{
                backgroundColor: `${CATEGORY_COLORS[hovered.category]}22`,
                color: CATEGORY_COLORS[hovered.category],
              }}
            >
              {categoryLabel(hovered.category)}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 mb-1">{hovered.pillar}</div>
          <div className="text-[10px] text-slate-300 leading-relaxed">
            {SHENSHA_INFO[hovered.name]?.meaning || "暂无释义"}
          </div>
        </div>
      )}
    </div>
  );
}

// ── 主组件 ──────────────────────────────────────────────────

interface BaziShenshaMapProps {
  chart: BaziChart;
  shenshaScore?: number;
  shenshaInteractions?: string[];
}

export default function BaziShenshaMap({ chart, shenshaScore, shenshaInteractions }: BaziShenshaMapProps) {
  // 全局统计
  const stats = useMemo(() => {
    const all: string[] = [
      ...(chart.year.shensha ?? []),
      ...(chart.month.shensha ?? []),
      ...(chart.day.shensha ?? []),
      ...(chart.hour.shensha ?? []),
    ];
    let ji = 0, xiong = 0, neutral = 0;
    for (const s of all) {
      const c = categorize(s);
      if (c === "ji") ji++;
      else if (c === "xiong") xiong++;
      else neutral++;
    }
    return { total: all.length, ji, xiong, neutral };
  }, [chart]);

  return (
    <div className="flex flex-col gap-3">
      {/* SVG 环形神煞分布图 */}
      <div
        className="rounded-xl border p-3"
        style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}
      >
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] font-bold text-slate-300">神煞环形分布</span>
          <span className="text-[11px] text-slate-500">高影响靠近中心</span>
        </div>
        <ShenshaRingChart chart={chart} />
      </div>

      {/* 四柱神煞分布 */}
      <div className="grid grid-cols-4 gap-2">
        <PillarShenshaColumn label="年柱" pillar={chart.year} />
        <PillarShenshaColumn label="月柱" pillar={chart.month} />
        <PillarShenshaColumn label="日柱(元神)" pillar={chart.day} isDay />
        <PillarShenshaColumn label="时柱" pillar={chart.hour} />
      </div>

      {/* 底部汇总 */}
      <div
        className="rounded-lg border p-3 flex flex-col gap-2"
        style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}
      >
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-400 font-sans font-bold">神煞汇总</span>
          <span className="text-slate-500 font-mono">共 {stats.total} 颗</span>
        </div>
        <div className="flex gap-3 text-[10px] font-mono">
          <span className="text-emerald-400">吉神 {stats.ji} 颗</span>
          <span className="text-red-400">凶煞 {stats.xiong} 颗</span>
          <span className="text-blue-300">中性 {stats.neutral} 颗</span>
        </div>

        {/* 评分影响 */}
        {typeof shenshaScore === "number" && (
          <div className="flex items-center gap-2 text-[10px] border-t border-[#1a1a3e] pt-2">
            <span className="text-slate-500">神煞评分影响</span>
            <span
              className="font-bold font-mono"
              style={{ color: shenshaScore >= 0 ? "#4ade80" : "#f87171" }}
            >
              {shenshaScore > 0 ? "+" : ""}{shenshaScore}
            </span>
          </div>
        )}

        {/* 神煞与十神交互 */}
        {shenshaInteractions && shenshaInteractions.length > 0 && (
          <div className="border-t border-[#1a1a3e] pt-2 flex flex-col gap-1">
            <span className="text-[10px] text-slate-500 font-sans">神煞×十神交互</span>
            {shenshaInteractions.map((desc, i) => (
              <div key={i} className="text-[11px] text-slate-400 font-mono pl-2 border-l border-[#222244]">
                {desc}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
