/**
 * 阴宅 · 水口流向轴 × 山谷线角度级交叉校验（B1063）
 *
 * B1052 是水×谷距离级（水在谷中）；本模块是角度级——去水段（path 末段）走向轴
 * vs 就近谷线局部走向轴夹角差：同轴≤15°/斜交≤35°/分歧。与 B1056（龙×脊角度级）
 * 同族；角度级能发现「在谷但斜穿」形态，与距离级互补。
 *
 * 口径声明（红线 5）：无向轴（复用 B1029 polylineAxisDeg）；WaterFeature.path 为
 * [lat,lng]、RidgeValleyLine.coords 为 [lng,lat]——统一翻转后比较；角差归并 [0,90]；
 * advisory-only 不评分（红线 4）；全确定性。
 */
import type { RidgeValleyLine } from './ridge_valley_lines';
import type { WaterFeature } from '../types';
import { polylineAxisDeg } from '../geo_bearing_label';

export interface WaterValleyBearingCrosscheck {
  flowAxisDeg: number;
  valleyAxisDeg: number;
  angleDiffDeg: number;
  level: '同轴' | '斜交' | '分歧';
  /** 就近谷线到去水段中点的平均距离（米，上下文） */
  proximityM: number;
  note: string;
}

const M_PER_DEG_LAT = 111320;
const flip = (p: [number, number]): [number, number] => [p[1], p[0]];

/** 轴差归并 [0,90] */
function axisDiff(a: number, b: number): number {
  let d = Math.abs(a - b) % 180;
  if (d > 90) d = 180 - d;
  return d;
}

export function crosscheckWaterValleyBearing(
  waterFeatures: WaterFeature[] | undefined,
  valleys: RidgeValleyLine[] | undefined,
  opts: { flowSpan?: number; localSpan?: number } = {},
): WaterValleyBearingCrosscheck | null {
  const water = (waterFeatures ?? []).find((w) => (w.path?.length ?? 0) >= 3);
  const valleyList = (valleys ?? []).filter((v) => v.kind === 'valley' && v.coords.length >= 2);
  if (!water || valleyList.length === 0) return null;
  const flowSpan = Math.max(2, opts.flowSpan ?? 4);
  const localSpan = Math.max(2, opts.localSpan ?? 6);

  // 去水段：path（[lat,lng]）末 flowSpan 点（polylineAxisDeg 输入约定 [lat,lng]）
  const tailLL = (water.path as Array<[number, number]>).slice(-flowSpan);
  const tail = tailLL.map(flip); // → [lng,lat]，仅用于距离
  const mid = tail[Math.floor(tail.length / 2)];
  const flowAxisDeg = polylineAxisDeg(tailLL);

  // 就近谷线：谷线各点到去水段中点最小距离的最小者，取其局部轴
  const cosLat = Math.max(0.2, Math.cos((mid[1] * Math.PI) / 180));
  let bestIdx = -1, bestD = Infinity, bestPtIdx = 0;
  valleyList.forEach((v, vi) => {
    v.coords.forEach((c, ci) => {
      const dx = (c[0] - mid[0]) * 111320 * cosLat;
      const dy = (c[1] - mid[1]) * M_PER_DEG_LAT;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestD) { bestD = d; bestIdx = vi; bestPtIdx = ci; }
    });
  });
  if (bestIdx < 0) return null;
  const v = valleyList[bestIdx];
  const lo = Math.max(0, bestPtIdx - Math.floor(localSpan / 2));
  const hi = Math.min(v.coords.length, lo + localSpan);
  const valleyAxisDeg = polylineAxisDeg(v.coords.slice(lo, hi).map(flip));
  const angleDiffDeg = Math.round(axisDiff(flowAxisDeg, valleyAxisDeg) * 10) / 10;
  const level: WaterValleyBearingCrosscheck['level'] =
    angleDiffDeg <= 15 ? '同轴' : angleDiffDeg <= 35 ? '斜交' : '分歧';

  return {
    flowAxisDeg: Math.round(flowAxisDeg * 10) / 10,
    valleyAxisDeg: Math.round(valleyAxisDeg * 10) / 10,
    angleDiffDeg,
    level,
    proximityM: Math.round(bestD),
    note:
      `去水段轴 ${Math.round(flowAxisDeg)}° vs 就近谷线局部轴 ${Math.round(valleyAxisDeg)}°（差 ${angleDiffDeg}°）：` +
      (level === '同轴'
        ? '水沿谷去（水口顺遂），与 B1052 距离级互证（供参考，非实测）。'
        : level === '斜交'
          ? '水在谷中但走向斜交，疑似谷线插值或支流汇入，建议复核（供参考，非实测）。'
          : '去水与谷线走向分歧——「在谷但斜穿」，谷线/水系数据需人工复核（供参考，非实测）。'),
  };
}
