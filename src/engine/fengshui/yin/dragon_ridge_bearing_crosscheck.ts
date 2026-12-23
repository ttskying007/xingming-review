/**
 * 阴宅 · 龙脉入首段 × 就近主脊段**角度级对偶**交叉校验（B1056）
 *
 * 定位：B1051 是**距离级**（脉是否走在脊上），本模块是**角度级**——
 * 入首段（主脉末段，结穴端）走向轴 vs 就近脊线局部走向轴的夹角差：
 * 同轴（≤15°）/ 斜交（≤35°）/ 分歧（>35°）。角度级能发现「贴脊但横切」的形态，
 * 与距离级互补。
 *
 * 口径声明（诚实标注，红线 5）：
 *   · 走向用**无向轴**（脊线本身无正反义）；输入 DragonVein.path 为 [lat, lng]
 *     （B2758 对齐 dragon_vein.ts L798 权威契约，旧 [lng,lat]+flip 为 B2741 对称遗漏已修）、
 *     RidgeValleyLine.coords 为 [lng, lat]（进 B1029 几何工具前翻转为 [lat, lng]）；
 *   · 角差归并到 [0°, 90°]（轴对称）；小尺度等距圆柱近似；
 *   · advisory-only：仅显示/比对，不参与评分（红线 4）；全确定性。
 */
import type { RidgeValleyLine } from './ridge_valley_lines';
import { polylineAxisDeg } from '../geo_bearing_label';

export interface DragonRidgeBearingCrosscheck {
  /** 入首段轴角（度，[0,180)） */
  approachAxisDeg: number;
  /** 就近脊线局部轴角（度，[0,180)） */
  ridgeAxisDeg: number;
  /** 轴角差（归并到 [0,90]） */
  angleDiffDeg: number;
  /** 判定：同轴 / 斜交 / 分歧 */
  level: '同轴' | '斜交' | '分歧';
  /** 就近脊线在入首中点附近的平均距离（米，供上下文） */
  proximityM: number;
  /** 面向用户说明（含口径） */
  note: string;
}

const M_PER_DEG_LAT = 111320;
/** [lng,lat] → [lat,lng]（B1029 工具约定） */
const flip = (p: [number, number]): [number, number] => [p[1], p[0]];

export function crosscheckDragonRidgeBearing(
  dragonVeins: Array<{ level?: string; synthetic?: boolean; path?: Array<[number, number]> }> | undefined,
  ridges: RidgeValleyLine[] | undefined,
  opts: { approachSpan?: number; localSpan?: number } = {},
): DragonRidgeBearingCrosscheck | null {
  const vein = (dragonVeins ?? []).find((v) => v.level === 'main' && !v.synthetic && (v.path?.length ?? 0) >= 3);
  const ridgeList = (ridges ?? []).filter((r) => r.kind === 'ridge' && r.coords.length >= 2);
  if (!vein || ridgeList.length === 0) return null;

  const approachSpan = Math.max(2, opts.approachSpan ?? 4);
  const localSpan = Math.max(2, opts.localSpan ?? 6);

  // B2758：path 契约对齐 B2741——DragonVein.path 为 [lat,lng]（dragon_vein.ts L798/实跑
  //   yin_terrain_3d_engine L1226 [lat,lng] 解构消费），本文件旧「[lng,lat]+flip」契约
  //   是 B2741 对称遗漏：flip 把 lat/lng 互换 → midLat≈115° 级越界 → 就近脊线选择与
  //   轴向全错 → dragonBearing 恒「分歧」。修复：path 直接按 [lat,lng] 用（不 flip）；
  //   ridge coords 仍为 [lng,lat]（ridge_valley_lines.ts L25），localSeg 翻转保留。
  const path = vein.path as Array<[number, number]>; // [lat, lng]，path[end]=结穴端
  // 入首段：末尾 approachSpan 个点（已 [lat,lng]，polylineAxisDeg 直用）
  const approach = path.slice(Math.max(0, path.length - approachSpan));
  const mid = approach[Math.floor(approach.length / 2)]; // [lat,lng]
  const midLng = mid[1], midLat = mid[0];
  const cosLat = Math.max(0.2, Math.cos((midLat * Math.PI) / 180));

  // 就近脊线 + 最近点局部段
  let bestRidge: RidgeValleyLine | null = null;
  let bestDist = Infinity;
  let bestIdx = 0;
  for (const r of ridgeList) {
    for (let i = 0; i < r.coords.length; i++) {
      const [lng, lat] = r.coords[i];
      const dx = (lng - midLng) * M_PER_DEG_LAT * cosLat;
      const dy = (lat - midLat) * M_PER_DEG_LAT;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestDist) { bestDist = d; bestRidge = r; bestIdx = i; }
    }
  }
  if (!bestRidge) return null;

  const half = Math.floor(localSpan / 2);
  const lo = Math.max(0, bestIdx - half);
  const hi = Math.min(bestRidge.coords.length, bestIdx + half + 1);
  const localSeg = bestRidge.coords.slice(lo, hi).map(flip);

  const approachAxisDeg = polylineAxisDeg(approach);
  const ridgeAxisDeg = polylineAxisDeg(localSeg);
  let diff = Math.abs(approachAxisDeg - ridgeAxisDeg);
  if (diff > 90) diff = 180 - diff;

  const level: DragonRidgeBearingCrosscheck['level'] = diff <= 15 ? '同轴' : diff <= 35 ? '斜交' : '分歧';
  const note =
    `入首段与就近主脊走向${level}（轴差 ${diff.toFixed(0)}°，脊距 ${bestDist.toFixed(0)}m）：` +
    `入首轴 ${approachAxisDeg.toFixed(0)}° / 脊轴 ${ridgeAxisDeg.toFixed(0)}°。` +
    (level === '分歧' ? '提示：贴脊但走向分歧，可能为横龙/ DEM 平滑效应，建议结合卫星影像人工复核。' : '龙脊走向一致（供参考，非实测）。');

  return { approachAxisDeg, ridgeAxisDeg, angleDiffDeg: diff, level, proximityM: bestDist, note };
}
