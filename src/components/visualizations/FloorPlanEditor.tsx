/**
 * FloorPlan Editor — Konva 互动式户型编辑器 v2
 *
 * 功能：
 * - 网格吸附的墙体/房间/门窗/柱/家具绘制
 * - select 工具下拖拽移动 + Transformer 缩放（家具可旋转）
 * - 选中元素属性面板（名称/类型/坐标/尺寸/门向/家具高度）确认修改与删除
 * - 预设模板导入后可修改（仅当模板 id 变化时重置，杜绝父组件回传清空编辑）
 * - 完整导出 walls/windows/furniture（供气流引擎与3D场景消费）
 */

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { Stage, Layer, Rect, Line, Circle, Text, Group, Transformer } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import type Konva from 'konva';
import type { FloorPlan, FurnitureKind, ExternalFeature, ExternalFeatureKind } from '../../engine/fengshui/yang/floorplan_models';
import type { RoomLuckMapResult, PalaceDirection } from '../../engine/fengshui/yang/room_luck_map';
import { FURNITURE_KIND_LABELS, EXTERNAL_FEATURE_LABELS } from '../../engine/fengshui/yang/floorplan_models';
import { checkLubanDimension } from '../../engine/fengshui/yang/shop_layout_engine';
import type { MapAnnotation } from '../../engine/fengshui/annotation_schema';
import { emitTermClick } from './fs_event_bus';
import { EditorToolbar, type EditorTool } from './EditorToolbar';
// G54 图形样式：监听 GraphStylePanel 变更（字号/线宽/背景）应用到画布标注
import { loadGraphStyle, GRAPH_STYLE_CHANGE_EVENT, type GraphStyleConfig } from '../../engine/graph_style';

// ═══════════════════════════════════════
// G54 画布自适应常量（替代固定 stageWidth/stageHeight）
// ═══════════════════════════════════════

/** 画布宽上限（面板最宽时的防溢出 clamp） */
const STAGE_W_MAX = 1400;
/** 画布宽下限（窄容器下仍可编辑） */
const STAGE_W_MIN = 320;
/** 画布高 clamp 区间（按户型纵横比缩放） */
const STAGE_H_MIN = 280;
const STAGE_H_MAX = 620;

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

interface WallSegment {
  id: string;
  x1: number; y1: number;
  x2: number; y2: number;
  thickness: number;
  isLoadBearing?: boolean;
}

interface EditorRoom {
  id: string;
  name: string;
  type: string;
  x: number; y: number;
  width: number; height: number;
}

interface EditorDoor {
  id: string;
  x: number; y: number;
  width: number; height: number;
  direction: 'north' | 'south' | 'east' | 'west';
  isMain?: boolean;
}

interface EditorWindow {
  id: string;
  x: number; y: number;
  width: number; height: number;
}

interface EditorColumn {
  id: string;
  x: number; y: number;
  size: number;
  shape: 'circle' | 'square';
}

interface EditorFurniture {
  id: string;
  kind: FurnitureKind;
  x: number; y: number;
  width: number; height: number;
  rotation: number;
  realHeightCm: number;
  label?: string;
}

// ═══════════════════════════════════════
// 磁吸约束（共边/贴边/沿墙线，纯函数可单测）
// ═══════════════════════════════════════

interface SnapRectLike {
  x: number; y: number; width: number; height: number;
}

interface SnapWallLike {
  x1: number; y1: number; x2: number; y2: number;
}

export interface SnapResult {
  x: number;
  y: number;
  /** 是否发生了吸附 */
  snapped: boolean;
}

export interface SnapToConstraintsOptions {
  /** 其他房间（不含自身） */
  rooms: SnapRectLike[];
  /** 墙线集合（门/窗沿墙吸附用） */
  walls: SnapWallLike[];
  canvasWidth: number;
  canvasHeight: number;
  /** 房间共边/贴画布吸附阈值 px（默认 20） */
  edgeThreshold?: number;
  /** 门/窗距墙线吸附阈值 px（默认 15） */
  wallThreshold?: number;
}

/**
 * 拖拽/缩放结束态磁吸约束（纯逻辑、无 DOM 依赖，可单测）
 *
 * - room：任一边与其他房间边距离 < edgeThreshold 时吸附共墙；
 *         与画布边距离 < edgeThreshold 时贴边吸附（候选取调整量最小者）。
 * - door/window：距墙线 < wallThreshold 时吸附到最近墙线
 *         （水平墙锁 y、垂直墙锁 x）；只调整位置，不改宽高。
 */
export function snapToConstraints(
  target: SnapRectLike,
  kind: 'room' | 'door' | 'window',
  options: SnapToConstraintsOptions
): SnapResult {
  const edgeThreshold = options.edgeThreshold ?? 20;
  const wallThreshold = options.wallThreshold ?? 15;
  if (kind === 'room') {
    return snapRoomEdges(target, options.rooms, options.canvasWidth, options.canvasHeight, edgeThreshold);
  }
  return snapToWallLine(target, options.walls, wallThreshold);
}

/** 房间共边/贴画布吸附：左右、上下两两配对，候选取调整量最小者 */
function snapRoomEdges(
  target: SnapRectLike,
  rooms: SnapRectLike[],
  canvasWidth: number,
  canvasHeight: number,
  threshold: number
): SnapResult {
  const candX: number[] = [];
  const candY: number[] = [];
  if (Math.abs(target.x) < threshold) candX.push(-target.x);
  if (Math.abs(target.x + target.width - canvasWidth) < threshold) candX.push(canvasWidth - target.width - target.x);
  if (Math.abs(target.y) < threshold) candY.push(-target.y);
  if (Math.abs(target.y + target.height - canvasHeight) < threshold) candY.push(canvasHeight - target.height - target.y);
  for (const o of rooms) {
    if (o === target) continue;
    if (Math.abs(target.x - (o.x + o.width)) < threshold) candX.push(o.x + o.width - target.x);
    if (Math.abs(target.x + target.width - o.x) < threshold) candX.push(o.x - target.x - target.width);
    if (Math.abs(target.y - (o.y + o.height)) < threshold) candY.push(o.y + o.height - target.y);
    if (Math.abs(target.y + target.height - o.y) < threshold) candY.push(o.y - target.y - target.height);
  }
  const pick = (cands: number[]) => (cands.length ? cands.reduce((a, b) => (Math.abs(a) <= Math.abs(b) ? a : b)) : 0);
  const dx = pick(candX);
  const dy = pick(candY);
  return { x: target.x + dx, y: target.y + dy, snapped: dx !== 0 || dy !== 0 };
}

/** 门/窗沿墙线吸附：水平墙锁 y、垂直墙锁 x，多墙线取最近者 */
function snapToWallLine(
  target: SnapRectLike,
  walls: SnapWallLike[],
  threshold: number
): SnapResult {
  let dx = 0;
  let dy = 0;
  let hasV = false;
  let hasH = false;
  for (const w of walls) {
    if (w.y1 === w.y2) {
      const dc = w.y1 - target.y;
      if (Math.abs(dc) < threshold && (!hasH || Math.abs(dc) < Math.abs(dy))) {
        dy = dc;
        hasH = true;
      }
    } else if (w.x1 === w.x2) {
      const dc = w.x1 - target.x;
      if (Math.abs(dc) < threshold && (!hasV || Math.abs(dc) < Math.abs(dx))) {
        dx = dc;
        hasV = true;
      }
    }
  }
  return { x: target.x + dx, y: target.y + dy, snapped: hasH || hasV };
}

