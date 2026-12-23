/**
 * 八宅游星分布图 SVG 可视化组件
 *
 * 九宫格，每格显示游星名称和吉凶
 * 吉星绿色 / 凶星红色 / 中性灰色
 */

import React, { useState } from 'react';
import { BAZHAI_STARS } from '../../engine/fengshui/constants';
import type { BazhaiChart } from '../../engine/fengshui/types';
import { LUCK_COLORS } from '../../constants/colors';

interface BazhaiGridProps {
  chart?: BazhaiChart;
  size?: number;
  onCellClick?: (direction: string, star: string) => void;
  /** 门所在方位（如 '北'、'东南'） */
  doorDirection?: string;
  /** 主卧所在方位 */
  masterDirection?: string;
  /** 灶（厨房）所在方位 */
  stoveDirection?: string;
}

/** 九宫方位名称（洛书排列） */
const DIRECTIONS = [
  ['东南', '南', '西南'],
  ['东', '中', '西'],
  ['东北', '北', '西北'],
];

/** 游星颜色 */
function getStarColor(starName: string): string {
  const star = Object.values(BAZHAI_STARS).find(s => s.name === starName);
  if (!star) return '#666';
  if (star.type === 'auspicious') return LUCK_COLORS['吉'];
  if (star.type === 'inauspicious') return LUCK_COLORS['大凶'];
  return LUCK_COLORS['平']; // neutral
}

export default function BazhaiGrid({ chart, size = 300, onCellClick, doorDirection, masterDirection, stoveDirection }: BazhaiGridProps) {
  const [hoveredCell, setHoveredCell] = useState<[number, number] | null>(null);

  const cellW = size / 3;
  const cellH = size / 3;

  if (!chart) {
    return (
      <div className="flex items-center justify-center text-slate-500 text-xs" style={{ width: size, height: size }}>
        暂无八宅盘数据
      </div>
    );
  }

  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="select-none">
      {/* 背景 */}
      <rect x={0} y={0} width={size} height={size} fill="#0a0a1a" rx={8} />

      {/* 网格线 */}
      {[1, 2].map(i => (
        <React.Fragment key={`grid-${i}`}>
          <line x1={cellW * i} y1={0} x2={cellW * i} y2={size} stroke="#2a2a4e" strokeWidth={1} />
          <line x1={0} y1={cellH * i} x2={size} y2={cellH * i} stroke="#2a2a4e" strokeWidth={1} />
        </React.Fragment>
      ))}

      {/* 九宫内容 */}
      {[0, 1, 2].map(row =>
        [0, 1, 2].map(col => {
          const x = col * cellW;
          const y = row * cellH;
          const dir = DIRECTIONS[row][col];
          const isHovered = hoveredCell?.[0] === row && hoveredCell?.[1] === col;

          // 查找该方位的游星
          const starName = chart.stars[dir] || '';
          const color = getStarColor(starName);
          const isAuspicious = chart.auspicious.includes(dir);
          const isInauspicious = chart.inauspicious.includes(dir);

          // 门主灶标记
          const markers: Array<{ label: string; icon: string; color: string }> = [];
          if (doorDirection === dir) markers.push({ label: '门', icon: '🚪', color: '#FFD700' });
          if (masterDirection === dir) markers.push({ label: '主', icon: '🛏', color: '#90CAF9' });
          if (stoveDirection === dir) markers.push({ label: '灶', icon: '🔥', color: '#FF8A65' });

          return (
            <g
              key={`bazhai-${row}-${col}`}
              onMouseEnter={() => setHoveredCell([row, col])}
              onMouseLeave={() => setHoveredCell(null)}
              onClick={() => onCellClick?.(dir, starName)}
              className="cursor-pointer"
            >
              {/* 悬停高亮 */}
              {isHovered && (
                <rect x={x + 1} y={y + 1} width={cellW - 2} height={cellH - 2} fill="#1a1a3e" rx={4} />
              )}

              {/* 吉凶背景色 */}
              {(isAuspicious || isInauspicious) && (
                <rect
                  x={x + 2}
                  y={y + 2}
                  width={cellW - 4}
                  height={cellH - 4}
                  fill={isAuspicious ? `${LUCK_COLORS['吉']}15` : `${LUCK_COLORS['大凶']}15`}
                  rx={4}
                />
              )}

              {/* 方位名 */}
              <text
                x={x + cellW / 2}
                y={y + 14}
                textAnchor="middle"
                fill="#777"
                fontSize={size * 0.03}
              >
                {dir}
              </text>

              {/* 游星名称 */}
              <text
                x={x + cellW / 2}
                y={y + cellH * 0.5}
                textAnchor="middle"
                dominantBaseline="central"
                fill={color}
                fontSize={size * 0.055}
                fontWeight="bold"
              >
                {starName || '—'}
              </text>

              {/* 吉凶标记 */}
              <text
                x={x + cellW / 2}
                y={y + cellH - 10}
                textAnchor="middle"
                fill={isAuspicious ? LUCK_COLORS['吉'] : isInauspicious ? LUCK_COLORS['大凶'] : '#555'}
                fontSize={size * 0.025}
              >
                {isAuspicious ? '吉' : isInauspicious ? '凶' : ''}
              </text>

              {/* 门主灶标记 */}
              {markers.length > 0 && (
                <g>
                  {markers.map((m, mi) => (
                    <g key={`marker-${mi}`}>
                      <rect
                        x={x + 3 + mi * (size * 0.08)}
                        y={y + cellH * 0.35}
                        width={size * 0.075}
                        height={size * 0.055}
                        rx={3}
                        fill={m.color + '30'}
                        stroke={m.color}
                        strokeWidth={0.8}
                      />
                      <text
                        x={x + 3 + mi * (size * 0.08) + (size * 0.075) / 2}
                        y={y + cellH * 0.35 + (size * 0.055) / 2}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={m.color}
                        fontSize={size * 0.028}
                        fontWeight="bold"
                      >
                        {m.label}
                      </text>
                    </g>
                  ))}
                </g>
              )}
            </g>
          );
        })
      )}

      {/* 宅命匹配标记 */}
      <text x={size - 4} y={12} textAnchor="end" fill={chart.isMatch ? LUCK_COLORS['吉'] : LUCK_COLORS['大凶']} fontSize={size * 0.025}>
        {chart.houseType === 'east4' ? '东四宅' : '西四宅'}
        {chart.isMatch ? ' ✓' : ' ✗'}
      </text>

      {/* 边框 */}
      <rect x={0.5} y={0.5} width={size - 1} height={size - 1} fill="none" stroke="#3a3a5e" strokeWidth={1} rx={8} />
    </svg>
  );
}
