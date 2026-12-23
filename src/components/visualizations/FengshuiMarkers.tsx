/**
 * Fengshui Markers — 风水吉凶位标注浮层
 *
 * 在等轴测渲染器上方叠加 HTML 标注：
 * - 吉位（绿色发光圆点 + 名称）
 * - 凶位（红色发光圆点 + 名称）
 * - 财位（金色发光圆点 + 分数）
 * - 自定义标注点
 */

import React from 'react';
import type { FloorPlan } from '../../engine/fengshui/yang/floorplan_models';
import { toIso } from './IsometricRenderer';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export type MarkerType = 'auspicious' | 'inauspicious' | 'wealth' | 'health' | 'custom';

export interface MarkerData {
  id: string;
  type: MarkerType;
  worldX: number; // 世界坐标 X
  worldY: number; // 世界坐标 Y
  label: string;
  score?: number;   // 0-100 评分
  detail?: string;  // 详细说明
  subLabel?: string; // 八宅名称如"生气"、"天医"
}

interface MarkerStyleConfig {
  bgColor: string;
  borderColor: string;
  glowColor: string;
  textColor: string;
  icon: string;
}

const MARKER_STYLES: Record<MarkerType, MarkerStyleConfig> = {
  auspicious: {
    bgColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: 'rgba(16, 185, 129, 0.6)',
    glowColor: '0 0 12px rgba(16, 185, 129, 0.5)',
    textColor: '#10b981',
    icon: '✦',
  },
  inauspicious: {
    bgColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: 'rgba(239, 68, 68, 0.6)',
    glowColor: '0 0 12px rgba(239, 68, 68, 0.4)',
    textColor: '#ef4444',
    icon: '✕',
  },
  wealth: {
    bgColor: 'rgba(245, 158, 11, 0.15)',
    borderColor: 'rgba(245, 158, 11, 0.6)',
    glowColor: '0 0 14px rgba(245, 158, 11, 0.5)',
    textColor: '#f59e0b',
    icon: '◉',
  },
  health: {
    bgColor: 'rgba(59, 130, 246, 0.15)',
    borderColor: 'rgba(59, 130, 246, 0.6)',
    glowColor: '0 0 12px rgba(59, 130, 246, 0.4)',
    textColor: '#3b82f6',
    icon: '❋',
  },
  custom: {
    bgColor: 'rgba(168, 85, 247, 0.15)',
    borderColor: 'rgba(168, 85, 247, 0.6)',
    glowColor: '0 0 10px rgba(168, 85, 247, 0.4)',
    textColor: '#a855f7',
    icon: '◆',
  },
};

// ═══════════════════════════════════════
// 组件
// ═══════════════════════════════════════

interface FengshuiMarkersProps {
  markers: MarkerData[];
  floorPlan: FloorPlan;
  width: number;
  height: number;
  getTransform: () => { scale: number; offsetX: number; offsetY: number };
  /** 整体旋转角（弧度，绕户型中心），与 IsometricRenderer 的 orientation 同步 */
  orientation?: number;
}