export interface FloorPlanEditorProps {
  initialFloorPlan?: FloorPlan;
  onFloorPlanChange: (plan: FloorPlan) => void;
  stageWidth?: number;
  /** B5102：`stageHeight` 已移除 —— G54 自适应后高度由宽度推；调用方仍传它只会让人以为能改高 */
  /** 门店模式：提供额外的房间类型（大厅、包厢等）与门店家具 */
  storeMode?: boolean;
  /** 层数 */
  floors?: number;
  className?: string;
  /** 吉凶方位标注（如门店吉位计算结果，只读叠加在画布上） */
  positionMarks?: Array<{ worldX: number; worldY: number; auspicious: boolean; label: string }>;
  /** V1.6 房间级吉凶映射（E2.5 输出，房间按分数着色 + 九宫飞星半透明叠加，可开关） */
  roomLuck?: RoomLuckMapResult;
  /** E2.3 六事三要标注（annotateLiushi 输出，户型局部像素坐标 [y,x]，只读叠加，点击弹术语卡） */
  liushiAnnotations?: MapAnnotation[];
}

// ═══════════════════════════════════════
// 常量
// ═══════════════════════════════════════

const GRID_SIZE = 20; // 网格像素大小

const ROOM_TYPE_COLORS: Record<string, string> = {
  living: '#2563eb44', bedroom: '#7c3aed44', kitchen: '#ea580c44',
  bathroom: '#0891b244', study: '#16a34a44', balcony: '#fbbf2444',
  dining: '#db277744', storage: '#6b728044',
  // 门店类型
  hall: '#2563eb44', booth: '#7c3aed44', warehouse: '#6b728044',
  cashier: '#f59e0b44', rest: '#16a34a44',
};

const ROOM_TYPE_BORDERS: Record<string, string> = {
  living: '#3b82f6', bedroom: '#8b5cf6', kitchen: '#f97316',
  bathroom: '#06b6d4', study: '#22c55e', balcony: '#eab308',
  dining: '#ec4899', storage: '#9ca3af',
  hall: '#3b82f6', booth: '#8b5cf6', warehouse: '#9ca3af',
  cashier: '#f59e0b', rest: '#22c55e',
};

const ROOM_TYPE_NAMES: Record<string, string> = {
  living: '客厅', bedroom: '卧室', kitchen: '厨房', bathroom: '卫生间',
  study: '书房', balcony: '阳台', dining: '餐厅', storage: '储物间',
  hall: '大厅', booth: '包厢', cashier: '收银区', warehouse: '仓库', rest: '休息区',
};

/** 家具默认参数（像素宽高 + 实物净高cm） */
const FURNITURE_DEFAULTS: Record<FurnitureKind, { w: number; h: number; cm: number; color: string }> = {
  counter: { w: 160, h: 50, cm: 110, color: '#d97706' },
  cashier_desk: { w: 100, h: 60, cm: 105, color: '#f59e0b' },
  god_of_wealth: { w: 50, h: 50, cm: 150, color: '#dc2626' },
  mirror: { w: 80, h: 12, cm: 180, color: '#67e8f9' },
  shelf: { w: 140, h: 40, cm: 190, color: '#a78bfa' },
  aquarium: { w: 90, h: 45, cm: 130, color: '#38bdf8' },
  bed: { w: 180, h: 200, cm: 50, color: '#818cf8' },
  sofa: { w: 200, h: 80, cm: 85, color: '#34d399' },
  stove: { w: 90, h: 55, cm: 85, color: '#fb923c' },
  desk: { w: 130, h: 60, cm: 75, color: '#c084fc' },
  wardrobe: { w: 120, h: 50, cm: 220, color: '#94a3b8' },
};

/** 家具图标 */
const FURNITURE_ICONS: Record<FurnitureKind, string> = {
  counter: '🪑', cashier_desk: '💰', god_of_wealth: '🧧', mirror: '🪞',
  shelf: '🗄️', aquarium: '🐠', bed: '🛏️', sofa: '🛋️', stove: '🔥',
  desk: '🖥️', wardrobe: '🚪',
};

/** 外六事图标（只读标注层） */
const EXTERNAL_FEATURE_ICONS: Record<ExternalFeatureKind, string> = {
  road: '🛣️', water: '💧', tree: '🌳', pit: '🕳️', lowland: '⬇️',
  pole: '⚡', tower: '🗼', temple: '⛩️', bridge: '🌉',
};

/** 默认视为可能成煞的外六事种类（未经煞气引擎判定时画提示虚线） */
const SHA_PRONE_KINDS: ReadonlySet<ExternalFeatureKind> = new Set(['road', 'pole', 'tower', 'bridge']);

type SelectedKind = 'room' | 'wall' | 'door' | 'window' | 'column' | 'furniture' | null;

// ═══════════════════════════════════════
// V1.6 房间吉凶着色
// ═══════════════════════════════════════

/** 吉凶分 → 着色（红→橙→黄→浅绿→绿） */
function luckColor(score: number): string {
  if (score >= 70) return '#22c55e';
  if (score >= 55) return '#a3e635';
  if (score >= 45) return '#eab308';
  if (score >= 30) return '#f97316';
  return '#ef4444';
}

/** 九宫叠加 3×3 布局（北在上，canvas y 向下） */
const LUCK_GRID: PalaceDirection[][] = [
  ['西北', '北', '东北'],
  ['西', '中', '东'],
  ['西南', '南', '东南'],
];

// ═══════════════════════════════════════
// 组件
// ═══════════════════════════════════════

