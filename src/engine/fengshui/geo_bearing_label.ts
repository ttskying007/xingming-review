/**
 * 走向 / 方位标注（B1029）
 *
 * 用途：阴宅寻龙中「水/路**走向**」是形法判读的基本信息（《雪心赋》《葬经翼》皆重水之来去方向）。
 * 本模块提供**纯几何**的走向计算与中文化标注，供 3D 渲染与结果面板复用。
 *
 * 口径（诚实标注）：
 * - 走向取折线的**主导方位**（按各段长度加权、并归并到半圆轴向 —— 走向不同于「流向」）；
 * - 「来去」方向（有向）由首尾点确定（用于「来水／去水」的方向词）；
 * - 输入为 `[lat, lng]`（与 OSM/水系要素一致），纬度按**等距圆柱近似**参与角度计算
 *   （小范围内误差可忽略；不用于长距离大地测量）。
 */

export type Compass8 =
  | '正北' | '东北' | '正东' | '东南'
  | '正南' | '西南' | '正西' | '西北';

/** 8 方位词（每 45° 一档，0° = 北，顺时针） */
export const COMPASS_8: readonly Compass8[] = [
  '正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北',
];

/** 角度归一化到 [0, 360) */
function norm360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** 角度 → 8 方位词 */
export function bearingToCompass8(deg: number): Compass8 {
  const idx = Math.round(norm360(deg) / 45) % 8;
  return COMPASS_8[idx];
}

/**
 * 折线的**有向方位**（从首点到末点的整体走向，度；0=北，顺时针）。
 * 使用首尾两点（长折线亦稳定），退化情形（重合点）返回 0。
 */
export function polylineBearingDeg(path: Array<[number, number]>): number {
  if (!path || path.length < 2) return 0;
  const [lat0, lng0] = path[0];
  const [lat1, lng1] = path[path.length - 1];
  const dLat = lat1 - lat0;
  const dLng = lng1 - lng0;
  if (dLat === 0 && dLng === 0) return 0;
  // 等距圆柱近似：x 东（经度 × cos φ）、y 北（纬度）
  const cosLat = Math.cos((((lat0 + lat1) / 2) * Math.PI) / 180);
  const x = dLng * cosLat;
  const y = dLat;
  return norm360((Math.atan2(x, y) * 180) / Math.PI);
}

/**
 * 折线的**主导走向轴**（无向，归并到 [0, 180)）：按各段长度加权统计方向直方图后取主峰。
 * 适用于「东北—西南走向」这类**轴向**描述（不区分正反）。
 */
export function polylineAxisDeg(path: Array<[number, number]>): number {
  if (!path || path.length < 2) return 0;
  const bins = new Array<number>(36).fill(0); // 每 5°
  for (let i = 0; i < path.length - 1; i++) {
    const [lat0, lng0] = path[i];
    const [lat1, lng1] = path[i + 1];
    const cosLat = Math.cos((((lat0 + lat1) / 2) * Math.PI) / 180);
    const x = (lng1 - lng0) * cosLat;
    const y = lat1 - lat0;
    const len = Math.hypot(x, y);
    if (len < 1e-12) continue;
    let deg = norm360((Math.atan2(x, y) * 180) / Math.PI);
    if (deg >= 180) deg -= 180; // 轴向折叠
    bins[Math.min(35, Math.floor(deg / 5))] += len;
  }
  let best = 0;
  for (let i = 1; i < bins.length; i++) if (bins[i] > bins[best]) best = i;
  return best * 5 + 2.5; // 取桶中心
}

/** 轴向 → 「A—B」中文走向词（如 45° → 东北—西南） */
export function axisLabelFromDeg(axisDeg: number): string {
  const a = norm360(axisDeg);
  const aComp = bearingToCompass8(a);
  const bComp = bearingToCompass8(a + 180);
  return `${aComp}—${bComp}`;
}

/** 折线走向标注（含“走向”后缀） */
export function polylineBearingLabel(path: Array<[number, number]>): string {
  if (!path || path.length < 2) return '';
  return `${axisLabelFromDeg(polylineAxisDeg(path))}走向`;
}

/** 有向方位标注（用于「来水→去水」方向：如 东北→西南） */
export function directedLabel(path: Array<[number, number]>): string {
  if (!path || path.length < 2) return '';
  const from = bearingToCompass8(polylineBearingDeg(path));
  const to = bearingToCompass8(polylineBearingDeg(path) + 180);
  return `${from}→${to}`;
}
