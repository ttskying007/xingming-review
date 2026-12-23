/**
 * 自动布局家具 → House3DScene 可用的 FurnitureItem
 *
 * 坐标换算：autoPlaceFurniture 输出中心点（户型像素系），FurnitureItem 为左上角
 * （同一像素系，100px = 1m，与 furniture_adapter.ts 的 PX_PER_METER 约定一致）。
 * kind 映射：IsometricFurniture 的 FurnitureType → House3DScene FURNITURE_HEIGHT 的
 * FurnitureKind，未知类型兜底 counter；映射语义与 furniture_adapter.ts TYPE_TO_KIND 对齐
 * （table→counter、chair→shelf、高箱体→wardrobe、绿植/神像→god_of_wealth）。
 */
import type { FurnitureItem, FurnitureKind } from '../../engine/fengshui/yang/floorplan_models';
import type { FurnitureType } from './IsometricFurniture';

/** 自动布局家具输入（IsometricFurniture.autoPlaceFurniture 输出结构） */
export interface AutoPlacement {
  type: string;
  x: number;
  y: number;
  rotation?: number;
  label?: string;
}

/** 每种 Isometric FurnitureType 的默认尺寸（宽×深 cm → px，100px=1m）与 3D kind */
export const KIND_DEFAULTS: Record<FurnitureType, { kind: FurnitureKind; wPx: number; hPx: number; label: string }> = {
  // ─── 客厅 ───────────────────────────────
  sofa: { kind: 'sofa', wPx: 240, hPx: 90, label: '沙发' },
  coffee_table: { kind: 'counter', wPx: 120, hPx: 60, label: '茶几' },
  tv_cabinet: { kind: 'wardrobe', wPx: 160, hPx: 45, label: '电视柜' },
  // ─── 餐厅 ───────────────────────────────
  dining_table: { kind: 'counter', wPx: 140, hPx: 80, label: '餐桌' },
  chair: { kind: 'shelf', wPx: 45, hPx: 45, label: '椅子' },
  round_table: { kind: 'counter', wPx: 140, hPx: 140, label: '圆桌' },
  // ─── 卧室 ───────────────────────────────
  double_bed: { kind: 'bed', wPx: 180, hPx: 200, label: '双人床' },
  single_bed: { kind: 'bed', wPx: 90, hPx: 200, label: '单人床' },
  wardrobe: { kind: 'wardrobe', wPx: 120, hPx: 45, label: '衣柜' },
  // ─── 书房 ───────────────────────────────
  desk: { kind: 'desk', wPx: 120, hPx: 60, label: '书桌' },
  bookshelf: { kind: 'shelf', wPx: 90, hPx: 35, label: '书架' },
  // ─── 厨房/卫浴 ──────────────────────────
  fridge: { kind: 'wardrobe', wPx: 80, hPx: 80, label: '冰箱' },
  washer: { kind: 'counter', wPx: 70, hPx: 70, label: '洗衣机' },
  stove: { kind: 'stove', wPx: 70, hPx: 60, label: '灶台' },
  toilet: { kind: 'counter', wPx: 45, hPx: 45, label: '马桶' },
  bathtub: { kind: 'counter', wPx: 150, hPx: 75, label: '浴缸' },
  // ─── 阳台/玄关 ──────────────────────────
  balcony_rail: { kind: 'counter', wPx: 60, hPx: 10, label: '阳台护栏' },
  shoe_cabinet: { kind: 'shelf', wPx: 90, hPx: 35, label: '鞋柜' },
  entrance_cabinet: { kind: 'wardrobe', wPx: 90, hPx: 40, label: '玄关柜' },
  // ─── 门店 ───────────────────────────────
  cash_register: { kind: 'cashier_desk', wPx: 150, hPx: 60, label: '收银台' },
  altar: { kind: 'god_of_wealth', wPx: 80, hPx: 60, label: '神龛' },
  god_statue: { kind: 'god_of_wealth', wPx: 60, hPx: 60, label: '财神像' },
  booth_partition: { kind: 'wardrobe', wPx: 200, hPx: 10, label: '包厢隔断' },
  counter: { kind: 'counter', wPx: 200, hPx: 60, label: '柜台' },
  display_shelf: { kind: 'shelf', wPx: 120, hPx: 45, label: '展示架' },
};

/**
 * 中心点像素系 → FurnitureItem（左上角像素系），未知类型兜底 counter。
 * 100px=1m：默认尺寸为 wPx/hPx 像素；无默认项时按 60×60px 兜底。
 */
export function adaptAutoFurnitureToItems(placements: AutoPlacement[]): FurnitureItem[] {
  return placements.map((p, i) => {
    const def = KIND_DEFAULTS[p.type as FurnitureType] ?? { kind: 'counter' as FurnitureKind, wPx: 60, hPx: 60, label: p.type };
    return {
      id: `auto_${i}_${p.type}`,
      kind: def.kind,
      label: p.label ?? def.label,
      x: Math.round(p.x - def.wPx / 2),
      y: Math.round(p.y - def.hPx / 2),
      width: def.wPx,
      height: def.hPx,
      rotation: p.rotation ?? 0,
    } as FurnitureItem;
  });
}
