/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { FullXMSYReport, PalacePosition, StarPosition } from "../../engine/types.ts";
import { MANSION_CONFIG } from "../../engine/mansion_config.ts";
import { getStarRelations } from "../../utils/aspects.ts";
import { calculatePalaceShensha, getTwelveChangsheng, getTenGod } from "../../engine/bazi/bazi_engine.ts";
import { calculateTenGanHuaYao } from "../../engine/processor.ts";
import { getShenshaColor } from "../../utils/colors.ts";

interface AstroChartSVGProps {
  report: FullXMSYReport | null;
  activeLifespanIndex: number | null;
  savedCharts: any[];
  comparisonChartId: string | null;
  isComparisonMode: boolean;
  showBounds: boolean;
  showConn: boolean;
  showEnergy: boolean;
  aspectOrbLimit: number;
  hoveredStar: string | null;
  setHoveredStar: (v: string | null) => void;
  hoveredPalace: string | null;
  setHoveredPalace: (v: string | null) => void;
  selectedRelationPair: { starA: string; starB: string } | null;
  setSelectedRelationPair: (v: { starA: string; starB: string } | null) => void;
  selectedRelationFilter: string;
  selectedShensha: string[];
  setActiveTab: (tab: string) => void;
}

export default function AstroChartSVG({
  report,
  activeLifespanIndex,
  savedCharts,
  comparisonChartId,
  isComparisonMode,
  showBounds,
  showConn,
  showEnergy,
  aspectOrbLimit,
  hoveredStar,
  setHoveredStar,
  hoveredPalace,
  setHoveredPalace,
  selectedRelationPair,
  setSelectedRelationPair,
  selectedRelationFilter,
  selectedShensha,
  setActiveTab,
}: AstroChartSVGProps) {
  if (!report || !report.astrometricData || !report.astrometricData.stars) return null;
  const size = 600;
  const center = size / 2;
  const radius = 268;
  const innerRadius1 = 223;
  const innerRadius2 = 178;
  let stars = Object.values(report.astrometricData.stars) as StarPosition[];
  if (activeLifespanIndex !== null) {
    stars = stars.map(s => {
      const speedFactor = s.name === "太阳" ? 1.0 :
                          s.name === "太阴" ? 13.0 : 
                          s.name === "水星" ? 1.2 :
                          s.name === "金星" ? 0.9 :
                          s.name === "火星" ? 0.7 :
                          s.name === "木星" ? 0.25 : 
                          s.name === "土星" ? 0.1 : 0.5;
      const angleOffset = (activeLifespanIndex * 15 * speedFactor) % 360;
      return {
        ...s,
        longitude: (s.longitude + angleOffset) % 360
      };
    });
  }

  // 地盘十二地支映射。逆时针顺序：戌、酉、申、未、午、巳、辰、卯、寅、丑、子、亥，对应黄道 30 度一等分
  const branchNames = ["戌", "酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑", "子", "亥"];
  const TIANGAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

  const renderMultiLineText = (x: number, y: number, texts: string[], fontSize = "6.5") => {
    if (texts.length === 0) return null;
    const lineSpacing = 7.5;
    const totalHeight = (texts.length - 1) * lineSpacing;
    const startY = y - totalHeight / 2;
    
    return (
      <text x={x} y={startY} textAnchor="middle" dominantBaseline="middle" fontSize={fontSize} className="font-sans font-bold select-none pointer-events-none">
        {texts.map((txt, idx) => (
          <tspan key={`${txt}-${idx}`} x={x} dy={idx === 0 ? 0 : lineSpacing} fill={getShenshaColor(txt)}>
            {txt}
          </tspan>
        ))}
      </text>
    );
  };

  const activePeriod = activeLifespanIndex !== null && report?.timeline && activeLifespanIndex < report.timeline.length ? report.timeline[activeLifespanIndex] : null;
  let activePointerCoordinates: { x: number; y: number; angle: number; label: string } | null = null;
  if (activePeriod) {
    const bIdx = branchNames.indexOf(activePeriod.palaceName);
    if (bIdx !== -1) {
      const angleDeg = bIdx * 30 + 15;
      const rad = (angleDeg * Math.PI) / 180;
      activePointerCoordinates = {
        x: center + (radius + 22) * Math.cos(rad),
        y: center + (radius + 22) * Math.sin(rad),
        angle: angleDeg,
        label: `${activePeriod.startAge}-${activePeriod.endAge}岁`
      };
    }
  }

  const compChart = savedCharts.find(c => c.id === comparisonChartId);
  const compStars = compChart && isComparisonMode && compChart.report?.astrometricData?.stars ? Object.values(compChart.report.astrometricData.stars) as StarPosition[] : [];

  // Comparison elements (connecting lines and small outer markers)
  const comparisonSVGComponents: any[] = [];

  if (isComparisonMode && compChart) {
    stars.forEach(s => {
      const compStar = compStars.find(cs => cs.name === s.name);
      if (compStar) {
        // Calculate active star position (innerRadius1 = 180)
        const radActive = (s.longitude * Math.PI) / 180;
        const sx = center + innerRadius1 * Math.cos(radActive);
        const sy = center + innerRadius1 * Math.sin(radActive);

        // Calculate comparison star position (slightly outer concentric, e.g., innerRadius1 + 22 = 202)
        const radComp = (compStar.longitude * Math.PI) / 180;
        const csx = center + (innerRadius1 + 22) * Math.cos(radComp);
        const csy = center + (innerRadius1 + 22) * Math.sin(radComp);

        const symbolColor = s.name === "太阳" ? "#f59e0b" :
                            s.name === "太阴" ? "#38bdf8" :
                            s.name === "火星" ? "#ef4444" :
                            s.name === "水星" ? "#a855f7" :
                            s.name === "木星" ? "#10b981" :
                            s.name === "金星" ? "#eab308" :
                            s.name === "土星" ? "#64748b" : "#f43f5e";

        const diffDeg = s.longitude - compStar.longitude;
        const diffStr = diffDeg >= 0 ? `+${diffDeg.toFixed(2)}°` : `${diffDeg.toFixed(2)}°`;

        comparisonSVGComponents.push(
          <g key={`comp-group-${s.name}`}>
            {/* Connecting Offset Line */}
            <line
              x1={sx}
              y1={sy}
              x2={csx}
              y2={csy}
              stroke="#64748b"
              strokeWidth="1"
              strokeDasharray="2,2"
              opacity="0.7"
            />

            {/* Dotted concentric track helper */}
            <circle
              cx={center}
              cy={center}
              r={innerRadius1 + 22}
              fill="none"
              stroke="#334155"
              strokeWidth="0.5"
              strokeDasharray="1,5"
              opacity="0.4"
            />

            {/* Comparison outer star dot */}
            <circle
              cx={csx}
              cy={csy}
              r="7"
              fill="#030612"
              stroke={symbolColor}
              strokeWidth="1"
              strokeDasharray="2,1"
              opacity="0.8"
            />
            <text
              x={csx}
              y={csy}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#94a3b8"
              fontSize="6"
              className="font-sans font-medium select-none"
              opacity="0.8"
            >
              {s.name.slice(0, 1)}
            </text>

            {/* Hover tooltip for comparison */}
            <title>{`[对比盘星曜] ${s.name}\n黄经：${compStar.longitude.toFixed(2)}°\n重叠差异：${diffStr}`}</title>
          </g>
        );
      }
    });
  }

  // 绘制等分线与刻度
  const lines = [];
  const palaceTexts = [];
  const precisionTicks = [];

  // 计算 360 度精密刻度（每 2.5 度一齿，提升机械精密感）
  for (let d = 0; d < 360; d += 2.5) {
    const rad = (d * Math.PI) / 180;
    const isMajor = d % 30 === 0;
    const isMedium = d % 5 === 0;
    let len = 2;
    let strokeColor = "#1e293b";
    
    if (isMajor) {
      len = 7;
      strokeColor = "#475569";
    } else if (isMedium) {
      len = 4.5;
      strokeColor = "#334155";
    } else {
      len = 2.5;
      strokeColor = "#1e293b";
    }

    // 内环向内刻度线
    const x1_in = center + innerRadius2 * Math.cos(rad);
    const y1_in = center + innerRadius2 * Math.sin(rad);
    const x2_in = center + (innerRadius2 - len) * Math.cos(rad);
    const y2_in = center + (innerRadius2 - len) * Math.sin(rad);

    precisionTicks.push(
      <line
        key={`tick-inner-${d}`}
        x1={x1_in}
        y1={y1_in}
        x2={x2_in}
        y2={y2_in}
        stroke={strokeColor}
        strokeWidth={isMajor ? "0.8" : "0.5"}
        opacity={isMajor ? "0.75" : "0.4"}
      />
    );

    // 外环（220px 边界处）向内刻度线
    const x1_out = center + radius * Math.cos(rad);
    const y1_out = center + radius * Math.sin(rad);
    const x2_out = center + (radius - (len * 0.7)) * Math.cos(rad);
    const y2_out = center + (radius - (len * 0.7)) * Math.sin(rad);

    precisionTicks.push(
      <line
        key={`tick-outer-${d}`}
        x1={x1_out}
        y1={y1_out}
        x2={x2_out}
        y2={y2_out}
        stroke={strokeColor}
        strokeWidth="0.5"
        opacity={isMajor ? "0.6" : "0.3"}
      />
    );
  }

  for (let i = 0; i < 12; i++) {
    const angle = (i * 30 * Math.PI) / 180;
    const x1 = center + radius * Math.cos(angle);
    const y1 = center + radius * Math.sin(angle);
    const x2 = center + innerRadius2 * Math.cos(angle);
    const y2 = center + innerRadius2 * Math.sin(angle);

    // 12宫分野边界线
    lines.push(
      <line
        key={`line-${i}`}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={showBounds ? "#475569" : "#1e293b"}
        strokeWidth="0.8"
        strokeDasharray={showBounds ? "2,2" : "1,4"}
        opacity={showBounds ? "0.65" : "0.25"}
      />
    );

    // 文本中点位角度
    const textAngle = ((i * 30 + 15) * Math.PI) / 180;
    // 微调地支圆圈半径为 198，留出内外环间距
    const tx = center + (radius - 22) * Math.cos(textAngle);
    const ty = center + (radius - 22) * Math.sin(textAngle);
    const branchName = branchNames[i];

    // 寻找对应的宫位名 (如命宫、夫妻宫)，在 palaces 获取
    let palaceLabel = "";
    for (const p of Object.values(report.astrometricData.palaces) as PalacePosition[]) {
      const startIdx = branchNames.indexOf(branchName);
      if (p.startLongitude === startIdx * 30) {
        palaceLabel = p.name;
      }
    }

    const isPalaceSelected = hoveredPalace === palaceLabel;

    // 1. 本命及流年八字参数计算
    const bazi = report?.astrometricData?.bazi;
    let deitiesText = "";
    let changshengText = "";
    let natalShenshaFiltered: string[] = [];
    let transitShenshaFiltered: string[] = [];
    let natalHuaYaoText = "";
    let transitHuaYaoText = "";

    if (bazi) {
      const yGan = bazi.year.gan;
      const yZhi = bazi.year.zhi;
      const mZhi = bazi.month.zhi;
      const dGan = bazi.day.gan;
      const dZhi = bazi.day.zhi;
      const hZhi = bazi.hour.zhi || "子";

      // 十神与长生
      deitiesText = getTenGod(dGan, branchName);
      changshengText = getTwelveChangsheng(dGan, branchName);

      // 本命化曜
      const natalHuaYao = calculateTenGanHuaYao(yGan);
      const natalStars = Object.values(report.astrometricData.stars) as any[];
      natalStars.forEach(s => {
        if (s.palaceName === branchName) {
          for (const [key, starName] of Object.entries(natalHuaYao)) {
            if (starName === s.name) {
              natalHuaYaoText = `天${key}`;
            }
          }
        }
      });

      // 本命神煞
      // B929：贯通命主性别（勾神/绞杀/元辰等性别感知神煞；未提供则由宫层默认口径）
      const chartGender: 'male' | 'female' | undefined = report.astrometricData.gender === '女' ? 'female' : report.astrometricData.gender ? 'male' : undefined;
      const allNatalShensha = calculatePalaceShensha(branchName, yZhi, dZhi, dGan, yGan, mZhi, hZhi, chartGender);
      natalShenshaFiltered = allNatalShensha.filter(s => selectedShensha.includes(s));

      // 流年大运限度动态神煞与化曜
      if (activePeriod) {
        const birthYear = new Date(report.astrometricData.birthTime).getFullYear();
        const limitStartYear = birthYear + activePeriod.startAge;
        const baseYear = 1984;
        const diff = (limitStartYear - baseYear) % 60 + (limitStartYear < baseYear ? 60 : 0);
        const transGan = TIANGAN[(diff % 10 + 10) % 10];
        const transZhi = DIZHI[(diff % 12 + 12) % 12];

        // 流年化曜
        const transHuaYao = calculateTenGanHuaYao(transGan);
        natalStars.forEach(s => {
          if (s.palaceName === branchName) {
            for (const [key, starName] of Object.entries(transHuaYao)) {
              if (starName === s.name) {
                transitHuaYaoText = `天${key}`;
              }
            }
          }
        });

        // 流年神煞
        const allTransitShensha = calculatePalaceShensha(branchName, transZhi, dZhi, dGan, transGan, mZhi, hZhi, chartGender);
        transitShenshaFiltered = allTransitShensha.filter(s => selectedShensha.includes(s));
      }
    }

    // 2. 状态过滤
    const isDeityChecked = selectedShensha.includes(deitiesText);
    const isCsChecked = selectedShensha.includes(changshengText);

    // 内环 (r = 160)：十神与长生
    const innerTexts: string[] = [];
    if (deitiesText && isDeityChecked) innerTexts.push(deitiesText);
    if (changshengText && isCsChecked) innerTexts.push(changshengText);

    // 中环 (r = 180)：本命神煞与本命化曜
    const midTexts = [...natalShenshaFiltered];
    if (natalHuaYaoText && selectedShensha.includes(natalHuaYaoText)) {
      midTexts.unshift(natalHuaYaoText);
    }

    // 外环 (r = 216)：流年神煞与流年化曜
    const outerTexts = [...transitShenshaFiltered];
    if (transitHuaYaoText && selectedShensha.includes(transitHuaYaoText)) {
      outerTexts.unshift(transitHuaYaoText);
    }

    // 3. 多同心圆环半径坐标计算
    const rOut = 216;
    const rMid = 180;
    const rIn = 160;

    const ox = center + rOut * Math.cos(textAngle);
    const oy = center + rOut * Math.sin(textAngle);

    const mx = center + rMid * Math.cos(textAngle);
    const my = center + rMid * Math.sin(textAngle);

    const ix = center + rIn * Math.cos(textAngle);
    const iy = center + rIn * Math.sin(textAngle);

    palaceTexts.push(
      <g 
        key={`text-${i}`} 
        className="cursor-pointer transition-all duration-300 select-none"
        onMouseEnter={() => setHoveredPalace(palaceLabel)}
        onMouseLeave={() => setHoveredPalace(null)}
      >
        {/* 地支宫位小圆圈 */}
        <circle
          cx={tx}
          cy={ty}
          r="16"
          fill={isPalaceSelected ? "#1e293b" : "#080c18"}
          stroke={isPalaceSelected ? "#f59e0b" : "#232e42"}
          strokeWidth={isPalaceSelected ? "1.5" : "1"}
          className="transition-all duration-200"
        />
        <text
          x={tx}
          y={ty - 3}
          textAnchor="middle"
          dominantBaseline="middle"
          fill={isPalaceSelected ? "#f59e0b" : "#94a3b8"}
          fontSize="10"
          className="font-serif font-bold"
        >
          {branchName}
        </text>
        <text
          x={tx}
          y={ty + 8}
          textAnchor="middle"
          dominantBaseline="middle"
          fill={isPalaceSelected ? "#f59e0b" : "#5b6e8c"}
          fontSize="7.5"
          className="font-sans font-bold"
        >
          {palaceLabel}
        </text>

        {/* 渲染外环流年神煞 (限制最多两行以防拥挤) */}
        {renderMultiLineText(ox, oy, outerTexts.slice(0, 4))}

        {/* 渲染中环本命神煞 */}
        {renderMultiLineText(mx, my, midTexts.slice(0, 3))}

        {/* 渲染内环十神长生 */}
        {renderMultiLineText(ix, iy, innerTexts)}
      </g>
    );
  }

  // 绘制 28 宿外缘。为了完美展现，我们将 28 宿度作外切小格
  const mansionSlices = [];
  const mansionSystemKey = report?.meta?.systemVersion?.mansionSystem || "CLASSICAL_LIMIT";
  const mansionList = MANSION_CONFIG[mansionSystemKey] || [];
  
  for (const m of mansionList) {
    const startAngle = (m.startArc * Math.PI) / 180;
    const endAngle = ((m.startArc + m.spanArc) * Math.PI) / 180;

    const x1 = center + (radius + 20) * Math.cos(startAngle);
    const y1 = center + (radius + 20) * Math.sin(startAngle);
    const x2 = center + radius * Math.cos(startAngle);
    const y2 = center + radius * Math.sin(startAngle);

    mansionSlices.push(
      <line
        key={`mansion-line-${m.name}`}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={showBounds ? "#334155" : "#192231"}
        strokeWidth="0.8"
        opacity={showBounds ? "0.65" : "0.2"}
      />
    );

    // 宿名文字
    const midAngle = ((m.startArc + m.spanArc / 2) * Math.PI) / 180;
    const mx = center + (radius + 10) * Math.cos(midAngle);
    const my = center + (radius + 10) * Math.sin(midAngle);

    mansionSlices.push(
      <text
        key={`mansion-text-${m.name}`}
        x={mx}
        y={my}
        textAnchor="middle"
        dominantBaseline="middle"
        fill={showBounds ? "#8ba3c7" : "#324461"}
        fontSize="7.5"
        className="font-serif font-bold transition-all duration-300"
        opacity={showBounds ? "0.9" : "0.35"}
      >
        {m.name}
      </text>
    );
  }

  // 绘制相位照应拱线 (Aspect connections)
  // 依据用户选择的星相关系和 Orb 容许度动态在圆盘绘制
  const activeRelations = getStarRelations(stars, aspectOrbLimit);
  const aspectLines = activeRelations.map((rel, index) => {
    const starAObj = stars.find(s => s.name === rel.starA);
    const starBObj = stars.find(s => s.name === rel.starB);
    if (!starAObj || !starBObj) return null;

    const isRelatedHover = hoveredStar === rel.starA || hoveredStar === rel.starB;
    const isSelectedPair = selectedRelationPair && 
      ((selectedRelationPair.starA === rel.starA && selectedRelationPair.starB === rel.starB) ||
       (selectedRelationPair.starA === rel.starB && selectedRelationPair.starB === rel.starA));

    // 决定连线是否渲染 (关闭连接线时，只有 Hover 相关星体或选中相位对时才显示连线)
    const isLineVisible = showConn || isRelatedHover || isSelectedPair;
    if (!isLineVisible) return null;

    const fx = center + innerRadius2 * Math.cos((starAObj.longitude * Math.PI) / 180);
    const fy = center + innerRadius2 * Math.sin((starAObj.longitude * Math.PI) / 180);
    const sx = center + innerRadius2 * Math.cos((starBObj.longitude * Math.PI) / 180);
    const sy = center + innerRadius2 * Math.sin((starBObj.longitude * Math.PI) / 180);

    // 样式参数微调
    let strokeColor = rel.color;
    let strokeW = rel.strength * 1.5;
    
    // 控制：星曜能量
    if (!showEnergy) strokeW = Math.min(strokeW, 0.6);

    if (isRelatedHover) strokeW += 1.2;
    if (isSelectedPair) strokeW += 1.8;

    // 按相位类型过滤
    if (selectedRelationFilter !== "全部") {
      if (selectedRelationFilter === "合" && rel.relationType !== "合" && rel.relationType !== "生合") return null;
      if (selectedRelationFilter === "冲" && rel.relationType !== "冲" && rel.relationType !== "克战") return null;
      if (selectedRelationFilter === "刑" && rel.relationType !== "刑" && rel.relationType !== "刑克") return null;
      if (selectedRelationFilter === "克" && rel.relationType !== "克" && rel.relationType !== "克战" && rel.relationType !== "刑克") return null;
    }

    const isDash = rel.relationType === "刑" || rel.relationType === "刑克";
    const isDotted = rel.relationType === "克" || rel.relationType === "克战";
    const isGood = rel.relationType === "合" || rel.relationType === "生合";

    // 确定线型 dasharray
    let dashArray = "none";
    if (isDash) dashArray = "4,3";
    else if (isDotted) dashArray = "1.5,3.5";
    else if (rel.relationType === "冲") dashArray = "6,4";

    // 确定限度透明度
    const lineOpacity = isSelectedPair ? 0.95 : (isRelatedHover ? 0.85 : (showConn ? (isGood ? 0.4 : 0.25) : 0.1));

    return (
      <g key={`asp-group-${rel.starA}-${rel.starB}`}>
        {/* 背景发光底线 */}
        <line
          x1={fx}
          y1={fy}
          x2={sx}
          y2={sy}
          stroke={isSelectedPair ? "#f43f5e" : strokeColor}
          strokeWidth={strokeW + 2.5}
          opacity={lineOpacity * 0.22}
          className="transition-all duration-300 pointer-events-none"
        />

        {/* 前景实体/流动线 */}
        <line
          x1={fx}
          y1={fy}
          x2={sx}
          y2={sy}
          stroke={isSelectedPair ? "#f43f5e" : strokeColor}
          strokeWidth={strokeW}
          strokeDasharray={dashArray}
          opacity={lineOpacity}
          className="transition-all duration-300 cursor-pointer"
          onClick={() => {
            setSelectedRelationPair({ starA: rel.starA, starB: rel.starB });
            setActiveTab("aspects");
          }}
        >
          {/* 流光动画标签 */}
          {(isDash || isDotted || rel.relationType === "冲") && (
            <animate
              attributeName="stroke-dashoffset"
              values="30;0"
              dur={rel.relationType === "克战" ? "1.2s" : "2.5s"}
              repeatCount="indefinite"
            />
          )}
          {/* 吉性连线呼吸发光 */}
          {isGood && (
            <animate
              attributeName="opacity"
              values={`${lineOpacity * 0.75};${lineOpacity * 1.25};${lineOpacity * 0.75}`}
              dur="4s"
              repeatCount="indefinite"
            />
          )}
          <title>{`${rel.starA} 与 ${rel.starB}：${rel.name} (偏角:${rel.orb.toFixed(2)}°, 强度:${Math.round(rel.strength * 100)}%)\n${rel.description}\n命局解析: ${rel.impact}`}</title>
        </line>
      </g>
    );
  });

  // 绘制真正的星曜圆点 (Star markers)
  const starMarkers = stars.map(s => {
    const rad = (s.longitude * Math.PI) / 180;
    const sx = center + innerRadius1 * Math.cos(rad);
    const sy = center + innerRadius1 * Math.sin(rad);

    const isHovered = hoveredStar === s.name;
    const symbolColor = s.name === "太阳" ? "#f59e0b" :
                        s.name === "太阴" ? "#38bdf8" :
                        s.name === "火星" ? "#ef4444" :
                        s.name === "水星" ? "#a855f7" :
                        s.name === "木星" ? "#10b981" :
                        s.name === "金星" ? "#eab308" :
                        s.name === "土星" ? "#64748b" : "#f43f5e"; // 四余

    return (
      <g
        key={`star-mark-${s.name}`}
        className="cursor-pointer group select-none"
        onMouseEnter={() => setHoveredStar(s.name)}
        onMouseLeave={() => setHoveredStar(null)}
      >
        {/* 五行多层漫反射发光呼吸晕 */}
        <circle
          cx={sx}
          cy={sy}
          r={isHovered ? "18" : "14"}
          fill={symbolColor}
          opacity={isHovered ? "0.3" : "0.12"}
          className="transition-all duration-300"
        >
          <animate
            attributeName="opacity"
            values={isHovered ? "0.22;0.38;0.22" : "0.08;0.18;0.08"}
            dur="3.5s"
            repeatCount="indefinite"
          />
          <animate
            attributeName="r"
            values={isHovered ? "16;19;16" : "12.5;14.5;12.5"}
            dur="3.5s"
            repeatCount="indefinite"
          />
        </circle>

        {/* 悬停高亮外描金圈 */}
        {isHovered && (
          <circle
            cx={sx}
            cy={sy}
            r="17"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.2"
            className="animate-pulse"
            opacity="0.85"
          />
        )}

        {/* 实体星曜外壳 */}
        <circle
          cx={sx}
          cy={sy}
          r="9.5"
          fill={isHovered ? "#141d33" : "#030612"}
          stroke={isHovered ? "#f59e0b" : symbolColor}
          strokeWidth={isHovered ? "1.8" : "1.2"}
          className="transition-all duration-300"
        />

        {/* 古典星名首字 */}
        <text
          x={sx}
          y={sy}
          textAnchor="middle"
          dominantBaseline="middle"
          fill={isHovered ? "#f59e0b" : "#e2e8f0"}
          fontSize="7.5"
          className="font-serif font-bold select-none transition-colors duration-200"
        >
          {s.name.slice(0, 1)}
        </text>
        
        {/* Tooltip 精细数据气泡（P1-B8：transit/comparison 星盘可能缺字段，逐项 ?? 兜底防 undefinedundefined） */}
        <title>{`${s.name ?? '未知星曜'}\n黄经（出生时刻）：${s.longitude ?? '—'}°\n宫舍：${s.palaceName ?? '—'}\n宿度：${s.mansionName ?? '—'}星宿第${s.mansionDegreeIn宿 ?? '—'}°\n明暗：${s.brightness ?? '—'}`}</title>
      </g>
    );
  });

  // 绘制命宫及身宫中心点
  const mingGongRad = (report.astrometricData.ascendantLongitude * Math.PI) / 180;
  const mx_pt = center + innerRadius2 * Math.cos(mingGongRad);
  const my_pt = center + innerRadius2 * Math.sin(mingGongRad);

  const isMingGongHovered = hoveredPalace === "命宫";

  return (
    <svg viewBox={`0 0 ${size} ${size}`} data-report-capture="ml_qizheng:七政四余星盘" className="w-full h-full max-w-full mx-auto select-none">
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1e1b4b" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#0c0a09" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* 背景光华环绕 */}
      <circle cx={center} cy={center} r={radius + 30} fill="url(#glow)" />
      <circle cx={center} cy={center} r={radius} fill="none" stroke="#1e293b" strokeWidth="2.5" />
      {/* 28宿同心环线底盘 */}
      <circle cx={center} cy={center} r={radius + 20} fill="none" stroke="#1c2538" strokeWidth="0.8" opacity="0.55" />
      <circle cx={center} cy={center} r={radius + 10} fill="none" stroke="#0e1422" strokeWidth="0.5" strokeDasharray="1,4" opacity="0.35" />
      <circle cx={center} cy={center} r={innerRadius1} fill="none" stroke="#0e1422" strokeWidth="1" />
      <circle cx={center} cy={center} r={innerRadius2} fill="none" stroke="#25354d" strokeWidth="1.5" />

      {/* 精密仪表刻度齿轮 */}
      {precisionTicks}

      {/* 28宿分野小格边界与文本 */}
      {mansionSlices}

      {/* 12宫分割线与宫垣地支 */}
      {lines}
      {palaceTexts}

      {/* 星体连线 */}
      {aspectLines}

      {/* 星曜标志物 */}
      {starMarkers}

      {/* 存盘与重叠对比星曜图层 */}
      {comparisonSVGComponents}

      {/* 命盘中心枢轴显示仪 (身命宫度) */}
      <g transform={`translate(${center}, ${center})`} className="cursor-default">
        <circle cx="0" cy="0" r="42" fill="#020617" stroke="#334155" strokeWidth="1.5" />
        <text 
          y="-18" 
          textAnchor="middle" 
          fill="#f59e0b" 
          fontSize="9" 
          className="font-sans font-bold tracking-widest"
        >
          星命易学平台
        </text>
        <text 
          y="-2" 
          textAnchor="middle" 
          fill="#e2e8f0" 
          fontSize="7" 
          className="font-mono text-slate-400"
        >
          命宫: {report.astrometricData.mingGongName} [${report.astrometricData.mingDuName}]
        </text>
        <text 
          y="10" 
          textAnchor="middle" 
          fill="#e2e8f0" 
          fontSize="7" 
          className="font-mono text-slate-400"
        >
          身宫: {report.astrometricData.shenGongName} [${report.astrometricData.shenDuName}]
        </text>
        <text 
          y="22" 
          textAnchor="middle" 
          fill="#38bdf8" 
          fontSize="7" 
          className="font-mono font-bold tracking-wider"
        >
          度主: {report.astrometricData.mingDuRuler}
        </text>
      </g>

      {/* 绘制命宿指针标记 */}
      {showConn && (
         <g>
          <line
            x1={center}
            y1={center}
            x2={mx_pt}
            y2={my_pt}
            stroke="#ef4444"
            strokeWidth={isMingGongHovered ? "2.5" : "1.2"}
            opacity={isMingGongHovered ? "0.9" : "0.5"}
          />
          <circle cx={mx_pt} cy={my_pt} r={isMingGongHovered ? "5" : "3"} fill="#ef4444" />
         </g>
      )}

      {/* 大限人生流转动态指针与定位球 */}
      {activePointerCoordinates && (
        <g id="active_progression_pointer">
          <line
            x1={center}
            y1={center}
            x2={activePointerCoordinates.x}
            y2={activePointerCoordinates.y}
            stroke="#eab308"
            strokeWidth="2.5"
            strokeDasharray="4,2"
            className="animate-pulse"
            opacity="0.85"
          />
          <circle
            cx={activePointerCoordinates.x}
            cy={activePointerCoordinates.y}
            r="14"
            fill="#eab308"
            stroke="#030712"
            strokeWidth="2"
            className="drop-shadow-[0_0_8px_rgba(234,179,8,0.7)]"
          />
          <text
            x={activePointerCoordinates.x}
            y={activePointerCoordinates.y}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#030712"
            fontSize="6"
            className="font-sans font-bold shadow-sm"
          >
            限
          </text>
          <title>{`【大限大运岁数】 当前演进处于: ${activePointerCoordinates.label}`}</title>
        </g>
      )}
    </svg>
  );
}
