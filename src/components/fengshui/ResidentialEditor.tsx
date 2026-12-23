/**
 * 阳宅家具风水布局器 v3.0（W4d 重建）
 *
 * 数据流（不再零 props 孤岛）：
 * - 接收 floorPlan（户型）、bazhai（八宅游年）、roomLuck（房间吉凶）、placementPlans（摆件规划引擎输出）
 * - 画布叠加：九宫吉凶底色 + 摆件建议位光圈（按 purpose 着色）+ 拖拽实时吉凶反馈（进入忌位红色警示）
 * - 每个 PlacementPlan 渲染建议卡：宫位/坐标/离地高度/朝向/理由/条文出处 + 一键采纳落位
 * - 左侧家具/摆件库为可折叠抽屉（画布最大化）
 *
 * 保留自 v2.0：鲁班尺校验（getLubanStatus）、五行平衡分析（calculateFiveElementEffect）、MATERIALS 材质表。
 * 三处 FurnitureItem 接口不合并：floorplan_models.FurnitureItem / PlacementPlan → 适配函数转 EditorItem。
 */

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { Stage, Layer, Rect, Circle, Text, Group } from 'react-konva';
import type { FloorPlan } from '../../engine/fengshui/yang/floorplan_models';
import type { PlacementPlan } from '../../engine/fengshui/yang/remedy_placement_engine';
import type { BazhaiResult, Direction8 } from '../../engine/fengshui/yang/bazhai_residential';
import type { RoomLuckMapResult } from '../../engine/fengshui/yang/room_luck_map';
import { groupPlansByPurpose } from './residential_editor_utils';
import { buildPlacementGuideText } from '../visualizations/placement_marker_math';
import { CuiMethodsPanel } from './CuiMethodsPanel';
// G51 家具五行归类面板（五行 5 卡分组 + 催动目标 + 与宫位生克）
import FurnitureWuxingPanel from './FurnitureWuxingPanel';

// ═══════════════════════════════════════
// 类型（v2.0 保留 + 编辑器内部 EditorItem）
// ═══════════════════════════════════════

export interface ResidentialLayout {
  roomId: string;
  dimensions: { width: number; height: number; unit: 'm' | 'ft' };
  furnitureList: EditorItem[];
  walls: unknown[];
  windows: unknown[];
  doors: unknown[];
}

type FiveElement = '金' | '木' | '水' | '火' | '土';

interface MaterialProps {
  id: string;
  name: string;
  fiveElement: FiveElement;
  color: string;
  lubanSuits: { min: number; max: number; quality: string; meaning: string }[];
}

interface LubanStatus {
  status: 'red_edge' | 'black_edge' | 'neutral';
  measurement: number;
  meaning?: string;
}

interface FiveElementAnalysis {
  distribution: Partial<Record<FiveElement, number>>;
  balanceScore: number;
  dominantElement: string;
  recommendedMaterial: string;
}

/** 编辑器内部条目（画布像素坐标 = 户型像素坐标，中心点定位） */
export interface EditorItem {
  id: string;
  name: string;
  kind: string;
  x: number;            // 中心点（户型像素）
  y: number;
  wPx: number;
  hPx: number;
  materialId: string;
  color: string;
  source: 'floorplan' | 'library' | 'plan';
  planRef?: PlacementPlan;
}

export interface ResidentialEditorProps {
  /** 户型（缺省用内置空白 6×5m 演示间，保持独立可用） */
  floorPlan?: FloorPlan | null;
  /** 八宅游年（九宫吉凶底色 + 拖拽忌位警示） */
  bazhai?: BazhaiResult | null;
  /** 房间级吉凶（房间底色） */
  roomLuck?: RoomLuckMapResult | null;
  /** 摆件趋吉避凶规划（建议位光圈 + 建议卡 + 一键采纳） */
  placementPlans?: PlacementPlan[];
  /** 采纳回调（落位到 3D 侧） */
  onAdoptPlan?: (plan: PlacementPlan) => void;
  /** 保存回调（legacy 兼容） */
  onSave?: (layout: ResidentialLayout) => void;
  /** legacy 兼容位（不再使用，保留避免旧调用点报错） */
  initialLayout?: ResidentialLayout;
  /** 坐山（24 山之一，如 '子'/'午'；趋吉避凶催动方法坐山盘联动，缺省仅流年盘） */
  sitting?: string;
  /** 流年（趋吉避凶催动方法流年盘联动，缺省当前年份） */
  liunianYear?: number;
}