export default function FloorPlanEditor({
  initialFloorPlan,
  onFloorPlanChange,
  stageWidth = 800,
  storeMode = false,
  floors = 1,
  className = '',
  positionMarks,
  roomLuck,
  liushiAnnotations,
}: FloorPlanEditorProps) {
  // G54 画布尺寸：初始用 props 兜底，随后跟随容器宽度自适应（菜单收起/面板变宽时自动 expand）
  const [stageW, setStageW] = useState(stageWidth);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  // G54 图形样式（GraphStylePanel 调整后重读生效）
  const [styleCfg, setStyleCfg] = useState<GraphStyleConfig>(() => loadGraphStyle());

  // 容器宽度自适应：ResizeObserver 监听画布包裹容器（宽跟随、高按户型纵横比 clamp）
  useEffect(() => {
    const el = stageBoxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => setStageW(Math.max(STAGE_W_MIN, Math.min(STAGE_W_MAX, Math.floor(el.clientWidth))));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 样式变更事件监听（与 BaziRelationGraph 同模式）
  useEffect(() => {
    const reload = () => setStyleCfg(loadGraphStyle());
    window.addEventListener(GRAPH_STYLE_CHANGE_EVENT, reload);
    return () => window.removeEventListener(GRAPH_STYLE_CHANGE_EVENT, reload);
  }, []);

  // 编辑状态
  const [tool, setTool] = useState<EditorTool>('select');
  const [rooms, setRooms] = useState<EditorRoom[]>([]);
  const [walls, setWalls] = useState<WallSegment[]>([]);
  const [doors, setDoors] = useState<EditorDoor[]>([]);
  const [windows, setWindows] = useState<EditorWindow[]>([]);
  const [columns, setColumns] = useState<EditorColumn[]>([]);
  const [furniture, setFurniture] = useState<EditorFurniture[]>([]);
  // 外六事（只读标注：预设导入后展示，导出时原样保留）
  const [externalFeatures, setExternalFeatures] = useState<ExternalFeature[]>([]);
  // 楼层/院落元信息（不可编辑，随导入保留并回写）
  const planMetaRef = useRef<Pick<FloorPlan, 'floorLevel' | 'totalFloors' | 'buildingEntryDirection' | 'courtyard'>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [currentFloor, setCurrentFloor] = useState(1);
  const [dimensions, setDimensions] = useState({ width: 1000, height: 800 });
  const [roomType, setRoomType] = useState('living');
  const [furnitureKind, setFurnitureKind] = useState<FurnitureKind>(storeMode ? 'counter' : 'bed');

  // 绘制临时状态
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<{ x: number; y: number } | null>(null);
  const isDrawing = useRef(false);
  const idCounter = useRef(1);

  // 初始化控制：仅当模板 id 变化时重置（杜绝父组件回传 floorPlan 导致编辑内容被清）
  const lastImportedIdRef = useRef<string | null>(null);
  const planIdRef = useRef<string>('custom_floor');
  const planNameRef = useRef<string>('自定义户型');
  const isInitializedRef = useRef(false);
  // 抑制导入后首次同步（避免导入立即触发 onFloorPlanChange 回环）
  const suppressSyncRef = useRef(false);

  // Transformer
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);

  useEffect(() => {
    if (!initialFloorPlan) return;
    if (lastImportedIdRef.current === initialFloorPlan.id) return; // 同一模板回传，不重置
    lastImportedIdRef.current = initialFloorPlan.id;
    planIdRef.current = initialFloorPlan.id;
    planNameRef.current = initialFloorPlan.name;
    suppressSyncRef.current = true;

    setRooms(initialFloorPlan.rooms.map(r => ({
      id: r.id, name: r.name, type: r.type,
      x: r.x, y: r.y, width: r.width, height: r.height,
    })));
    setDimensions(initialFloorPlan.dimensions);
    setDoors((initialFloorPlan.doors || []).map((d, i) => ({
      id: `door_${i}`,
      x: d.x, y: d.y,
      width: d.width, height: d.height,
      direction: d.direction || 'south',
      isMain: d.isMain,
    })));
    setWalls((initialFloorPlan.walls || []).map(w => ({ ...w })));
    setWindows((initialFloorPlan.windows || []).map(w => ({ ...w })));
    setFurniture((initialFloorPlan.furniture || []).map(f => ({
      id: f.id, kind: f.kind, x: f.x, y: f.y, width: f.width, height: f.height,
      rotation: f.rotation ?? 0,
      realHeightCm: f.realHeightCm ?? FURNITURE_DEFAULTS[f.kind]?.cm ?? 100,
      label: f.label,
    })));
    setExternalFeatures((initialFloorPlan.externalFeatures || []).map(ef => ({ ...ef })));
    planMetaRef.current = {
      floorLevel: initialFloorPlan.floorLevel,
      totalFloors: initialFloorPlan.totalFloors,
      buildingEntryDirection: initialFloorPlan.buildingEntryDirection,
      courtyard: initialFloorPlan.courtyard,
    };
    setSelectedId(null);
  }, [initialFloorPlan]);

  // 网格吸附
  const snap = (v: number) => Math.round(v / GRID_SIZE) * GRID_SIZE;
  // 反向换算保留 2 位小数，防浮点误差在多次拖拽后累积漂移
  const fix2 = (v: number) => Number(v.toFixed(2));

  // 缩放计算（G54：stageW 跟随容器自适应，stageH 按户型纵横比 clamp）
  const stageH = Math.max(STAGE_H_MIN, Math.min(STAGE_H_MAX, Math.round(stageW * dimensions.height / Math.max(dimensions.width, 1))));
  const scaleX = stageW / dimensions.width;
  const scaleY = stageH / dimensions.height;
  const viewScale = Math.min(scaleX, scaleY, 1) * 0.9;
  const offsetX = (stageW - dimensions.width * viewScale) / 2;
  const offsetY = (stageH - dimensions.height * viewScale) / 2;

  // 世界坐标转换
  const toWorld = (stageX: number, stageY: number) => ({
    x: snap((stageX - offsetX) / viewScale),
    y: snap((stageY - offsetY) / viewScale),
  });

  const genId = (prefix: string) => `${prefix}_${Date.now()}_${idCounter.current++}`;

  // 选中元素种类判定
  const selectedKind: SelectedKind = selectedId
    ? rooms.some(r => r.id === selectedId) ? 'room'
    : walls.some(w => w.id === selectedId) ? 'wall'
    : doors.some(d => d.id === selectedId) ? 'door'
    : windows.some(w => w.id === selectedId) ? 'window'
    : columns.some(c => c.id === selectedId) ? 'column'
    : furniture.some(f => f.id === selectedId) ? 'furniture'
    : null
    : null;

  // Transformer 绑定选中节点
  useEffect(() => {
    const tr = transformerRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    if (selectedId && (selectedKind === 'room' || selectedKind === 'furniture' || selectedKind === 'door' || selectedKind === 'window')) {
      const node = stage.findOne(`#node_${selectedId}`);
      if (node) {
        tr.nodes([node]);
        tr.getLayer()?.batchDraw();
        return;
      }
    }
    tr.nodes([]);
    tr.getLayer()?.batchDraw();
  }, [selectedId, selectedKind, rooms, doors, windows, furniture]);

  // ─── 鼠标事件 ───
  const handleMouseDown = useCallback((e: KonvaEventObject<MouseEvent>) => {
    const stage = e.target.getStage();
    if (!stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    const world = toWorld(pos.x, pos.y);

    if (tool === 'room' || tool === 'wall') {
      isDrawing.current = true;
      setDrawStart(world);
      setDrawCurrent(world);
    } else if (tool === 'door') {
      const id = genId('door');
      setDoors(prev => [...prev, { id, x: world.x, y: world.y, width: 60, height: 15, direction: 'south' }]);
      setSelectedId(id);
    } else if (tool === 'window') {
      const id = genId('win');
      setWindows(prev => [...prev, { id, x: world.x, y: world.y, width: 80, height: 10 }]);
      setSelectedId(id);
    } else if (tool === 'column') {
      const id = genId('col');
      setColumns(prev => [...prev, { id, x: world.x, y: world.y, size: 30, shape: 'square' }]);
      setSelectedId(id);
    } else if (tool === 'furniture') {
      const def = FURNITURE_DEFAULTS[furnitureKind];
      const id = genId('fur');
      setFurniture(prev => [...prev, {
        id, kind: furnitureKind, x: world.x, y: world.y,
        width: def.w, height: def.h, rotation: 0, realHeightCm: def.cm,
      }]);
      setSelectedId(id);
    } else if (tool === 'select') {
      // 点空白处取消选中（点在元素上时元素的 onClick 会覆盖设置）
      if (e.target === stage || e.target.name() === 'bg') {
        setSelectedId(null);
      }
    }
  }, [tool, furnitureKind, dimensions, viewScale, offsetX, offsetY]);

  const handleMouseMove = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isDrawing.current) return;
    const stage = e.target.getStage();
    if (!stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    setDrawCurrent(toWorld(pos.x, pos.y));
  }, [viewScale, offsetX, offsetY]);

  const handleMouseUp = useCallback(() => {
    if (!isDrawing.current || !drawStart || !drawCurrent) return;
    isDrawing.current = false;

    const x = Math.min(drawStart.x, drawCurrent.x);
    const y = Math.min(drawStart.y, drawCurrent.y);
    const w = Math.abs(drawCurrent.x - drawStart.x);
    const h = Math.abs(drawCurrent.y - drawStart.y);

    if (tool === 'wall') {
      // 墙线只需长度足够
      if (Math.hypot(drawCurrent.x - drawStart.x, drawCurrent.y - drawStart.y) >= 20) {
        const id = genId('wall');
        setWalls(prev => [...prev, {
          id, x1: drawStart.x, y1: drawStart.y, x2: drawCurrent.x, y2: drawCurrent.y, thickness: 12,
        }]);
        setSelectedId(id);
      }
    } else if (tool === 'room' && w >= 20 && h >= 20) {
      const id = genId('room');
      const name = ROOM_TYPE_NAMES[roomType] || '房间';
      setRooms(prev => [...prev, { id, name, type: roomType, x, y, width: w, height: h }]);
      setSelectedId(id);
    }

    setDrawStart(null);
    setDrawCurrent(null);
  }, [tool, drawStart, drawCurrent, roomType]);

  // ─── 拖拽/变换回写 ───
  const handleDragEnd = useCallback((id: string, kind: SelectedKind, e: KonvaEventObject<DragEvent>) => {
    const node = e.target;
    let nx = snap((node.x() - offsetX) / viewScale);
    let ny = snap((node.y() - offsetY) / viewScale);
    // 磁吸约束：房间共边/贴边，门/窗沿墙线吸附
    if (kind === 'room' || kind === 'door' || kind === 'window') {
      const cur = kind === 'room' ? rooms.find(r => r.id === id)
        : kind === 'door' ? doors.find(d => d.id === id)
        : windows.find(w => w.id === id);
      if (cur) {
        const res = snapToConstraints({ ...cur, x: nx, y: ny }, kind, {
          rooms: rooms.filter(r => r.id !== id),
          walls,
          canvasWidth: dimensions.width,
          canvasHeight: dimensions.height,
        });
        nx = res.x;
        ny = res.y;
      }
    }
    if (kind === 'room') setRooms(prev => prev.map(r => r.id === id ? { ...r, x: nx, y: ny } : r));
    else if (kind === 'door') setDoors(prev => prev.map(d => d.id === id ? { ...d, x: nx, y: ny } : d));
    else if (kind === 'window') setWindows(prev => prev.map(w => w.id === id ? { ...w, x: nx, y: ny } : w));
    else if (kind === 'column') setColumns(prev => prev.map(c => c.id === id ? { ...c, x: nx, y: ny } : c));
    else if (kind === 'furniture') setFurniture(prev => prev.map(f => f.id === id ? { ...f, x: nx, y: ny } : f));
    // 强制节点位置对齐吸附后的世界坐标
    node.position({ x: fix2(offsetX + nx * viewScale), y: fix2(offsetY + ny * viewScale) });
  }, [offsetX, offsetY, viewScale, rooms, doors, windows, walls, dimensions]);

  const handleTransformEnd = useCallback((id: string, kind: SelectedKind, e: KonvaEventObject<Event>) => {
    const node = e.target;
    const sx = node.scaleX();
    const sy = node.scaleY();
    node.scaleX(1);
    node.scaleY(1);
    let nx = snap((node.x() - offsetX) / viewScale);
    let ny = snap((node.y() - offsetY) / viewScale);
    // 缩放后宽高（磁吸与回写共用）
    const calcWH = (w: number, h: number) => ({
      width: Math.max(GRID_SIZE, snap(w * sx)),
      height: Math.max(4, snap(h * sy) || Math.round(h * sy)),
    });
    // 磁吸约束：缩放后同样共边/贴边/沿墙线吸附
    if (kind === 'room' || kind === 'door' || kind === 'window') {
      const cur = kind === 'room' ? rooms.find(r => r.id === id)
        : kind === 'door' ? doors.find(d => d.id === id)
        : windows.find(w => w.id === id);
      if (cur) {
        const wh = calcWH(cur.width, cur.height);
        const res = snapToConstraints({ ...cur, x: nx, y: ny, width: wh.width, height: wh.height }, kind, {
          rooms: rooms.filter(r => r.id !== id),
          walls,
          canvasWidth: dimensions.width,
          canvasHeight: dimensions.height,
        });
        nx = res.x;
        ny = res.y;
      }
    }
    if (kind === 'room') {
      setRooms(prev => prev.map(r => r.id === id ? { ...r, x: nx, y: ny, ...calcWH(r.width, r.height) } : r));
    } else if (kind === 'door') {
      setDoors(prev => prev.map(d => d.id === id ? { ...d, x: nx, y: ny, ...calcWH(d.width, d.height) } : d));
    } else if (kind === 'window') {
      setWindows(prev => prev.map(w => w.id === id ? { ...w, x: nx, y: ny, ...calcWH(w.width, w.height) } : w));
    } else if (kind === 'furniture') {
      const rot = Math.round(node.rotation());
      setFurniture(prev => prev.map(f => f.id === id ? { ...f, x: nx, y: ny, rotation: rot, ...calcWH(f.width, f.height) } : f));
    }
  }, [offsetX, offsetY, viewScale, rooms, doors, windows, walls, dimensions]);

  // 墙端点拖拽
  const handleWallEndpointDrag = useCallback((id: string, which: 'start' | 'end', e: KonvaEventObject<DragEvent>) => {
    const node = e.target;
    const nx = snap((node.x() - offsetX) / viewScale);
    const ny = snap((node.y() - offsetY) / viewScale);
    setWalls(prev => prev.map(w => w.id === id
      ? (which === 'start' ? { ...w, x1: nx, y1: ny } : { ...w, x2: nx, y2: ny })
      : w));
    node.position({ x: fix2(offsetX + nx * viewScale), y: fix2(offsetY + ny * viewScale) });
  }, [offsetX, offsetY, viewScale]);

  // ─── 导出为 FloorPlan ───
  const exportFloorPlan = useCallback((): FloorPlan => {
    return {
      id: planIdRef.current,
      name: planNameRef.current,
      dimensions,
      orientation: 0,
      rooms: rooms.map(r => ({
        id: r.id, name: r.name, type: r.type as any,
        x: r.x, y: r.y, width: r.width, height: r.height,
      })),
      doors: doors.map(d => ({
        x: d.x, y: d.y, width: d.width, height: d.height,
        direction: d.direction, isMain: d.isMain,
      })),
      walls: walls.map(w => ({ ...w })),
      windows: windows.map(w => ({ ...w })),
      furniture: furniture.map(f => ({
        id: f.id, kind: f.kind, x: f.x, y: f.y, width: f.width, height: f.height,
        rotation: f.rotation, realHeightCm: f.realHeightCm, label: f.label,
      })),
      ...(externalFeatures.length > 0 ? { externalFeatures: externalFeatures.map(ef => ({ ...ef })) } : {}),
      ...planMetaRef.current,
    };
  }, [rooms, doors, walls, windows, furniture, externalFeatures, dimensions]);

  // T6：同步合并——连续状态变化合并到下一帧执行一次 onFloorPlanChange（拖动/连续编辑防抖）
  const syncRafRef = useRef<number | null>(null);

  // 编辑内容变化时自动同步（含删空；跳过导入触发的首次以及未初始化阶段）
  useEffect(() => {
    if (suppressSyncRef.current) {
      suppressSyncRef.current = false;
      isInitializedRef.current = true;
      return;
    }
    if (!isInitializedRef.current) {
      // 无模板、用户从零绘制的首个元素也应同步
      if (rooms.length === 0 && walls.length === 0 && doors.length === 0
        && windows.length === 0 && furniture.length === 0) return;
      isInitializedRef.current = true;
    }
    // 合并依赖：cleanup 的 cancel + 本 effect 重排（React 保证重跑前先执行上次 cleanup）；
    // 守卫为防御性冗余（若被移除 cleanup，此处会放行陈旧闭包，切勿只删一边）
    if (syncRafRef.current != null) return;
    syncRafRef.current = requestAnimationFrame(() => {
      syncRafRef.current = null;
      onFloorPlanChange(exportFloorPlan());
    });
    return () => {
      if (syncRafRef.current != null) {
        cancelAnimationFrame(syncRafRef.current);
        syncRafRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms, doors, walls, windows, furniture, dimensions]);

  // ─── 删除选中 ───
  const deleteSelected = () => {
    if (!selectedId) return;
    setRooms(prev => prev.filter(r => r.id !== selectedId));
    setWalls(prev => prev.filter(w => w.id !== selectedId));
    setDoors(prev => prev.filter(d => d.id !== selectedId));
    setWindows(prev => prev.filter(w => w.id !== selectedId));
    setColumns(prev => prev.filter(c => c.id !== selectedId));
    setFurniture(prev => prev.filter(f => f.id !== selectedId));
    setSelectedId(null);
  };

  // ─── 属性面板数据 ───
  const selectedRoom = selectedKind === 'room' ? rooms.find(r => r.id === selectedId) : undefined;
  const selectedWall = selectedKind === 'wall' ? walls.find(w => w.id === selectedId) : undefined;
  const selectedDoor = selectedKind === 'door' ? doors.find(d => d.id === selectedId) : undefined;
  const selectedWindow = selectedKind === 'window' ? windows.find(w => w.id === selectedId) : undefined;
  const selectedColumn = selectedKind === 'column' ? columns.find(c => c.id === selectedId) : undefined;
  const selectedFurniture = selectedKind === 'furniture' ? furniture.find(f => f.id === selectedId) : undefined;

  const draggable = tool === 'select';

  // ─── V1.6 房间吉凶着色（可开关） ───
  const [showLuckOverlay, setShowLuckOverlay] = useState(true);
  const roomLuckById = useMemo(() => {
    const m = new Map<string, { score: number; advice: string }>();
    for (const r of roomLuck?.rooms || []) m.set(r.roomId, { score: r.score, advice: r.advice });
    return m;
  }, [roomLuck]);
  const luckByDirection = useMemo(() => {
    const m = new Map<PalaceDirection, RoomLuckMapResult['directionLuck'][number]>();
    for (const d of roomLuck?.directionLuck || []) m.set(d.direction, d);
    return m;
  }, [roomLuck]);
  const luckActive = !!roomLuck && showLuckOverlay;

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {/* 工具栏 */}
      <EditorToolbar
        tool={tool}
        onToolChange={setTool}
        roomType={roomType}
        onRoomTypeChange={setRoomType}
        furnitureKind={furnitureKind}
        onFurnitureKindChange={setFurnitureKind}
        storeMode={storeMode}
        dimensions={dimensions}
        onDimensionsChange={setDimensions}
        floors={floors}
        currentFloor={currentFloor}
        onFloorChange={setCurrentFloor}
        onDelete={deleteSelected}
        hasSelection={!!selectedId}
        onExport={() => onFloorPlanChange(exportFloorPlan())}
      />

      <div className="flex gap-2">
        {/* 绘图画布（G54：ref 挂容器宽度自适应，背景跟随 GraphStylePanel） */}
        <div
          ref={stageBoxRef}
          data-report-capture="yang_floorplan:户型图与识别结果"
          className="border border-theme rounded-lg overflow-hidden bg-theme-card relative flex-1"
          style={{ background: styleCfg.background }}
        >
          <Stage
            ref={stageRef}
            width={stageW}
            height={stageH}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
          >
            <Layer>
              {/* 网格 */}
              {Array.from({ length: Math.ceil(dimensions.width / GRID_SIZE) + 1 }, (_, i) => (
                <Line
                  key={`gv_${i}`}
                  points={[offsetX + i * GRID_SIZE * viewScale, offsetY, offsetX + i * GRID_SIZE * viewScale, offsetY + dimensions.height * viewScale]}
                  stroke="rgba(255,255,255,0.04)"
                  strokeWidth={0.5}
                  listening={false}
                />
              ))}
              {Array.from({ length: Math.ceil(dimensions.height / GRID_SIZE) + 1 }, (_, i) => (
                <Line
                  key={`gh_${i}`}
                  points={[offsetX, offsetY + i * GRID_SIZE * viewScale, offsetX + dimensions.width * viewScale, offsetY + i * GRID_SIZE * viewScale]}
                  stroke="rgba(255,255,255,0.04)"
                  strokeWidth={0.5}
                  listening={false}
                />
              ))}

              {/* 外墙轮廓（背景命名，点击取消选择） */}
              <Rect
                name="bg"
                x={offsetX}
                y={offsetY}
                width={dimensions.width * viewScale}
                height={dimensions.height * viewScale}
                stroke={styleCfg.lineColorEnabled ? styleCfg.lineColor : '#4a5568'}
                strokeWidth={3 * styleCfg.lineWidth}
                fill="transparent"
              />

              {/* 房间 */}
              {rooms.map(room => (
                <Group
                  key={room.id}
                  id={`node_${room.id}`}
                  x={offsetX + room.x * viewScale}
                  y={offsetY + room.y * viewScale}
                  draggable={draggable}
                  onClick={() => setSelectedId(room.id)}
                  onTap={() => setSelectedId(room.id)}
                  onDragEnd={e => handleDragEnd(room.id, 'room', e)}
                  onTransformEnd={e => handleTransformEnd(room.id, 'room', e)}
                >
                  <Rect
                    width={room.width * viewScale}
                    height={room.height * viewScale}
                    fill={luckActive && roomLuckById.has(room.id)
                      ? `${luckColor(roomLuckById.get(room.id)!.score)}33`
                      : (ROOM_TYPE_COLORS[room.type] || '#ffffff22')}
                    stroke={selectedId === room.id ? '#fbbf24'
                      : luckActive && roomLuckById.has(room.id)
                        ? luckColor(roomLuckById.get(room.id)!.score)
                        : (ROOM_TYPE_BORDERS[room.type] || '#666')}
                    strokeWidth={selectedId === room.id ? 2.5 : 1.5}
                    cornerRadius={2}
                  />
                  <Text
                    y={room.height * viewScale / 2 - 8}
                    width={room.width * viewScale}
                    text={`${room.name}${luckActive && roomLuckById.has(room.id) ? ` ${roomLuckById.get(room.id)!.score}分` : ''}\n${Math.round(room.width / 100 * 10) / 10}×${Math.round(room.height / 100 * 10) / 10}m`}
                    fontSize={styleCfg.fontSize}
                    fill="#e2e8f0"
                    align="center"
                    listening={false}
                  />
                </Group>
              ))}

              {/* 墙体 */}
              {walls.map(wall => (
                <React.Fragment key={wall.id}>
                  <Line
                    points={[
                      offsetX + wall.x1 * viewScale, offsetY + wall.y1 * viewScale,
                      offsetX + wall.x2 * viewScale, offsetY + wall.y2 * viewScale,
                    ]}
                    stroke={selectedId === wall.id ? '#fbbf24' : (wall.isLoadBearing ? '#ef4444' : '#e2e8f0')}
                    strokeWidth={Math.max(2, wall.thickness * viewScale * 0.3)}
                    lineCap="round"
                    onClick={() => setSelectedId(wall.id)}
                    onTap={() => setSelectedId(wall.id)}
                    hitStrokeWidth={12}
                  />
                  {/* 选中墙时显示端点拖拽手柄 */}
                  {selectedId === wall.id && draggable && (
                    <>
                      <Circle
                        x={offsetX + wall.x1 * viewScale}
                        y={offsetY + wall.y1 * viewScale}
                        radius={6}
                        fill="#fbbf24"
                        stroke="#0a0a1a"
                        strokeWidth={1.5}
                        draggable
                        onDragMove={e => handleWallEndpointDrag(wall.id, 'start', e)}
                        onDragEnd={e => handleWallEndpointDrag(wall.id, 'start', e)}
                      />
                      <Circle
                        x={offsetX + wall.x2 * viewScale}
                        y={offsetY + wall.y2 * viewScale}
                        radius={6}
                        fill="#fbbf24"
                        stroke="#0a0a1a"
                        strokeWidth={1.5}
                        draggable
                        onDragMove={e => handleWallEndpointDrag(wall.id, 'end', e)}
                        onDragEnd={e => handleWallEndpointDrag(wall.id, 'end', e)}
                      />
                    </>
                  )}
                </React.Fragment>
              ))}

              {/* 门 */}
              {doors.map(door => (
                <Group
                  key={door.id}
                  id={`node_${door.id}`}
                  x={offsetX + door.x * viewScale}
                  y={offsetY + door.y * viewScale}
                  draggable={draggable}
                  onClick={() => setSelectedId(door.id)}
                  onTap={() => setSelectedId(door.id)}
                  onDragEnd={e => handleDragEnd(door.id, 'door', e)}
                  onTransformEnd={e => handleTransformEnd(door.id, 'door', e)}
                >
                  <Rect
                    width={door.width * viewScale}
                    height={door.height * viewScale}
                    fill={door.isMain ? '#f59e0b88' : '#8b735588'}
                    stroke={selectedId === door.id ? '#fbbf24' : '#a0845c'}
                    strokeWidth={1.5}
                  />
                  <Text
                    y={-11}
                    text={door.isMain ? '🚪主' : '🚪'}
                    fontSize={Math.max(8, styleCfg.fontSize - 1)}
                    fill="#d4a060"
                    listening={false}
                  />
                </Group>
              ))}

              {/* 窗户 */}
              {windows.map(win => (
                <Rect
                  key={win.id}
                  id={`node_${win.id}`}
                  x={offsetX + win.x * viewScale}
                  y={offsetY + win.y * viewScale}
                  width={win.width * viewScale}
                  height={win.height * viewScale}
                  fill="#38bdf844"
                  stroke={selectedId === win.id ? '#fbbf24' : '#38bdf8'}
                  strokeWidth={1.5}
                  dash={[4, 2]}
                  draggable={draggable}
                  onClick={() => setSelectedId(win.id)}
                  onTap={() => setSelectedId(win.id)}
                  onDragEnd={e => handleDragEnd(win.id, 'window', e)}
                  onTransformEnd={e => handleTransformEnd(win.id, 'window', e)}
                />
              ))}

              {/* 承重柱 */}
              {columns.map(col => (
                col.shape === 'circle' ? (
                  <Circle
                    key={col.id}
                    x={offsetX + col.x * viewScale}
                    y={offsetY + col.y * viewScale}
                    radius={col.size * viewScale * 0.5}
                    fill="#ef444466"
                    stroke={selectedId === col.id ? '#fbbf24' : '#ef4444'}
                    strokeWidth={2}
                    draggable={draggable}
                    onClick={() => setSelectedId(col.id)}
                    onTap={() => setSelectedId(col.id)}
                    onDragEnd={e => handleDragEnd(col.id, 'column', e)}
                  />
                ) : (
                  <Rect
                    key={col.id}
                    x={offsetX + (col.x - col.size / 2) * viewScale}
                    y={offsetY + (col.y - col.size / 2) * viewScale}
                    width={col.size * viewScale}
                    height={col.size * viewScale}
                    fill="#ef444466"
                    stroke={selectedId === col.id ? '#fbbf24' : '#ef4444'}
                    strokeWidth={2}
                    draggable={draggable}
                    onClick={() => setSelectedId(col.id)}
                    onTap={() => setSelectedId(col.id)}
                    onDragEnd={e => {
                      const node = e.target;
                      const nx = snap((node.x() - offsetX) / viewScale + col.size / 2);
                      const ny = snap((node.y() - offsetY) / viewScale + col.size / 2);
                      setColumns(prev => prev.map(c => c.id === col.id ? { ...c, x: nx, y: ny } : c));
                      node.position({ x: fix2(offsetX + (nx - col.size / 2) * viewScale), y: fix2(offsetY + (ny - col.size / 2) * viewScale) });
                    }}
                  />
                )
              ))}

              {/* 家具 */}
              {furniture.map(f => {
                const def = FURNITURE_DEFAULTS[f.kind];
                return (
                  <Group
                    key={f.id}
                    id={`node_${f.id}`}
                    x={offsetX + f.x * viewScale}
                    y={offsetY + f.y * viewScale}
                    rotation={f.rotation}
                    draggable={draggable}
                    onClick={() => setSelectedId(f.id)}
                    onTap={() => setSelectedId(f.id)}
                    onDragEnd={e => handleDragEnd(f.id, 'furniture', e)}
                    onTransformEnd={e => handleTransformEnd(f.id, 'furniture', e)}
                  >
                    <Rect
                      width={f.width * viewScale}
                      height={f.height * viewScale}
                      fill={`${def.color}55`}
                      stroke={selectedId === f.id ? '#fbbf24' : def.color}
                      strokeWidth={selectedId === f.id ? 2.5 : 1.5}
                      cornerRadius={3}
                    />
                    <Text
                      y={f.height * viewScale / 2 - 7}
                      width={f.width * viewScale}
                      text={`${FURNITURE_ICONS[f.kind]}${f.label || FURNITURE_KIND_LABELS[f.kind]}`}
                      fontSize={Math.max(8, styleCfg.fontSize - 1)}
                      fill="#f1f5f9"
                      align="center"
                      listening={false}
                    />
                  </Group>
                );
              })}

              {/* 外六事标注（只读：图标 + 名称 + 煞线提示） */}
              {externalFeatures.map(ef => {
                // 外六事可位于户型边界外，clamp 到画布可见区域边缘
                const rawX = offsetX + (ef.x + ef.width / 2) * viewScale;
                const rawY = offsetY + (ef.y + ef.height / 2) * viewScale;
                const cx = Math.max(14, Math.min(stageW - 14, rawX));
                const cy = Math.max(14, Math.min(stageH - 14, rawY));
                const centerX = offsetX + dimensions.width / 2 * viewScale;
                const centerY = offsetY + dimensions.height / 2 * viewScale;
                const showShaLine = Boolean(ef.shaType) || SHA_PRONE_KINDS.has(ef.kind);
                return (
                  <Group key={ef.id} listening={false}>
                    {showShaLine && (
                      <Line
                        points={[cx, cy, centerX, centerY]}
                        stroke={ef.shaType ? '#ef4444' : '#ef444455'}
                        strokeWidth={ef.shaType ? 1.6 : 1}
                        dash={[5, 4]}
                      />
                    )}
                    <Circle x={cx} y={cy} radius={11} fill="#0f172acc" stroke={ef.shaType ? '#ef4444' : '#64748b'} strokeWidth={1.2} />
                    <Text
                      x={cx - 8}
                      y={cy - 7}
                      text={EXTERNAL_FEATURE_ICONS[ef.kind]}
                      fontSize={12}
                    />
                    <Text
                      x={cx - 40}
                      y={cy + 13}
                      width={80}
                      align="center"
                      text={`${ef.label || EXTERNAL_FEATURE_LABELS[ef.kind]}${ef.shaType ? `\n⚠${ef.shaType}` : ''}`}
                      fontSize={9}
                      fill={ef.shaType ? '#fca5a5' : '#94a3b8'}
                    />
                  </Group>
                );
              })}

              {/* 绘制预览 */}
              {drawStart && drawCurrent && (
                tool === 'wall' ? (
                  <Line
                    points={[
                      offsetX + drawStart.x * viewScale, offsetY + drawStart.y * viewScale,
                      offsetX + drawCurrent.x * viewScale, offsetY + drawCurrent.y * viewScale,
                    ]}
                    stroke="#e2e8f0"
                    strokeWidth={3}
                    dash={[6, 3]}
                    listening={false}
                  />
                ) : (
                  <Rect
                    x={offsetX + Math.min(drawStart.x, drawCurrent.x) * viewScale}
                    y={offsetY + Math.min(drawStart.y, drawCurrent.y) * viewScale}
                    width={Math.abs(drawCurrent.x - drawStart.x) * viewScale}
                    height={Math.abs(drawCurrent.y - drawStart.y) * viewScale}
                    fill="rgba(59,130,246,0.2)"
                    stroke="#3b82f6"
                    strokeWidth={1.5}
                    dash={[6, 3]}
                    listening={false}
                  />
                )
              )}

              {/* 吉凶方位标注叠加（只读，不参与交互） */}
              {(positionMarks || []).map((m, i) => (
                <Group
                  key={`posmark_${i}`}
                  x={offsetX + m.worldX * viewScale}
                  y={offsetY + m.worldY * viewScale}
                  listening={false}
                >
                  <Circle
                    radius={14}
                    fill={m.auspicious ? '#34d39922' : '#f8717122'}
                    stroke={m.auspicious ? '#34d399' : '#f87171'}
                    strokeWidth={2}
                    dash={m.auspicious ? undefined : [4, 3]}
                  />
                  <Text
                    x={-45}
                    y={17}
                    width={90}
                    text={m.label}
                    fontSize={8}
                    fill={m.auspicious ? '#6ee7b7' : '#fca5a5'}
                    align="center"
                  />
                </Group>
              ))}

              {/* E2.3 六事三要标注叠加（只读，点击弹术语卡） */}
              {(liushiAnnotations || []).map(a => {
                if (a.geometry.kind !== 'point') return null;
                const [py, px] = a.geometry.position;
                const good = a.tone === 'auspicious';
                return (
                  <Group
                    key={a.id}
                    x={offsetX + px * viewScale}
                    y={offsetY + py * viewScale}
                    onClick={() => { if (a.termId) emitTermClick(a.termId); }}
                    onTap={() => { if (a.termId) emitTermClick(a.termId); }}
                  >
                    <Circle
                      radius={11}
                      fill={good ? '#34d39926' : '#f8717126'}
                      stroke={good ? '#34d399' : '#f87171'}
                      strokeWidth={1.5}
                      dash={good ? undefined : [3, 3]}
                    />
                    <Text
                      x={-45}
                      y={-26}
                      width={90}
                      text={a.label || ''}
                      fontSize={8}
                      fill={good ? '#6ee7b7' : '#fca5a5'}
                      align="center"
                      listening={false}
                    />
                  </Group>
                );
              })}

              {/* V1.6 九宫飞星半透明叠加层（只读，北在上） */}
              {luckActive && LUCK_GRID.map((row, ri) => row.map((dir, ci) => {
                const luck = luckByDirection.get(dir);
                if (!luck) return null;
                const cw = dimensions.width / 3;
                const ch = dimensions.height / 3;
                const cx = offsetX + ci * cw * viewScale;
                const cy = offsetY + ri * ch * viewScale;
                return (
                  <Group key={`luck_${dir}`} x={cx} y={cy} listening={false}>
                    <Rect
                      width={cw * viewScale}
                      height={ch * viewScale}
                      fill={`${luckColor(luck.score)}1f`}
                      stroke={`${luckColor(luck.score)}66`}
                      strokeWidth={0.8}
                      dash={[4, 4]}
                    />
                    <Text
                      y={4}
                      width={cw * viewScale}
                      text={`${dir} ${luck.score}分\n山${luck.mountainStar} 向${luck.facingStar}${luck.bazhaiStar ? `\n${luck.bazhaiStar}` : ''}`}
                      fontSize={9}
                      fill={luckColor(luck.score)}
                      align="center"
                      opacity={0.9}
                    />
                  </Group>
                );
              }))}

              {/* Transformer（房间/门/窗缩放，家具可旋转） */}
              <Transformer
                ref={transformerRef}
                rotateEnabled={selectedKind === 'furniture'}
                ignoreStroke
                anchorSize={7}
                anchorFill="#fbbf24"
                anchorStroke="#0a0a1a"
                borderStroke="#fbbf24"
                borderDash={[4, 3]}
                keepRatio={false}
                boundBoxFunc={(oldBox, newBox) => (newBox.width < 8 || newBox.height < 4 ? oldBox : newBox)}
              />
            </Layer>
          </Stage>
          {/* V1.6 吉凶着色开关（仅有 roomLuck 数据时显示） */}
          {roomLuck && (
            <button
              onClick={() => setShowLuckOverlay(v => !v)}
              className={`absolute top-2 right-2 z-10 px-2 py-1 rounded text-[10px] border cursor-pointer transition-colors ${
                showLuckOverlay
                  ? 'bg-emerald-900/50 border-emerald-500/50 text-emerald-300'
                  : 'bg-theme-inset border-theme text-slate-500 hover:text-slate-300'
              }`}
            >
              {showLuckOverlay ? '✱ 吉凶着色 开' : '✱ 吉凶着色 关'}
            </button>
          )}
        </div>

        {/* 属性面板 */}
        {selectedId && selectedKind && (
          <div className="w-44 shrink-0 bg-theme-inset border border-theme rounded-lg p-2 flex flex-col gap-1.5 text-[10px] text-slate-300 self-start max-h-[500px] overflow-y-auto">
            <div className="font-bold text-slate-100 text-[11px] flex items-center justify-between">
              <span>
                {selectedKind === 'room' ? '房间属性' : selectedKind === 'wall' ? '墙体属性'
                  : selectedKind === 'door' ? '门属性' : selectedKind === 'window' ? '窗属性'
                  : selectedKind === 'column' ? '柱属性' : '家具属性'}
              </span>
              <button onClick={() => setSelectedId(null)} className="text-slate-500 hover:text-slate-300">✕</button>
            </div>

            {selectedRoom && (
              <>
                <label className="flex flex-col gap-0.5">名称
                  <input value={selectedRoom.name}
                    onChange={e => setRooms(prev => prev.map(r => r.id === selectedId ? { ...r, name: e.target.value } : r))}
                    className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                </label>
                <label className="flex flex-col gap-0.5">类型
                  <select value={selectedRoom.type}
                    onChange={e => setRooms(prev => prev.map(r => r.id === selectedId ? { ...r, type: e.target.value, name: ROOM_TYPE_NAMES[e.target.value] || r.name } : r))}
                    className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200">
                    {Object.entries(ROOM_TYPE_NAMES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-1">
                  {(['x', 'y', 'width', 'height'] as const).map(k => (
                    <label key={k} className="flex flex-col gap-0.5">{k === 'x' ? 'X' : k === 'y' ? 'Y' : k === 'width' ? '宽' : '高'}
                      <input type="number" step={GRID_SIZE} value={selectedRoom[k]}
                        onChange={e => setRooms(prev => prev.map(r => r.id === selectedId ? { ...r, [k]: Math.max(0, +e.target.value || 0) } : r))}
                        className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                    </label>
                  ))}
                </div>
              </>
            )}

            {selectedWall && (
              <>
                <div className="grid grid-cols-2 gap-1">
                  {(['x1', 'y1', 'x2', 'y2'] as const).map(k => (
                    <label key={k} className="flex flex-col gap-0.5">{k.toUpperCase()}
                      <input type="number" step={GRID_SIZE} value={selectedWall[k]}
                        onChange={e => setWalls(prev => prev.map(w => w.id === selectedId ? { ...w, [k]: +e.target.value || 0 } : w))}
                        className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                    </label>
                  ))}
                </div>
                <label className="flex flex-col gap-0.5">墙厚(px)
                  <input type="number" min={4} max={40} value={selectedWall.thickness}
                    onChange={e => setWalls(prev => prev.map(w => w.id === selectedId ? { ...w, thickness: Math.max(4, +e.target.value || 12) } : w))}
                    className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={!!selectedWall.isLoadBearing}
                    onChange={e => setWalls(prev => prev.map(w => w.id === selectedId ? { ...w, isLoadBearing: e.target.checked } : w))} />
                  承重墙
                </label>
              </>
            )}

            {selectedDoor && (
              <>
                <label className="flex flex-col gap-0.5">门向
                  <select value={selectedDoor.direction}
                    onChange={e => setDoors(prev => prev.map(d => d.id === selectedId ? { ...d, direction: e.target.value as EditorDoor['direction'] } : d))}
                    className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200">
                    <option value="north">北</option><option value="south">南</option>
                    <option value="east">东</option><option value="west">西</option>
                  </select>
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={!!selectedDoor.isMain}
                    onChange={e => setDoors(prev => prev.map(d => d.id === selectedId ? { ...d, isMain: e.target.checked } : { ...d, isMain: e.target.checked ? false : d.isMain }))} />
                  主门（大门）
                </label>
                <div className="grid grid-cols-2 gap-1">
                  {(['x', 'y', 'width', 'height'] as const).map(k => (
                    <label key={k} className="flex flex-col gap-0.5">{k === 'x' ? 'X' : k === 'y' ? 'Y' : k === 'width' ? '宽' : '高'}
                      <input type="number" step={5} value={selectedDoor[k]}
                        onChange={e => setDoors(prev => prev.map(d => d.id === selectedId ? { ...d, [k]: Math.max(0, +e.target.value || 0) } : d))}
                        className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                    </label>
                  ))}
                </div>
              </>
            )}

            {selectedWindow && (
              <div className="grid grid-cols-2 gap-1">
                {(['x', 'y', 'width', 'height'] as const).map(k => (
                  <label key={k} className="flex flex-col gap-0.5">{k === 'x' ? 'X' : k === 'y' ? 'Y' : k === 'width' ? '宽' : '高'}
                    <input type="number" step={5} value={selectedWindow[k]}
                      onChange={e => setWindows(prev => prev.map(w => w.id === selectedId ? { ...w, [k]: Math.max(0, +e.target.value || 0) } : w))}
                      className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                  </label>
                ))}
              </div>
            )}

            {selectedColumn && (
              <>
                <div className="grid grid-cols-2 gap-1">
                  <label className="flex flex-col gap-0.5">X
                    <input type="number" step={GRID_SIZE} value={selectedColumn.x}
                      onChange={e => setColumns(prev => prev.map(c => c.id === selectedId ? { ...c, x: +e.target.value || 0 } : c))}
                      className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                  </label>
                  <label className="flex flex-col gap-0.5">Y
                    <input type="number" step={GRID_SIZE} value={selectedColumn.y}
                      onChange={e => setColumns(prev => prev.map(c => c.id === selectedId ? { ...c, y: +e.target.value || 0 } : c))}
                      className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                  </label>
                </div>
                <label className="flex flex-col gap-0.5">尺寸
                  <input type="number" min={10} value={selectedColumn.size}
                    onChange={e => setColumns(prev => prev.map(c => c.id === selectedId ? { ...c, size: Math.max(10, +e.target.value || 30) } : c))}
                    className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                </label>
                <label className="flex flex-col gap-0.5">形状
                  <select value={selectedColumn.shape}
                    onChange={e => setColumns(prev => prev.map(c => c.id === selectedId ? { ...c, shape: e.target.value as EditorColumn['shape'] } : c))}
                    className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200">
                    <option value="square">方柱</option><option value="circle">圆柱</option>
                  </select>
                </label>
              </>
            )}

            {selectedFurniture && (
              <>
                <label className="flex flex-col gap-0.5">种类
                  <select value={selectedFurniture.kind}
                    onChange={e => {
                      const kind = e.target.value as FurnitureKind;
                      setFurniture(prev => prev.map(f => f.id === selectedId ? { ...f, kind, realHeightCm: FURNITURE_DEFAULTS[kind].cm } : f));
                    }}
                    className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200">
                    {Object.entries(FURNITURE_KIND_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-0.5">名称（可选）
                  <input value={selectedFurniture.label || ''}
                    placeholder={FURNITURE_KIND_LABELS[selectedFurniture.kind]}
                    onChange={e => setFurniture(prev => prev.map(f => f.id === selectedId ? { ...f, label: e.target.value || undefined } : f))}
                    className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                </label>
                <div className="grid grid-cols-2 gap-1">
                  {(['x', 'y', 'width', 'height'] as const).map(k => (
                    <label key={k} className="flex flex-col gap-0.5">{k === 'x' ? 'X' : k === 'y' ? 'Y' : k === 'width' ? '宽' : '高'}
                      <input type="number" step={5} value={selectedFurniture[k]}
                        onChange={e => setFurniture(prev => prev.map(f => f.id === selectedId ? { ...f, [k]: Math.max(0, +e.target.value || 0) } : f))}
                        className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                    </label>
                  ))}
                </div>
                <label className="flex flex-col gap-0.5">旋转(°)
                  <input type="number" step={15} value={selectedFurniture.rotation}
                    onChange={e => setFurniture(prev => prev.map(f => f.id === selectedId ? { ...f, rotation: +e.target.value || 0 } : f))}
                    className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                </label>
                <label className="flex flex-col gap-0.5">实物高度(cm)
                  <input type="number" step={5} value={selectedFurniture.realHeightCm}
                    onChange={e => setFurniture(prev => prev.map(f => f.id === selectedId ? { ...f, realHeightCm: Math.max(0, +e.target.value || 0) } : f))}
                    className="bg-[#1a1a3a] border border-theme rounded px-1.5 py-1 text-slate-200" />
                </label>
                {/* 鲁班尺吉凶 + 太极分割提示 */}
                {(() => {
                  const luban = checkLubanDimension(selectedFurniture.realHeightCm);
                  const taiji = selectedFurniture.realHeightCm > 180 ? '⚠ 高于180cm：分割太极（阻断气流）'
                    : selectedFurniture.realHeightCm >= 120 ? 'ℹ 120-180cm：分隔气场（影响较小）' : null;
                  return (
                    <div className="text-[11px] leading-relaxed">
                      <div className={luban.auspicious ? 'text-emerald-400' : 'text-red-400'}>
                        鲁班尺：{luban.name}{luban.auspicious ? '（吉）' : '（凶）'}
                      </div>
                      {taiji && <div className="text-amber-400">{taiji}</div>}
                    </div>
                  );
                })()}
              </>
            )}

            <button
              onClick={deleteSelected}
              className="mt-1 px-2 py-1 rounded text-red-400 border border-red-500/30 hover:bg-red-900/30 text-[10px]"
            >
              删除该元素
            </button>
          </div>
        )}
      </div>

      {/* 状态栏 */}
      <div className="flex items-center justify-between text-[10px] text-slate-500 px-2">
        <span>尺寸: {dimensions.width}×{dimensions.height}px | 房间: {rooms.length} | 墙: {walls.length} | 门: {doors.length} | 窗: {windows.length} | 家具: {furniture.length}</span>
        <span>工具: {tool} | 网格: {GRID_SIZE}px | 选择工具下可拖拽/缩放</span>
      </div>
    </div>
  );
}
