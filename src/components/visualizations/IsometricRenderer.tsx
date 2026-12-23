/**
 * Isometric 2.5D Renderer — 等轴测渲染引擎
 *
 * 将 2D 户型数据转换为带深度感的等轴测视图。
 * 渲染层级：Floor → Wall → Furniture → CFD Overlay → Markers
 */

import React, { useRef, useEffect, useState, useCallback } from 'react';
import type { FloorPlan, ExternalFeature } from '../../engine/fengshui/yang/floorplan_models';
import { EXTERNAL_FEATURE_LABELS } from '../../engine/fengshui/yang/floorplan_models';
import { FURNITURE_SPRITES, type FurnitureType } from './IsometricFurniture';
import { renderCFDOverlay, renderQiFlowOverlay, type CFDData } from './CFDOverlay';
import type { QiFlowResult } from '../../engine/fengshui/yang/qi_flow_physics';
import { FengshuiMarkers, type MarkerData } from './FengshuiMarkers';

// ═══════════════════════════════════════
// 等轴测投影数学
// ═══════════════════════════════════════

const ISO_ANGLE = Math.PI / 6; // 30°
const COS_A = Math.cos(ISO_ANGLE);
const SIN_A = Math.sin(ISO_ANGLE);

/** 将 2D 世界坐标 (x, y) + 高度 z 转换为等轴测屏幕坐标 */
export function toIso(x: number, y: number, z: number = 0): [number, number] {
  const sx = (x - y) * COS_A;
  const sy = (x + y) * SIN_A - z;
  return [sx, sy];
}

/** 反向：屏幕坐标 → 世界坐标（z=0平面） */
export function fromIso(sx: number, sy: number): [number, number] {
  const x = (sx / COS_A + sy / SIN_A) / 2;
  const y = (sy / SIN_A - sx / COS_A) / 2;
  return [x, y];
}

// ═══════════════════════════════════════
// 颜色 / 材质配置
// ═══════════════════════════════════════

const FLOOR_COLORS: Record<string, { top: string; pattern: string }> = {
  living: { top: '#2a1f14', pattern: '#3d2b1a' },     // 深木地板
  bedroom: { top: '#2a1f14', pattern: '#3d2b1a' },    // 深木地板
  kitchen: { top: '#1a2a2a', pattern: '#243838' },    // 深灰瓷砖
  bathroom: { top: '#1a2230', pattern: '#223040' },   // 蓝灰瓷砖
  study: { top: '#2a1f14', pattern: '#3d2b1a' },      // 深木地板
  balcony: { top: '#1a2a1a', pattern: '#2a3a2a' },    // 浅绿石板
  dining: { top: '#2a1f14', pattern: '#3d2b1a' },     // 深木地板
  storage: { top: '#222222', pattern: '#2a2a2a' },    // 灰水泥
  // 门店类型
  hall: { top: '#2a1f14', pattern: '#3d2b1a' },
  booth: { top: '#1f1428', pattern: '#2a1c36' },
  warehouse: { top: '#222222', pattern: '#2a2a2a' },
  cashier: { top: '#2a2014', pattern: '#3d2d1a' },
  rest: { top: '#1a2a2a', pattern: '#243838' },
};

const WALL_COLORS = {
  top: '#e8e0d8',
  left: '#c8bfb5',
  right: '#a89f95',
  stroke: '#6b6560',
};

const WALL_HEIGHT = 45; // 等轴测墙体基准高度（世界单位，像素制户型）

/**
 * 墙体高度（世界单位）自适应：米制小尺度户型取 ≈2.8m 实墙高，
 * 像素制大尺度户型保持 45，避免去掉 scale 钳制后墙高失衡
 */
function wallWorldHeight(dimensions: { width: number; height: number }): number {
  return Math.min(WALL_HEIGHT, Math.max(2.8, Math.min(dimensions.width, dimensions.height) * 0.12));
}

/** 生成绕户型中心的世界坐标旋转函数（orientation 弧度，0 为不旋转） */
function makeRotator(
  dimensions: { width: number; height: number },
  orientation: number,
): (x: number, y: number) => [number, number] {
  if (!orientation) return (x, y) => [x, y];
  const cx = dimensions.width / 2;
  const cy = dimensions.height / 2;
  const cosR = Math.cos(orientation);
  const sinR = Math.sin(orientation);
  return (x, y) => {
    const dx = x - cx, dy = y - cy;
    return [cx + dx * cosR - dy * sinR, cy + dx * sinR + dy * cosR];
  };
}

// ═══════════════════════════════════════
// 家具放置数据
// ═══════════════════════════════════════

