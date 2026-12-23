/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余星盘可视化SVG组件
 * - 圆形星盘（外圈十二宫 + 二十八宿宿度 + 分层星曜）
 * - 分层显示：七政内圈大号字体，四余外圈小号字体，宿度最外圈
 * - 星曜标签防重叠（碰撞检测 + 径向偏移）
 * - Hover详情卡（星名/宫位/宿度/亮度/五行）
 * - 点击高亮所属宫位 + 其他宫位降透明度
 * - 七政用实色圆点，四余用虚线圆点
 * - 交会连线（合/冲/刑/拱 各颜色线型）
 * - 亮度光环（明=金色，暗=灰色）
 * - 恩用仇难标注（含脉冲动画连线）
 * - 盘切换（平滑过渡）
 * - 星曜运行轨迹线（过去/未来30天路径）
 * - 宫位hover详情（星曜列表+恩用仇难关系）
 * - 外圈大运/流年年份环（大限弧线+流年指针）
 * - 28宿10°刻度线
 * - 中心命度/身度显示
 * - 星曜亮度符号（↑庙旺/↓陷）
 */

import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import type { AstroChart, StarPosition, Conjunction, EnnYongChouNan, StarPower } from "../../engine/types.ts";
import { MANSION_CONFIG, type MansionDetail } from "../../engine/mansion_config.ts";
import { WUXING_COLORS, BRIGHTNESS_COLORS, LUCK_COLORS } from "../../constants/colors.ts";
import QizhengLiunianPanel from "./QizhengLiunianPanel.tsx";

// ── 类型 ──────────────────────────────────────────────────────

interface DayunPeriod {
  startYear: number;
  endYear: number;
  ganzhi: string;
}

interface QizhengChartSVGProps {
  chart: AstroChart;
  currentYear?: number;
  dayunPeriods?: DayunPeriod[];
}

type ChartMode = "natal" | "dayun" | "liunian";

// ── 常量 ──────────────────────────────────────────────────────

const SIZE = 540;
const CX = SIZE / 2;
const CY = SIZE / 2;
const R_OUTER = 248;           // 十二宫刻度外圈
const R_DAYUN_BASE = 258;      // 大运环基线
const R_DAYUN_OUTER = 270;     // 大运环外圈
const R_MANSION = 205;         // 二十八宿（宿度信息最外圈）
const R_SEP_MANSION = 192;     // 宿度与四余之间的分隔线
const R_STAR_SURPLUS = 172;    // 四余星曜位置圈（外圈）
const R_SEP_STAR = 152;        // 四余与七政之间的分隔线
const R_STAR_SEVEN = 132;      // 七政星曜位置圈（内圈）
const R_INNER = 110;           // 内圈辅助
const R_CENTER = 50;           // 中心
const TRAJECTORY_DAYS = 30;    // 轨迹天数

// 大限环颜色（10色循环）
const DAYUN_COLORS = [
  "#6366f1", "#8b5cf6", "#a855f7", "#d946ef", "#ec4899",
  "#f43f5e", "#f97316", "#eab308", "#22c55e", "#06b6d4",
];

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

const SEVEN_STARS = ["太阳", "太阴", "金星", "木星", "水星", "火星", "土星"];
const FOUR_SURPLUS = ["罗睺", "计都", "紫气", "月孛"];

const STAR_COLORS: Record<string, string> = {
  太阳: "#ef4444",    // 红色（太阳专属色）
  太阴: "#e2e8f0",    // 银白色（月亮专属色）
  金星: WUXING_COLORS['金'],
  木星: WUXING_COLORS['木'],
  水星: WUXING_COLORS['水'],
  火星: WUXING_COLORS['火'],
  土星: WUXING_COLORS['土'],
  罗睺: "#f43f5e",
  计都: "#ec4899",
  紫气: "#8b5cf6",
  月孛: "#06b6d4",
};

const STAR_SYMBOLS: Record<string, string> = {
  太阳: "☉", 太阴: "☽", 金星: "♀", 木星: "♃",
  水星: "☿", 火星: "♂", 土星: "♄",
  罗睺: "☊", 计都: "☋", 紫气: "⊕", 月孛: "⊗",
};

const STAR_SHORT: Record<string, string> = {
  太阳: "日", 太阴: "月", 金星: "金", 木星: "木",
  水星: "水", 火星: "火", 土星: "土",
  罗睺: "罗", 计都: "计", 紫气: "紫", 月孛: "孛",
};

// 星曜五行属性映射
const STAR_WUXING: Record<string, string> = {
  太阳: "火",    // 日为火之精
  太阴: "水",    // 月为水之精
  金星: "金",
  木星: "木",
  水星: "水",
  火星: "火",
  土星: "土",
  罗睺: "火",    // 火之余气
  计都: "土",    // 土之余气
  紫气: "木",    // 木之余气
  月孛: "水",    // 水之余气
};

const ENYONG_STYLES: Record<string, { color: string; arrow: string }> = {
  恩: { color: "#D4AF37", arrow: "↑" },
  用: { color: "#3b82f6", arrow: "↑" },
  仇: { color: "#ef4444", arrow: "↓" },
  难: { color: "#64748b", arrow: "↓" },
};

const CONJUNCTION_STYLES: Record<string, { color: string; width: number; dash?: string }> = {
  合: { color: LUCK_COLORS['吉'], width: 1.5 },
  冲: { color: LUCK_COLORS['大凶'], width: 2.5 },
  刑: { color: "#a855f7", width: 1.5 },
  拱: { color: WUXING_COLORS['水'], width: 1.2, dash: "6,3" },
  六合: { color: LUCK_COLORS['吉'], width: 1, dash: "3,3" },
  三合: { color: WUXING_COLORS['水'], width: 1, dash: "4,2" },
};

const MODE_LABELS: Record<ChartMode, string> = {
  natal: "本命盘",
  dayun: "大限盘",
  liunian: "流年盘",
};

// 宿名交替颜色
const MANSION_COLORS_ODD = "#67e8f9";  // 奇数宿：青色
const MANSION_COLORS_EVEN = "#fbbf24"; // 偶数宿：金色

// ── 工具函数 ──────────────────────────────────────────────────

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function polarToXY(angle: number, radius: number): { x: number; y: number } {
  const rad = degToRad(angle - 90);
  return { x: CX + radius * Math.cos(rad), y: CY + radius * Math.sin(rad) };
}

/** 根据星曜名称获取其所属圈层半径 */
function getStarBaseRadius(star: StarPosition): number {
  return SEVEN_STARS.includes(star.name) ? R_STAR_SEVEN : R_STAR_SURPLUS;
}

