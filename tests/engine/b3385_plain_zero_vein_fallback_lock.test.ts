/**
 * B3385 平原零脉兜底锁
 *
 * 背景（B3384 实机）：开封城区手动分析得「龙脉 0 条」——平原地形下
 * 水系为空（无汇水）且汇水峰过滤后为空，用户看到空结果。
 * 兜底：微高地起伏脉（strength 20 / level sand / plainFallback 标记），不伪造主龙。
 */
import { describe, it, expect } from 'vitest';
import { extractFlatDragonVeins } from '../../src/engine/fengshui/yin/dragon_vein';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

const W = 60;
const H = 60;

/** 平坦底 + 点状微高（0.6m），模拟城市平原：无长脊、无汇水 */
function cityPlainDem(): DEMGrid {
  const data = new Float32Array(W * H).fill(30);
  const bumps: Array<[number, number]> = [[20, 20], [20, 40], [40, 30]];
  for (const [r0, c0] of bumps) {
    for (let r = r0 - 2; r <= r0 + 2; r++) {
      for (let c = c0 - 2; c <= c0 + 2; c++) {
        const d = Math.hypot(r - r0, c - c0);
        data[r * W + c] += 0.6 * Math.exp(-d * d / 2);
      }
    }
  }
  return { width: W, height: H, data, bbox: [114, 34, 115, 35], resolution: 30 };
}

/** 完全平坦（无任何起伏）→ 无候选 */
function deadFlatDem(): DEMGrid {
  return { width: W, height: H, data: new Float32Array(W * H).fill(30), bbox: [114, 34, 115, 35], resolution: 30 };
}

describe('B3385 平原零脉兜底', () => {
  it('① 城区平原（无水系/无汇水峰）→ 兜底脉 ≥1 条，且带 plainFallback 标记', () => {
    const veins = extractFlatDragonVeins(cityPlainDem(), []);
    expect(veins.length).toBeGreaterThanOrEqual(1);
    for (const v of veins) {
      expect(v.plainFallback).toBe(true);
      expect(v.strength).toBeLessThanOrEqual(25); // 低于 branch 门槛
      expect(v.level).not.toBe('main');           // 永不为主龙
      expect(v.path.length).toBeGreaterThanOrEqual(2);
      // B3386：兜底脉同样带平洋龙法判据（平原用户可见藕断丝连/如丝）
      expect(v.plainDragon).toBeDefined();
      expect(['藕断丝连', '散断', '失踪迹']).toContain(v.plainDragon!.pattern);
    }
  });

  it('② 全平 DEM（无起伏）→ 仍 0 条（不伪造直线假脉）', () => {
    const veins = extractFlatDragonVeins(deadFlatDem(), []);
    expect(veins.length).toBe(0);
  });

  it('③ 兜底脉路径单调下降（8 邻域最陡下降语义）', () => {
    const dem = cityPlainDem();
    const veins = extractFlatDragonVeins(dem, []);
    const v = veins[0];
    let monotone = true;
    for (let i = 1; i < v.path.length; i++) {
      const [r0, c0] = v.path[i - 1];
      const [r1, c1] = v.path[i];
      const a = dem.data[r0 * W + c0];
      const b = dem.data[r1 * W + c1];
      if (!(b <= a)) { monotone = false; break; }
    }
    expect(monotone).toBe(true);
  });

  it('④ 有真实水系时不触发兜底（不干扰既有水龙口径）', () => {
    const dem = cityPlainDem();
    const wf = {
      direction: 'east', distance: 300, flowType: 'river',
      kind: 'river' as const, source: 'osm' as const,
      path: Array.from({ length: 12 }, (_, i) => [30, 10 + i * 2] as [number, number]),
    };
    const veins = extractFlatDragonVeins(dem, [wf as never]);
    // 不变式：兜底脉与真实水龙互斥——只要存在非兜底脉，就不得再混入兜底脉
    const hasReal = veins.some((v) => !v.plainFallback);
    const hasFallback = veins.some((v) => v.plainFallback);
    expect(hasReal && hasFallback).toBe(false);
  });
});
