/**
 * B1025 永久测试：降雨汇流模拟 + 地形风场（阴宅寻龙深化路线第二步）
 *
 * 承接 B1024（流向场/洼地/径流）：本批补「下雨时的水怎么流、风怎么吹」——
 *   · `simulateRainfallRunoff` —— 等雨强稳态 + 理性公式 + 坡度流速模型（**简化模型，非水文实测**）；
 *   · `computeWindExposure`   —— 地形暴露度经验模型（迎风加速 / 背风风影，**非 CFD**）；
 *   · `traceWindProfile`      —— 沿风向剖线（供 3D 流线/粒子）。
 *
 * 关键不变量：汇水面积**质量守恒**（Σ格数 = 网格格数）、流量对雨强**线性**、
 * 风场对**风向翻转**的迎/背风坡互换。
 */
import { describe, it, expect } from 'vitest';
import {
  simulateRainfallRunoff, computeWindExposure, traceWindProfile,
} from '../../src/engine/fengshui/yin/hydrology_flow.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

function makeDem(
  width: number,
  height: number,
  elev: (c: number, r: number) => number,
  resolution = 30,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) data[r * width + c] = elev(c, r);
  }
  return { width, height, data, bbox: [114, 29, 115, 30], resolution };
}

describe('B1025 降雨汇流 + 地形风场', () => {
  it('降雨汇流：汇水面积质量守恒（Σ格面积 = N × 分辨率²）', () => {
    const dem = makeDem(12, 12, (c, r) => 1000 - c * 6 - r * 4);
    const res = simulateRainfallRunoff(dem, { intensityMmPerHour: 30, durationMinutes: 60 });
    const cellArea = dem.resolution * dem.resolution;
    const expectKm2 = (dem.width * dem.height * cellArea) / 1e6;
    // 集水区面积按**出口格**汇水求和 ⇒ 每格恰归属一个出口 ⇒ 恒等于网格总面积
    expect(res.contributingAreaKm2).toBeCloseTo(expectKm2, 6);
    // 汇水面积场的**计数**守恒：每格自计 1（面积场 = 计数 × 分辨率²）
    const countSum = Array.from(res.cellAreaM2).reduce((a, b) => a + b, 0) / cellArea;
    expect(countSum).toBeGreaterThanOrEqual(dem.width * dem.height); // 含上游重复计数，下界为 N
  });

  it('降雨汇流：峰值流量遵循理性公式 Q = C·i·A/3.6e6（逐格抽验）', () => {
    const dem = makeDem(10, 10, (c) => 1000 - c * 7);
    const C = 0.5, i = 24;
    const res = simulateRainfallRunoff(dem, { intensityMmPerHour: i, durationMinutes: 30, runoffCoefficient: C });
    for (const idx of [0, 25, 50, 95, 99]) {
      const A = res.cellAreaM2[idx];
      expect(res.peakFlowM3s[idx], `idx=${idx}`).toBeCloseTo((C * i * A) / 3.6e6, 5); // float32 精度
    }
    // 汇流方向决定最大流量在坡底（东端）
    const maxCol = res.maxFlowCell % 10;
    expect(maxCol).toBeGreaterThanOrEqual(8);
  });

  it('降雨汇流：流量对雨强线性、对径流系数线性；历时只影响总雨量', () => {
    const dem = makeDem(8, 8, (c, r) => 800 - c * 5 - r * 5);
    const a = simulateRainfallRunoff(dem, { intensityMmPerHour: 20 });
    const b = simulateRainfallRunoff(dem, { intensityMmPerHour: 40 });
    expect(b.maxFlowM3s).toBeCloseTo(a.maxFlowM3s * 2, 4);

    const c1 = simulateRainfallRunoff(dem, { intensityMmPerHour: 20, runoffCoefficient: 0.3 });
    const c2 = simulateRainfallRunoff(dem, { intensityMmPerHour: 20, runoffCoefficient: 0.6 });
    expect(c2.maxFlowM3s).toBeCloseTo(c1.maxFlowM3s * 2, 4);

    const dur = simulateRainfallRunoff(dem, { intensityMmPerHour: 20, durationMinutes: 120 });
    expect(dur.cellRainfallMm).toBeCloseTo(a.cellRainfallMm * 2, 3);
    expect(dur.maxFlowM3s).toBeCloseTo(a.maxFlowM3s, 4); // 稳态峰值与历时无关
  });

  it('降雨汇流：汇流时间沿流向递增且分级单调', () => {
    const dem = makeDem(14, 14, (c) => 1200 - c * 9);
    const res = simulateRainfallRunoff(dem, { intensityMmPerHour: 50 });
    // 沿同一条流径（第 7 行）自西向东，汇流时间不减
    let prev = -1;
    for (let c = 0; c < 14; c++) {
      const t = res.timeOfConcentrationMin[7 * 14 + c];
      expect(t, `col=${c}`).toBeGreaterThanOrEqual(prev);
      prev = t;
    }
    expect(res.maxTravelMin).toBeGreaterThan(0);
    // 分级：class 越高，峰值流量越大（抽查 5/0 两级）
    const class5 = Array.from(res.flowClass).filter((x) => x === 5).length;
    expect(class5).toBeGreaterThan(0);
    const qs = Array.from(res.peakFlowM3s);
    const idx5 = res.flowClass.findIndex((x) => x === 5);
    const idx0 = res.flowClass.findIndex((x) => x === 0);
    expect(qs[idx5]).toBeGreaterThan(qs[idx0]);
  });

  it('风场：山脊两侧对称采样 ⇒ 迎风坡加速、背风坡风影，且风向翻转互换', () => {
    // 南北走向山脊（列 7 为脊线）：西坡朝西、东坡朝东；取**等高对称**两列（3 / 11）
    const dem = makeDem(15, 15, (c) => 1000 + 300 - Math.abs(c - 7) * 30);
    const W = 7 * 15 + 3;
    const E = 7 * 15 + 11;

    // 西风（windDir=270，风自西来）⇒ 西坡迎风
    const west = computeWindExposure(dem, { windDirDeg: 270, windSpeedMs: 5 });
    expect(west.speedRatio[W], '西风下西坡应高于东坡').toBeGreaterThan(west.speedRatio[E]);
    expect(west.speedupCells).toBeGreaterThan(west.shelterCells);
    expect(west.maxRatio).toBeGreaterThan(1);

    // 东风 ⇒ 迎/背风坡互换
    const east = computeWindExposure(dem, { windDirDeg: 90, windSpeedMs: 5 });
    expect(east.speedRatio[E], '东风下东坡应高于西坡').toBeGreaterThan(east.speedRatio[W]);
    expect(east.shelterCells).toBeGreaterThan(0);
  });

  it('风场：平坦地形无坡向项，仅高差项；风向量为「吹向」方向', () => {
    const flat = makeDem(9, 9, () => 500);
    const f = computeWindExposure(flat, { windDirDeg: 0, windSpeedMs: 4 });
    // 平坦且等高 ⇒ hRel=0、aTerm=0 ⇒ ratio=1
    for (let i = 0; i < f.speedRatio.length; i++) expect(f.speedRatio[i]).toBeCloseTo(1, 6);
    expect(f.neutralCells).toBe(81);
    expect(f.speedupCells).toBe(0);
    expect(f.shelterCells).toBe(0);
    // 北风（自北来）⇒ 吹向南 ⇒ y 分量 < 0（场景 y 正为北）
    expect(f.windVector.y).toBeLessThan(0);
    expect(Math.abs(f.windVector.x)).toBeLessThan(1e-9);

    // 南风 ⇒ 吹向北 ⇒ y > 0
    const s = computeWindExposure(flat, { windDirDeg: 180 });
    expect(s.windVector.y).toBeGreaterThan(0);
  });

  it('风场倍率受上下限约束（clamp 生效，不产生荒谬值）', () => {
    const steep = makeDem(11, 11, (c, r) => 1000 + (c % 2 === 0 ? 0 : 400) + r); // 极陡锯齿
    const f = computeWindExposure(steep, { windDirDeg: 90, maxSpeedup: 1.8, minShelter: 0.4 });
    for (let i = 0; i < f.speedRatio.length; i++) {
      expect(f.speedRatio[i]).toBeGreaterThanOrEqual(0.4 - 1e-6);
      expect(f.speedRatio[i]).toBeLessThanOrEqual(1.8 + 1e-6);
    }
    expect(f.maxRatio).toBeLessThanOrEqual(1.8);
    expect(f.minRatio).toBeGreaterThanOrEqual(0.4);
  });

  it('风廓线：沿风向步进，输出与场一致', () => {
    const dem = makeDem(20, 20, (c, r) => 900 + c * 8 - r * 3);
    const prof = traceWindProfile(dem, [2, 10], 270, 12); // 西风自西向东
    expect(prof.coords.length).toBeGreaterThan(5);
    expect(prof.coords.length).toBe(prof.speedMs.length);
    expect(prof.coords.length).toBe(prof.ratio.length);
    expect(prof.coords.length).toBe(prof.elevM.length);
    // 向东推进 ⇒ 经度递增
    for (let i = 1; i < prof.coords.length; i++) {
      expect(prof.coords[i][0]).toBeGreaterThanOrEqual(prof.coords[i - 1][0]);
    }
    // 速度 = 倍率 × 基准风速（默认 3）
    for (let i = 0; i < prof.ratio.length; i++) {
      expect(prof.speedMs[i]).toBeCloseTo(prof.ratio[i] * 3, 2);
    }
  });
});
