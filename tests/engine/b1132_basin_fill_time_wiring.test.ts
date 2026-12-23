/**
 * B1132 永久测试：洼地×降雨情景物理联动（积满时间）+ 情景数据传引引擎
 *
 * 缺口一（B1130 遗留缺陷）：雨情/风情景切换只改 React memo——引擎创建 effect
 * 依赖仅 [dem, dataFp]，情景切换后 3D 图层**不刷新**，切换形同虚设。
 * 修复：引擎新增 `updateFlowField` 选择性重建（hydrology/windField/depressions）；
 * UI 层 effect 把 hydrologyFlow/windFieldResult 传引引擎。
 *
 * 缺口二：洼地积水与降雨无物理联动。本批补 `estimateBasinFillTimes`——
 * t = V/Q（容量 V=Σ淤积深度×格面积；汇入 Q=洼心格理性公式峰值流量）。
 * 雨强 i ⇒ Q 线性 ⇒ t 反比。**稳态近似**诚实口径（未建模下渗/蒸发/出流）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  simulateRainfallRunoff, detectDepressions, estimateBasinFillTimes,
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

/** 中心带一个碗形洼地（3×3，洼心深 5m、内环深 2m）的斜坡 DEM——保证 D8 汇心无出流 */
function demWithBasin(): DEMGrid {
  return makeDem(16, 16, (c, r) => {
    const base = 1000 - c * 6 - r * 4;
    if (c === 8 && r === 8) return base - 40; // 洼心（深过坡降，保证 D8 汇心）
    if (c >= 7 && c <= 9 && r >= 7 && r <= 9) return base - 20; // 内环
    return base;
  });
}

describe('B1132 洼地积满时间 + 情景传引', () => {
  it('① 容量与汇入：V=Σ深度×格面积；Q=洼心理性公式峰值流量', () => {
    const dem = demWithBasin();
    const dep = detectDepressions(dem, { minDepth: 0.5 });
    expect(dep.basins.length).toBeGreaterThan(0);
    const runoff = simulateRainfallRunoff(dem, { intensityMmPerHour: 30, durationMinutes: 60 });
    const est = estimateBasinFillTimes(dep, runoff, dem);
    const first = est[0];
    const basin = dep.basins.find((b) => b.id === first.basinId)!;
    const cellArea = dem.resolution * dem.resolution;
    let v = 0;
    for (const idx of basin.cells) {
      const d = dep.fillDepth[idx];
      if (Number.isFinite(d) && d > 0) v += d * cellArea;
    }
    expect(first.capacityM3).toBeCloseTo(v, 1);
    const sinkIdx = basin.sink.row * dem.width + basin.sink.col;
    expect(first.inflowM3s).toBeCloseTo(runoff.peakFlowM3s[sinkIdx], 3);
    expect(first.fillTimeMin).toBeGreaterThan(0);
    expect(first.fillTimeMin).toBeCloseTo(((v / runoff.peakFlowM3s[sinkIdx]) / 60), 1);
  });

  it('② 雨强情景联动：暴雨积满时间 = 小雨的 1/8（t ∝ 1/i 反比）', () => {
    const dem = demWithBasin();
    const dep = detectDepressions(dem, { minDepth: 0.5 });
    const drizzle = estimateBasinFillTimes(dep, simulateRainfallRunoff(dem, { intensityMmPerHour: 10, durationMinutes: 60 }), dem);
    const storm = estimateBasinFillTimes(dep, simulateRainfallRunoff(dem, { intensityMmPerHour: 80, durationMinutes: 60 }), dem);
    // fillTimeMin 存侧保留 1 位小数 ⇒ 用相对比校验 1/8 反比
    expect(storm[0].fillTimeMin * 8 / drizzle[0].fillTimeMin).toBeCloseTo(1, 3);
    expect(storm[0].capacityM3).toBe(drizzle[0].capacityM3); // 几何容量不随雨强
  });

  it('③ 无雨/零流量兜底：inflow=0 ⇒ fillTimeMin=Infinity（诚实省略）', () => {
    const dem = demWithBasin();
    const dep = detectDepressions(dem, { minDepth: 0.5 });
    const zero = simulateRainfallRunoff(dem, { intensityMmPerHour: 0, durationMinutes: 60 });
    const est = estimateBasinFillTimes(dep, zero, dem);
    for (const e of est) {
      if (e.inflowM3s === 0) expect(e.fillTimeMin).toBe(Number.POSITIVE_INFINITY);
    }
    expect(est.every((e) => Number.isFinite(e.capacityM3))).toBe(true);
  });

  it('④ 引擎接线锁：updateFlowField 选择性重建 + UI effect 传引（源码级）', () => {
    const eng = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(eng).toContain('updateFlowField(');
    expect(eng).toContain("this.disposeGroup('hydrology')");
    expect(eng).toContain("this.disposeGroup('windField')");
    expect(eng).toContain('estimateBasinFillTimes(dep, flow, dem)');
    expect(eng).toContain('B1132 稳态近似 t=V/Q');
    const ui = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');
    expect(ui).toContain('engineRef.current?.updateFlowField(hydrologyFlow ?? null, windFieldResult ?? null)');
    expect(ui).toContain('}, [hydrologyFlow, windFieldResult]);');
  });
});
