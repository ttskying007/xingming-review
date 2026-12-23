/**
 * B5648 —— 五大水局判定失败时必须**留下可见原因**（审计 B4091：catch 只注释 ⇒ 输出字段静默消失）。
 *
 * 原实现：
 * ```ts
 * try { waterJu = detectWaterJu(...) } catch { /* 水局判定失败不影响主链 *\/ }
 * ```
 * ⇒ `waterExtended.waterJu` 直接变 null，报告里"水局"整块消失，没人知道是"无局"还是"算挂了"。
 * 现：catch 里给 `waterJu` 赋 null **并**写 `waterJuNote`（报告/面板可显示原因）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeWaterExtended } from '../../src/engine/fengshui/yin/water_extended.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { WaterFeature } from '../../src/engine/fengshui/types.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 最小平面 DEM（32×32，30m/格） */
function flatDem(size = 32): DEMGrid {
  const data = new Float32Array(size * size).fill(100);
  return {
    data, width: size, height: size,
    bbox: [110, 30, 110 + size * 0.0003, 30 + size * 0.0003],
    resolution: 30, minElevation: 100, maxElevation: 100,
  } as unknown as DEMGrid;
}

const water = (direction: string, distance: number, kind = 'river'): WaterFeature => ({
  direction, distance, kind, name: 'test', path: [[30.001, 110.001], [30.002, 110.002]],
} as unknown as WaterFeature);

describe('B5648 · 水局失败要留原因', () => {
  it('正常判定：waterJuNote 为 null（不误报"失败"）', () => {
    const r = analyzeWaterExtended(flatDem(), [30.001, 110.001], 180, water('午', 500), null, [water('午', 500)]);
    expect(r.waterJuNote ?? null).toBeNull();
  });

  it('源码：catch 里同时给 waterJu 兜底赋值 + 写 waterJuNote', () => {
    const src = read('src/engine/fengshui/yin/water_extended.ts');
    const idx = src.indexOf('waterJu = detectWaterJu(');
    const seg = src.slice(idx, idx + 500);
    expect(seg).toMatch(/catch\s*\(/);
    expect(seg).toContain('waterJu = null');
    expect(seg).toContain('waterJuNote =');
  });

  it('返回值里带 waterJuNote 字段（消费端能读到"为什么没有"）', () => {
    const r = analyzeWaterExtended(flatDem(), [30.001, 110.001], 180, null, null, []);
    expect('waterJuNote' in r).toBe(true);
  });
});
