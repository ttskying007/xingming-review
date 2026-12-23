/**
 * B4412 —— 地形阈值两侧不一致（筛选自适应、评分固定 25°）+ 局部高点被判河道
 *
 * 现场（名墓评估）：
 * ```
 * 明长陵 xue 15，原因「地形不适宜（水域/河道(汇水207)）」  ← 宝顶被判成河道
 * ```
 * 两个独立缺陷：
 *  ① `generateXueCandidates()` 用 `slopeMax = max(25°, 坡度P75)` 放宽陡峭山区，
 *     而 `scoreXueWithBreakdown()` 调 `isTerrainSuitable()` **不传 limits** ⇒ 仍按 25° 判 ⇒ 自适应选进来的坡地候选在评分时被判"不适宜"、直接 15 分；
 *  ② 水域判据只看 `flowAcc > 阈值`：30m DEM 上 0.19 km² 的小汇水就能过线，
 *     而**局部高点（宝顶/封土）不可能是河道** ⇒ 加"非 5×5 局部高点"条件。
 *
 * 判据：
 *  ① `adaptiveTerrainLimits()` 是**单一真源**（筛选与评分都调它），且按数组引用记忆化（每轮只排序一次）；
 *  ② 缓坡（12°）在两种调用下都"适宜"；陡坡（40°）在自适应放宽后适宜、默认 25° 下不适宜；
 *  ③ 汇水超阈值但**是局部高点** ⇒ 仍适宜（旧实现判不适宜）；
 *  ④ **反证**：汇水超阈值且是局部**低点** ⇒ 仍判水域（不许把真河道放进来）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { adaptiveTerrainLimits, isTerrainSuitable } from '../../src/engine/fengshui/yin/point_selection.ts';
import { coordToGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const N = 60, RES = 30, LAT = 30, LNG = 120;
const cos = Math.cos((LAT * Math.PI) / 180);
const bbox: [number, number, number, number] = [
  LNG - (N / 2) * RES / (111320 * cos), LAT - (N / 2) * RES / 110540,
  LNG + (N / 2) * RES / (111320 * cos), LAT + (N / 2) * RES / 110540,
];
const degPerRow = 110540 / RES;
/** 斜坡 DEM：每行升 `deg` 度对应的米数 */
const slopeDem = (slopeDeg: number): DEMGrid => {
  const data = new Float32Array(N * N);
  const rise = Math.tan((slopeDeg * Math.PI) / 180) * RES;
  for (let r = 0; r < N; r += 1) for (let c = 0; c < N; c += 1) data[r * N + c] = 100 + (N - r) * rise;
  return { width: N, height: N, data, bbox, resolution: RES };
};
/** `computeSlope()` 存的是**度**（不是 tan）：`atan(...)*180/π` ⇒ 这里也填度数 */
const slopeArr = (deg: number) => new Float32Array(N * N).fill(deg);
const flowArr = (v: number) => new Float32Array(N * N).fill(v);

describe('B4412 地形阈值一致性', () => {
  it('① adaptiveTerrainLimits 是单一真源且记忆化（同一数组引用返回同一对象）', () => {
    const s = slopeArr(40);
    const a = adaptiveTerrainLimits(s, RES);
    const b = adaptiveTerrainLimits(s, RES);
    expect(a).toBe(b);
    expect(a.slopeMax).toBeGreaterThanOrEqual(25);
    expect(a.cliffMax).toBe(30);
    const src = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
    expect(src).toContain('const adaptiveLimits = adaptiveTerrainLimits(computedSlope, dem.resolution);');
    expect(src).toContain('isTerrainSuitable(dem, slope, flowAcc, lat, lng, adaptiveTerrainLimits(slope, dem.resolution))');
  });

  it('② 陡坡：默认 25° 判不适宜，自适应放宽后适宜（说明两侧必须同口径）', () => {
    const dem = slopeDem(40);
    const s = slopeArr(40);
    const f = flowArr(1);
    expect(isTerrainSuitable(dem, s, f, LAT, LNG).suitable).toBe(false);
    expect(isTerrainSuitable(dem, s, f, LAT, LNG, adaptiveTerrainLimits(s, RES)).suitable).toBe(true);
  });

  it('③ 汇水超阈值但为局部高点（封土/宝顶）⇒ 不再判河道', () => {
    const dem = slopeDem(5);
    const [cc, rr] = coordToGrid(dem, LAT, LNG);
    // 只抬高 5m（>0.3m 阈值 ⇒ 判局部高点；<30m ⇒ 不触发"悬崖"判据，隔离被测逻辑）
    dem.data[rr * N + cc] += 5;
    const r = isTerrainSuitable(dem, slopeArr(5), flowArr(500), LAT, LNG, adaptiveTerrainLimits(slopeArr(5), RES));
    expect(r.suitable).toBe(true);
  });

  it('④ 反证：汇水超阈值且为局部低点 ⇒ 仍判水域', () => {
    const dem = slopeDem(5);
    const [cc, rr] = coordToGrid(dem, LAT, LNG);
    dem.data[rr * N + cc] -= 5;                           // 局部低洼（河谷，−5m）
    const r = isTerrainSuitable(dem, slopeArr(5), flowArr(500), LAT, LNG, adaptiveTerrainLimits(slopeArr(5), RES));
    expect(r.suitable).toBe(false);
    expect(r.reason).toContain('水域');
  });
});