export function FengshuiMarkers({ markers, floorPlan, width, height, getTransform, orientation = 0 }: FengshuiMarkersProps) {
  const { scale, offsetX, offsetY } = getTransform();

  const projectMarker = (wx: number, wy: number): { x: number; y: number } => {
    let rx = wx, ry = wy;
    if (orientation) {
      // 绕户型中心旋转，保持与主渲染 project 一致
      const cx = floorPlan.dimensions.width / 2;
      const cy = floorPlan.dimensions.height / 2;
      const cosR = Math.cos(orientation), sinR = Math.sin(orientation);
      const dx = wx - cx, dy = wy - cy;
      rx = cx + dx * cosR - dy * sinR;
      ry = cy + dx * sinR + dy * cosR;
    }
    const [ix, iy] = toIso(rx, ry, 0);
    return { x: ix * scale + offsetX, y: iy * scale + offsetY };
  };

  return (
    <div
      className="absolute inset-0 pointer-events-none"
      style={{ width, height }}
    >
      {markers.map((marker) => {
        const pos = projectMarker(marker.worldX, marker.worldY);
        const style = MARKER_STYLES[marker.type];

        // 跳过超出画布的标记
        if (pos.x < 0 || pos.x > width || pos.y < 0 || pos.y > height) return null;

        return (
          <div
            key={marker.id}
            className="absolute pointer-events-auto cursor-pointer group"
            style={{
              left: pos.x - 20,
              top: pos.y - 30,
              transform: 'translate(0, 0)',
            }}
          >
            {/* 发光圆点 */}
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 group-hover:scale-125"
              style={{
                background: style.bgColor,
                border: `2px solid ${style.borderColor}`,
                boxShadow: style.glowColor,
                color: style.textColor,
              }}
            >
              {marker.score !== undefined ? (
                <span className="text-[10px] font-bold">{marker.score}</span>
              ) : (
                <span className="text-sm">{style.icon}</span>
              )}
            </div>

            {/* 标签 */}
            <div
              className="absolute top-full left-1/2 -translate-x-1/2 mt-1 whitespace-nowrap text-center"
            >
              <span
                className="text-[11px] font-bold px-1.5 py-0.5 rounded-sm"
                style={{
                  color: style.textColor,
                  background: 'rgba(0,0,0,0.7)',
                }}
              >
                {marker.label}
              </span>
              {marker.subLabel && (
                <div
                  className="text-[11px] mt-0.5 px-1 rounded-sm"
                  style={{ color: style.textColor, opacity: 0.8, background: 'rgba(0,0,0,0.5)' }}
                >
                  {marker.subLabel}
                </div>
              )}
            </div>

            {/* Hover 详情 */}
            {marker.detail && (
              <div
                className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 mb-2 p-2 rounded-lg text-[10px] text-slate-200 max-w-[180px] z-50"
                style={{
                  background: 'rgba(10, 10, 26, 0.95)',
                  border: `1px solid ${style.borderColor}`,
                  boxShadow: `0 4px 20px rgba(0,0,0,0.5), ${style.glowColor}`,
                }}
              >
                <div className="font-bold mb-1" style={{ color: style.textColor }}>
                  {marker.label} {marker.score !== undefined && `(${marker.score}分)`}
                </div>
                <div className="text-slate-400 leading-relaxed">{marker.detail}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════
// 工具函数：生成标注数据
// ═══════════════════════════════════════

/** 根据吉凶方位计算标注位置（在户型中心的8个方向） */
export function generatePositionMarkers(
  floorPlan: FloorPlan,
  positions: {
    name: string;
    type: MarkerType;
    direction: string; // 方位名：北/南/东/西/东北/东南/西北/西南
    score?: number;
    detail?: string;
    subLabel?: string;
  }[]
): MarkerData[] {
  const { dimensions } = floorPlan;
  const cx = dimensions.width / 2;
  const cy = dimensions.height / 2;
  const radius = Math.min(dimensions.width, dimensions.height) * 0.35;

  const dirAngles: Record<string, number> = {
    '北': -90, '南': 90, '东': 0, '西': 180,
    '东北': -45, '东南': 45, '西北': -135, '西南': 135,
    '中': 0,
  };

  return positions.map((pos, i) => {
    const angle = (dirAngles[pos.direction] ?? 0) * Math.PI / 180;
    const isCenter = pos.direction === '中';
    const wx = isCenter ? cx : cx + Math.cos(angle) * radius;
    const wy = isCenter ? cy : cy + Math.sin(angle) * radius;

    return {
      id: `marker_${i}_${pos.direction}`,
      type: pos.type,
      worldX: wx,
      worldY: wy,
      label: pos.name,
      score: pos.score,
      detail: pos.detail,
      subLabel: pos.subLabel,
    };
  });
}