// ═══════════════════════════════════════
// 常量（v2.0 保留：MATERIALS / 家具库 / 换算）
// ═══════════════════════════════════════

/** 户型像素 ↔ 米 换算（编辑器约定 1m = 50px，与 v2.0 scaleRatio 一致） */
const PX_PER_M = 50;

export const MATERIALS: MaterialProps[] = [
  {
    id: 'wood_oak',
    name: '橡木',
    fiveElement: '木',
    color: '#DEB887',
    lubanSuits: [{ min: 0.68, max: 0.72, quality: 'best', meaning: '财至' }],
  },
  {
    id: 'metal_silver',
    name: '白银',
    fiveElement: '金',
    color: '#C0C0C0',
    lubanSuits: [{ min: 0.88, max: 0.92, quality: 'best', meaning: '进益' }],
  },
  {
    id: 'water_blue',
    name: '深蓝玻璃',
    fiveElement: '水',
    color: '#4169E1',
    lubanSuits: [{ min: 1.2, max: 1.28, quality: 'best', meaning: '长富' }],
  },
  {
    id: 'wood_maple',
    name: '枫木',
    fiveElement: '木',
    color: '#C19A6B',
    lubanSuits: [{ min: 0.86, max: 0.9, quality: 'best', meaning: '登科' }],
  },
  {
    id: 'wood_pine',
    name: '松木',
    fiveElement: '木',
    color: '#DDB892',
    lubanSuits: [{ min: 1.16, max: 1.2, quality: 'best', meaning: '进宝' }],
  },
];

/** 家具库（尺寸米制；添加时经 PX_PER_M 转画布像素） */
const FURNITURE_LIBRARY: Array<{
  kind: string; name: string; icon: string; wM: number; hM: number; materialId: string; color: string;
}> = [
  { kind: 'sofa', name: '三人沙发', icon: '🛋️', wM: 2.4, hM: 0.9, materialId: 'wood_oak', color: '#8B7355' },
  { kind: 'bed', name: '双人床', icon: '🛏️', wM: 1.8, hM: 2.0, materialId: 'wood_pine', color: '#A0522D' },
  { kind: 'desk', name: '书桌', icon: '📝', wM: 1.2, hM: 0.6, materialId: 'wood_maple', color: '#DEB887' },
  { kind: 'table', name: '餐桌', icon: '🗂️', wM: 1.4, hM: 0.8, materialId: 'wood_oak', color: '#B8860B' },
  { kind: 'chair', name: '餐椅', icon: '💺', wM: 0.45, hM: 0.45, materialId: 'wood_oak', color: '#CD853F' },
  { kind: 'bookshelf', name: '书架', icon: '📚', wM: 0.9, hM: 0.35, materialId: 'wood_maple', color: '#8B4513' },
  { kind: 'cabinet', name: '储物柜', icon: '🗄️', wM: 1.2, hM: 0.45, materialId: 'wood_pine', color: '#A0522D' },
  { kind: 'plant', name: '发财树', icon: '🌿', wM: 0.8, hM: 0.8, materialId: 'wood_oak', color: '#228B22' },
  { kind: 'water_feature', name: '流水景观', icon: '🪷', wM: 0.6, hM: 0.4, materialId: 'water_blue', color: '#4169E1' },
  { kind: 'artwork', name: '山水挂画', icon: '🎨', wM: 1.2, hM: 0.1, materialId: 'wood_oak', color: '#DAA520' },
  { kind: 'lamp', name: '落地灯', icon: '💡', wM: 0.4, hM: 0.4, materialId: 'metal_silver', color: '#FFD700' },
  { kind: 'mirror', name: '穿衣镜', icon: '🪞', wM: 0.6, hM: 0.1, materialId: 'metal_silver', color: '#C0C0C0' },
  { kind: 'safe', name: '保险柜', icon: '🔒', wM: 0.6, hM: 0.6, materialId: 'metal_silver', color: '#708090' },
];

