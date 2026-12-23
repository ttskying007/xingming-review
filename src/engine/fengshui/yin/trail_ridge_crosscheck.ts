/**
 * 阴宅 · 山路/步道 × 山脊线距离级一致性交叉校验（B1062）
 *
 * 形法依据：《雪心赋》「路随山走」——山路/樵道常循龙脊而行（B1028 3D 图层注释）。
 * 与 B1051（龙脉×脊）/B1052（水×谷）构成同族距离级交叉校验：OSM 山径是否贴脊。
 *
 * 口径声明（诚实标注，红线 5）：
 *   · 输入 GeoPolylineFeature.coordinates 为 [lat, lng]（引擎 3D 约定），
 *     RidgeValleyLine.coords 为 [lng, lat]；模块内部统一为 [lng, lat] 求平面距离；
 *   · 容差缺省 60m（山径贴脊紧于水系沿谷的 90m）；逐条弧长等比采样 24 点；
 *   · advisory-only：仅显示/比对，不参与评分（红线 4）；全确定性。
 */
import type { GeoPolylineFeature } from './yin_terrain_3d_engine';
import type { RidgeValleyLine } from './ridge_valley_lines';

export interface TrailRidgeCrosscheck {
  /** 参与校验的山径条数 */
  trailCount: number;
  /** 采样点总数 */
  sampledPoints: number;
  /** 落在容差内（视为沿脊）的比例 [0,1] */
  onRidgeRatio: number;
  /** 平均偏差（米） */
  meanDeviationM: number;
  /** 最大偏差（米） */
  maxDeviationM: number;
  toleranceM: number;
  /** 判定：贴合 / 基本贴合 / 偏离 */
  level: '贴合' | '基本贴合' | '偏离';
  /** 面向用户说明（含口径） */
  note: string;
}

const M_PER_DEG_LAT = 111320;
const EARTH_M_PER_DEG_LNG = 111320; // ×cosφ 在采样时按点纬度取

/** 折线弧长等比采样（含首尾点） */
function samplePolyline(path: Array<[number, number]>, n: number): Array<[number, number]> {
  if (path.length < 2) return path.slice();
  const segLen: number[] = [];
  let total = 0;
  const cos = Math.cos((((path[0][0] + path[path.length - 1][0]) / 2) * Math.PI) / 180);
  for (let i = 0; i < path.length - 1; i++) {
    const dLat = path[i + 1][0] - path[i][0];
    const dLng = (path[i + 1][1] - path[i][1]) * cos;
    const d = Math.sqrt(dLat * dLat + dLng * dLng);
    segLen.push(d);
    total += d;
  }
  if (total <= 0) return [path[0]];
  const out: Array<[number, number]> = [];
  for (let k = 0; k < n; k++) {
    let target = (total * k) / (n - 1);
    let i = 0;
    while (i < segLen.length - 1 && target > segLen[i]) { target -= segLen[i]; i++; }
    const t = segLen[i] > 0 ? Math.min(1, target / segLen[i]) : 0;
    out.push([
      path[i][0] + (path[i + 1][0] - path[i][0]) * t,
      path[i][1] + (path[i + 1][1] - path[i][1]) * t,
    ]);
  }
  return out;
}

export function crosscheckTrailsWithRidges(
  trails: GeoPolylineFeature[] | undefined,
  ridges: RidgeValleyLine[] | undefined,
  opts: { toleranceM?: number; samplesPerTrail?: number } = {},
): TrailRidgeCrosscheck | null {
  const trailList = (trails ?? []).filter((t) => t.isTrail && (t.coordinates?.length ?? 0) >= 2);
  const ridgeList = (ridges ?? []).filter((r) => r.kind === 'ridge' && r.coords.length >= 2);
  if (trailList.length === 0 || ridgeList.length === 0) return null;

  const toleranceM = Math.max(30, opts.toleranceM ?? 60);
  const samples = Math.max(8, opts.samplesPerTrail ?? 24);

  let totalPts = 0, onRidge = 0, sumD = 0, maxD = 0;
  for (const t of trailList) {
    const pts = samplePolyline(t.coordinates as Array<[number, number]>, samples); // [lat,lng]
    for (const [lat, lng] of pts) {
      const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
      let best = Infinity;
      for (const r of ridgeList) {
        for (const [rlng, rlat] of r.coords) { // [lng,lat]
          const dx = (lng - rlng) * EARTH_M_PER_DEG_LNG * cosLat;
          const dy = (lat - rlat) * M_PER_DEG_LAT;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < best) best = d;
        }
      }
      if (!isFinite(best)) continue;
      totalPts++;
      sumD += best;
      if (best > maxD) maxD = best;
      if (best <= toleranceM) onRidge++;
    }
  }
  if (totalPts === 0) return null;

  const ratio = onRidge / totalPts;
  const level: TrailRidgeCrosscheck['level'] = ratio >= 0.75 ? '贴合' : ratio >= 0.5 ? '基本贴合' : '偏离';
  const note =
    `OSM 山径与山脊线${level}（${Math.round(ratio * 100)}% 在容差 ${toleranceM}m 内，` +
    `平均偏差 ${Math.round(sumD / totalPts)}m）：` +
    (level === '偏离'
      ? '「路随山走」印证不足，可能为 DEM 分辨率/山径绕行/数据密度所致，建议结合卫星影像人工复核。'
      : '山径循脊（路随山走），与龙脉走向互为印证（供参考，非实测）。');

  return {
    trailCount: trailList.length,
    sampledPoints: totalPts,
    onRidgeRatio: Math.round(ratio * 100) / 100,
    meanDeviationM: Math.round(sumD / totalPts),
    maxDeviationM: Math.round(maxD),
    toleranceM,
    level,
    note,
  };
}
