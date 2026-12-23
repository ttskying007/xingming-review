/**
 * B5449 —— 卫星水比例/低植被比例缺失显示 NaN%
 *
 * `(waterRatio * 100).toFixed(1)` / `(lowVegRatio * 100).toFixed(1)`：
 * 条件产出但比例缺失时出现 NaN%。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5449 卫星比例守卫', () => {
  it('① 两处比例先判数值有限', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('Number.isFinite(Number(satelliteWaterEdge.waterRatio))');
    expect(src).toContain('Number.isFinite(Number(satelliteBuiltUp.lowVegRatio))');
    expect(src).not.toContain('(satelliteWaterEdge.waterRatio * 100).toFixed(1)');
    expect(src).not.toContain('(satelliteBuiltUp.lowVegRatio * 100).toFixed(1)');
  });
});
