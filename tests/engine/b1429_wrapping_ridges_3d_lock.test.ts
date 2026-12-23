/**
 * B1429 永久测试：缠护脊线 3D 可视化（extractWrappingRidges → 3D 引擎 ribbon → 场景接线）
 *
 * B1428 后诚实差距收口：缠护重数已有摘要（B1427/B1428），但 3D 场景中用户
 * 看不到龙脉两侧的次级缠护山脊。本轮补齐：脊线几何提取 + 3D ribbon 渲染。
 * advisory-only：不触碰评分链；与 countWrappingLayers 同口径（min→median→clamp 5）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { extractWrappingRidges, countWrappingLayers } from '../../src/engine/fengshui/yin/dragon_vein_trace.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

// ── 合成 DEM（与 b1428 同模板）：主脊 col=100，两侧对称次级脊（40/55 两重）
function makeDEM(sideLevels: Array<[number, number]>, elev = 150): DEMGrid {
  const size = 201;
  const grid = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      let h = col === 100 ? elev : 30;
      for (const [offset, height] of sideLevels) {
        if (Math.abs(col - 100) === offset) h = Math.max(h, height);
      }
      grid[row * size + col] = h;
    }
  }
  return {
    bbox: [115.5, 30.0, 115.6, 30.1],
    width: size,
    height: size,
    data: grid,
    resolution: (115.6 - 115.5) / (size - 1),
  } as unknown as DEMGrid;
}

const mainPath: [number, number][] = [];
for (let row = 190; row >= 10; row -= 2) mainPath.push([30.0 + (200 - row) * 0.0005, 115.55]);

describe('B1429 缠护脊线 3D 可视化', () => {
  it('行为：两侧各两道次级脊 → extractWrappingRidges 产出左右各 ≥1 条脊线，layers 与 countWrappingLayers 同口径', () => {
    const dem = makeDEM([[40, 100], [55, 100]]);
    const wr = extractWrappingRidges(mainPath, dem, { layerLimit: 2 });
    expect(wr.layers).toBeGreaterThanOrEqual(2);
    // 同口径：layers 必须等于 countWrappingLayers（同样本同样参数）
    expect(wr.layers).toBe(countWrappingLayers(mainPath, dem).layers);
    expect(wr.left.length).toBeGreaterThanOrEqual(1);
    expect(wr.right.length).toBeGreaterThanOrEqual(1);
    // 每条脊线结构完整：side/layer/pts([lat,lng,elev] 三元组、点数 ≥2）
    for (const line of [...wr.left, ...wr.right]) {
      expect(line.side === 'left' || line.side === 'right').toBe(true);
      expect(line.layer).toBeGreaterThanOrEqual(1);
      expect(line.layer).toBeLessThanOrEqual(2); // layerLimit=2
      expect(line.pts.length).toBeGreaterThanOrEqual(2);
      for (const [lat, lng, elev] of line.pts) {
        expect(lat).toBeGreaterThanOrEqual(30.0);
        expect(lat).toBeLessThanOrEqual(30.1);
        expect(lng).toBeGreaterThanOrEqual(115.5);
        expect(lng).toBeLessThanOrEqual(115.6);
        expect(elev).toBeGreaterThan(30); // 脊峰高程显著高于谷底
      }
    }
    // layer 排序：left[0].layer ≤ left[1].layer
    for (let i = 1; i < wr.left.length; i++) expect(wr.left[i].layer).toBeGreaterThanOrEqual(wr.left[i - 1].layer);
  });

  it('行为：平地无缠护 → 空结果（诚实空态）', () => {
    const dem = makeDEM([], 150);
    const wr = extractWrappingRidges(mainPath, dem);
    expect(wr.layers).toBe(0);
    expect(wr.left).toHaveLength(0);
    expect(wr.right).toHaveLength(0);
  });

  it('接线锁：3D 引擎 config 字段 + buildWrappingRidges 调用 + 渲染参数落锁', () => {
    const eng = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(eng).toContain('wrappingRidges?: WrappingRidgesResult | null;');
    expect(eng).toContain("import type { WrappingRidgesResult } from './dragon_vein_trace'");
    expect(eng).toContain('this.buildWrappingRidges();');
    // 渲染参数锁定：indigo #6366f1 / lift 4m / opacity 0.5 / userData.type='wrapping_ridge'
    expect(eng).toContain("type: 'wrapping_ridge'");
    expect(eng).toMatch(/const W = 0\.06;/);
    expect(eng).toMatch(/const LIFT = 4;/);
    expect(eng).toMatch(/const COLOR = 0x6366f1;/);
    expect(eng).toMatch(/const OPACITY = 0\.5;/);
    // 挂载在 dragonVeins 组（随「龙脉」图例开关），非独立组
    const i = eng.indexOf('private buildWrappingRidges(): void');
    expect(i).toBeGreaterThan(0);
    const seg = eng.slice(i, i + 2400);
    expect(seg).toContain("this.layers.get('dragonVeins')");
    expect(seg).not.toMatch(/this\.layers\.get\('(?!(dragonVeins))/); // 只碰 dragonVeins 组
  });

  it('接线锁：场景 useMemo（主脉 + 大网格守卫）→ config 传参', () => {
    const scene = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(scene).toContain("import { extractWrappingRidges } from '../../engine/fengshui/yin/dragon_vein_trace'");
    expect(scene).toContain('extractWrappingRidges(mainVein.path');
    expect(scene).toContain('wrappingRidges: wrappingRidges ?? null,');
    // 守卫：>25 万格跳过（与 ridgeValleyLines 同一大网格保护）
    expect(scene).toContain('cells > 250000');
  });

  it('advisory-only：extractWrappingRidges 无评分/sort 副作用，dragon_vein_trace 不改 countWrappingLayers 行为', () => {
    const src = read('src/engine/fengshui/yin/dragon_vein_trace.ts');
    const i = src.indexOf('export function extractWrappingRidges');
    const seg = src.slice(i, src.indexOf('export function extractWrappingRidges', i + 10) > 0 ? src.length : i + 12000);
    expect(seg).not.toMatch(/\.score|addScore|canScore/); // 无评分副作用
    // countWrappingLayers 主逻辑未被改动（B1427 锁测试仍约束其行为；此处锁其签名仍在）
    expect(src).toContain('export function countWrappingLayers(');
    expect(src).toContain('export function wrappingLayersToken(layers: number): string {');
  });
});