/** 生成轨迹弧线的SVG path（基于黄经变化） */
function buildTrajectoryArc(longitude: number, speed: number, days: number, radius: number): string {
  const totalDeg = speed * days;
  if (Math.abs(totalDeg) < 0.1) return "";
  const startAngle = longitude;
  const endAngle = longitude + totalDeg;
  const pStart = polarToXY(startAngle, radius);
  const pEnd = polarToXY(endAngle, radius);
  const largeArc = Math.abs(totalDeg) > 180 ? 1 : 0;
  const sweep = totalDeg > 0 ? 1 : 0;
  return `M ${pStart.x} ${pStart.y} A ${radius} ${radius} 0 ${largeArc} ${sweep} ${pEnd.x} ${pEnd.y}`;
}

/** 获取星曜亮度符号：庙/旺=↑，陷=↓，其余无符号 */
function getBrightnessSymbol(star: StarPosition, power?: StarPower): string {
  // 使用power.brightness字段如果可用
  const brightness = (power as any)?.brightness ?? star.brightness;
  if (brightness === "明" || brightness === "庙" || brightness === "旺") return "↑";
  if (brightness === "陷" || brightness === "暗") return "↓";
  return "";
}

// ── 星曜标签防重叠：碰撞检测与偏移 ────────────────────────────

interface StarLayoutInfo {
  x: number;
  y: number;
  baseRadius: number;
  resolvedRadius: number;
  markerR: number;
  isSeven: boolean;
  hasOffset: boolean;
  originalX: number;
  originalY: number;
}

/**
 * 计算所有星曜的布局位置，执行碰撞检测并自动偏移。
 * 算法：迭代式 bounding box 碰撞检测，重叠时径向外移。
 */
function computeStarLayout(stars: StarPosition[]): Map<string, StarLayoutInfo> {
  const result = new Map<string, StarLayoutInfo>();

  // 初始位置
  const infos = stars.map((star) => {
    const isSeven = SEVEN_STARS.includes(star.name);
    const baseRadius = isSeven ? R_STAR_SEVEN : R_STAR_SURPLUS;
    const markerR = isSeven ? 8 : 6;
    const pos = polarToXY(star.longitude, baseRadius);
    return {
      star,
      isSeven,
      baseRadius,
      angle: star.longitude,
      markerR,
      pos,
      offset: 0,
    };
  });

  // 碰撞检测：迭代式 bounding box
  const MAX_ITER = 6;
  const OFFSET_STEP = 6;
  const MAX_OFFSET = 18;

  for (let iter = 0; iter < MAX_ITER; iter++) {
    let hadCollision = false;

    for (let i = 0; i < infos.length; i++) {
      for (let j = i + 1; j < infos.length; j++) {
        const a = infos[i];
        const b = infos[j];

        const aRadius = a.baseRadius + a.offset;
        const bRadius = b.baseRadius + b.offset;
        const aPos = polarToXY(a.angle, aRadius);
        const bPos = polarToXY(b.angle, bRadius);

        // bounding box：星曜圆点 + 下方标签
        const aHalfW = a.markerR + 8;
        const aHalfH = a.markerR + 13;
        const bHalfW = b.markerR + 8;
        const bHalfH = b.markerR + 13;

        const dx = Math.abs(aPos.x - bPos.x);
        const dy = Math.abs(aPos.y - bPos.y);

        const overlap = dx < (aHalfW + bHalfW) && dy < (aHalfH + bHalfH);

        if (overlap) {
          hadCollision = true;
          // 策略：偏移量较小的一方径向外移
          if (a.offset < b.offset && a.offset < MAX_OFFSET) {
            a.offset += OFFSET_STEP;
          } else if (b.offset <= a.offset && b.offset < MAX_OFFSET) {
            b.offset += OFFSET_STEP;
          }
        }
      }
    }

    if (!hadCollision) break;
  }

  // 构建结果
  for (const info of infos) {
    const resolvedRadius = info.baseRadius + info.offset;
    const resolvedPos = polarToXY(info.angle, resolvedRadius);
    result.set(info.star.name, {
      x: resolvedPos.x,
      y: resolvedPos.y,
      baseRadius: info.baseRadius,
      resolvedRadius,
      markerR: info.markerR,
      isSeven: info.isSeven,
      hasOffset: info.offset > 0,
      originalX: info.pos.x,
      originalY: info.pos.y,
    });
  }

  return result;
}

// ── 子组件：星曜悬停详情卡 ───────────────────────────────────