export interface FurniturePlacement {
  type: FurnitureType;
  x: number;        // 世界坐标 (相对于房间左上角)
  y: number;
  rotation?: number; // 0/90/180/270
  label?: string;
}

export interface IsometricRendererProps {
  floorPlan: FloorPlan;
  furniture?: FurniturePlacement[];
  cfdData?: CFDData;
  /** 气场物理结果：提供时风场流线改用 QiFlowPath 流线动画 + 太极呼吸环 */
  qiFlowResult?: QiFlowResult;
  markers?: MarkerData[];
  /** 整体旋转角（弧度，绕户型中心）：使等轴测方向与实际坐向一致，默认 0 向后兼容 */
  orientation?: number;
  width?: number;
  height?: number;
  showGrid?: boolean;
  showCFD?: boolean;
  cfdMode?: 'wind' | 'light' | 'combined';
  /** B5102：`onRoomClick` 已移除 —— 全仓没有任何调用方传它（房间点击本就没接） */
  className?: string;
}

// ═══════════════════════════════════════
// 核心渲染器组件
// ═══════════════════════════════════════

export default function IsometricRenderer({
  floorPlan,
  furniture = [],
  cfdData,
  qiFlowResult,
  markers = [],
  orientation = 0,
  width = 900,
  height = 600,
  showGrid = false,
  showCFD = true,
  cfdMode = 'combined',
  className = '',
}: IsometricRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cfdCanvasRef = useRef<HTMLCanvasElement>(null);
  const [hoveredRoom, setHoveredRoom] = useState<string | null>(null);
  const animFrameRef = useRef<number>(0);

  // 计算缩放和偏移使整个户型居中（含 orientation 旋转后的包围盒）
  const getTransform = useCallback(() => {
    const { dimensions } = floorPlan;
    const rot = makeRotator(dimensions, orientation);
    const wallH = wallWorldHeight(dimensions);
    // 等轴测下的包围盒
    const corners = [
      toIso(...rot(0, 0)),
      toIso(...rot(dimensions.width, 0)),
      toIso(...rot(0, dimensions.height)),
      toIso(...rot(dimensions.width, dimensions.height)),
    ];
    const minX = Math.min(...corners.map(c => c[0]));
    const maxX = Math.max(...corners.map(c => c[0]));
    const minY = Math.min(...corners.map(c => c[1])) - wallH;
    const maxY = Math.max(...corners.map(c => c[1]));

    const isoW = maxX - minX;
    const isoH = maxY - minY;
    // 自动铺满画布（去掉 1.2 硬上限，米制小尺度户型不再缩成一小块）
    const scale = Math.min((width - 80) / isoW, (height - 80) / isoH);
    const offsetX = width / 2 - (minX + maxX) / 2 * scale;
    const offsetY = height / 2 - (minY + maxY) / 2 * scale + 20;

    return { scale, offsetX, offsetY };
  }, [floorPlan, width, height, orientation]);

  // 主渲染循环
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // TypeScript closure不会缩窄ctx类型，用常量保证非空
    const c = ctx as CanvasRenderingContext2D;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const { scale, offsetX, offsetY } = getTransform();
    const rot = makeRotator(floorPlan.dimensions, orientation);
    const wallScreenH = wallWorldHeight(floorPlan.dimensions) * scale;

    // 坐标转换辅助（先绕中心旋转再等轴测投影）
    const project = (x: number, y: number, z: number = 0): [number, number] => {
      const [rx, ry] = rot(x, y);
      const [ix, iy] = toIso(rx, ry, z);
      return [ix * scale + offsetX, iy * scale + offsetY];
    };

    function draw() {
      c.clearRect(0, 0, width, height);

      // 背景
      const bgGrad = c.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#0a0a1a');
      bgGrad.addColorStop(1, '#0d1117');
      c.fillStyle = bgGrad;
      c.fillRect(0, 0, width, height);

      // 网格(可选)
      if (showGrid) {
        drawGrid(c, project, floorPlan.dimensions, scale);
      }

      // 按画家算法排序房间（从后到前）
      const sortedRooms = [...floorPlan.rooms].sort((a, b) => {
        return (a.x + a.y) - (b.x + b.y);
      });

      // 绘制地板 + 墙体 + 家具
      for (const room of sortedRooms) {
        drawRoomFloor(c, project, room, scale);
        drawRoomWalls(c, project, room, wallScreenH, room.id === hoveredRoom);
      }

      // 绘制家具
      for (const f of furniture) {
        drawFurniture(c, project, f, scale);
      }

      // 绘制门
      if (floorPlan.doors) {
        for (const door of floorPlan.doors) {
          drawDoor(c, project, door, wallScreenH);
        }
      }

      // 绘制外六事标注（宅外环境要素：图标 + 名称 + 煞线）
      if (floorPlan.externalFeatures && floorPlan.externalFeatures.length > 0) {
        const [ctrX, ctrY] = project(floorPlan.dimensions.width / 2, floorPlan.dimensions.height / 2);
        for (const ef of floorPlan.externalFeatures) {
          drawExternalFeature(c, project, ef, width, height, ctrX, ctrY);
        }
      }
    }

    draw();

    // CFD/气流叠加层：有气场物理结果时用 QiFlowPath 流线动画（rAF 循环），否则静态 CFD
    // 阶段2 W4：可见性感知——document.hidden 时挂起循环，回到前台自动恢复
    let visHandler: (() => void) | null = null;
    if (showCFD && (cfdData || qiFlowResult) && cfdCanvasRef.current) {
      const cfdCtx = cfdCanvasRef.current.getContext('2d');
      if (cfdCtx) {
        cfdCanvasRef.current.width = width * dpr;
        cfdCanvasRef.current.height = height * dpr;
        cfdCtx.scale(dpr, dpr);
        let frame: ((t: number) => void) | null = null;
        if (qiFlowResult) {
          frame = (t: number) => {
            // 光场热力图仍作底层（wind 模式下仅画气流）
            if (cfdData && cfdMode !== 'wind') {
              renderCFDOverlay(cfdCtx, cfdData, floorPlan, project, scale, width, height, 'light');
            } else {
              cfdCtx.clearRect(0, 0, width, height);
            }
            renderQiFlowOverlay(cfdCtx, qiFlowResult, project, t);
          };
        } else if (cfdData) {
          // 无气场物理结果（如 Worker 超时降级）时，CFD 风场流线也走 rAF 动画：全部流线流动+风向粒子
          frame = (t: number) => {
            renderCFDOverlay(cfdCtx, cfdData, floorPlan, project, scale, width, height, cfdMode, t);
          };
        }
        if (frame) {
          const drawFrame = frame;
          const tick = (t: number) => {
            if (document.hidden) { animFrameRef.current = 0; return; } // 挂起：不再自续
            drawFrame(t);
            animFrameRef.current = requestAnimationFrame(tick);
          };
          animFrameRef.current = requestAnimationFrame(tick);
          visHandler = () => {
            if (!document.hidden && animFrameRef.current === 0) animFrameRef.current = requestAnimationFrame(tick);
          };
          document.addEventListener('visibilitychange', visHandler);
        }
      }
    }

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (visHandler) document.removeEventListener('visibilitychange', visHandler);
    };
  }, [floorPlan, furniture, cfdData, qiFlowResult, showCFD, cfdMode, hoveredRoom, width, height, showGrid, getTransform, orientation]);

  return (
    <div className={`relative ${className}`} style={{ width, height }}>
      {/* 主渲染 Canvas */}
      <canvas
        ref={canvasRef}
        style={{ width, height, position: 'absolute', top: 0, left: 0 }}
        className="rounded-xl"
      />
      {/* CFD 叠加层 Canvas */}
      {showCFD && (cfdData || qiFlowResult) && (
        <canvas
          ref={cfdCanvasRef}
          style={{ width, height, position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }}
          className="rounded-xl"
        />
      )}
      {/* 吉凶位标注 HTML 浮层 */}
      {markers.length > 0 && (
        <FengshuiMarkers
          markers={markers}
          floorPlan={floorPlan}
          width={width}
          height={height}
          getTransform={getTransform}
          orientation={orientation}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════
// 绘制函数
// ═══════════════════════════════════════

/** 外六事图标（与 FloorPlanEditor 保持一致） */
const EXTERNAL_FEATURE_ICONS: Record<ExternalFeature['kind'], string> = {
  road: '🛣️', water: '💧', tree: '🌳', pit: '🕳️', lowland: '⬇️',
  pole: '⚡', tower: '🗼', temple: '⛩️', bridge: '🌉',
};

/** 默认视为可能成煞的外六事种类（未经煞气引擎判定时画提示虚线） */
const ISO_SHA_PRONE_KINDS: ReadonlySet<ExternalFeature['kind']> = new Set(['road', 'pole', 'tower', 'bridge']);

/** 绘制单个外六事标注：投影中心点→clamp 画布内→煞线→圆底图标+名称 */
function drawExternalFeature(
  ctx: CanvasRenderingContext2D,
  project: (x: number, y: number, z?: number) => [number, number],
  ef: ExternalFeature,
  width: number,
  height: number,
  ctrX: number,
  ctrY: number
) {
  const [rawX, rawY] = project(ef.x + ef.width / 2, ef.y + ef.height / 2);
  // 外六事可位于宅外（越界坐标），clamp 到画布边缘保证可见
  const sx = Math.max(14, Math.min(width - 14, rawX));
  const sy = Math.max(14, Math.min(height - 14, rawY));

  // 煞线：已判定 shaType 画实红，易成煞种类画半透明提示虚线
  if (ef.shaType || ISO_SHA_PRONE_KINDS.has(ef.kind)) {
    ctx.save();
    ctx.strokeStyle = ef.shaType ? '#ef4444' : 'rgba(239,68,68,0.33)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ctrX, ctrY);
    ctx.stroke();
    ctx.restore();
  }

  // 圆底 + emoji 图标
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, 11, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fill();
  ctx.strokeStyle = ef.shaType ? '#ef4444' : 'rgba(148,163,184,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(EXTERNAL_FEATURE_ICONS[ef.kind] ?? '📍', sx, sy + 1);

  // 名称（煞类型优先展示）
  const label = ef.shaType ?? ef.label ?? EXTERNAL_FEATURE_LABELS[ef.kind] ?? ef.kind;
  ctx.font = '9px sans-serif';
  ctx.fillStyle = ef.shaType ? '#fca5a5' : '#cbd5e1';
  ctx.fillText(label, sx, sy + 20);
  ctx.restore();
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  project: (x: number, y: number, z?: number) => [number, number],
  dimensions: { width: number; height: number },
  scale: number
) {
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 0.5;
  const step = 50;
  for (let x = 0; x <= dimensions.width; x += step) {
    const [sx1, sy1] = project(x, 0);
    const [sx2, sy2] = project(x, dimensions.height);
    ctx.beginPath();
    ctx.moveTo(sx1, sy1);
    ctx.lineTo(sx2, sy2);
    ctx.stroke();
  }
  for (let y = 0; y <= dimensions.height; y += step) {
    const [sx1, sy1] = project(0, y);
    const [sx2, sy2] = project(dimensions.width, y);
    ctx.beginPath();
    ctx.moveTo(sx1, sy1);
    ctx.lineTo(sx2, sy2);
    ctx.stroke();
  }
}

function drawRoomFloor(
  ctx: CanvasRenderingContext2D,
  project: (x: number, y: number, z?: number) => [number, number],
  room: { x: number; y: number; width: number; height: number; type: string; name: string },
  scale: number
) {
  const { x, y, width: rw, height: rh, type } = room;
  const colors = FLOOR_COLORS[type] || FLOOR_COLORS.living;

  // 地板菱形
  const [p1x, p1y] = project(x, y);
  const [p2x, p2y] = project(x + rw, y);
  const [p3x, p3y] = project(x + rw, y + rh);
  const [p4x, p4y] = project(x, y + rh);

  ctx.beginPath();
  ctx.moveTo(p1x, p1y);
  ctx.lineTo(p2x, p2y);
  ctx.lineTo(p3x, p3y);
  ctx.lineTo(p4x, p4y);
  ctx.closePath();
  ctx.fillStyle = colors.top;
  ctx.fill();

  // 地板纹理线条
  ctx.strokeStyle = colors.pattern;
  ctx.lineWidth = 0.5;
  const tileSize = 40;
  for (let tx = 0; tx < rw; tx += tileSize) {
    const [lx1, ly1] = project(x + tx, y);
    const [lx2, ly2] = project(x + tx, y + rh);
    ctx.beginPath();
    ctx.moveTo(lx1, ly1);
    ctx.lineTo(lx2, ly2);
    ctx.stroke();
  }
  for (let ty = 0; ty < rh; ty += tileSize) {
    const [lx1, ly1] = project(x, y + ty);
    const [lx2, ly2] = project(x + rw, y + ty);
    ctx.beginPath();
    ctx.moveTo(lx1, ly1);
    ctx.lineTo(lx2, ly2);
    ctx.stroke();
  }

  // 房间名标注
  const [cx, cy] = project(x + rw / 2, y + rh / 2);
  ctx.font = `${Math.max(9, 11 * scale)}px "PingFang SC", sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.textAlign = 'center';
  ctx.fillText(room.name, cx, cy + 4);
}

function drawRoomWalls(
  ctx: CanvasRenderingContext2D,
  project: (x: number, y: number, z?: number) => [number, number],
  room: { x: number; y: number; width: number; height: number; id: string },
  wallScreenH: number,
  hovered: boolean
) {
  const { x, y, width: rw, height: rh } = room;
  const h = wallScreenH;
  const alpha = hovered ? 1 : 0.85;

  // 右侧墙（从前面看到的右墙 = 世界坐标 x+rw 方向）
  const [rb, rby] = project(x + rw, y);
  const [rc, rcy] = project(x + rw, y + rh);
  ctx.beginPath();
  ctx.moveTo(rb, rby);
  ctx.lineTo(rc, rcy);
  ctx.lineTo(rc, rcy - h);
  ctx.lineTo(rb, rby - h);
  ctx.closePath();
  ctx.fillStyle = `rgba(168, 159, 149, ${alpha * 0.7})`;
  ctx.fill();
  ctx.strokeStyle = WALL_COLORS.stroke;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 左侧墙（前面看到的左墙 = 世界坐标 y+rh 方向）
  const [la, lay] = project(x, y + rh);
  ctx.beginPath();
  ctx.moveTo(la, lay);
  ctx.lineTo(rc, rcy);
  ctx.lineTo(rc, rcy - h);
  ctx.lineTo(la, lay - h);
  ctx.closePath();
  ctx.fillStyle = `rgba(200, 191, 181, ${alpha * 0.7})`;
  ctx.fill();
  ctx.strokeStyle = WALL_COLORS.stroke;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 顶部边缘线（墙顶）
  const [ta, tay] = project(x, y);
  const [tb, tby] = project(x + rw, y);
  ctx.strokeStyle = `rgba(232, 224, 216, ${alpha * 0.5})`;
  ctx.lineWidth = 1.5;
  // 后墙顶线
  ctx.beginPath();
  ctx.moveTo(ta, tay - h);
  ctx.lineTo(tb, tby - h);
  ctx.stroke();
  // 右墙顶线
  ctx.beginPath();
  ctx.moveTo(tb, tby - h);
  ctx.lineTo(rc, rcy - h);
  ctx.stroke();
  // 左墙顶线
  ctx.beginPath();
  ctx.moveTo(ta, tay - h);
  ctx.lineTo(la, lay - h);
  ctx.stroke();
}

function drawDoor(
  ctx: CanvasRenderingContext2D,
  project: (x: number, y: number, z?: number) => [number, number],
  door: { x: number; y: number; width: number; height: number },
  wallScreenH: number
) {
  const { x, y, width: dw, height: dh } = door;
  const h = wallScreenH * 0.8; // 门高度稍低于墙
  const [p1x, p1y] = project(x, y);
  const [p2x, p2y] = project(x + dw, y + dh);

  // 门洞（深色矩形）
  ctx.fillStyle = 'rgba(20, 15, 10, 0.9)';
  const doorW = Math.abs(p2x - p1x) || 12;
  const doorH = h * 0.85;
  ctx.fillRect(p1x - doorW / 2, p1y - doorH, doorW, doorH);

  // 门框
  ctx.strokeStyle = '#8b7355';
  ctx.lineWidth = 2;
  ctx.strokeRect(p1x - doorW / 2, p1y - doorH, doorW, doorH);
}

function drawFurniture(
  ctx: CanvasRenderingContext2D,
  project: (x: number, y: number, z?: number) => [number, number],
  placement: FurniturePlacement,
  scale: number
) {
  const sprite = FURNITURE_SPRITES[placement.type];
  if (!sprite) return;

  const [sx, sy] = project(placement.x, placement.y, 0);
  const size = sprite.size * scale * 0.6;

  ctx.save();
  ctx.translate(sx, sy - size * 0.3); // 抬高一点模拟放在地面上

  if (placement.rotation) {
    ctx.rotate((placement.rotation * Math.PI) / 180);
  }

  // 使用 Path2D 绘制家具形状
  const path = new Path2D(sprite.path);
  const pathScale = size / sprite.viewBox;
  ctx.scale(pathScale, pathScale);
  ctx.translate(-sprite.viewBox / 2, -sprite.viewBox / 2);

  // 填充
  ctx.fillStyle = sprite.color;
  ctx.fill(path);
  // 描边
  ctx.strokeStyle = sprite.stroke;
  ctx.lineWidth = 2 / pathScale;
  ctx.stroke(path);

  ctx.restore();

  // 标签
  if (placement.label) {
    ctx.font = `${8 * scale}px sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.textAlign = 'center';
    ctx.fillText(placement.label, sx, sy + size * 0.4);
  }
}
