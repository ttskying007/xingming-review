/**
 * 阴宅 · 龙脉 × 等高线形态第三源交叉校验（B2546）
 *
 * 用户诉求（2026-10-10）：多源相互校验——OSM/卫星/等高线/地图路名。本模块补「等高线源」。
 *
 * ⚠️ 诚实化口径（红线 5）：
 *   等高线由同一 DEM 栅格派生（Marching Squares），与脊线（B1050）**同源不同特征**：
 *   脊线=TPI 局部极大骨架（梯度方向特征）；等高线=海拔带骨架（标量场切面）。
 *   故本校验检测的是「龙脉追踪算法相对 DEM 高程场的自洽性」（脊向行进不应频繁穿越海拔带），
 *   **非**独立于 DEM 的外部数据源——外部源交叉见 B2517（卫星 NDWI×OSM）/ B1052（OSM×谷线）。
 *
 * 判据（地形学常识，无古籍条文，developer_note 不评分）：
 *   龙脉沿脊行进 → 采样点所在海拔带应缓慢单调变化（穿越等高线次数少）；
 *   频繁来回穿越同级等高线 → 走向抖动/穿谷过脊（过峡除外，advisory 提示人工复核）。
 *
 * advisory-only：不参与评分（与 B1051 同口径）。
 */
import type { DragonVein } from '../types';
import type { DEMGrid } from './terrain';

export interface ContourDragonCross {
  /** 采样点数 */
  sampledPoints: number;
  /** 海拔带方向反转次数（相邻三点带序先升后降/先降后升=一次；单调跨带不计） */
  crossingCount: number;
  /** 折返率 = crossingCount / max(1, sampledPoints - 2)（0-1） */
  crossingRatio: number;
  /** 判定：顺脊（≤0.10）/ 基本顺脊（≤0.25）/ 震荡（>0.25）；阈值以 B2546 锁内合成形态实测分布校准（沿脊 0.00-0.02 / 抖动 0.26+） */
  level: '顺脊' | '基本顺脊' | '震荡';
  /** 采样点海拔带序（供调试/3D 定位抖动段） */
  bandSequence: number[];
  /** 说明（面板直读） */
  note: string;
}

/** 点 → 栅格行/列（bbox 反演；与 ridge_valley_lines.toLngLat 互逆） */
function lngLatToCell(dem: DEMGrid, lng: number, lat: number): [number, number] | null {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) return null;
  const c = Math.min(dem.width - 1, Math.max(0, Math.floor(((lng - minLng) / (maxLng - minLng)) * dem.width)));
  const r = Math.min(dem.height - 1, Math.max(0, Math.floor(((maxLat - lat) / (maxLat - minLat)) * dem.height)));
  return [r, c];
}

function sampleElev(dem: DEMGrid, lng: number, lat: number): number | null {
  const cell = lngLatToCell(dem, lng, lat);
  if (!cell) return null;
  const v = dem.data[cell[0] * dem.width + cell[1]];
  return Number.isFinite(v) ? v : null;
}

/** 弧长均匀采样（与 dragon_ridge_crosscheck 同法） */
function resamplePath(path: Array<[number, number]>, n: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const f = t * (path.length - 1);
    const i0 = Math.min(path.length - 1, Math.floor(f));
    const i1 = Math.min(path.length - 1, i0 + 1);
    const frac = f - i0;
    out.push([
      path[i0][0] + (path[i1][0] - path[i0][0]) * frac,
      path[i0][1] + (path[i1][1] - path[i0][1]) * frac,
    ]);
  }
  return out;
}

/**
 * 龙脉 × 等高线形态校验。
 * @param bands 海拔带数（等高级数+1；缺省 10）
 */
export function crosscheckDragonWithContours(
  veins: DragonVein[] | undefined,
  dem: DEMGrid,
  opts: { maxSamples?: number; bands?: number } = {},
): ContourDragonCross | null {
  const main = (veins ?? []).find((v) => v.level === 'main' && !v.synthetic);
  if (!main || !main.path || main.path.length < 3) return null;
  if (!dem || !dem.data || dem.width < 2 || dem.height < 2) return null;

  const maxSamples = Math.max(12, opts.maxSamples ?? 48);
  const samples = resamplePath(main.path, maxSamples);

  // DEM 高程极差 → 海拔带
  let eMin = Infinity;
  let eMax = -Infinity;
  for (let i = 0; i < dem.data.length; i++) {
    const v = dem.data[i];
    if (!Number.isFinite(v)) continue;
    if (v < eMin) eMin = v;
    if (v > eMax) eMax = v;
  }
  if (!Number.isFinite(eMin) || !Number.isFinite(eMax) || eMax - eMin < 1) return null;
  const bands = Math.max(3, opts.bands ?? 10);
  const bandH = (eMax - eMin) / bands;

  // 逐采样点海拔带；连续采样跨带 = 一次穿越
  const bandSequence: number[] = [];
  let outside = 0;
  // B2758：path 契约=[lat,lng]（dragon_vein.ts L798 权威；B2741 对称遗漏第二处——
  //   旧 [lng,lat] 解构使 sampleElev 收到 lng=39.88/lat=115.9 全 outside → validPairs<6
  //   → contourDragon 恒 null，3D 骨架卡等高线形态行消失）
  for (const [lat, lng] of samples) {
    const e = sampleElev(dem, lng, lat);
    if (e === null) {
      bandSequence.push(-1);
      outside++;
      continue;
    }
    bandSequence.push(Math.min(bands - 1, Math.floor((e - eMin) / bandH)));
  }

  let crossing = 0;
  let validPairs = 0;
  for (let i = 2; i < bandSequence.length; i++) {
    const a = bandSequence[i - 2];
    const b = bandSequence[i - 1];
    const c = bandSequence[i];
    if (a < 0 || b < 0 || c < 0) continue;
    validPairs++;
    // 方向反转：先升后降或先降后升（带回弹）。纯单调跨带（翻越山头）不计——
    // 沿脊线海拔必然有起伏，先升后降是正常形态；抖动是短时间内反复折返。
    const d1 = b - a;
    const d2 = c - b;
    if (d1 !== 0 && d2 !== 0 && Math.sign(d1) !== Math.sign(d2)) crossing++;
  }
  if (validPairs < 6) return null;

  const crossingRatio = crossing / validPairs;
  const level: ContourDragonCross['level'] =
    crossingRatio <= 0.10 ? '顺脊' : crossingRatio <= 0.25 ? '基本顺脊' : '震荡';
  const note =
    `龙脉主脉×等高线形态（海拔 ${Math.round(eMin)}-${Math.round(eMax)}m，${bands} 带）：` +
    `${validPairs} 对相邻采样中穿越 ${crossing} 次（${(crossingRatio * 100).toFixed(0)}%），判定 ${level}。` +
    (level === '震荡'
      ? '提示：走向频繁穿越海拔带（抖动/翻脊），建议人工复核该段龙脉与过峡。'
      : '走向与海拔带骨架自洽（DEM 派生源，供参考）。') +
    (outside > 0 ? ` ${outside} 点落在 DEM 范围外已剔除。` : '');

  return { sampledPoints: samples.length, crossingCount: crossing, crossingRatio, level, bandSequence, note };
}
