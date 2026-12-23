/**
 * 飞星九宫格 SVG 可视化组件
 *
 * 3×3 网格，每格显示运星/山星/向星
 * 吉星绿色 / 凶星红色 / 中性黄色
 * 支持点击查看详情
 * 可选叠加流年飞星层
 */

import React, { useState, useMemo } from 'react';
import { NINE_STARS } from '../../engine/fengshui/constants';
import type { FlyingStarChart, FlyingStarPalace } from '../../engine/fengshui/types';

interface FlyingStarGridProps {
  chart?: FlyingStarChart;
  size?: number;
  onPalaceClick?: (palace: FlyingStarPalace | null, index: number) => void;
  /** 可选流年年份，传入后显示流年飞星叠加 */
  optionalYear?: number;
}

/** 九宫方位名称（洛书排列） */
const PALACE_NAMES = [
  ['巽宫(东南)', '离宫(南)', '坤宫(西南)'],
  ['震宫(东)', '中宫', '兑宫(西)'],
  ['艮宫(东北)', '坎宫(北)', '乾宫(西北)'],
];

/** 洛书飞星顺序（中宫出发）: 中→乾→兑→艮→离→坎→坤→震→巽 */
const FLIGHT_ORDER: [number, number][] = [
  [1, 1], // 中宫
  [0, 2], // 乾(西北)
  [1, 2], // 兑(西)
  [2, 2], // 艮(东北)
  [0, 1], // 离(南)
  [2, 1], // 坎(北)
  [0, 0], // 坤(西南)
  [1, 0], // 震(东)
  [2, 0], // 巽(东南)
];

/** 计算流年飞星盘（支持任意年份，含1900年前） */
function computeAnnualStars(year: number): number[][] {
  // 年飞星入中宫公式：以1900年为基准年（庚子年，一白入中宫）
  // 公式: centerStar = (11 - (year - 1900) % 9) % 9
  // 使用正数取模确保支持公元前和早期年份
  const mod = (a: number, b: number) => ((a % b) + b) % b;
  let centerStar = mod(11 - mod(year - 1900, 9), 9);
  if (centerStar <= 0) centerStar += 9;

  const grid: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  FLIGHT_ORDER.forEach(([row, col], idx) => {
    let star = centerStar + idx;
    if (star > 9) star -= 9;
    grid[row][col] = star;
  });
  return grid;
}

/** 星曜颜色：吉星绿色/金色，凶星红色/暗色 */
function starColor(starNum: number): string {
  const star = NINE_STARS[starNum];
  if (!star) return '#888';
  // 一白贪狼属水，主吉，用绿色
  if (starNum === 1) return '#22c55e';
  // 六白武曲、八白左辅、九紫右弼为吉星，用金色系
  if (starNum === 6 || starNum === 8 || starNum === 9) return '#f59e0b';
  // 四绿文曲半吉半凶，用蓝色区分
  if (starNum === 4) return '#3b82f6';
  // 二黑巨门、三碧禄存、五黄廉贞、七赤破军为凶星
  if (starNum === 5) return '#7f1d1d'; // 五黄大凶，暗红
  return '#ef4444';
}

