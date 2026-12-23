/**
 * B4364 —— 3D 尾迹在 20km 视野下太稀：**粒子数按格子数给，密度随跨度骤降**
 *
 * 用户反馈（B4337 之后仍存在）：拉开到 20km，流动尾迹看起来稀。
 * 根因：`waterCount = w*h*0.02`（格子数）—— 2km 与 20km 的 DEM 都是 176–198 格 ⇒ 粒子数几乎不变，
 * 但每格代表的米数差 10 倍 ⇒ **世界空间密度骤降**。
 *
 * 处置：`flowTrailScale(bbox)`（纯函数）以 2km 为基准对密度线性补偿（上限 2.5×）、寿命以 4km 为基准（上限 1.6×）；
 * 调用方再封顶总粒子数（水 3200 / 风 2400）保护帧率；两个系数写入 `layerCounters` 供自证。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { flowTrailScale } from '../../src/engine/fengshui/yin/flow_trails.ts';

const SRC = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
const LIB = fs.readFileSync('src/engine/fengshui/yin/flow_trails.ts', 'utf8');

/** 以某纬度为中点的正方形 bbox（单位：度，近似按 111km/度） */
const bboxOfKm = (km: number, midLat = 34.38): [number, number, number, number] => {
  const dLat = km / 2 / 110.54;
  const dLng = km / 2 / (111.32 * Math.cos((midLat * Math.PI) / 180));
  return [109.27 - dLng, midLat - dLat, 109.27 + dLng, midLat + dLat];
};

describe('B4364 尾迹密度补偿', () => {
  it('① 2km 基准：不放大（densityMul=1、lifeMul=1）', () => {
    const s = flowTrailScale(bboxOfKm(2));
    expect(s.spanKm).toBeGreaterThan(1.8);
    expect(s.spanKm).toBeLessThan(2.2);
    // 2km 恰好落在基准点附近（浮点误差 1e-13 级）⇒ 用近似比较，但**必须是"不放大"**
    expect(s.densityMul).toBeCloseTo(1, 6);
    expect(s.lifeMul).toBeCloseTo(1, 6);
  });

  it('② 20km：密度到上限 2.5×、寿命到上限 1.6×（真机实测 20.1km ⇒ 2.5×，粒子 1372→3430）', () => {
    const s = flowTrailScale(bboxOfKm(20));
    expect(s.spanKm).toBeGreaterThan(19);
    expect(s.spanKm).toBeLessThan(21);
    expect(s.densityMul).toBe(2.5);
    expect(s.lifeMul).toBe(1.6);
  });

  it('③ 中间跨度单调不减（10km 落在 1 与 2.5 之间）', () => {
    const s10 = flowTrailScale(bboxOfKm(10));
    expect(s10.densityMul).toBeGreaterThan(1);
    expect(s10.densityMul).toBeLessThanOrEqual(2.5);   // 10km 恰好 2.5（上限边界）
    // 上限在 5km 处开始生效（span/2 = 2.5）⇒ 用 3km 验证“中间值”
    expect(flowTrailScale(bboxOfKm(3)).densityMul).toBeLessThan(2.5);
    expect(s10.lifeMul).toBeGreaterThanOrEqual(1);
  });

  it('④ 反证：小跨度不许被"补偿"（≤2km 一律 1.0）；异常 bbox 不许产出 NaN/Infinity', () => {
    expect(flowTrailScale(bboxOfKm(0.5)).densityMul).toBe(1);
    const degenerate = flowTrailScale([0, 0, 0, 0]);
    expect(Number.isFinite(degenerate.densityMul)).toBe(true);
    expect(degenerate.densityMul).toBe(1);
  });

  it('⑤ 引擎接线：用纯函数、封顶粒子数、系数进自证计数', () => {
    expect(LIB).toContain('export function flowTrailScale');
    expect(SRC).toContain('flowTrailScale(this.config.dem.bbox)');
    expect(SRC).toMatch(/waterCount = Math\.min\(3200/);
    expect(SRC).toMatch(/windCount = Math\.min\(2400/);
    expect(SRC).toContain('flowTrailSpanKm');
    expect(SRC).toContain('flowTrailDensityMul');
    // 寿命也要跟着乘（否则远处只有"点"没有"线"）
    expect(SRC).toMatch(/maxAgeSec: 2\.0 \* lifeMul/);
    expect(SRC).toMatch(/maxAgeSec: 1\.8 \* lifeMul/);
  });
});
