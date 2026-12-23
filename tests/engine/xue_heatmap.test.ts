import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import {
  computeXueHeatmap,
  findHeatmapPeak,
} from '../../src/engine/fengshui/yin/xue_heatmap';

// ═══════════════════════════════════════════
// 辅助：创建合成 DEM 网格
// ═══════════════════════════════════════════

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 30,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width,
    height,
    data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

// ═══════════════════════════════════════════
// 热区网格计算
// ═══════════════════════════════════════════

describe('computeXueHeatmap 穴位吉凶热区', () => {
  it('网格尺寸与 bounds 正确，分辨率钳制在 8~64', () => {
    const dem = createDEM(40, 40, 100);

    const low = computeXueHeatmap(dem, [], [], { resolution: 4 });
    expect(low.cols).toBe(8);
    expect(low.rows).toBe(8);
    expect(low.grid.length).toBe(64);

    const high = computeXueHeatmap(dem, [], [], { resolution: 100 });
    expect(high.cols).toBe(64);
    expect(high.rows).toBe(64);

    expect(low.bounds).toEqual(dem.bbox);
  });

  it('平缓地形：有效点充足，评分落在 0~100 且 min≤max', () => {
    // 缓丘地形（中心略高，坡度远小于 40°）
    const dem = createDEM(40, 40, (c, r) => {
      const dx = c - 20, dy = r - 20;
      return 100 + 30 * Math.exp(-(dx * dx + dy * dy) / 200);
    });
    const res = computeXueHeatmap(dem, [], [], { resolution: 16 });
    expect(res.validCount).toBeGreaterThan(0);
    expect(res.min).toBeLessThanOrEqual(res.max);
    let checked = 0;
    for (let i = 0; i < res.grid.length; i++) {
      const v = res.grid[i];
      if (isNaN(v)) continue;
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
      checked++;
    }
    expect(checked).toBe(res.validCount);
  });

  it('陡崖点（坡度>40°）被跳过为 NaN', () => {
    // 每行抬升 30m（分辨率 30m → 坡度 45°），全域皆陡崖
    const dem = createDEM(30, 30, (_c, r) => r * 30);
    const res = computeXueHeatmap(dem, [], [], { resolution: 8 });
    // 中部大范围应为无效点（边缘因坡度计算截断可能残留少量有效点）
    expect(res.validCount).toBeLessThan(res.grid.length / 4);
  });

  it('findHeatmapPeak：返回有效峰值点且坐标在范围内', () => {
    const dem = createDEM(40, 40, (c, r) => {
      const dx = c - 20, dy = r - 20;
      return 100 + 30 * Math.exp(-(dx * dx + dy * dy) / 200);
    });
    const res = computeXueHeatmap(dem, [], [], { resolution: 16 });
    const peak = findHeatmapPeak(res);
    expect(peak).not.toBeNull();
    if (peak) {
      expect(peak.score).toBe(res.max);
      const [lat, lng] = peak.coord;
      expect(lat).toBeGreaterThanOrEqual(dem.bbox[1]);
      expect(lat).toBeLessThanOrEqual(dem.bbox[3]);
      expect(lng).toBeGreaterThanOrEqual(dem.bbox[0]);
      expect(lng).toBeLessThanOrEqual(dem.bbox[2]);
    }
  });

  it('无有效点时 findHeatmapPeak 返回 null', () => {
    const empty = {
      grid: new Float32Array(64).fill(NaN),
      cols: 8, rows: 8,
      bounds: [116.0, 39.0, 116.01, 39.01] as [number, number, number, number],
      min: Infinity, max: -Infinity, validCount: 0,
    };
    expect(findHeatmapPeak(empty)).toBeNull();
  });
});