export default function FlyingStarGrid({ chart, size = 300, onPalaceClick, optionalYear }: FlyingStarGridProps) {
  const [hoveredCell, setHoveredCell] = useState<[number, number] | null>(null);
  const [showAnnual, setShowAnnual] = useState(false);

  const cellW = size / 3;
  const cellH = size / 3;

  // 流年飞星盘
  const annualStars = useMemo(() => {
    if (!optionalYear) return null;
    return computeAnnualStars(optionalYear);
  }, [optionalYear]);

  if (!chart) {
    return (
      <div className="flex items-center justify-center text-slate-500 text-xs" style={{ width: size, height: size }}>
        暂无飞星盘数据
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      {/* 流年飞星开关 */}
      {annualStars && (
        <button
          onClick={() => setShowAnnual(v => !v)}
          className={`px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors ${
            showAnnual
              ? 'bg-amber-600/30 text-amber-300 border border-amber-500/40'
              : 'bg-[#1a1a2e] text-slate-500 border border-[#2a2a4e] hover:text-slate-300'
          }`}
        >
          {showAnnual ? '隐藏' : '显示'} {optionalYear}年流年飞星
        </button>
      )}

      <svg viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: size }} preserveAspectRatio="xMidYMid meet" className="select-none">
        {/* 背景 */}
        <rect x={0} y={0} width={size} height={size} fill="#0a0a1a" rx={8} />

        {/* 网格线 */}
        {[1, 2].map(i => (
          <React.Fragment key={`line-${i}`}>
            <line x1={cellW * i} y1={0} x2={cellW * i} y2={size} stroke="#2a2a4e" strokeWidth={1} />
            <line x1={0} y1={cellH * i} x2={size} y2={cellH * i} stroke="#2a2a4e" strokeWidth={1} />
          </React.Fragment>
        ))}

        {/* 九宫内容 */}
        {[0, 1, 2].map(row =>
          [0, 1, 2].map(col => {
            const x = col * cellW;
            const y = row * cellH;
            const isHovered = hoveredCell?.[0] === row && hoveredCell?.[1] === col;
            const periodStar = chart.periodStars[row]?.[col] ?? 0;
            const mountainStar = chart.mountainStars[row]?.[col] ?? 0;
            const facingStar = chart.facingStars[row]?.[col] ?? 0;
            const annualStar = showAnnual && annualStars ? annualStars[row]?.[col] ?? 0 : 0;

            const palace = chart.palaces?.find(p => {
              const idx = row * 3 + col;
              const nameMap = ['巽', '离', '坤', '震', '', '兑', '艮', '坎', '乾'];
              return p.position.includes(nameMap[idx]);
            }) ?? null;

            return (
              <g
                key={`${row}-${col}`}
                onMouseEnter={() => setHoveredCell([row, col])}
                onMouseLeave={() => setHoveredCell(null)}
                onClick={() => onPalaceClick?.(palace, row * 3 + col)}
                className="cursor-pointer"
              >
                {/* 悬停高亮 */}
                {isHovered && (
                  <rect x={x + 1} y={y + 1} width={cellW - 2} height={cellH - 2} fill="#1a1a3e" rx={4} />
                )}

                {/* 方位名 */}
                <text
                  x={x + cellW / 2}
                  y={y + 12}
                  textAnchor="middle"
                  fill="#555"
                  fontSize={size * 0.03}
                >
                  {PALACE_NAMES[row][col]}
                </text>

                {/* 运星（上方） */}
                <text
                  x={x + cellW / 2}
                  y={y + cellH * 0.35}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={starColor(periodStar)}
                  fontSize={size * 0.065}
                  fontWeight="bold"
                >
                  {periodStar}
                </text>

                {/* 山星（左下） */}
                <text
                  x={x + cellW * 0.3}
                  y={y + cellH * 0.72}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={starColor(mountainStar)}
                  fontSize={size * 0.045}
                >
                  {mountainStar}
                </text>

                {/* 向星（右下） */}
                <text
                  x={x + cellW * 0.7}
                  y={y + cellH * 0.72}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={starColor(facingStar)}
                  fontSize={size * 0.045}
                >
                  {facingStar}
                </text>

                {/* 流年飞星（右下角小字，带吉凶色背景） */}
                {showAnnual && annualStar > 0 && (
                  <g>
                    <circle
                      cx={x + cellW - 12}
                      cy={y + cellH - 12}
                      r={size * 0.032}
                      fill={starColor(annualStar) + '20'}
                      stroke={starColor(annualStar)}
                      strokeWidth={1}
                      opacity={0.95}
                    />
                    <text
                      x={x + cellW - 12}
                      y={y + cellH - 12}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={starColor(annualStar)}
                      fontSize={size * 0.028}
                      fontWeight="bold"
                    >
                      {annualStar}
                    </text>
                  </g>
                )}

                {/* 星名标注（小字） */}
                <text
                  x={x + cellW / 2}
                  y={y + cellH - 6}
                  textAnchor="middle"
                  fill="#666"
                  fontSize={size * 0.022}
                >
                  {NINE_STARS[periodStar]?.name?.slice(1, 3) || ''}
                </text>
              </g>
            );
          })
        )}

        {/* 替卦标记 */}
        {chart.isReplacement && (
          <text x={size - 4} y={12} textAnchor="end" fill="#FFD700" fontSize={size * 0.025}>
            替卦
          </text>
        )}

        {/* 边框 */}
        <rect x={0.5} y={0.5} width={size - 1} height={size - 1} fill="none" stroke="#3a3a5e" strokeWidth={1} rx={8} />
      </svg>
    </div>
  );
}
