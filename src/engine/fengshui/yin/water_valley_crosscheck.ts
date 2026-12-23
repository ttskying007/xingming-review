/**
 * 阴宅 · OSM 水系 × DEM 谷线**一致性交叉校验**（B1052）
 *
 * 定位：回答「**真实水系（OSM）是否沿 DEM 推算的谷地走**」——与 B1051（龙脉×脊线）对偶，
 * 构成寻龙 3D 精准复刻的第二重地形一致性准绳：龙在脊上（B1051）、水在谷中（本模块）。
 *
 * 口径声明（诚实标注，红线 5）：
 *   · OSM 水系为众包矢量数据（非实测水文）；谷线为 DEM 推算几何骨架；
 *   · 距离为小尺度平面近似（dLatM=111.32km，dLngM 按纬度余弦）；容差缺省 90m；
 *   · **坐标系转换**：GeoPolylineFeature.coordinates 为 [lat, lng]（引擎 3D 约定），
 *     WaterFeature.path / GeoPolylineFeature.coordinates 为 [lat, lng]，RidgeValleyLine.coords 为 [lng, lat]——本模块内部统一为 [lng, lat] 后计算；
 *   · advisory-only：仅显示/比对，不参与评分（红线 4）。
 */
import type { WaterFeature } from '../types';
import type { RidgeValleyLine } from './ridge_valley_lines';
import type { DEMGrid } from './terrain';

export interface WaterValleyCrosscheck {
  /** 参与校验的水系要素数 */
  featureCount: number;
  /** 采样点总数 */
  sampledPoints: number;
  /** 距最近谷线 ≤ 容差 的采样点占比（0-1） */
  onValleyRatio: number;
  /** 平均偏离（米） */
  meanDeviationM: number;
  /** 最大偏离（米） */
  maxDeviationM: number;
  /** 判定容差（米） */
  toleranceM: number;
  /** 判定：贴合 / 基本贴合 / 偏离 */
  level: '贴合' | '基本贴合' | '偏离';
  /** 面向用户说明（含口径） */
  note: string;
}

const M_PER_DEG_LAT = 111320;

/** 点到折线集最近平面距离（米）；coords 为 [lng, lat] */
function distToLinesM(lng: number, lat: number, lines: Array<[number, number]>[], cosLat: number): number {
  let best = Infinity;
  const px = lng * M_PER_DEG_LAT * cosLat;
  const py = lat * M_PER_DEG_LAT;
  for (const coords of lines) {
    for (let i = 0; i < coords.length - 1; i++) {
      const [lng1, lat1] = coords[i];
      const [lng2, lat2] = coords[i + 1];
      const ax = lng1 * M_PER_DEG_LAT * cosLat, ay = lat1 * M_PER_DEG_LAT;
      const bx = lng2 * M_PER_DEG_LAT * cosLat, by = lat2 * M_PER_DEG_LAT;
      const dx = bx - ax, dy = by - ay;
      const lenSq = dx * dx + dy * dy;
      let t = 0;
      if (lenSq > 1e-12) t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
      const cx = ax + t * dx - px, cy = ay + t * dy - py;
      const d = Math.sqrt(cx * cx + cy * cy);
      if (d < best) best = d;
      if (best === 0) return 0;
    }
  }
  return best;
}

/**
 * OSM 水系 × DEM 谷线交叉校验（聚合全部水系要素的采样点）。
 * @returns 无水系或无谷线时返回 null
 */
export function crosscheckWaterWithValleys(
  waterFeatures: WaterFeature[] | undefined,
  valleys: RidgeValleyLine[] | undefined,
  dem: DEMGrid,
  opts: { toleranceM?: number; maxFeatures?: number; samplesPerFeature?: number } = {},
): WaterValleyCrosscheck | null {
  const valleyLines = (valleys ?? []).filter((v) => v.kind === 'valley' && v.coords.length >= 2);
  const waters = (waterFeatures ?? []).filter((w) => (w?.path?.length ?? 0) >= 2).slice(0, Math.max(1, opts.maxFeatures ?? 8));
  if (valleyLines.length === 0 || waters.length === 0) return null;

  const toleranceM = Math.max(30, opts.toleranceM ?? 90);
  const samplesPerFeature = Math.max(6, opts.samplesPerFeature ?? 24);

  const midLat = dem.bbox[1] + (dem.bbox[3] - dem.bbox[1]) / 2;
  const cosLat = Math.max(0.2, Math.cos((midLat * Math.PI) / 180));

  let onValley = 0;
  let sum = 0;
  let maxD = 0;
  let n = 0;
  for (const w of waters) {
    const path = w.path as Array<[number, number]>; // [lat, lng]（引擎 3D 约定，同 GeoPolylineFeature.coordinates）⇒ 转为 [lng, lat] 采样
    for (let i = 0; i < samplesPerFeature; i++) {
      const f = (i / (samplesPerFeature - 1)) * (path.length - 1);
      const i0 = Math.min(path.length - 1, Math.floor(f));
      const i1 = Math.min(path.length - 1, i0 + 1);
      const frac = f - i0;
      const lat = path[i0][0] + (path[i1][0] - path[i0][0]) * frac;
      const lng = path[i0][1] + (path[i1][1] - path[i0][1]) * frac;
      const d = distToLinesM(lng, lat, valleyLines.map((v) => v.coords), cosLat);
      if (!Number.isFinite(d)) continue;
      n++;
      if (d <= toleranceM) onValley++;
      sum += d;
      if (d > maxD) maxD = d;
    }
  }
  if (n === 0) return null;

  const onValleyRatio = onValley / n;
  const meanDeviationM = sum / n;
  const level: WaterValleyCrosscheck['level'] = onValleyRatio >= 0.8 ? '贴合' : onValleyRatio >= 0.55 ? '基本贴合' : '偏离';
  const note =
    `OSM 水系与 DEM 谷线${level}（容差 ${toleranceM}m，${waters.length} 条水系 / ${n} 采样点）：` +
    `${(onValleyRatio * 100).toFixed(0)}% 落在谷线 ${toleranceM}m 内，` +
    `平均偏离 ${meanDeviationM.toFixed(0)}m / 最大 ${maxD.toFixed(0)}m。` +
    (level === '偏离'
      ? '提示：真实水系与推算谷地偏差较大，可能为 DEM 分辨率、谷线截断或 OSM 数据密度所致，建议结合卫星影像人工复核。'
      : '水沿谷行，地形骨架与真实水系一致性良好（供参考，非实测）。');

  return { featureCount: waters.length, sampledPoints: n, onValleyRatio, meanDeviationM, maxDeviationM: maxD, toleranceM, level, note };
}
