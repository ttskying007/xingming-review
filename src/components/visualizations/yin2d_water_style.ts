/**
 * B4646 —— 2D 水系的**来源区分**（实测 OSM vs DEM 推演）。
 *
 * 3D 早已区分（B4340：推演水更窄并有计数），而 2D 只按"来水/去水"上色 ⇒
 * 用户会把 DEM 推演出来的疑似水系**当成实测河道**（用户："元素不准确/标注不清楚"）。
 *
 * 口径：推演水 = **虚线 + 更淡 + tooltip 明写「DEM 推演，非实测」**；实测水保持实线。
 */

export type WaterSource = 'osm' | 'dem_inferred' | string | undefined;

export interface WaterLike {
  flowType?: string;
  name?: string;
  distance?: number;
  source?: WaterSource;
}

/** 是否推演水（只有显式 `dem_inferred` 才算；其它/缺失按实测处理，避免误标） */
export function isInferredWater(w: WaterLike | undefined | null): boolean {
  return w?.source === 'dem_inferred';
}

/** 折线样式：推演水虚线 + 更细 + 更淡 */
export function waterLineStyle(w: WaterLike | undefined | null, base: { color: string; weight: number; opacity: number; dashArray?: string }) {
  if (!isInferredWater(w)) return { ...base };
  return {
    color: base.color,
    weight: Math.max(1, Math.round(base.weight * 0.6)),
    opacity: Math.min(base.opacity, 0.4),
    dashArray: '4,5',
  };
}

/** tooltip 文案（推演水必须自曝来源） */
export function waterTooltipText(w: WaterLike | undefined | null): string {
  const kind = w?.flowType === '去水' ? '去水' : w?.flowType === '来水' ? '来水' : '水体';
  const name = w?.name ? `·${w.name}` : '';
  // B5512：`!= null` 放行 NaN → 「距穴 NaNm」
  const dist = Number.isFinite(Number(w?.distance)) ? ` · 距穴 ${Math.round(Number(w?.distance))}m` : '';
  const src = isInferredWater(w) ? ' · DEM 推演（非实测）' : '';
  return `${kind}${name}${dist}${src}`;
}
