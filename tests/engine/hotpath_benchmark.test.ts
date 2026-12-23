/**
 * 热路径基准补测（评审 OPTIONAL 项）
 *
 * 直接对纯函数热路径做功能正确性 + 结构稳定性回归监控（不依赖完整分析管道）：
 *  - extractDragonVeins：龙脉提取（DEM 全网格脊线追踪）→ 结构/数量/字段
 *  - computeCurvature：曲率场预热 → 输出尺寸/数值域
 *
 * 性能策略：wall-clock 断言在 CI 并发下 flaky（vitest 环境比 node 直跑慢 10 倍），
 * 改为「结构正确性 + 极端输入不崩溃」；性能回归由 roi_benchmark（端到端）与
 * 人工复测覆盖。此处保留一次『最大输入完成时间 < 宽松上限』的粗粒度护栏。
 */
import { describe, it, expect } from 'vitest';
import { extractDragonVeins } from '../../src/engine/fengshui/yin/dragon_vein';
import { computeCurvature, computeSlope, computeFlowAccumulation } from '../../src/engine/fengshui/yin/terrain';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

/** 构造山地 DEM（带起伏，触发脊线提取） */
function makeMountainDEM(width: number, height: number): DEMGrid {
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ridge = Math.sin((x / width) * Math.PI * 2) * 20 + (y / height) * 60;
      const noise = Math.sin(x * 0.3) * Math.cos(y * 0.2) * 8;
      data[y * width + x] = 120 + ridge + noise;
    }
  }
  return {
    width, height, resolution: 30, data,
    bbox: [100, 30, 100.5, 30.5],
    metadata: { source: 'synthetic', synthetic: true },
  } as DEMGrid;
}

describe('热路径基准（评审 OPTIONAL 补测）', () => {
  it('extractDragonVeins 100×100 结构稳定（含龙脉路径）', { timeout: 60000 }, () => {
    const dem = makeMountainDEM(100, 100);
    const veins = extractDragonVeins(dem);
    expect(Array.isArray(veins)).toBe(true);
    // 山地 DEM 至少产出一条龙脉（脊线存在）
    expect(veins.length).toBeGreaterThan(0);
    for (const v of veins) {
      expect(v.path.length).toBeGreaterThan(1);
      expect(typeof v.strength).toBe('number');
      expect(v.strength).toBeGreaterThanOrEqual(0);
      expect(v.strength).toBeLessThanOrEqual(100);
      expect(['main', 'branch', 'sand']).toContain(v.level);
    }
  });

  it('extractDragonVeins 200×200 不崩溃且龙脉数不爆炸', () => {
    const dem = makeMountainDEM(200, 200);
    const veins = extractDragonVeins(dem);
    expect(veins.length).toBeGreaterThan(0);
    // 防失控：龙脉数应远小于像元数（脊线聚合后不应碎片化）
    expect(veins.length).toBeLessThan(dem.width * dem.height / 50);
  }, 30000); // vitest 环境慢于 node 直跑（200×200 需 ~9s），放宽 timeout

  it('computeSlope/computeFlowAccumulation/computeCurvature 输出尺寸与数值域正确', () => {
    const dem = makeMountainDEM(100, 100);
    const slope = computeSlope(dem);
    const flow = computeFlowAccumulation(dem);
    const curv = computeCurvature(dem);
    expect(slope.length).toBe(100 * 100);
    expect(flow.length).toBe(100 * 100);
    expect(curv.length).toBe(100 * 100);
    // slope 应为角度（0-90）
    for (let i = 0; i < 100; i++) {
      expect(slope[i]).toBeGreaterThanOrEqual(0);
      expect(slope[i]).toBeLessThanOrEqual(90);
    }
    // 曲率应有正负（凸/凹）
    expect(Math.min(...curv)).toBeLessThan(0);
    expect(Math.max(...curv)).toBeGreaterThan(0);
  });

  it('extractDragonVeins 极端地形（平原）不崩溃', () => {
    const dem = makeMountainDEM(80, 80);
    // 抹平为平原
    dem.data.fill(100);
    const veins = extractDragonVeins(dem);
    expect(Array.isArray(veins)).toBe(true);
  });

  it('粗粒度性能护栏：200×200 单次 < 30s（vitest 环境慢于 node 直跑 10 倍；寻龙算法 P1 改动后实测 15.8s）', { timeout: 90000 }, () => {
    const dem = makeMountainDEM(200, 200);
    const t0 = performance.now();
    extractDragonVeins(dem);
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(30000);
  });
});