/** purpose → 建议位光圈/卡片着色 */
const PURPOSE_COLORS: Record<string, string> = {
  催财: '#10b981',
  挡煞: '#a855f7',
  催文昌: '#38bdf8',
  催桃花: '#f472b6',
  催丁: '#60a5fa',
  催官: '#fbbf24',
  化五黄: '#ef4444',
  镇宅: '#f59e0b',
  其他: '#22d3ee',
};

/** 房间吉凶分 → 底色（与 House3DScene luckColor3D 同分档） */
function luckColor(score: number): string {
  if (score >= 70) return '#22c55e';
  if (score >= 55) return '#a3e635';
  if (score >= 45) return '#eab308';
  if (score >= 30) return '#f97316';
  return '#ef4444';
}

/** 内置空白演示户型（独立使用时不至白屏） */
const BLANK_PLAN: FloorPlan = {
  id: 'editor_blank',
  name: '空白房间',
  rooms: [{ id: 'r0', name: '客厅', type: 'living', x: 0, y: 0, width: 300, height: 250 }],
  doors: [{ x: 130, y: 240, width: 40, height: 10, direction: 'south', isMain: true }],
  windows: [],
  furniture: [],
  dimensions: { width: 300, height: 250 },
  orientation: 0,
} as unknown as FloorPlan;

// ═══════════════════════════════════════
// v2.0 保留：鲁班尺校验 + 五行平衡分析
// ═══════════════════════════════════════

export function getLubanStatus(dims: { width: number }): LubanStatus {
  const lubanRanges = [
    { min: 0.68, max: 0.72, type: 'red' as const, meaning: '财至' },
    { min: 0.88, max: 0.92, type: 'red' as const, meaning: '进益' },
    { min: 1.2, max: 1.28, type: 'red' as const, meaning: '长富' },
    { min: 1.38, max: 1.42, type: 'red' as const, meaning: '兴旺' },
    { min: 1.68, max: 1.72, type: 'red' as const, meaning: '盛荣' },
    { min: 0.32, max: 0.38, type: 'black' as const, meaning: '病符' },
    { min: 0.52, max: 0.58, type: 'black' as const, meaning: '离义' },
  ];
  const match = lubanRanges.find(r => dims.width >= r.min && dims.width <= r.max);
  return {
    status: match ? (match.type === 'red' ? 'red_edge' : 'black_edge') : 'neutral',
    measurement: dims.width,
    meaning: match?.meaning,
  };
}

export function calculateFiveElementEffect(items: Array<{ materialId: string }>): FiveElementAnalysis {
  const elements = items.reduce((acc, item) => {
    const material = MATERIALS.find(m => m.id === item.materialId);
    if (material) {
      acc[material.fiveElement] = (acc[material.fiveElement] || 0) + 1;
    }
    return acc;
  }, {} as Partial<Record<FiveElement, number>>);

  const counts = Object.values(elements) as number[];
  const avg = counts.reduce((a, b) => a + b, 0) / (counts.length || 1);
  const variance = counts.length
    ? counts.reduce((sum, count) => sum + Math.pow(count - avg, 2), 0) / counts.length
    : 0;

  return {
    distribution: elements,
    balanceScore: Math.max(0, Math.round(100 - variance * 20)),
    dominantElement: Object.entries(elements).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] || '木',
    recommendedMaterial: variance < 5 ? '保持现状' : '木',
  };
}

// ═══════════════════════════════════════
// 适配函数（三处 FurnitureItem 接口不合并）
// ═══════════════════════════════════════

/** floorplan_models.FurnitureItem（左上角+px） → EditorItem（中心点+px） */
function adaptFloorPlanFurniture(fp: FloorPlan): EditorItem[] {
  return (fp.furniture ?? []).map((f, i) => ({
    id: `fp_${f.id ?? i}`,
    name: f.label ?? f.kind,
    kind: f.kind,
    x: f.x + f.width / 2,
    y: f.y + f.height / 2,
    wPx: f.width,
    hPx: f.height,
    materialId: 'wood_oak',
    color: '#8B7355',
    source: 'floorplan' as const,
  }));
}

