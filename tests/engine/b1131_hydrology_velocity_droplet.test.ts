/**
 * B1131 永久测试：3D 水滴速度物理联动（坡度流速模型）
 *
 * 承接 B1130（情景化）：本批把 3D 水文图层水滴速度从「分级常量
 * 0.05+0.035·cls」升级为「坡度流速模型 v=clamp(k·√S) 归一映射」——
 * 用户点名「动态展示水流」，速度应物理可解释（陡坡快/缓坡慢），
 * 且稳态理性公式下流速**不随雨强**（诚实口径，不造「暴雨水更快」伪物理）。
 *
 * 不变量：
 *   ① simulateRainfallRunoff 导出逐格 cellVelocityMs，v 与汇流时间同律（k·√S 钳制）；
 *   ② 雨强改变只缩放流量，流速场不变（稳态物理）；
 *   ③ 3D 引擎接线：seed 格流速 → speedPerSec 归一映射（源码级锁）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { simulateRainfallRunoff } from '../../src/engine/fengshui/yin/hydrology_flow.ts';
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

describe('B1131 水滴速度物理联动', () => {
  const dem = makeDem(14, 14, (c, r) => 1000 - c * 6 - r * 4); // 均匀斜坡

  it('① 导出逐格流速场：陡坡格流速 > 缓坡格流速（v = clamp(k√S)）', () => {
    const res = simulateRainfallRunoff(dem, { intensityMmPerHour: 30, durationMinutes: 60 });
    expect(res.cellVelocityMs.length).toBe(dem.width * dem.height);
    const center = 14 * 7 + 7;
    // 均匀斜坡中心格 D8 选对角线 SE（落差 10，对角距 30√2）→ v = 2√(10/(30√2))
    expect(res.cellVelocityMs[center]).toBeCloseTo(2 * Math.sqrt(10 / (30 * Math.SQRT2)), 4);
    // 陡坡 DEM（坡度 12/格）流速显著更高
    const steep = makeDem(14, 14, (c, r) => 1000 - c * 12 - r * 4);
    const steepRes = simulateRainfallRunoff(steep, { intensityMmPerHour: 30, durationMinutes: 60 });
    expect(steepRes.cellVelocityMs[center]).toBeGreaterThan(res.cellVelocityMs[center]);
  });

  it('② 稳态物理：雨强改变只线性缩放流量，流速场逐格不变', () => {
    const drizzle = simulateRainfallRunoff(dem, { intensityMmPerHour: 10, durationMinutes: 60 });
    const storm = simulateRainfallRunoff(dem, { intensityMmPerHour: 80, durationMinutes: 60 });
    for (const idx of [0, 50, 97, 195]) {
      expect(storm.cellVelocityMs[idx]).toBeCloseTo(drizzle.cellVelocityMs[idx], 6);
      expect(storm.peakFlowM3s[idx] / drizzle.peakFlowM3s[idx]).toBeCloseTo(8, 5);
    }
  });

  it('③ 3D 引擎接线锁：speedPerSec 由 cellVelocityMs 归一映射（源码级）', () => {
    const src = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(src).toContain('flow.cellVelocityMs?.[seedIdx]');
    expect(src).toContain('const speedNorm');
    expect(src).toContain('const speedPerSec = 0.06 + 0.24 * speedNorm');
    // 旧分级常量公式不再使用（防回退）
    expect(src).not.toContain('const speedPerSec = 0.05 + 0.035 * cls');
    // 诚实注释保留：稳态流速不随雨强
    expect(src).toContain('稳态模型流速不随雨强');
  });
});
