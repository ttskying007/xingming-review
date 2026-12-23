/**
 * B501 毡唇检测对拍（detectZhanChun）
 * 语证：《人子须知》「穴前吐出毡唇」「要毡唇圆整……最忌唇毡不明，有一于此，则非眞结」；
 * 《山洋指迷》同证。几何检测 developer_note：坡度/平坦度阈值为工程量化（语料无数值）。
 *
 * 合成 DEM 注意：terrain 的 row=(maxLat-lat)/span*(h-1) → row 0=北；RES=8 使 10m 步进
 * 不落在格界（round 半格陷阱），穴点取精确格心。
 */
import { describe, it, expect } from 'vitest';
import { detectZhanChun } from '../../src/engine/fengshui/yin/xue_qing.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const RES = 8; // 8m/格
const LAT0 = 30, LNG0 = 116;
const SPAN = 21 * RES / 111320; // lat 跨度（度）

/** 合成 DEM：21×21。set(k) 中 k=10-row 为「向北格数」（穴点 k=0） */
function mkDEM(set: (k: number) => number): DEMGrid {
  const w = 21, h = 21;
  const data = new Float32Array(w * h);
  for (let row = 0; row < h; row++)
    for (let col = 0; col < w; col++) data[row * w + col] = set(10 - row);
  return {
    width: w, height: h, data,
    bbox: [LNG0, LAT0, LNG0 + SPAN * Math.cos(LAT0 * Math.PI / 180) / Math.cos(LAT0 * Math.PI / 180) + (SPAN - SPAN), LAT0 + SPAN],
    resolution: RES,
  };
}

// 穴点精确格心 (row 10, col 10)，facing=0（正北，row 减方向）
const XUE: [number, number] = [LAT0 + 10.5 * RES / 111320, LNG0 + 10.5 * RES / (111320 * Math.cos(LAT0 * Math.PI / 180))];

describe('B501 detectZhanChun 毡唇检测', () => {
  it('① 穴前连续缓降平台 → present（「穴前吐出毡唇」）', () => {
    // 穴场 100m，向北每格缓降 0.5m
    const dem = mkDEM((k) => 100 - Math.max(0, k) * 0.5);
    const r = detectZhanChun(dem, XUE, 0);
    expect(r.degraded).toBeUndefined();
    expect(r.present).toBe(true);
    expect(r.lengthM).toBe(60);
    expect(r.flatness).toBeGreaterThanOrEqual(0.5);
  });

  it('② 穴前陡坡直落 → 毡唇不备（「最忌唇毡不明」）', () => {
    // 每格骤降 8m（> 单档上限 4m）
    const dem = mkDEM((k) => 100 - Math.max(0, k) * 8);
    const r = detectZhanChun(dem, XUE, 0);
    expect(r.present).toBe(false);
    expect(r.lengthM).toBe(0);
  });

  it('③ 平台末端临田骤坎 → hasLipEdge（「临田蘸水」）', () => {
    // 平台 k≤4 每格降 0.5，k≥5 骤落 5m
    const dem = mkDEM((k) => (k <= 4 ? 100 - Math.max(0, k) * 0.5 : 93));
    const r = detectZhanChun(dem, XUE, 0);
    expect(r.present).toBe(true);
    expect(r.lengthM).toBeGreaterThanOrEqual(20);
    expect(r.hasLipEdge).toBe(true);
  });

  it('④ 穴点高程缺失 → 诚实降级', () => {
    const dem = mkDEM(() => NaN);
    const r = detectZhanChun(dem, XUE, 0);
    expect(r.present).toBe(false);
    expect(r.degraded).toBe(true);
  });

  it('⑤ 剖面全出格 → 诚实降级', () => {
    const dem = mkDEM(() => 100);
    // 穴点贴近北边界（row≈0.1）：剖面朝北 10m 即出格
    const nearEdge: [number, number] = [LAT0 + 20.9 * RES / 111320, LNG0 + 10.5 * RES / (111320 * Math.cos(LAT0 * Math.PI / 180))];
    const r = detectZhanChun(dem, nearEdge, 0);
    expect(r.degraded).toBe(true);
  });
});