/** PlacementPlan → EditorItem（采纳落位；sizeCm 以 1px≈1cm 落画布，最小 18px 可见） */
function adaptPlacementPlan(plan: PlacementPlan): EditorItem {
  return {
    id: `plan_${plan.id}`,
    name: plan.item,
    kind: 'remedy',
    x: plan.position.x,
    y: plan.position.y,
    wPx: Math.max(18, plan.sizeCm.width),
    hPx: Math.max(18, plan.sizeCm.depth),
    materialId: 'metal_silver',
    color: PURPOSE_COLORS[plan.purpose] ?? '#22d3ee',
    source: 'plan' as const,
    planRef: plan,
  };
}

// ═══════════════════════════════════════
// 九宫方位（orientation=0 北朝上）
// ═══════════════════════════════════════

const DIR_GRID: (Direction8 | '中')[][] = [
  ['西北', '北', '东北'],
  ['西', '中', '东'],
  ['西南', '南', '东南'],
];

/** 画布点 → 八方位（3×3 九宫；中宫返回 '中'） */
function pointToPalace(fp: FloorPlan, x: number, y: number): Direction8 | '中' {
  const col = Math.min(2, Math.max(0, Math.floor((x / fp.dimensions.width) * 3)));
  const row = Math.min(2, Math.max(0, Math.floor((y / fp.dimensions.height) * 3)));
  return DIR_GRID[row][col];
}

// ═══════════════════════════════════════
// 主组件
// ═══════════════════════════════════════

