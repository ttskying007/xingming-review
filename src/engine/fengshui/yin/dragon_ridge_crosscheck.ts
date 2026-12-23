/**
 * 阴宅 · 龙脉走向 × DEM 主脊线**一致性交叉校验**（B1051）
 *
 * 定位：B1050 提供了 DEM 真实山脊骨架；本模块回答「**龙脉算法描出的龙，是否真的走在山脊上**」——
 * 将龙脉主脉（`DragonVein.level === 'main'`）按弧长采样，逐点求到最近脊线的平面距离，
 * 得出贴合度比例与偏离统计。
 *
 * 口径声明（诚实标注，红线 5）：
 *   · 距离为**小尺度平面近似**（dLatM=111.32km，dLngM 按纬度余弦），非大地线精确解；
 *   · 容差缺省 90m（约 3 格 @30m DEM），可调；
 *   · 结果为 **advisory-only**（显示/比对层），不参与评分（红线 4）；
 *   · 龙脉为算法追踪产物（synthetic 兜底脉排除），脊线为 DEM 推算，均非实测。
 */
import type { DragonVein } from '../types';
import type { RidgeValleyLine } from './ridge_valley_lines';
import type { DEMGrid } from './terrain';

export interface DragonRidgeCrosscheck {
  /** 采样点数 */
  sampledPoints: number;
  /** 距最近脊线 ≤ 容差 的采样点占比（0-1） */
  onRidgeRatio: number;
  /** 采样点到最近脊线的平均偏离（米） */
  meanDeviationM: number;
  /** 最大偏离（米） */
  maxDeviationM: number;
  /** 判定容差（米） */
  toleranceM: number;
  /** 判定：贴合 / 基本贴合 / 偏离 */
  level: '贴合' | '基本贴合' | '偏离';
  /** 面向用户的说明（含口径与建议） */
  note: string;
  /** B1151：逐采样点偏离（米，弧长均匀采样序；与 sampledPoints 同长，
   *  供 3D 场景定位偏脊段——此前仅聚合计，偏脊位置不可达） */
  deviationsM: number[];
}

const M_PER_DEG_LAT = 111320;

/** 点到线段集的最近平面距离（米，小尺度近似） */
function distToPolylineM(
  lng: number, lat: number, coords: Array<[number, number]>, cosLat: number,
): number {
  let best = Infinity;
  for (let i = 0; i < coords.length - 1; i++) {
    const [x1, y1] = coords[i];
    const [x2, y2] = coords[i + 1];
    // 平面化（米）
    const ax = x1 * M_PER_DEG_LAT * cosLat, ay = y1 * M_PER_DEG_LAT;
    const bx = x2 * M_PER_DEG_LAT * cosLat, by = y2 * M_PER_DEG_LAT;
    const px = lng * M_PER_DEG_LAT * cosLat, py = lat * M_PER_DEG_LAT;
    const dx = bx - ax, dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-12) t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
    const cx = ax + t * dx - px, cy = ay + t * dy - py;
    const d = Math.sqrt(cx * cx + cy * cy);
    if (d < best) best = d;
    if (best === 0) break;
  }
  return best;
}

/**
 * 龙脉主脉 × DEM 脊线交叉校验。
 * @returns 无主脉或无脊线时返回 null（调用方不显示）
 */
export function crosscheckDragonWithRidges(
  veins: DragonVein[] | undefined,
  ridges: RidgeValleyLine[] | undefined,
  dem: DEMGrid,
  opts: { toleranceM?: number; maxSamples?: number } = {},
): DragonRidgeCrosscheck | null {
  const main = (veins ?? []).find((v) => v.level === 'main' && !v.synthetic);
  if (!main || !main.path || main.path.length < 2) return null;
  const ridgeLines = (ridges ?? []).filter((r) => r.kind === 'ridge' && r.coords.length >= 2);
  if (ridgeLines.length === 0) return null;

  const toleranceM = Math.max(30, opts.toleranceM ?? 90);
  const maxSamples = Math.max(8, opts.maxSamples ?? 60);

  // 弧长均匀采样（平面近似；path 顶点数通常远大于采样数）
  // B2741：DragonVein.path 为 [lat, lng]（dragon_vein.ts L798 契约），而 RidgeValleyLine.coords 为
  // [lng, lat]（ridge_valley_lines.ts L25 契约）——旧实现直接把 path 当 [lng,lat] 采样进 distToPolylineM，
  // 经纬互换致「平均偏离 10808434m」级荒谬值（纬度≈经度数值错位 ×111km），交叉校验形同虚设。
  // 修复：入口统一翻转为 [lng, lat] 后再进入采样与距离计算。
  const path: Array<[number, number]> = main.path.map(([a, b]) => [b, a]);
  const samples: Array<[number, number]> = [];
  for (let i = 0; i < maxSamples; i++) {
    const t = i / (maxSamples - 1);
    const f = t * (path.length - 1);
    const i0 = Math.min(path.length - 1, Math.floor(f));
    const i1 = Math.min(path.length - 1, i0 + 1);
    const frac = f - i0;
    samples.push([
      path[i0][0] + (path[i1][0] - path[i0][0]) * frac,
      path[i0][1] + (path[i1][1] - path[i0][1]) * frac,
    ]);
  }

  const midLat = dem.bbox[1] + (dem.bbox[3] - dem.bbox[1]) / 2;
  const cosLat = Math.max(0.2, Math.cos((midLat * Math.PI) / 180));

  let onRidge = 0;
  let sum = 0;
  let maxD = 0;
  const deviationsM: number[] = [];
  for (const [lng, lat] of samples) {
    let d = Infinity;
    for (const r of ridgeLines) {
      const dd = distToPolylineM(lng, lat, r.coords, cosLat);
      if (dd < d) d = dd;
      if (d === 0) break;
    }
    if (!Number.isFinite(d)) continue;
    deviationsM.push(d);
    if (d <= toleranceM) onRidge++;
    sum += d;
    if (d > maxD) maxD = d;
  }

  const n = samples.length;
  if (n === 0) return null;
  const onRidgeRatio = onRidge / n;
  const meanDeviationM = sum / n;
  const level: DragonRidgeCrosscheck['level'] = onRidgeRatio >= 0.8 ? '贴合' : onRidgeRatio >= 0.55 ? '基本贴合' : '偏离';
  const note =
    `龙脉主脉与 DEM 山脊骨架${level}（容差 ${toleranceM}m）：` +
    `${(onRidgeRatio * 100).toFixed(0)}% 采样点落在脊线 ${toleranceM}m 内，` +
    `平均偏离 ${meanDeviationM.toFixed(0)}m / 最大 ${maxD.toFixed(0)}m。` +
    (level === '偏离'
      ? '提示：龙脉走向与实际山脊偏差较大，可能受 DEM 分辨率或边界截断影响（truncated 脉尤甚），建议结合卫星影像人工复核。'
      : '龙脉走向与实际山脊一致性良好（供参考，非实测）。');

  return { sampledPoints: n, onRidgeRatio, meanDeviationM, maxDeviationM: maxD, toleranceM, level, note, deviationsM };
}
