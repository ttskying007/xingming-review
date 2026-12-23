/**
 * B4670 —— 洼地检测的**集合不变式**：盆地互不相交，`Σ cellCount ≤ 格数`。
 *
 * 由来：B4648 观察 2D 洼地自证 `areaKm2 426`（bbox 约 400 km²）时，我推断
 * 「引擎盆地嵌套、cellCount 重复计入」——**这个推断是错的**，本条锁把它钉死：
 * 实测 flat/noise/hills 三类合成地形，`Σ cellCount` 均 ≤ 格数（14,040/14,400、11,437/14,400），
 * 且每个格子的 `basinIdOf` 唯一 ⇒ 面积是**互不相交格子的和**，不是重叠上界。
 */
import { describe, it, expect } from 'vitest';
import { detectDepressions } from '../../src/engine/fengshui/yin/hydrology_flow';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

function makeDem(w: number, h: number, kind: 'flat' | 'noise' | 'hills'): DEMGrid {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      let v = 100;
      if (kind === 'noise') v += Math.sin(c * 0.7) * 3 + Math.cos(r * 0.9) * 3;
      if (kind === 'hills') v += Math.sin(c * 0.15) * 40 + Math.cos(r * 0.12) * 40 + Math.sin((c + r) * 0.05) * 20;
      data[r * w + c] = v;
    }
  }
  return { width: w, height: h, data, bbox: [0, 0, 1, 1], resolution: 30 };
}

describe('B4670 洼地集合不变式', () => {
  for (const kind of ['flat', 'noise', 'hills'] as const) {
    it(`${kind}：ΣcellCount ≤ 格数，且 basinIdOf 的每格唯一`, () => {
      const dem = makeDem(120, 120, kind);
      const res = detectDepressions(dem, { minDepth: 1.5 });
      const n = dem.width * dem.height;
      const sumCells = res.basins.reduce((s, b) => s + b.cellCount, 0);
      expect(sumCells).toBeLessThanOrEqual(n);

      // 每格只属于一个盆地：把 cells 展开后长度 == cellCount（不允许同格重复出现在两个盆地）
      const seen = new Map<number, number>();
      for (const b of res.basins) {
        for (const idx of b.cells ?? []) {
          expect(seen.has(idx)).toBe(false);
          seen.set(idx, b.id);
        }
      }
      expect(seen.size).toBe(sumCells);
      // basinIdOf 与 cells 一致
      for (const [idx, id] of seen) expect(res.basinIdOf[idx]).toBe(id);
    });
  }

  it('totalAreaKm2 等于「ΣcellCount × 分辨率²」而不是按 bbox 估算', () => {
    const dem = makeDem(120, 120, 'noise');
    const res = detectDepressions(dem, { minDepth: 1.5 });
    const sumCells = res.basins.reduce((s, b) => s + b.cellCount, 0);
    expect(res.totalAreaKm2).toBeCloseTo((sumCells * dem.resolution * dem.resolution) / 1e6, 6);
  });

  it('反证：若允许同格进两个盆地 ⇒ 上面"seen 唯一"判据会红（判据不是恒真）', () => {
    const fakeBasins = [{ id: 0, cells: [1, 2] }, { id: 1, cells: [2, 3] }];
    const seen = new Map<number, number>();
    let dup = false;
    for (const b of fakeBasins) for (const idx of b.cells) { if (seen.has(idx)) dup = true; seen.set(idx, b.id); }
    expect(dup).toBe(true);
  });
});
