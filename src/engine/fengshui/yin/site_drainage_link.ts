/**
 * 阴宅 · 穴场标高 × 洼地/溢流水位联动（B1067）
 *
 * 依据：B1027 洼地检测（Planchon-Darboux 淤积口径）——穴点落在洼地内
 * （积水渐深）为「浸葬」形法大忌；穴点侧临洼地且标高低于溢流面时，
 * 暴雨期同样存在回水/浸渗风险（与 B1066 雨季水情同族联动）。
 *
 * 口径声明（红线 5）：淤积深度为 DEM 简化水文口径，非实测；侧临判定用
 * 洼心距离近似（非盆地边界精确距离）；advisory-only 不评分（红线 4）；
 * 全确定性。
 */
import type { DEMGrid } from './terrain';
import type { DepressionResult } from './hydrology_flow';

export interface SiteDrainageLink {
  /** 穴场高程（米）；越界为 null */
  siteElev: number | null;
  /** 穴点是否落在洼地内 */
  inBasin: boolean;
  /** 穴点处淤积深度（米，非洼地为 0） */
  fillDepthM: number;
  /** 最近洼地洼心距离（米；无洼地为 null） */
  nearestBasinDistM: number | null;
  /** 最近洼地溢流高程（米） */
  nearestSpillElev: number | null;
  /** 判定：浸葬风险（洼内且淤积≥minFill）/ 侧临洼地（近且低于溢流面）/ null */
  level: '浸葬风险' | '侧临洼地' | null;
  /** 复核提示（level 非空时给出） */
  caveat: string | null;
}

/** 经纬度 → DEM 格下标（row-major，北→南；越界 -1） */
function lngLatToIdx(dem: DEMGrid, lat: number, lng: number): number {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) return -1;
  const c = Math.min(dem.width - 1, Math.floor(((lng - minLng) / (maxLng - minLng)) * dem.width));
  const r = Math.min(dem.height - 1, Math.floor(((maxLat - lat) / (maxLat - minLat)) * dem.height));
  return r * dem.width + c;
}

/** 格下标 → 经纬度（格心） */
function idxToLngLat(dem: DEMGrid, idx: number): [number, number] {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  const r = Math.floor(idx / dem.width);
  const c = idx % dem.width;
  return [
    minLng + (c + 0.5) * ((maxLng - minLng) / dem.width),
    maxLat - (r + 0.5) * ((maxLat - minLat) / dem.height),
  ];
}

export function assessSiteDrainage(
  xuePoint: [number, number] | undefined,
  depression: DepressionResult | undefined,
  dem: DEMGrid,
  opts: { nearLimitM?: number; minFillM?: number } = {},
): SiteDrainageLink | null {
  if (!xuePoint || !depression || depression.basins.length === 0) return null;
  const nearLimitM = opts.nearLimitM ?? 150;
  const minFillM = opts.minFillM ?? 0.5;

  const idx = lngLatToIdx(dem, xuePoint[0], xuePoint[1]);
  if (idx < 0) return null;
  const siteElev = dem.data[idx] ?? null;

  const inBasin = depression.basinIdOf[idx] >= 0;
  const fillDepthM = depression.fillDepth[idx] ?? 0;

  // 最近洼地（洼心近似）
  const cosLat = Math.max(0.2, Math.cos((xuePoint[0] * Math.PI) / 180));
  let bestDist = Infinity, bestSpill: number | null = null;
  for (const b of depression.basins) {
    const [blng, blat] = idxToLngLat(dem, b.sink.row * dem.width + b.sink.col);
    const dx = (xuePoint[1] - blng) * 111320 * cosLat;
    const dy = (xuePoint[0] - blat) * 111320;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestDist) { bestDist = d; bestSpill = b.spillElev; }
  }

  let level: SiteDrainageLink['level'] = null;
  let caveat: string | null = null;
  if (inBasin && fillDepthM >= minFillM) {
    level = '浸葬风险';
    caveat =
      `穴场落于汇水洼地内（淤积深度 ${fillDepthM.toFixed(1)}m，溢流面 ${bestSpill?.toFixed(0) ?? '?'}m）——` +
      '「浸葬」大忌：雨水积聚渐深，棺骸易浸，须实地复核排水或另择穴（简化水文口径，非实测，供参考不评分）。';
  } else if (!inBasin && bestDist <= nearLimitM && siteElev != null && bestSpill != null && siteElev < bestSpill) {
    level = '侧临洼地';
    caveat =
      `穴场侧临洼地（洼心 ${Math.round(bestDist)}m，穴场 ${siteElev.toFixed(0)}m 低于溢流面 ${bestSpill.toFixed(0)}m）——` +
      '暴雨期可能回水浸渗，建议复核穴场高程与排水路径（简化水文口径，非实测，供参考不评分）。';
  }

  return {
    siteElev: siteElev == null ? null : Math.round(siteElev * 10) / 10,
    inBasin,
    fillDepthM: Math.round(fillDepthM * 100) / 100,
    nearestBasinDistM: isFinite(bestDist) ? Math.round(bestDist) : null,
    nearestSpillElev: bestSpill,
    level,
    caveat,
  };
}