function StarTooltip({
  star,
  power,
  enYong,
  x,
  y,
}: {
  star: StarPosition;
  power?: StarPower;
  enYong?: string;
  x: number;
  y: number;
}) {
  const tooltipW = 170;
  const tooltipH = 140;
  const wuxing = STAR_WUXING[star.name] || "—";
  const wuxingColor = WUXING_COLORS[wuxing] || "#94a3b8";
  const tx = Math.min(x + 15, SIZE - tooltipW - 5);
  const ty = Math.max(y - tooltipH / 2, 5);

  return (
    <g filter="url(#tooltipShadow)">
      <rect
        x={tx}
        y={ty}
        width={tooltipW}
        height={tooltipH}
        rx={8}
        fill="rgba(15,23,42,0.92)"
        stroke="rgba(148,163,184,0.3)"
        strokeWidth={1}
      />
      {/* 标题行：星名 + 符号 */}
      <text x={tx + 10} y={ty + 18} fontSize="11" fill={STAR_COLORS[star.name] || "#e2e8f0"} className="font-bold">
        {STAR_SYMBOLS[star.name]} {star.name}
        {star.isRetrograde ? " (逆行)" : ""}
      </text>
      <line x1={tx + 6} y1={ty + 24} x2={tx + tooltipW - 6} y2={ty + 24} stroke="rgba(148,163,184,0.2)" strokeWidth={0.5} />
      {/* 宫位 */}
      <text x={tx + 10} y={ty + 38} fontSize="9" fill="#e2e8f0">
        <tspan fill="#64748b">宫位：</tspan>
        <tspan className="font-bold">{star.palaceName ? star.palaceName + "宫" : "未落宫"}</tspan>
        {star.derivedHouse ? ` (${star.derivedHouse})` : ""}
      </text>
      {/* 宿度 */}
      <text x={tx + 10} y={ty + 52} fontSize="9" fill="#e2e8f0">
        <tspan fill="#64748b">宿度：</tspan>
        <tspan fill="#67e8f9">{star.mansionName ?? "—"}{star.mansionDegreeIn宿 != null ? star.mansionDegreeIn宿 + "度" : ""}</tspan>
        <tspan fill="#94a3b8"> {star.mansionDegreeIn宿?.toFixed(1)}°</tspan>
      </text>
      {/* 亮度 */}
      <text x={tx + 10} y={ty + 66} fontSize="9" fill="#e2e8f0">
        <tspan fill="#64748b">亮度：</tspan>
        <tspan fill={star.brightness === "明" ? "#fbbf24" : star.brightness === "暗" ? "#64748b" : "#94a3b8"} className="font-bold">
          {star.brightness}
        </tspan>
      </text>
      {/* 五行属性 */}
      <text x={tx + 10} y={ty + 80} fontSize="9" fill="#e2e8f0">
        <tspan fill="#64748b">五行：</tspan>
        <tspan fill={wuxingColor} className="font-bold">{wuxing}</tspan>
      </text>
      <line x1={tx + 6} y1={ty + 88} x2={tx + tooltipW - 6} y2={ty + 88} stroke="rgba(148,163,184,0.15)" strokeWidth={0.5} />
      {/* 黄经 + 速度 */}
      <text x={tx + 10} y={ty + 102} fontSize="8" fill="#64748b">黄经（出生时刻）：{star.longitude.toFixed(2)}°</text>
      <text x={tx + 10} y={ty + 114} fontSize="8" fill="#64748b">速度：{star.speed.toFixed(4)}°/天</text>
      {/* 力量 + 恩用仇难 */}
      {power && (
        <text x={tx + 10} y={ty + 126} fontSize="8" fill="#fbbf24">
          力量：{power.totalPower.toFixed(0)}/100
        </text>
      )}
      {enYong && (
        <text x={tx + tooltipW - 10} y={ty + 126} fontSize="9" fill={
          enYong === "恩" ? "#fbbf24" : enYong === "用" ? "#3b82f6" : enYong === "仇" ? "#ef4444" : "#64748b"
        } textAnchor="end" className="font-bold">
          {enYong}星
        </text>
      )}
    </g>
  );
}

// ── 子组件：宫位悬停Tooltip ───────────────────────────────────

function PalaceTooltip({
  palaceIndex,
  stars: allStars,
  enYongMap,
  starPowers,
  mansions,
  x,
  y,
}: {
  palaceIndex: number;
  stars: StarPosition[];
  enYongMap: Map<string, string>;
  starPowers: Record<string, StarPower>;
  mansions: MansionDetail[];
  x: number;
  y: number;
}) {
  const palaceStars = allStars.filter((s) => s.palaceIndex === palaceIndex);
  const branchName = DIZHI[palaceIndex] || "";

  // 该宫位对应的宿度范围
  const palaceStartDeg = palaceIndex * 30;
  const palaceEndDeg = palaceStartDeg + 30;
  const mansionsInRange = mansions.filter(
    (m) => m.startArc >= palaceStartDeg && m.startArc < palaceEndDeg
  );
  const mansionRangeStr = mansionsInRange.length > 0
    ? `${mansionsInRange[0].name} ~ ${mansionsInRange[mansionsInRange.length - 1].name}`
    : "—";

  const tooltipW = 200;
  const lineH = 16;
  const baseLines = 4; // header + mansion range + separator + enyong summary
  const starLines = Math.min(palaceStars.length, 8);
  const tooltipH = (baseLines + starLines) * lineH + 20;
  const tx = Math.min(x + 10, SIZE - tooltipW - 5);
  const ty = Math.max(y - tooltipH / 2, 5);

  return (
    <g filter="url(#tooltipShadow)">
      <rect
        x={tx}
        y={ty}
        width={tooltipW}
        height={tooltipH}
        rx={8}
        fill="rgba(15,23,42,0.92)"
        stroke="rgba(148,163,184,0.3)"
        strokeWidth={1}
      />
      {/* 宫位标题 */}
      <text x={tx + 8} y={ty + 16} fontSize="10" fill="#e2e8f0" className="font-bold">
        {branchName}宫
      </text>
      {/* 宿度范围 */}
      <text x={tx + 8} y={ty + 30} fontSize="8" fill="#67e8f9">
        宿度：{mansionRangeStr}
      </text>
      {/* 分割线 */}
      <line x1={tx + 6} y1={ty + 36} x2={tx + tooltipW - 6} y2={ty + 36} stroke="#334155" strokeWidth={0.5} />
      {/* 星曜列表 */}
      {/* trunc-ok: SVG 宫格星曜取前 8 颗（图表布局配额） */}
      {palaceStars.slice(0, 8).map((s, i) => {
        const ey = enYongMap.get(s.name);
        const eyLabel = ey ? `[${ey}]` : "";
        const eyColor = ey === "恩" ? "#fbbf24" : ey === "用" ? "#3b82f6" : ey === "仇" ? "#ef4444" : "#64748b";
        const power = starPowers[s.name];
        const brightSym = getBrightnessSymbol(s, power);
        const brightColor = s.brightness === "明" ? "#fbbf24" : s.brightness === "暗" ? "#64748b" : "#94a3b8";
        return (
          <g key={s.name}>
            <text x={tx + 8} y={ty + 52 + i * lineH} fontSize="8" fill={STAR_COLORS[s.name] || "#94a3b8"}>
              {STAR_SYMBOLS[s.name] || "★"} {s.name}
              <tspan fill={brightColor} fontSize="7"> {brightSym}{s.brightness}</tspan>
            </text>
            <text x={tx + tooltipW - 8} y={ty + 52 + i * lineH} fontSize="7" textAnchor="end">
              {power && (
                <tspan fill="#fbbf24">{power.totalPower.toFixed(0)}</tspan>
              )}
              {ey && (
                <tspan fill={eyColor}> {eyLabel}</tspan>
              )}
            </text>
          </g>
        );
      })}
      {palaceStars.length === 0 && (
        <text x={tx + 8} y={ty + 50} fontSize="8" fill="#475569">无星曜</text>
      )}
    </g>
  );
}

// ── 主组件 ────────────────────────────────────────────────────

