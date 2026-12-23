/**
 * B5465 —— 阴宅 2D 地图龙脉弹窗「蜿蜒 / 保真」`!= null` 拦不住 NaN
 * B5464 只修了「山脊」，同一条 metaParts 里还有两个 toFixed。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5465 地图龙脉弹窗', () => {
  it('① sinuosity / pathFidelity 用 isFinite，旧 toFixed 直调不存在', () => {
    const src = fs.readFileSync('src/components/visualizations/terrain_map/terrain_map_helpers.ts', 'utf8');
    expect(src).toContain('Number.isFinite(Number(vein.sinuosity))');
    expect(src).toContain('Number.isFinite(Number(vein.pathFidelity))');
    expect(src).not.toContain('vein.sinuosity.toFixed(2)');
    expect(src).not.toContain('vein.pathFidelity.toFixed(2)');
  });
});
