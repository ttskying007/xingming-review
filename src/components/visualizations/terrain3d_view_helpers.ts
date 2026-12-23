/**
 * B5682（复审 MAP-01/MAP-02/MAP-03）—— Terrain3DView 的**纯函数契约**（可单测）。
 *
 * 现场：
 *  · MAP-02：缺坐标写成 `[0,0]`（假原点），且过滤后 `.map((p,i)=>…)` 重新编号 ⇒ 点/标签/柱体/拾取 ID 不一致；
 *  · MAP-03：`strength || 50` 把真实 0 写成 50；只看 `synthetic` 不看 `pathSynthetic`（推断线冒充实测）。
 */

export interface XuePointLike {
  coordinates?: [number, number] | null;
  score?: number;
  xueType?: string;
  [k: string]: unknown;
}

/** 合法经纬度范围（外沿含边界） */
export const isValidLatLng = (lat: unknown, lng: unknown): boolean =>
  typeof lat === 'number' && typeof lng === 'number'
  && Number.isFinite(lat) && Number.isFinite(lng)
  && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

/**
 * **先保留原索引，再过滤非法坐标**（顺序反了就会出现"点 #2、标签 #1"）。
 * 返回的 `index` 是原数组下标，供 properties.index / isActive / 拾取统一使用。
 */
export function splitValidXuePoints<T extends XuePointLike>(
  points: T[] | undefined,
): { valid: Array<{ point: T; index: number }>; invalid: number } {
  const out: Array<{ point: T; index: number }> = [];
  let invalid = 0;
  (points ?? []).forEach((point, index) => {
    const c = point?.coordinates;
    if (!Array.isArray(c) || c.length < 2 || !isValidLatLng(c[0], c[1])) {
      invalid += 1;
      return;
    }
    out.push({ point, index });
  });
  return { valid: out, invalid };
}

/**
 * 龙脉渲染属性：
 * - `strength` 只把 **undefined/非有限** 回退 50（真实 0 保留）；
 * - `synthetic` 同时认 `synthetic` 与 `pathSynthetic`（引擎推断线）；
 * - `partialSynthetic` 区分"局部补线"（pathSynthetic 但非整条 synthetic）——样式/图例可分级。
 */
export function veinRenderProps(
  strength: unknown,
  synthetic: unknown,
  pathSynthetic: unknown,
): { strength: number; synthetic: boolean; partialSynthetic: boolean } {
  const s = typeof strength === 'number' && Number.isFinite(strength) ? strength : 50;
  const full = synthetic === true || synthetic === 1;
  const inferred = full || pathSynthetic === true || pathSynthetic === 1;
  return { strength: s, synthetic: inferred, partialSynthetic: inferred && !full };
}