export default function QizhengChartSVG({ chart, currentYear, dayunPeriods }: QizhengChartSVGProps) {
  const [mode, setMode] = useState<ChartMode>("natal");
  const [hoveredStar, setHoveredStar] = useState<string | null>(null);
  const [selectedStar, setSelectedStar] = useState<string | null>(null);
  const [hoveredPalace, setHoveredPalace] = useState<number | null>(null);
  const [showTrajectory, setShowTrajectory] = useState(false);
  const [showLiunian, setShowLiunian] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const prevModeRef = useRef<ChartMode>("natal");

  // 响应式自适应
  const containerRef = useRef<HTMLDivElement>(null);
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    if (containerRef.current) {
      const width = containerRef.current.clientWidth;
      setIsCompact(width < 500);
    }
  }, []);

  const stars = useMemo(() => {
    if (!chart?.stars) return [];
    return Object.values(chart.stars) as StarPosition[];
  }, [chart]);

  const conjunctions = chart?.conjunctions || [];
  const ennYongChouNan: EnnYongChouNan | undefined = chart?.ennYongChouNan;
  const starPowers: Record<string, StarPower> = chart?.starPowers || {};

  // 恩用仇难映射
  const enYongMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!ennYongChouNan) return map;
    for (const s of ennYongChouNan.enStars) map.set(s, "恩");
    for (const s of ennYongChouNan.yongStars) map.set(s, "用");
    for (const s of ennYongChouNan.chouStars) map.set(s, "仇");
    for (const s of ennYongChouNan.nanStars) map.set(s, "难");
    return map;
  }, [ennYongChouNan]);

  // 二十八宿数据（跟随当前命盘选用的宿度系统，未指定时回退传统古籍度制）
  const mansions =
    MANSION_CONFIG[chart?.mansionSystem || "CLASSICAL_LIMIT"] || MANSION_CONFIG.CLASSICAL_LIMIT;

  // 星曜布局：碰撞检测 + 防重叠偏移
  const starLayout = useMemo(() => computeStarLayout(stars), [stars]);

  // 点击星曜后高亮所属宫位
  const selectedPalaceIndex = useMemo(() => {
    if (!selectedStar) return null;
    const star = stars.find((s) => s.name === selectedStar);
    return star?.palaceIndex ?? null;
  }, [selectedStar, stars]);

  const handleStarClick = useCallback((name: string) => {
    setSelectedStar((prev) => (prev === name ? null : name));
  }, []);

  // 模式切换带过渡动画
  const handleModeChange = useCallback((newMode: ChartMode) => {
    if (newMode === mode) return;
    setIsTransitioning(true);
    prevModeRef.current = mode;
    setMode(newMode);
    setSelectedStar(null);
    setHoveredStar(null);
    setHoveredPalace(null);
    setTimeout(() => setIsTransitioning(false), 300);
  }, [mode]);

  // 恩用仇难连线对
  const enYongLines = useMemo(() => {
    const lines: Array<{ from: StarPosition; to: StarPosition; type: string }> = [];
    if (!ennYongChouNan || !stars.length) return lines;
    const starMap = new Map(stars.map((s) => [s.name, s]));
    const categories = [
      { list: ennYongChouNan.enStars, type: "恩" },
      { list: ennYongChouNan.yongStars, type: "用" },
      { list: ennYongChouNan.chouStars, type: "仇" },
      { list: ennYongChouNan.nanStars, type: "难" },
    ];
    // 连线方式：每类星曜两两相连（最多3条）
    for (const cat of categories) {
      const catStars = cat.list.map((n) => starMap.get(n)).filter(Boolean) as StarPosition[];
      for (let i = 0; i < catStars.length && i < 3; i++) {
        for (let j = i + 1; j < catStars.length && j < 4; j++) {
          lines.push({ from: catStars[i], to: catStars[j], type: cat.type });
        }
      }
    }
    return lines;
  }, [ennYongChouNan, stars]);

  // ── 大运环计算 ──
  const dayunArcs = useMemo(() => {
    if (!dayunPeriods || dayunPeriods.length === 0) return null;
    const birthYear = chart?.birthTime ? new Date(chart.birthTime).getFullYear() : null;
    if (!birthYear) return null;
    const totalSpan = dayunPeriods.reduce((sum, p) => sum + (p.endYear - p.startYear), 0);
    if (totalSpan <= 0) return null;
    // Map each period to an arc proportional to its duration (out of 360°)
    let cumAngle = 0;
    return dayunPeriods.map((p, i) => {
      const span = p.endYear - p.startYear;
      const arcSpan = (span / totalSpan) * 360;
      const startAngle = cumAngle;
      cumAngle += arcSpan;
      // 大限 endYear 为闭区间（buildDayunStep: birthYear+endAge-1），末年须高亮
      const isCurrent = currentYear ? currentYear >= p.startYear && currentYear <= p.endYear : false;
      return {
        ...p,
        startAngle,
        endAngle: cumAngle,
        arcSpan,
        color: DAYUN_COLORS[i % DAYUN_COLORS.length],
        isCurrent,
      };
    });
  }, [dayunPeriods, chart, currentYear]);

  // 流年指针角度（基于大运环的比例映射）
  const currentYearAngle = useMemo(() => {
    if (!dayunArcs || !currentYear) return null;
    for (const arc of dayunArcs) {
      if (currentYear >= arc.startYear && currentYear <= arc.endYear) {
        // 闭区间：末年 fraction=1，指针达弧尾（endYear > startYear 恒成立）
        const fraction = (currentYear - arc.startYear) / (arc.endYear - arc.startYear);
        return arc.startAngle + fraction * arc.arcSpan;
      }
    }
    return null;
  }, [dayunArcs, currentYear]);

  // 28宿10°刻度线
  const degreeTicks = useMemo(() => {
    const ticks: Array<{ angle: number; isMajor: boolean }> = [];
    for (let deg = 0; deg < 360; deg += 10) {
      ticks.push({ angle: deg, isMajor: deg % 30 === 0 });
    }
    return ticks;
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {/* 模式切换 */}
      <div className="flex items-center gap-2">
        {(["natal", "dayun", "liunian"] as ChartMode[]).map((m) => (
          <button
            key={m}
            onClick={() => handleModeChange(m)}
            className={`text-[10px] px-2.5 py-1 rounded-full border transition-colors ${
              mode === m
                ? "bg-indigo-950/50 border-indigo-700/60 text-indigo-300"
                : "bg-slate-950/40 border-slate-800/60 text-slate-500 hover:text-slate-400"
            }`}
          >
            {MODE_LABELS[m]}
          </button>
        ))}
        {currentYear && mode === "liunian" && (
          <span className="text-[10px] text-slate-500 font-mono ml-2">{currentYear}年</span>
        )}
        {/* 轨迹线开关 */}
        <button
          onClick={() => setShowTrajectory((v) => !v)}
          className={`text-[10px] px-2.5 py-1 rounded-full border transition-colors ml-auto ${
            showTrajectory
              ? "bg-cyan-950/50 border-cyan-700/60 text-cyan-300"
              : "bg-slate-950/40 border-slate-800/60 text-slate-500 hover:text-slate-400"
          }`}
        >
          轨迹
        </button>
        {/* 大运流年开关 */}
        <button
          onClick={() => setShowLiunian((v) => !v)}
          className={`text-[10px] px-2.5 py-1 rounded-full border transition-colors ${
            showLiunian
              ? "bg-indigo-950/50 border-indigo-700/60 text-indigo-300"
              : "bg-slate-950/40 border-slate-800/60 text-slate-500 hover:text-slate-400"
          }`}
        >
          大运流年
        </button>
      </div>

      {/* 切换中加载指示 */}
      {isTransitioning && (
        <div className="text-center text-[10px] text-indigo-400 animate-pulse py-0.5">
          切换中...
        </div>
      )}

      {/* SVG星盘 */}
      <div ref={containerRef} className="flex justify-center">
        <svg width="100%" height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="select-none" style={{ maxWidth: SIZE }}>
          {/* 动画定义 */}
          <style>{`
            @keyframes pulse-gold { 0%,100% { stroke: #d4a017; opacity: 0.6; } 50% { stroke: #ffd700; opacity: 1; } }
            @keyframes pulse-blue { 0%,100% { stroke: #3b82f6; opacity: 0.6; } 50% { stroke: #60a5fa; opacity: 1; } }
            @keyframes pulse-red { 0%,100% { stroke: #dc2626; opacity: 0.4; } 50% { stroke: #ef4444; opacity: 0.8; } }
            @keyframes dash-gray { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -12; } }
            .ey-en { animation: pulse-gold 2s ease-in-out infinite; }
            .ey-yong { animation: pulse-blue 2s ease-in-out infinite; }
            .ey-chou { animation: pulse-red 1.5s ease-in-out infinite; }
            .ey-nan { animation: dash-gray 1s linear infinite; stroke-dasharray: 4,4; }
            .star-group { transition: transform 300ms ease-in-out; }
          `}</style>
          <defs>
            {/* 金色光环渐变 */}
            <radialGradient id="starGlow">
              <stop offset="0%" stopColor="gold" stopOpacity="0.6" />
              <stop offset="100%" stopColor="gold" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="brightGlow">
              <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="dimGlow">
              <stop offset="0%" stopColor="#64748b" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#64748b" stopOpacity="0" />
            </radialGradient>
            {/* 详情卡阴影滤镜 */}
            <filter id="tooltipShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#000000" floodOpacity="0.6" />
            </filter>
          </defs>

          {/* ── 背景 ── */}
          <circle cx={CX} cy={CY} r={R_DAYUN_OUTER + 8} fill="#030712" stroke="#1e293b" strokeWidth={1} />

          {/* ── 外圈大运/流年环 ── */}
          {dayunArcs && (
            <g>
              {/* 大运环基线圆 */}
              <circle cx={CX} cy={CY} r={R_DAYUN_BASE} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={0.5} />
              <circle cx={CX} cy={CY} r={R_DAYUN_OUTER} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={0.5} />
              {/* 大限弧线分段 */}
              {dayunArcs.map((arc, i) => {
                const p1 = polarToXY(arc.startAngle, R_DAYUN_BASE);
                const p2 = polarToXY(arc.startAngle, R_DAYUN_OUTER);
                // Arc segment on the outer ring
                const arcPath = describeArc(CX, CY, R_DAYUN_BASE, R_DAYUN_OUTER, arc.startAngle, arc.endAngle);
                // 干支标签位置
                const midAngle = (arc.startAngle + arc.endAngle) / 2;
                const labelP = polarToXY(midAngle, (R_DAYUN_BASE + R_DAYUN_OUTER) / 2);
                return (
                  <g key={`dayun-${i}`}>
                    <path
                      d={arcPath}
                      fill={arc.color}
                      fillOpacity={arc.isCurrent ? 0.35 : 0.12}
                      stroke={arc.color}
                      strokeWidth={arc.isCurrent ? 2.5 : 0.8}
                      strokeOpacity={arc.isCurrent ? 0.9 : 0.4}
                    />
                    {/* 分隔线 */}
                    <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                      stroke="rgba(255,255,255,0.15)" strokeWidth={0.5} />
                    {/* 干支标签 */}
                    <text
                      x={labelP.x} y={labelP.y}
                      textAnchor="middle" dominantBaseline="middle"
                      fontSize="7" fill={arc.isCurrent ? "#fbbf24" : arc.color}
                      className="font-bold select-none"
                    >
                      {arc.ganzhi}
                    </text>
                  </g>
                );
              })}
              {/* 10年刻度线 */}
              {dayunPeriods && dayunPeriods.length > 0 && (() => {
                const birthYear = chart?.birthTime ? new Date(chart.birthTime).getFullYear() : null;
                if (!birthYear || !dayunArcs) return null;
                const allYears = dayunPeriods.map(p => [p.startYear, p.endYear]).flat();
                const minYear = Math.min(...allYears);
                const maxYear = Math.max(...allYears);
                const ticks: React.ReactNode[] = [];
                for (let y = Math.ceil(minYear / 10) * 10; y <= maxYear; y += 10) {
                  // Find which arc this year falls in
                  for (const arc of dayunArcs) {
                    if (y >= arc.startYear && y <= arc.endYear) {
                      const fraction = (y - arc.startYear) / (arc.endYear - arc.startYear);
                      const angle = arc.startAngle + fraction * arc.arcSpan;
                      const p1 = polarToXY(angle, R_DAYUN_OUTER);
                      const p2 = polarToXY(angle, R_DAYUN_OUTER + 5);
                      const labelP = polarToXY(angle, R_DAYUN_OUTER + 10);
                      ticks.push(
                        <g key={`ytick-${y}`}>
                          <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                            stroke="rgba(255,255,255,0.25)" strokeWidth={0.5} />
                          <text x={labelP.x} y={labelP.y}
                            textAnchor="middle" dominantBaseline="middle"
                            fontSize="5" fill="#475569" className="select-none">
                            {y}
                          </text>
                        </g>
                      );
                      break;
                    }
                  }
                }
                return ticks;
              })()}
              {/* 当前年份金色三角指针 */}
              {currentYearAngle !== null && (() => {
                const tipP = polarToXY(currentYearAngle, R_DAYUN_OUTER + 2);
                const baseL = polarToXY(currentYearAngle - 3, R_DAYUN_OUTER - 3);
                const baseR = polarToXY(currentYearAngle + 3, R_DAYUN_OUTER - 3);
                return (
                  <polygon
                    points={`${tipP.x},${tipP.y} ${baseL.x},${baseL.y} ${baseR.x},${baseR.y}`}
                    fill="#fbbf24"
                    stroke="#fbbf24"
                    strokeWidth={0.5}
                    opacity={0.9}
                  />
                );
              })()}
            </g>
          )}

          {/* ── 外圈：十二宫位刻度（地支）+ 宫位hover区域 + 点击高亮 ── */}
          <circle cx={CX} cy={CY} r={R_OUTER} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
          {DIZHI.map((branch, i) => {
            const angle = i * 30;
            const p1 = polarToXY(angle, R_OUTER - 6);
            const p2 = polarToXY(angle, R_OUTER + 6);
            const labelP = polarToXY(angle + 15, R_OUTER + 16);
            const midP = polarToXY(angle + 15, R_OUTER - 30);
            const isHoveredPalace = hoveredPalace === i;
            const isSelectedPalace = selectedPalaceIndex === i;
            const isOtherPalaceDimmed = selectedPalaceIndex !== null && !isSelectedPalace;
            const palaceOpacity = isOtherPalaceDimmed ? 0.35 : 1;
            return (
              <g
                key={branch}
                onMouseEnter={() => setHoveredPalace(i)}
                onMouseLeave={() => setHoveredPalace(null)}
                style={{ cursor: "pointer", opacity: palaceOpacity, transition: "opacity 0.2s" }}
              >
                {/* 宫位hover高亮区域 */}
                {isHoveredPalace && !isSelectedPalace && (
                  <path
                    d={describeArc(CX, CY, R_SEP_MANSION, R_OUTER - 8, angle, angle + 30)}
                    fill="rgba(99,102,241,0.08)"
                    stroke="rgba(99,102,241,0.2)"
                    strokeWidth={0.5}
                  />
                )}
                {/* 点击高亮：选中星曜所属宫位 */}
                {isSelectedPalace && (
                  <path
                    d={describeArc(CX, CY, R_SEP_MANSION, R_OUTER - 8, angle, angle + 30)}
                    fill="rgba(251,191,36,0.12)"
                    stroke="rgba(251,191,36,0.6)"
                    strokeWidth={1.5}
                  />
                )}
                <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="rgba(255,255,255,0.2)" strokeWidth={1} />
                <text
                  x={labelP.x}
                  y={labelP.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={isCompact ? 9 : 11}
                  fill={isSelectedPalace ? "#fbbf24" : isHoveredPalace ? "#a5b4fc" : "#94a3b8"}
                  className="font-bold"
                >
                  {branch}
                </text>
                {/* 不可见的hover捕获区域 */}
                <rect
                  x={midP.x - 18}
                  y={midP.y - 14}
                  width={36}
                  height={28}
                  fill="transparent"
                />
              </g>
            );
          })}

          {/* ── 二十八宿刻度（宿名+宿度）—— 宿度信息最外圈 ── */}
          <circle cx={CX} cy={CY} r={R_MANSION} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={0.5} />
          {mansions.map((m, i) => {
            const startAngle = m.startArc;
            const endAngle = m.startArc + m.spanArc;
            const midAngle = (startAngle + endAngle) / 2;
            const p1 = polarToXY(startAngle, R_MANSION - 4);
            const p2 = polarToXY(startAngle, R_MANSION + 4);
            const labelP = polarToXY(midAngle, R_MANSION - 14);
            const degP = polarToXY(midAngle, R_MANSION - 24);
            const mansionColor = i % 2 === 0 ? MANSION_COLORS_ODD : MANSION_COLORS_EVEN;
            return (
              <g key={`m-${i}`}>
                <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="rgba(255,255,255,0.12)" strokeWidth={0.5} />
                <text
                  x={labelP.x}
                  y={labelP.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="9"
                  fill={mansionColor}
                  className="select-none"
                >
                  {m.name}
                </text>
                <text
                  x={degP.x}
                  y={degP.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="6"
                  fill="#475569"
                  className="select-none"
                >
                  {m.spanArc.toFixed(0)}°
                </text>
              </g>
            );
          })}

          {/* ── 28宿10°度数刻度线 ── */}
          {degreeTicks.map((tick) => {
            const p1 = polarToXY(tick.angle, R_MANSION - 2);
            const p2 = polarToXY(tick.angle, R_MANSION + (tick.isMajor ? 5 : 3));
            return (
              <line
                key={`dtick-${tick.angle}`}
                x1={p1.x} y1={p1.y}
                x2={p2.x} y2={p2.y}
                stroke="rgba(255,255,255,0.12)"
                strokeWidth={tick.isMajor ? 0.8 : 0.4}
                opacity={0.3}
              />
            );
          })}

          {/* ── 分层分隔线 ── */}
          <circle cx={CX} cy={CY} r={R_SEP_MANSION} fill="none" stroke="rgba(100,116,139,0.25)" strokeWidth={0.5} strokeDasharray="3,3" />
          <circle cx={CX} cy={CY} r={R_STAR_SURPLUS} fill="none" stroke="rgba(100,116,139,0.15)" strokeWidth={0.3} strokeDasharray="2,4" />
          <circle cx={CX} cy={CY} r={R_SEP_STAR} fill="none" stroke="rgba(100,116,139,0.25)" strokeWidth={0.5} strokeDasharray="3,3" />
          <circle cx={CX} cy={CY} r={R_STAR_SEVEN} fill="none" stroke="rgba(100,116,139,0.15)" strokeWidth={0.3} strokeDasharray="2,4" />
          <circle cx={CX} cy={CY} r={R_INNER} fill="none" stroke="#1e293b" strokeWidth={0.3} strokeDasharray="1,5" />
          <circle cx={CX} cy={CY} r={R_CENTER} fill="#0a0a1a" stroke="#1e293b" strokeWidth={0.5} />

          {/* ── 中心文字：命度+身度 ── */}
          <text x={CX} y={CY - 14} textAnchor="middle" fontSize={isCompact ? 7 : 8} fill="#64748b">
            {chart?.mingGongName ? `命宫:${chart.mingGongName}` : "七政星盘"}
          </text>
          <text x={CX} y={CY - 2} textAnchor="middle" fontSize={isCompact ? 6 : 7} fill="#67e8f9">
            {chart?.mingDuName ? `命:${chart.mingDuName}` : ""}
          </text>
          <text x={CX} y={CY + 10} textAnchor="middle" fontSize={isCompact ? 6 : 7} fill="#a78bfa">
            {chart?.shenDuName ? `身:${chart.shenDuName}` : ""}
          </text>
          {chart?.shenGongName && (
            <text x={CX} y={CY + 22} textAnchor="middle" fontSize={isCompact ? 6 : 7} fill="#475569">
              身宫:{chart.shenGongName}
            </text>
          )}

          {/* ── 星曜运行轨迹线（可选） ── */}
          {showTrajectory && stars.map((star) => {
            const color = STAR_COLORS[star.name] || "#94a3b8";
            const trajRadius = getStarBaseRadius(star);
            const pastPath = buildTrajectoryArc(star.longitude, star.speed, -TRAJECTORY_DAYS, trajRadius);
            const futurePath = buildTrajectoryArc(star.longitude, star.speed, TRAJECTORY_DAYS, trajRadius);
            return (
              <g key={`traj-${star.name}`}>
                {/* 过去30天轨迹：实色虚线 */}
                {pastPath && (
                  <path
                    d={pastPath}
                    fill="none"
                    stroke={color}
                    strokeWidth={1}
                    strokeDasharray="4,3"
                    opacity={0.35}
                  />
                )}
                {/* 未来30天轨迹：浅色虚线 */}
                {futurePath && (
                  <path
                    d={futurePath}
                    fill="none"
                    stroke={color}
                    strokeWidth={0.8}
                    strokeDasharray="2,4"
                    opacity={0.2}
                  />
                )}
              </g>
            );
          })}

          {/* ── 交会连线（hover高亮，默认半透明） ── */}
          {conjunctions.map((conj, i) => {
            const star1 = stars.find((s) => s.name === conj.star1);
            const star2 = stars.find((s) => s.name === conj.star2);
            if (!star1 || !star2) return null;
            const pos1 = starLayout.get(star1.name);
            const pos2 = starLayout.get(star2.name);
            if (!pos1 || !pos2) return null;
            const style = CONJUNCTION_STYLES[conj.type] || CONJUNCTION_STYLES["合"];
            const isRelated = hoveredStar
              ? (conj.star1 === hoveredStar || conj.star2 === hoveredStar)
              : selectedStar
                ? (conj.star1 === selectedStar || conj.star2 === selectedStar)
                : false;
            const dimmed = (hoveredStar || selectedStar) && !isRelated;
            const opacity = dimmed ? 0.08 : isRelated ? 1.0 : 0.25;
            return (
              <line
                key={`conj-${i}`}
                x1={pos1.x} y1={pos1.y}
                x2={pos2.x} y2={pos2.y}
                stroke={style.color}
                strokeWidth={isRelated ? style.width + 1 : style.width}
                strokeDasharray={style.dash || "none"}
                opacity={opacity}
                style={{ transition: "opacity 0.2s" }}
              />
            );
          })}

          {/* ── 恩用仇难连线动画 ── */}
          {enYongLines.map((line, i) => {
            const pos1 = starLayout.get(line.from.name);
            const pos2 = starLayout.get(line.to.name);
            if (!pos1 || !pos2) return null;
            const animClass =
              line.type === "恩" ? "ey-en" :
              line.type === "用" ? "ey-yong" :
              line.type === "仇" ? "ey-chou" : "ey-nan";
            const baseColor =
              line.type === "恩" ? "#D4AF37" :
              line.type === "用" ? "#3b82f6" :
              line.type === "仇" ? "#ef4444" : "#64748b";
            const dashArr = line.type === "仇" ? "6,3" : line.type === "难" ? "4,4" : "none";
            return (
              <line
                key={`ey-${i}`}
                x1={pos1.x} y1={pos1.y}
                x2={pos2.x} y2={pos2.y}
                stroke={baseColor}
                strokeWidth={1.2}
                strokeDasharray={dashArr}
                className={animClass}
              />
            );
          })}

          {/* ── 星曜标记（分层显示 + 防重叠 + 符号文字双显示 + 亮度符号） ── */}
          {stars.map((star) => {
            const layout = starLayout.get(star.name);
            if (!layout) return null;
            const { x, y, markerR: r, isSeven, hasOffset, originalX, originalY } = layout;
            const color = STAR_COLORS[star.name] || "#94a3b8";
            const symbol = STAR_SYMBOLS[star.name] || "★";
            const shortName = STAR_SHORT[star.name] || star.name.slice(0, 2);
            const isHovered = hoveredStar === star.name;
            const isSelected = selectedStar === star.name;
            const enYong = enYongMap.get(star.name);
            const power = starPowers[star.name];
            const isBright = star.brightness === "明";
            const eyStyle = enYong ? ENYONG_STYLES[enYong] : null;
            const brightSym = getBrightnessSymbol(star, power);

            // 分层字体大小：七政大号，四余小号
            const symbolFontSize = isSeven ? 11 : 8;
            const labelFontSize = isSeven ? 9 : 6;

            return (
              <g
                key={star.name}
                className="cursor-pointer star-group"
                onMouseEnter={() => setHoveredStar(star.name)}
                onMouseLeave={() => setHoveredStar(null)}
                onClick={() => handleStarClick(star.name)}
              >
                {/* 防重叠偏移连接线 */}
                {hasOffset && (
                  <line
                    x1={originalX} y1={originalY}
                    x2={x} y2={y}
                    stroke={color}
                    strokeWidth={0.5}
                    strokeDasharray="2,2"
                    opacity={0.4}
                  />
                )}

                {/* 明亮星曜径向渐变光环 */}
                {isBright && (
                  <circle cx={x} cy={y} r={15} fill="url(#starGlow)" />
                )}
                {star.brightness === "暗" && (
                  <circle cx={x} cy={y} r={r + 4} fill="url(#dimGlow)" />
                )}

                {/* 选中高亮圈 */}
                {isSelected && (
                  <circle cx={x} cy={y} r={r + 5} fill="none" stroke={color} strokeWidth={2} strokeDasharray="3,2" />
                )}

                {/* 星曜圆点：七政实色，四余虚线 */}
                <circle
                  cx={x}
                  cy={y}
                  r={r}
                  fill={isSeven ? color : "#030712"}
                  fillOpacity={isSeven ? 0.85 : 1}
                  stroke={color}
                  strokeWidth={isSeven ? 1.5 : 1}
                  strokeDasharray={isSeven ? "none" : "3,2"}
                />
                {/* 符号在上 */}
                <text
                  x={x}
                  y={y - 1}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={symbolFontSize}
                  fill={isSeven ? "#030712" : color}
                  className="font-bold select-none pointer-events-none"
                >
                  {symbol}
                </text>
                {/* 文字在下 + 亮度符号 */}
                <text
                  x={x}
                  y={y + r + labelFontSize}
                  textAnchor="middle"
                  fontSize={labelFontSize}
                  fill={color}
                  className="select-none pointer-events-none"
                  opacity={0.9}
                >
                  {shortName}
                  {brightSym && (
                    <tspan
                      fontSize={labelFontSize - 1}
                      fill={brightSym === "↑" ? "#fbbf24" : "#64748b"}
                      dx="1"
                    >
                      {brightSym}
                    </tspan>
                  )}
                </text>

                {/* 恩用仇难标记 */}
                {eyStyle && (
                  <text
                    x={x + r + 4}
                    y={y - r}
                    textAnchor="start"
                    fontSize="8"
                    fill={eyStyle.color}
                    className="font-bold select-none pointer-events-none"
                  >
                    {eyStyle.arrow}
                  </text>
                )}

                {/* 逆行标记 */}
                {star.isRetrograde && (
                  <text
                    x={x + r + 3}
                    y={y + 2}
                    fontSize="7"
                    fill={LUCK_COLORS['大凶']}
                    className="select-none pointer-events-none"
                  >
                    ℞
                  </text>
                )}

                {/* 悬停详情卡 */}
                {isHovered && (
                  <StarTooltip
                    star={star}
                    power={power}
                    enYong={enYong}
                    x={x}
                    y={y}
                  />
                )}
              </g>
            );
          })}

          {/* ── 宫位hover详情 ── */}
          {hoveredPalace !== null && !hoveredStar && (
            <PalaceTooltip
              palaceIndex={hoveredPalace}
              stars={stars}
              enYongMap={enYongMap}
              starPowers={starPowers}
              mansions={mansions}
              x={polarToXY(hoveredPalace * 30 + 15, R_OUTER - 40).x}
              y={polarToXY(hoveredPalace * 30 + 15, R_OUTER - 40).y}
            />
          )}
        </svg>
      </div>

      {/* 图例 */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 px-2">
        <span className="font-bold text-slate-400">交会图例：</span>
        {Object.entries(CONJUNCTION_STYLES).map(([type, style]) => (
          <span key={type} className="flex items-center gap-1">
            <svg width="20" height="4">
              <line
                x1="0" y1="2" x2="20" y2="2"
                stroke={style.color}
                strokeWidth={style.width}
                strokeDasharray={style.dash || "none"}
              />
            </svg>
            {type}
          </span>
        ))}
        <span className="ml-2 flex items-center gap-1">
          <svg width="8" height="8"><circle cx="4" cy="4" r="3" fill="none" stroke="#fbbf24" strokeWidth="1" /></svg>
          实线=七政（内圈）
        </span>
        <span className="flex items-center gap-1">
          <svg width="8" height="8"><circle cx="4" cy="4" r="3" fill="none" stroke="#94a3b8" strokeWidth="1" strokeDasharray="2,1" /></svg>
          虚线=四余（外圈）
        </span>
        {showTrajectory && (
          <span className="flex items-center gap-1">
            <svg width="20" height="4">
              <line x1="0" y1="2" x2="20" y2="2" stroke="#94a3b8" strokeWidth={1} strokeDasharray="4,3" />
            </svg>
            轨迹线
          </span>
        )}
        {dayunArcs && (
          <span className="flex items-center gap-1">
            <svg width="8" height="8"><rect x="1" y="1" width="6" height="6" rx="1" fill="#6366f1" fillOpacity="0.4" stroke="#6366f1" strokeWidth="0.5" /></svg>
            大限环
          </span>
        )}
        {dayunArcs && currentYearAngle !== null && (
          <span className="flex items-center gap-1">
            <svg width="8" height="8"><polygon points="4,0 1,7 7,7" fill="#fbbf24" /></svg>
            流年指针
          </span>
        )}
      </div>

      {/* 大运流年分析面板 */}
      {showLiunian && (
        <QizhengLiunianPanel chart={chart} currentYear={currentYear} />
      )}

      {/* 恩用仇难摘要 */}
      {ennYongChouNan && (
        <div className="grid grid-cols-4 gap-2 text-[10px] px-1">
          <div className="p-1.5 rounded bg-amber-950/20 border border-amber-900/30 text-center">
            <div className="text-amber-400 font-bold text-[11px] mb-0.5">恩星</div>
            <div className="text-slate-400">{ennYongChouNan.enStars.join("、") || "—"}</div>
          </div>
          <div className="p-1.5 rounded bg-blue-950/20 border border-blue-900/30 text-center">
            <div className="text-blue-400 font-bold text-[11px] mb-0.5">用星</div>
            <div className="text-slate-400">{ennYongChouNan.yongStars.join("、") || "—"}</div>
          </div>
          <div className="p-1.5 rounded bg-rose-950/20 border border-rose-900/30 text-center">
            <div className="text-rose-400 font-bold text-[11px] mb-0.5">仇星</div>
            <div className="text-slate-400">{ennYongChouNan.chouStars.join("、") || "—"}</div>
          </div>
          <div className="p-1.5 rounded bg-slate-900/30 border border-slate-800/30 text-center">
            <div className="text-slate-400 font-bold text-[11px] mb-0.5">难星</div>
            <div className="text-slate-400">{ennYongChouNan.nanStars.join("、") || "—"}</div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── 辅助：描述扇形弧线路径（宫位hover高亮区域） ──
function describeArc(cx: number, cy: number, rInner: number, rOuter: number, startDeg: number, endDeg: number): string {
  const s1 = degToRad(startDeg - 90);
  const e1 = degToRad(endDeg - 90);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  const ox1 = cx + rOuter * Math.cos(s1);
  const oy1 = cy + rOuter * Math.sin(s1);
  const ox2 = cx + rOuter * Math.cos(e1);
  const oy2 = cy + rOuter * Math.sin(e1);
  const ix2 = cx + rInner * Math.cos(e1);
  const iy2 = cy + rInner * Math.sin(e1);
  const ix1 = cx + rInner * Math.cos(s1);
  const iy1 = cy + rInner * Math.sin(s1);
  return [
    `M ${ox1} ${oy1}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${ox2} ${oy2}`,
    `L ${ix2} ${iy2}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${ix1} ${iy1}`,
    "Z",
  ].join(" ");
}
