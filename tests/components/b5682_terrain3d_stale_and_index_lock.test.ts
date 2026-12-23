/**
 * B5682（复审 MAP-01/02/03）—— Terrain3DView 的三条内容级契约：
 *  · 空数据/隐藏时派生层（柱体/连线/终点/标签）必须**先清再 return**；
 *  · 缺坐标不许写 `[0,0]`，过滤后必须**保留原索引**（点/标签/柱体/拾取一致）；
 *  · `strength || 50` 改写真实 0、`synthetic` 漏看 `pathSynthetic` 都是语义丢失。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { splitValidXuePoints, veinRenderProps } from '../../src/components/visualizations/terrain3d_view_helpers.ts';

const SRC = readFileSync('src/components/visualizations/Terrain3DView.tsx', 'utf8');

describe('B5682 · 坐标过滤保留原索引', () => {
  it('缺坐标/NaN/越界被剔除且计数；合法点保留原索引', () => {
    const pts = [
      { coordinates: undefined },
      { coordinates: [30.1, 110.2] as [number, number], score: 80 },   // 原索引 1
      { coordinates: [Number.NaN, 110] as [number, number] },
      { coordinates: [91, 110] as [number, number] },                    // 纬度越界
      { coordinates: [0, 0] as [number, number], score: 60 },           // 真实原点合法
    ];
    const r = splitValidXuePoints(pts as never);
    expect(r.invalid).toBe(3);
    expect(r.valid.map((x) => x.index)).toEqual([1, 4]);
    expect(r.valid[0].point.coordinates).toEqual([30.1, 110.2]);
  });

  it('源码：不再写假原点 [0,0]，标签/柱体/连线都走同一份有效点', () => {
    expect(SRC).not.toContain(": [0, 0]");
    expect(SRC).toContain('xueSplit.valid.map');
    // 连线只取有效点
    expect(SRC).toContain('xueSplit.valid.map(({ point }) => [point.coordinates![1]');
  });
});

describe('B5682 · 强度/合成语义', () => {
  it('真实 0 保留；undefined/非有限才回退 50', () => {
    expect(veinRenderProps(0, false, false).strength).toBe(0);
    expect(veinRenderProps(undefined, false, false).strength).toBe(50);
    expect(veinRenderProps(Number.NaN, false, false).strength).toBe(50);
    expect(veinRenderProps(73, false, false).strength).toBe(73);
  });

  it('synthetic 认 pathSynthetic，并区分"局部补线"', () => {
    expect(veinRenderProps(50, false, true).synthetic).toBe(true);
    expect(veinRenderProps(50, false, true).partialSynthetic).toBe(true);
    expect(veinRenderProps(50, true, true).partialSynthetic).toBe(false);
    expect(veinRenderProps(50, false, false).synthetic).toBe(false);
  });

  it('源码：不再用 `strength: vein.strength || 50`，且 pathSynthetic 进属性', () => {
    expect(SRC).not.toContain('vein.strength || 50');
    expect(SRC).toContain('veinRenderProps(vein.strength');
    expect(SRC).toContain('pathSynthetic');
  });
});

describe('B5682 · 早退前清理派生层（MAP-01）', () => {
  it('龙脉：tips/labels/3d 在 `if (dragonVeins.length === 0) return` 之前清理', () => {
    const idx = SRC.indexOf('if (dragonVeins.length === 0) return;');
    const pre = SRC.slice(Math.max(0, idx - 1200), idx);
    for (const id of ['dragon-veins-tips', 'dragon-veins-labels', 'dragon-veins-3d-layer']) {
      expect(pre).toContain(id);
    }
    expect(pre).toContain('map.removeLayer');
  });

  it('穴位：poly/connections 在空点或隐藏早退之前清理', () => {
    const idx = SRC.indexOf('if (xuePoints.length === 0 || !xueVisible) return;');
    const pre = SRC.slice(Math.max(0, idx - 900), idx);
    expect(pre).toContain('xue-poly-3d-layer');
    expect(pre).toContain('xue-connections-layer');
  });
});
