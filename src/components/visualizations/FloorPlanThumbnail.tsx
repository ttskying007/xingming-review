/**
 * 户型平面图 SVG 缩略预览组件
 *
 * 轻量内联展示 FloorPlan（房间/门/朝向），选中预设或识别完成后立即可见，
 * 无需打开完整编辑器。可选叠加吉凶位标注（分析后的 auspiciousness）。
 */

import React, { useMemo } from 'react';
import type { FloorPlan } from '../../engine/fengshui/yang/floorplan_models';

/** 房间类型 → 填充色（低饱和，保证文字可读） */
const ROOM_FILL: Record<string, string> = {
  bedroom: 'rgba(96,165,250,0.18)',   // 蓝
  living: 'rgba(251,191,36,0.15)',    // 金
  kitchen: 'rgba(248,113,113,0.16)',  // 红
  bathroom: 'rgba(45,212,191,0.16)',  // 青
  study: 'rgba(167,139,250,0.16)',    // 紫
  dining: 'rgba(251,146,60,0.15)',    // 橙
  balcony: 'rgba(134,239,172,0.14)',  // 绿
  storage: 'rgba(148,163,184,0.14)',  // 灰
};

const ROOM_STROKE: Record<string, string> = {
  bedroom: '#60a5fa',
  living: '#fbbf24',
  kitchen: '#f87171',
  bathroom: '#2dd4bf',
  study: '#a78bfa',
  dining: '#fb923c',
  balcony: '#86efac',
  storage: '#94a3b8',
};

export interface FloorPlanThumbnailProps {
  floorPlan: FloorPlan;
  /** 显示高度（px 或 '100%' 等 CSS 值，宽度按比例自适应），默认 200 */
  height?: number | string;
  /** 是否显示房间名，默认 true */
  showLabels?: boolean;
  /** 是否叠加吉凶度着色（rooms[].auspiciousness），默认 false */
  showAuspiciousness?: boolean;
  /** 点击回调（用于打开编辑器放大） */
  onClick?: () => void;
  className?: string;
}

export default function FloorPlanThumbnail({
  floorPlan,
  height = 200,
  showLabels = true,
  showAuspiciousness = false,
  onClick,
  className = '',
}: FloorPlanThumbnailProps) {
  const { width: w, height: h } = floorPlan.dimensions;
  const pad = 12;
  const viewBox = `${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`;

  // 吉凶度 → 颜色（绿吉红凶）
  const auspColor = (v?: number): string | null => {
    if (v === undefined || !showAuspiciousness) return null;
    if (v >= 70) return 'rgba(34,197,94,0.25)';
    if (v >= 50) return 'rgba(251,191,36,0.2)';
    return 'rgba(239,68,68,0.22)';
  };

  // 房间字号自适应（按房间尺寸缩放，避免小房间文字溢出）
  const fontSize = useMemo(() => Math.max(w, h) / 32, [w, h]);

  return (
    <div
      className={`relative rounded-lg overflow-hidden border border-slate-700/60 bg-slate-900/60 ${onClick ? 'cursor-pointer hover:border-amber-500/50 transition-colors' : ''} ${className}`}
      style={{ height }}
      onClick={onClick}
      title={onClick ? '点击打开户型编辑器' : undefined}
    >
      <svg viewBox={viewBox} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        {/* 外墙 */}
        <rect x={0} y={0} width={w} height={h} fill="none" stroke="#64748b" strokeWidth={Math.max(w, h) / 120} />

        {/* 墙体线段（AI 识别/编辑器绘制结果；房间边界之外的真实墙线） */}
        {floorPlan.walls?.map((wall, i) => (
          <line
            key={wall.id ?? `wall_${i}`}
            x1={wall.x1} y1={wall.y1} x2={wall.x2} y2={wall.y2}
            stroke="#94a3b8"
            strokeWidth={Math.max(1.5, (wall.thickness || 4) * Math.max(w, h) / 300)}
            strokeLinecap="round"
            opacity={0.9}
          />
        ))}

        {/* 窗户（天蓝色短线段） */}
        {floorPlan.windows?.map((win, i) => (
          <rect
            key={win.id ?? `win_${i}`}
            x={win.x} y={win.y} width={Math.max(win.width, 4)} height={Math.max(win.height, 4)}
            fill="#38bdf8"
            stroke="#0ea5e9"
            strokeWidth={0.8}
            opacity={0.9}
          />
        ))}

        {/* 房间 */}
        {floorPlan.rooms.map(room => {
          const fill = auspColor(room.auspiciousness) ?? ROOM_FILL[room.type] ?? 'rgba(148,163,184,0.12)';
          const stroke = ROOM_STROKE[room.type] ?? '#94a3b8';
          return (
            <g key={room.id}>
              <rect
                x={room.x} y={room.y} width={room.width} height={room.height}
                fill={fill} stroke={stroke} strokeWidth={Math.max(w, h) / 300}
                rx={Math.max(w, h) / 200}
              />
              {showLabels && room.width > fontSize * 2 && room.height > fontSize * 1.5 && (
                <text
                  x={room.x + room.width / 2}
                  y={room.y + room.height / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#e2e8f0"
                  fontSize={fontSize}
                  fontWeight="bold"
                  style={{ textShadow: '0 0 3px rgba(0,0,0,0.8)' }}
                >
                  {room.name}
                  {showAuspiciousness && room.auspiciousness !== undefined && (
                    <tspan x={room.x + room.width / 2} dy={fontSize * 1.2} fontSize={fontSize * 0.75} fill={room.auspiciousness >= 70 ? '#4ade80' : room.auspiciousness >= 50 ? '#fbbf24' : '#f87171'}>
                      {room.auspiciousness}分
                    </tspan>
                  )}
                </text>
              )}
            </g>
          );
        })}

        {/* 门（主门金色高亮 + 开口标记） */}
        {floorPlan.doors.map((door, i) => (
          <g key={i}>
            <rect
              x={door.x} y={door.y}
              width={Math.max(door.width, 6)} height={Math.max(door.height, 6)}
              fill={door.isMain ? '#fbbf24' : '#94a3b8'}
              stroke={door.isMain ? '#f59e0b' : '#64748b'}
              strokeWidth={1}
            />
            {door.isMain && (
              <text
                x={door.x + door.width / 2}
                y={door.direction === 'south' ? door.y - fontSize * 0.5 : door.y + door.height + fontSize}
                textAnchor="middle"
                fill="#fbbf24"
                fontSize={fontSize * 0.8}
                fontWeight="bold"
              >
                大门
              </text>
            )}
          </g>
        ))}
      </svg>

      {/* 指北针 */}
      <div className="absolute top-1.5 right-2 flex flex-col items-center pointer-events-none select-none">
        <span className="text-[10px] text-red-400 font-bold leading-none">N</span>
        <span className="text-red-400 text-xs leading-none" style={{ transform: `rotate(${floorPlan.orientation}deg)` }}>↑</span>
      </div>

      {/* 户型名 */}
      <div className="absolute bottom-1 left-2 text-[11px] text-slate-400 pointer-events-none">
        {floorPlan.name} · {floorPlan.rooms.length}室
      </div>
    </div>
  );
}
