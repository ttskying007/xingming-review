/**
 * B4781 —— 九星水法「扇形」几何（纯函数）。
 *
 * 为什么单独抽出来：3D 视图（MapLibre GeoJSON）与 2D（Leaflet Polygon）**各自手算扇形**
 * 很容易在角度方向/半宽上分叉（B4711 同族：同一概念两套实现必然漂移）。
 * 这里只做「中心 + 方位角 + 半宽 + 半径 → 多边形顶点」这一件事，两个渲染器都调它。
 *
 * 角度约定与 `offsetCoord` 一致：**0° = 正北，顺时针**。
 */

export type LatLng = [number, number];

/** 地球每度米数（纬度） */
const M_PER_DEG_LAT = 111000;

/** 从 origin 沿 angleDeg 走 distanceM（与 TerrainMap/Terrain3DView 的 `offsetCoord` 同公式） */
export function offsetLatLng(origin: LatLng, angleDeg: number, distanceM: number): LatLng {
  const rad = (angleDeg * Math.PI) / 180;
  const lat = origin[0] + (distanceM / M_PER_DEG_LAT) * Math.cos(rad);
  const cosLat = Math.cos((origin[0] * Math.PI) / 180) || 1e-6;
  const lng = origin[1] + (distanceM / (M_PER_DEG_LAT * cosLat)) * Math.sin(rad);
  return [lat, lng];
}

/**
 * 扇形多边形（含圆心，首尾闭合）。
 *
 * @param origin    穴心 [lat, lng]
 * @param centerDeg 扇形中心方位（0=北，顺时针）
 * @param halfDeg   半宽（度）；九星水法用 22.5°（八等分）
 * @param radiusM   半径（米）；与 2D 绘制侧同值
 * @param steps     弧上采样段数（默认 6，视觉足够且顶点少）
 */
export function sectorPolygon(
  origin: LatLng,
  centerDeg: number,
  halfDeg: number,
  radiusM: number,
  steps = 6,
): LatLng[] {
  const n = Math.max(1, Math.floor(steps));
  const pts: LatLng[] = [origin];
  for (let i = 0; i <= n; i += 1) {
    const a = centerDeg - halfDeg + (2 * halfDeg * i) / n;
    pts.push(offsetLatLng(origin, a, radiusM));
  }
  pts.push(origin);
  return pts;
}

/** 吉凶 → 颜色（与 2D `terrain_map_extra_layers` / `LegendPanel` 同值） */
export function nineStarColor(luck: 'auspicious' | 'inauspicious' | 'neutral' | string): string {
  if (luck === 'auspicious') return '#22c55e';
  if (luck === 'inauspicious') return '#ef4444';
  return '#94a3b8';
}