export const ResidentialEditor: React.FC<ResidentialEditorProps> = ({
  floorPlan = null,
  bazhai = null,
  roomLuck = null,
  placementPlans = [],
  onAdoptPlan,
  onSave,
  sitting,
  liunianYear,
}) => {
  const plan = floorPlan ?? BLANK_PLAN;
  const dimW = Math.max(1, plan.dimensions.width);
  const dimH = Math.max(1, plan.dimensions.height);

  // ─── 画布缩放（画布最大化：库为抽屉，不占常驻宽度）───
  const STAGE_W = 720;
  const STAGE_H = 460;
  const k = Math.min(STAGE_W / dimW, STAGE_H / dimH);
  const offX = (STAGE_W - dimW * k) / 2;
  const offY = (STAGE_H - dimH * k) / 2;

  // ─── 状态 ───
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [items, setItems] = useState<EditorItem[]>(() => adaptFloorPlanFurniture(plan));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adoptedIds, setAdoptedIds] = useState<Set<string>>(new Set());
  /** 拖拽实时吉凶反馈：{ itemId, text } */
  const [dragWarn, setDragWarn] = useState<{ id: string; text: string } | null>(null);
  /** 摆件建议卡按 purpose 分组的折叠状态（默认展开） */
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // 户型切换时重置条目（分析结果家具跟随新户型）
  useEffect(() => {
    setItems(adaptFloorPlanFurniture(plan));
    setSelectedId(null);
    setAdoptedIds(new Set());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.id, plan.furniture?.length]);

  // ─── 八宅方位查询 ───
  const bazhaiByDir = useMemo(() => {
    const map = new Map<string, { starName: string; isAuspicious: boolean }>();
    for (const p of bazhai?.positions ?? []) map.set(p.direction, p);
    return map;
  }, [bazhai]);

  // ─── 五行平衡 ───
  const analysis = useMemo(() => calculateFiveElementEffect(items), [items]);
  const selectedItem = items.find(i => i.id === selectedId) ?? null;
  const selectedLuban = selectedItem ? getLubanStatus({ width: selectedItem.wPx / PX_PER_M }) : null;

  // ─── 操作 ───
  const addLibraryItem = useCallback((lib: typeof FURNITURE_LIBRARY[number]) => {
    const item: EditorItem = {
      id: `lib_${lib.kind}_${Date.now()}`,
      name: lib.name,
      kind: lib.kind,
      x: dimW / 2,
      y: dimH / 2,
      wPx: lib.wM * PX_PER_M,
      hPx: lib.hM * PX_PER_M,
      materialId: lib.materialId,
      color: lib.color,
      source: 'library',
    };
    setItems(prev => [...prev, item]);
    setSelectedId(item.id);
  }, [dimW, dimH]);

  const adoptPlan = useCallback((p: PlacementPlan) => {
    if (adoptedIds.has(p.id)) return;
    setItems(prev => [...prev, adaptPlacementPlan(p)]);
    setAdoptedIds(prev => new Set(prev).add(p.id));
    onAdoptPlan?.(p);
  }, [adoptedIds, onAdoptPlan]);

  const removeItem = useCallback((id: string) => {
    setItems(prev => {
      const it = prev.find(i => i.id === id);
      if (it?.planRef) {
        setAdoptedIds(s => { const n = new Set(s); n.delete(it.planRef!.id); return n; });
      }
      return prev.filter(i => i.id !== id);
    });
    setSelectedId(null);
  }, []);

  const setItemMaterial = useCallback((id: string, materialId: string) => {
    const mat = MATERIALS.find(m => m.id === materialId);
    if (!mat) return;
    setItems(prev => prev.map(i => (i.id === id ? { ...i, materialId, color: mat.color } : i)));
  }, []);

  /** 拖拽中实时吉凶反馈（忌位=八宅凶星宫 / 摆件自带 taboos 宫位） */
  const handleDragMove = useCallback((item: EditorItem, cx: number, cy: number) => {
    const palace = pointToPalace(plan, cx, cy);
    if (palace === '中') { setDragWarn(null); return; }
    const bz = bazhaiByDir.get(palace);
    if (item.planRef?.taboos.some(t => t.includes(palace))) {
      setDragWarn({ id: item.id, text: `${palace}为「${item.name}」忌位` });
    } else if (bz && !bz.isAuspicious) {
      setDragWarn({ id: item.id, text: `${palace}·${bz.starName}位 凶，不宜安放` });
    } else {
      setDragWarn(null);
    }
  }, [plan, bazhaiByDir]);

  const handleDragEnd = useCallback((id: string, cx: number, cy: number) => {
    setItems(prev => prev.map(i => (i.id === id ? { ...i, x: cx, y: cy } : i)));
    setDragWarn(null);
  }, []);

  const saveLayout = useCallback(() => {
    onSave?.({
      roomId: plan.id,
      dimensions: { width: dimW / PX_PER_M, height: dimH / PX_PER_M, unit: 'm' },
      furnitureList: items,
      walls: [], windows: [], doors: [],
    });
  }, [onSave, plan.id, dimW, dimH, items]);

  // ─── 渲染 ───
  return (
    <div className="flex flex-col h-full min-h-[520px] text-slate-200">
      <div className="flex flex-1 min-h-0 gap-2">
        {/* 左侧可折叠家具/摆件库抽屉 */}
        <div className={`shrink-0 transition-all overflow-hidden min-h-0 ${drawerOpen ? 'w-[152px]' : 'w-[26px]'}`}>
          <div className="h-full glass-card rounded-lg flex">
            <button
              onClick={() => setDrawerOpen(v => !v)}
              className="w-[26px] shrink-0 flex items-center justify-center text-slate-400 hover:text-cyan-300 cursor-pointer text-xs border-r border-slate-700/40"
              title={drawerOpen ? '收起家具库' : '展开家具库'}
            >
              {drawerOpen ? '◀' : '▶'}
            </button>
            {drawerOpen && (
              <div className="flex-1 p-1.5 overflow-y-auto">
                <p className="text-[11px] text-slate-500 mb-1">🛋️ 家具库（点击添加）</p>
                <div className="grid grid-cols-2 gap-1">
                  {FURNITURE_LIBRARY.map(lib => (
                    <button
                      key={lib.kind}
                      onClick={() => addLibraryItem(lib)}
                      className="p-1 rounded border border-slate-700/50 bg-[#101a30] hover:border-cyan-500/50 cursor-pointer text-center"
                      title={`${lib.name} ${lib.wM}×${lib.hM}m`}
                    >
                      <span className="text-sm block">{lib.icon}</span>
                      <span className="text-[11px] text-slate-400 block truncate">{lib.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 中央画布 */}
        <div className="flex-1 min-w-0 min-h-0 glass-card rounded-lg relative overflow-hidden">
          <Stage width={STAGE_W} height={STAGE_H}>
            <Layer x={offX} y={offY} scaleX={k} scaleY={k}>
              {/* 底板 */}
              <Rect x={0} y={0} width={dimW} height={dimH} fill="#0d1830" stroke="#1e3a5f" strokeWidth={2 / k} />

              {/* 九宫吉凶底色（八宅游年） */}
              {bazhai && DIR_GRID.map((row, r) =>
                row.map((dir, c) => {
                  const bz = dir === '中' ? null : bazhaiByDir.get(dir);
                  const fill = !bz ? 'rgba(148,163,184,0.03)'
                    : bz.isAuspicious ? 'rgba(34,197,94,0.10)' : 'rgba(239,68,68,0.10)';
                  return (
                    <Group key={`${r}-${c}`}>
                      <Rect
                        x={(c * dimW) / 3} y={(r * dimH) / 3}
                        width={dimW / 3} height={dimH / 3}
                        fill={fill} stroke="rgba(56,189,248,0.12)" strokeWidth={1 / k}
                      />
                      <Text
                        x={(c * dimW) / 3 + 4 / k} y={(r * dimH) / 3 + 4 / k}
                        text={dir === '中' ? '中宫' : `${dir}·${bz?.starName ?? ''}`}
                        fontSize={11 / k}
                        fill={!bz ? '#475569' : bz.isAuspicious ? '#4ade80' : '#f87171'}
                      />
                    </Group>
                  );
                }),
              )}

              {/* 房间（roomLuck 着色） */}
              {plan.rooms.map(room => {
                const luck = roomLuck?.rooms?.find(r => r.roomId === room.id);
                return (
                  <Group key={room.id}>
                    <Rect
                      x={room.x} y={room.y} width={room.width} height={room.height}
                      fill={luck ? `${luckColor(luck.score)}1f` : 'rgba(51,65,85,0.12)'}
                      stroke="#475569" strokeWidth={1.5 / k}
                    />
                    <Text
                      x={room.x + 5 / k} y={room.y + room.height - 16 / k}
                      text={luck ? `${room.name} ${luck.score}分` : room.name}
                      fontSize={11 / k} fill="#94a3b8"
                    />
                  </Group>
                );
              })}

              {/* 门（金色） */}
              {(plan.doors ?? []).map((door, i) => (
                <Rect
                  key={`d${i}`} x={door.x} y={door.y} width={door.width} height={door.height}
                  fill={door.isMain ? '#fbbf24' : '#b4881a'} opacity={0.85} cornerRadius={2 / k}
                />
              ))}

              {/* 摆件建议位光圈（按 purpose 着色，未采纳为虚线） */}
              {placementPlans.map(p => {
                const color = PURPOSE_COLORS[p.purpose] ?? '#22d3ee';
                const adopted = adoptedIds.has(p.id);
                return (
                  <Group key={p.id}>
                    <Circle
                      x={p.position.x} y={p.position.y} radius={16 / k}
                      stroke={color} strokeWidth={2 / k}
                      dash={adopted ? undefined : [5 / k, 4 / k]}
                      fill={`${color}22`}
                    />
                    <Text
                      x={p.position.x + 18 / k} y={p.position.y - 6 / k}
                      text={`${p.item}${p.downgraded ? '(降级)' : ''}`}
                      fontSize={10 / k} fill={color}
                    />
                  </Group>
                );
              })}

              {/* 家具/摆件条目（可拖拽 + 实时吉凶反馈） */}
              {items.map(item => {
                const warn = dragWarn?.id === item.id;
                return (
                  <Group
                    key={item.id}
                    x={item.x} y={item.y}
                    draggable
                    onClick={() => setSelectedId(item.id)}
                    onTap={() => setSelectedId(item.id)}
                    onDragMove={e => handleDragMove(item, e.target.x(), e.target.y())}
                    onDragEnd={e => handleDragEnd(item.id, e.target.x(), e.target.y())}
                  >
                    <Rect
                      x={-item.wPx / 2} y={-item.hPx / 2}
                      width={item.wPx} height={item.hPx}
                      fill={item.color} opacity={item.source === 'plan' ? 0.85 : 0.7}
                      cornerRadius={3 / k}
                      stroke={warn ? '#ef4444' : selectedId === item.id ? '#22d3ee' : 'rgba(148,163,184,0.4)'}
                      strokeWidth={(warn || selectedId === item.id ? 2.5 : 1) / k}
                      shadowColor={warn ? '#ef4444' : undefined}
                      shadowBlur={warn ? 12 / k : 0}
                    />
                    <Text
                      x={-item.wPx / 2} y={-item.hPx / 2 - 13 / k}
                      text={item.name} fontSize={10 / k}
                      fill={warn ? '#f87171' : '#cbd5e1'}
                    />
                  </Group>
                );
              })}
            </Layer>
          </Stage>

          {/* 拖拽忌位警示条 */}
          {dragWarn && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-red-950/90 border border-red-500/60 text-[10px] text-red-300 pointer-events-none">
              ⚠ {dragWarn.text}
            </div>
          )}

          {/* 选中条目属性浮层：材质选择 + 鲁班尺 */}
          {selectedItem && (
            <div className="absolute top-2 right-2 w-[190px] bg-[#0a1628]/92 border border-cyan-500/25 rounded-lg p-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-cyan-300 truncate">{selectedItem.name}</span>
                <button onClick={() => setSelectedId(null)} className="text-slate-500 hover:text-slate-300 text-[10px] cursor-pointer">✕</button>
              </div>
              <label className="text-[11px] text-slate-400 block mb-1">
                材质（五行）
                <select
                  value={selectedItem.materialId}
                  onChange={e => setItemMaterial(selectedItem.id, e.target.value)}
                  className="w-full mt-0.5 bg-[#101a30] border border-slate-700 rounded px-1 py-0.5 text-[10px] text-slate-200"
                >
                  {MATERIALS.map(m => (
                    <option key={m.id} value={m.id}>{m.name}（{m.fiveElement}）</option>
                  ))}
                </select>
              </label>
              {selectedLuban && (
                <div className={`text-[11px] px-1.5 py-0.5 rounded mb-1 ${
                  selectedLuban.status === 'red_edge' ? 'bg-emerald-950/60 text-emerald-300'
                  : selectedLuban.status === 'black_edge' ? 'bg-red-950/60 text-red-300'
                  : 'bg-slate-800/60 text-slate-400'
                }`}>
                  鲁班尺 {selectedLuban.measurement.toFixed(2)}m：
                  {selectedLuban.status === 'red_edge' ? `✅ 吉（${selectedLuban.meaning}）`
                    : selectedLuban.status === 'black_edge' ? `❌ 凶（${selectedLuban.meaning}）` : '⚠️ 中性'}
                </div>
              )}
              {selectedItem.planRef && (
                <p className="text-[11px] text-slate-500 leading-snug">{selectedItem.planRef.reason}</p>
              )}
              <button
                onClick={() => removeItem(selectedItem.id)}
                className="w-full mt-1 py-0.5 rounded border border-red-500/40 text-[11px] text-red-400 hover:bg-red-950/40 cursor-pointer"
              >
                移除
              </button>
            </div>
          )}
        </div>

        {/* 右侧摆件建议卡列（按 purpose 分组折叠 + 双列紧凑，超长内部滚动不撑高页面） */}
        <div className="w-[220px] shrink-0 min-h-0 max-h-full glass-card rounded-lg p-2 flex flex-col">
          <p className="text-[10px] font-bold text-slate-300 mb-1.5 shrink-0">
            ✨ 摆件趋吉避凶建议（{placementPlans.length}）
          </p>
          {placementPlans.length === 0 && (
            <p className="text-[11px] text-slate-500 leading-relaxed overflow-y-auto">
              暂无建议。请先在面板启动"多维风水推算"，摆件规划引擎将按八宅/紫白/流年神煞产出建议位。
            </p>
          )}
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
            {groupPlansByPurpose(placementPlans).map(group => {
              const color = PURPOSE_COLORS[group.purpose] ?? '#22d3ee';
              const open = openGroups[group.purpose] ?? true;
              return (
                <div key={group.purpose} className="rounded-lg border border-slate-700/50 overflow-hidden">
                  <button
                    onClick={() => setOpenGroups(s => ({ ...s, [group.purpose]: !(s[group.purpose] ?? true) }))}
                    className="w-full flex items-center justify-between px-1.5 py-1 bg-[#101a30]/80 cursor-pointer hover:bg-[#16233d]"
                  >
                    <span className="text-[10px] font-bold" style={{ color }}>{group.purpose}</span>
                    <span className="text-[11px] text-slate-500">{open ? '▲' : '▼'} {group.plans.length}</span>
                  </button>
                  {open && (
                    <div className="grid grid-cols-2 gap-1 p-1">
                      {group.plans.map(p => (
                        <div
                          key={p.id}
                          className="rounded bg-[#0d1830]/90 border border-slate-700/40 p-1"
                          style={{ borderLeft: `2px solid ${PURPOSE_COLORS[p.purpose] ?? '#22d3ee'}` }}
                          title={buildPlacementGuideText(p)}
                        >
                          <div className="flex items-center justify-between gap-0.5">
                            <span className="text-[11px] font-bold text-slate-200 truncate">{p.item}</span>
                            <button
                              type="button"
                              onClick={() => adoptPlan(p)}
                              className={`shrink-0 text-[11px] px-1.5 py-0.5 rounded cursor-pointer ${adoptedIds.has(p.id) ? 'text-emerald-500' : 'text-cyan-300 hover:bg-cyan-950/40'}`}
                            >
                              {adoptedIds.has(p.id) ? '✓' : '采纳'}
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {p.targetPalace}方 · 离地<b className="text-amber-300">{p.heightCm}cm</b>
                            {p.facing ? ` · ${p.facing.length > 6 ? `${p.facing.slice(0, 6)}…` : p.facing}` : ''}
                          </p>
                          <p className="text-[11px] text-slate-500 leading-snug line-clamp-2">{p.reason}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* G51 家具五行归类（按五行分组 5 卡 + 催动目标 + 家具与宫位生克标记） */}
      <details className="shrink-0 mt-1.5 glass-card rounded-lg p-2">
        <summary className="text-[10px] font-bold text-amber-300 cursor-pointer select-none">☯ 家具五行归类（金木水火土 5 卡 · 催动目标 · 与宫位生克）</summary>
        <div className="mt-1.5">
          <FurnitureWuxingPanel items={items} width={dimW} height={dimH} />
        </div>
      </details>

      {/* 趋吉避凶催动方法大全（坐山盘/流年盘/八字联动；通栏展示，三栏布局可读） */}
      <details className="shrink-0 mt-1.5 glass-card rounded-lg p-2">
        <summary className="text-[10px] font-bold text-cyan-300 cursor-pointer select-none">🚀 趋吉避凶催动方法大全（坐山盘/流年盘/八字联动）</summary>
        <div className="mt-1.5 h-[320px]">
          <CuiMethodsPanel year={liunianYear ?? new Date().getFullYear()} zuoshan={sitting} />
        </div>
      </details>

      {/* 底部状态栏：数量 + 五行平衡 + 保存 */}
      <div className="shrink-0 mt-2 glass-card rounded-lg px-3 py-1.5 flex items-center gap-4 text-[11px] text-slate-400">
        <span>🪑 条目 {items.length}</span>
        <span>
          ☯ 五行 {(['金', '木', '水', '火', '土'] as FiveElement[])
            .map(e => `${e}${analysis.distribution[e] ?? 0}`).join(' ')}
          · 平衡 <b className={analysis.balanceScore >= 70 ? 'text-emerald-400' : 'text-amber-400'}>{analysis.balanceScore}</b>
          · 主导 {analysis.dominantElement}
        </span>
        {analysis.recommendedMaterial !== '保持现状' && (
          <span className="text-amber-400/80">建议补 {analysis.recommendedMaterial} 行材质</span>
        )}
        <button
          onClick={saveLayout}
          className="ml-auto px-3 py-0.5 rounded border border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/40 cursor-pointer"
        >
          💾 保存布局
        </button>
      </div>
    </div>
  );
};
