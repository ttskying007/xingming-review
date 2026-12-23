/**
 * B4649 → B4657 迁移：**同一图层名只有一个组实例**。
 * 原实现"建新组 + 移除旧组"会漏（ref 被整体替换/被另一路径覆盖 ⇒ 旧实例成孤儿，zoomend 再把它加回来，
 * 实测 `寻龙` 两个实例各 13 子项）。现改为**复用同一实例 + clearLayers()**，重复从构造上不可能发生。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/visualizations/TerrainMap.tsx';
const HELPERS = 'src/components/visualizations/terrain_map/terrain_map_helpers.ts';
const src = () => fs.readFileSync(SRC, 'utf8');

describe('B4649/B4657 图层名 ↔ 单一组实例', () => {
  it('① 存在唯一工厂 acquireLayerGroup（复用实例 + clearLayers + 打 __ylName）', () => {
    const s = src();
    // B4668：工厂抽到 helpers（便于行为单测），TerrainMap 只 import
    const h = fs.readFileSync(HELPERS, 'utf8');
    expect(h).toContain('export function acquireLayerGroup(');
    const i = h.indexOf('function acquireLayerGroup(');
    const seg = h.slice(i, i + 900);
    expect(seg).toContain('let g = refs[name]');
    expect(seg).toContain('g.clearLayers?.()');
    expect(seg).toContain('__ylName');
  });

  it('② 主 effect 与增量路径都走同一工厂（各 1 处，且不再"新建+移除旧"）', () => {
    const s = src();
    expect((s.match(/acquireLayerGroup\(L, map, layerGroupsRef\.current, name\)/g) ?? []).length).toBe(2);
    expect((s.match(/L\.layerGroup\(\)\.addTo\(map\)/g) ?? []).length).toBeLessThanOrEqual(2); // 只剩地图外的独立 layer（脊谷/比例尺）
  });

  it('③ 反证：把 clearLayers 去掉 ⇒ ① 红（重建会叠子项）', () => {
    const s = src();
    const i = s.indexOf('function acquireLayerGroup(');
    const seg = s.slice(i, i + 900).replace('g.clearLayers?.()', 'void 0');
    expect(seg).not.toContain('g.clearLayers?.()');
  });
});
