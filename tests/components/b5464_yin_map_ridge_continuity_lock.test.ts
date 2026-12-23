/**
 * B5464 —— 阴宅 2D 地图龙脉标签 `!= null` 拦不住 NaN（山脊: NaN%）
 * B5460 面板 / B5461 导出 / B5463 3D 之后，地图是第四个出口。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5464 地图龙脉标签', () => {
  it('① ridgeContinuity 用 isFinite，旧 != null 表达式不存在', () => {
    const src = fs.readFileSync('src/components/visualizations/terrain_map/terrain_map_helpers.ts', 'utf8');
    expect(src).toContain('Number.isFinite(Number(vein.ridgeContinuity))');
    expect(src).not.toContain('if (vein.ridgeContinuity != null)');
  });
});
