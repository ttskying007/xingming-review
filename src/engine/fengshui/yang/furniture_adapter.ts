/**
 * 家具数据适配器 — 打通三套 FurnitureItem 接口（不合并类型，只做单向转换）
 *
 * - residential_layout_engine.FurnitureItem：风水布局引擎产出
 *   （position 为户型像素坐标左上角，z 为离地米数；size 为米制 length/width/height）
 * - floorplan_models.FurnitureItem：画布/3D 消费格式
 *   （像素坐标 + 像素尺寸 + kind 枚举 + realHeightCm）
 *
 * 约定：户型像素比例 100px = 1m（与 residential_layout_engine 内部 room.width/100 一致）
 */

import type { FurnitureItem as PlanFurniture, FurnitureKind } from './floorplan_models';
import type { FurnitureItem as LayoutFurniture } from './residential_layout_engine';

/** 像素/米 换算比例（与布局引擎一致） */
export const PX_PER_METER = 100;

/** 布局引擎 type 字符串 → 画布 kind 枚举（无对应者归入 shelf 通用体块） */
const TYPE_TO_KIND: Record<string, FurnitureKind> = {
  bed: 'bed',
  sofa: 'sofa',
  desk: 'desk',
  wardrobe: 'wardrobe',
  dresser: 'mirror',        // 梳妆台（带镜面）
  cabinet: 'stove',         // 橱柜含灶台
  sink: 'counter',          // 水槽区
  appliance: 'wardrobe',    // 冰箱等高箱体
  nightstand: 'shelf',
  table: 'counter',         // 茶几/餐桌
  chair: 'shelf',
  plant: 'god_of_wealth',   // 发财树/文竹等催旺绿植（金色高亮显示）
  toilet: 'counter',
  bathtub: 'counter',
  air_conditioner: 'shelf',
};

/**
 * 风水布局引擎家具 → 画布/3D 家具
 * 用于科技 3D：分析完成后以引擎规划的家具替换 autoPlaceFurniture 的通用摆位
 */
export function layoutFurnitureToPlan(items: LayoutFurniture[]): PlanFurniture[] {
  return items.map((f, i) => ({
    id: f.id || `layout_${i}`,
    kind: TYPE_TO_KIND[f.type] ?? 'shelf',
    x: f.position.x,
    y: f.position.y,
    width: Math.max(10, f.size.length * PX_PER_METER),
    height: Math.max(10, f.size.width * PX_PER_METER),
    rotation: f.direction,
    realHeightCm: Math.round(f.size.height * 100),
    label: f.name,
  }));
}
