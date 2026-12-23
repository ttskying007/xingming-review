/**
 * 阴宅 · 雨季水情 × 水口对偶联动（B1066）
 *
 * 依据：B1025 降雨汇流（理性公式，简化模型）——在水口/去水段中点处读
 * 汇流分级（0-5）与峰值流量；主河道级（≥4）时水口对偶须附「雨季水位骤升」
 * 复核提示（形法上「割脚水」与「缠护水」之辨随水位而变）。
 *
 * 口径声明（红线 5）：简化水文模型（等雨强稳态），非实测；advisory-only
 * 不评分（红线 4）；全确定性。无水文场/水系时返回 null（诚实缺省）。
 */
import type { DEMGrid } from './terrain';
import type { WaterFeature } from '../types';

export interface RainfallWatergateLink {
  /** 去水段中点处汇流分级（0-5） */
  flowClassAtMouth: number;
  /** 去水段中点处峰值流量（m³/s） */
  peakFlowM3sAtMouth: number;
  /** 雨强（mm/h，复用 B1025 默认 30） */
  intensityMmPerHour: number;
  /** 主河道级（≥4）时给出雨季复核提示；否则 null */
  caveat: string | null;
}

/** 经纬度 → DEM 格索引（row-major，北→南；越界/越精度返回 -1） */
function lngLatToIdx(dem: DEMGrid, lat: number, lng: number): number {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) return -1;
  const c = Math.min(dem.width - 1, Math.floor(((lng - minLng) / (maxLng - minLng)) * dem.width));
  const r = Math.min(dem.height - 1, Math.floor(((maxLat - lat) / (maxLat - minLat)) * dem.height));
  return r * dem.width + c;
}

export function linkRainfallToWatergate(
  waterFeatures: WaterFeature[] | undefined,
  flowClass: Uint8Array | undefined,
  peakFlowM3s: Float32Array | undefined,
  dem: DEMGrid,
  opts: { intensityMmPerHour?: number; mainChannelClass?: number } = {},
): RainfallWatergateLink | null {
  const water = (waterFeatures ?? []).find((w) => (w.path?.length ?? 0) >= 3);
  if (!water || !flowClass || !peakFlowM3s || flowClass.length !== dem.width * dem.height) return null;
  const mainClass = opts.mainChannelClass ?? 4;
  const path = water.path as Array<[number, number]>;
  const p = path[Math.floor((path.length - 1) / 2)]; // [lat,lng] 去水段中点
  const idx = lngLatToIdx(dem, p[0], p[1]);
  if (idx < 0) return null;
  const cls = flowClass[idx] ?? 0;
  const q = peakFlowM3s[idx] ?? 0;
  const caveat =
    cls >= mainClass
      ? `雨季水情：去水口汇流达主河道级（${cls} 级，Q≈${q.toFixed(1)}m³/s @${opts.intensityMmPerHour ?? 30}mm/h）——` +
        '暴雨期水位骤升，须实地复核「割脚水/缠护水」之辨：穴场离水净距与高差是否充足（简化水文模型，非实测，供参考不评分）。'
      : null;
  return {
    flowClassAtMouth: cls,
    peakFlowM3sAtMouth: Math.round(q * 10) / 10,
    intensityMmPerHour: opts.intensityMmPerHour ?? 30,
    caveat,
  };
}
