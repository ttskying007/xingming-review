/**
 * B5657（复审 MAP-01）—— `densifyLatLngPath` 的预算核算：**不许丢末段/拐点，也不许越限**。
 *
 * 复审反例（原实现停在 (31,101)，最后一段整段消失）：
 *   (30,100) → (30,101) → (31,101) → (31,100)，步长 0.0001°、上限 5 或 4000。
 * 根因：`n` 上界用 `budget - out.length`（重复扣）+ 段末再 `budget -= n` + 预算耗尽直接 `break`。
 */
import { describe, it, expect } from 'vitest';
import { densifyLatLngPath, densifyLatLngPathDetailed } from '../../src/engine/fengshui/yin/path_densify.ts';

const CASE: Array<[number, number]> = [[30, 100], [30, 101], [31, 101], [31, 100]];
const STEP = 0.0001;

describe('B5657 · 预算正确性', () => {
  it('复审反例：上限 5 ⇒ 恰好 5 点、含全部原顶点、末点为 (31,100)', () => {
    const out = densifyLatLngPath(CASE, STEP, 5);
    expect(out.length).toBeLessThanOrEqual(5);
    expect(out[out.length - 1]).toEqual([31, 100]);
    for (const p of CASE) expect(out.some((q) => q[0] === p[0] && q[1] === p[1])).toBe(true);
  });

  it('上限 4000 ⇒ 不越限，且末点仍在终点（旧实现止于第三点）', () => {
    const out = densifyLatLngPath(CASE, STEP, 4000);
    expect(out.length).toBeLessThanOrEqual(4000);
    expect(out[out.length - 1]).toEqual([31, 100]);
  });

  it('原顶点数 > 上限 ⇒ 按索引抽稀但保住首尾', () => {
    const many: Array<[number, number]> = Array.from({ length: 10 }, (_, i) => [30, 100 + i * 0.01]);
    const out = densifyLatLngPath(many, 1e-6, 4);
    expect(out.length).toBeLessThanOrEqual(4);
    expect(out[0]).toEqual(many[0]);
    expect(out[out.length - 1]).toEqual(many[many.length - 1]);
  });

  it('压力集：预算 4…80 × 顶点 2…预算 —— 不越限、首尾正确、原顶点不丢', () => {
    for (let budget = 4; budget <= 80; budget += 1) {
      for (let nv = 2; nv <= budget; nv += 1) {
        const path: Array<[number, number]> = Array.from({ length: nv }, (_, i) => [
          30 + (i % 2), 100 + i * 0.01,
        ]);
        const out = densifyLatLngPath(path, 0.001, budget);
        const tag = `budget=${budget} nv=${nv} out=${out.length}`;
        expect(out.length, tag).toBeLessThanOrEqual(budget);
        expect(out[0], tag).toEqual(path[0]);
        expect(out[out.length - 1], tag).toEqual(path[path.length - 1]);
        for (const p of path) {
          expect(out.some((q) => Math.abs(q[0] - p[0]) < 1e-12 && Math.abs(q[1] - p[1]) < 1e-12), `${tag} missing ${p}`).toBe(true);
        }
      }
    }
  });

  it('足够预算 ⇒ 步长满足（每个相邻点差值 ≤ step）', () => {
    const out = densifyLatLngPath([[30, 100], [30.01, 100]], 0.001, 4000);
    for (let i = 1; i < out.length; i += 1) {
      const d = Math.max(Math.abs(out[i][0] - out[i - 1][0]), Math.abs(out[i][1] - out[i - 1][1]));
      expect(d).toBeLessThanOrEqual(0.001 + 1e-12);
    }
    expect(out[out.length - 1]).toEqual([30.01, 100]);
  });

  it('诊断（B5664）：预算不足时报出实际最大步长与超限段数，不静默', () => {
    const d = densifyLatLngPathDetailed(CASE, STEP, 5);
    expect(d.path.length).toBeLessThanOrEqual(5);
    // 5 个点铺在 3 段上 ⇒ 必然有段超过 0.0001°
    expect(d.stats.overLimitSegments).toBeGreaterThan(0);
    expect(d.stats.maxStepDeg).toBeGreaterThan(STEP);
    const enough = densifyLatLngPathDetailed([[30, 100], [30.001, 100]], 0.0001, 4000);
    expect(enough.stats.overLimitSegments).toBe(0);
    expect(enough.stats.maxStepDeg).toBeLessThanOrEqual(0.0001 + 1e-12);
  });

  it('诊断：原顶点超预算时 thinned=true（抽稀分支可被观测）', () => {
    const many: Array<[number, number]> = Array.from({ length: 10 }, (_, i) => [30, 100 + i * 0.01]);
    expect(densifyLatLngPathDetailed(many, 1e-6, 4).stats.thinned).toBe(true);
    expect(densifyLatLngPathDetailed([[30, 100], [30.001, 100]], 1e-6, 4000).stats.thinned).toBe(false);
  });

  it('边界：空 / 单点 / step=0 行为不变', () => {
    expect(densifyLatLngPath([], 0.001, 10)).toEqual([]);
    expect(densifyLatLngPath([[30, 100]], 0.001, 10)).toEqual([[30, 100]]);
    const p: Array<[number, number]> = [[30, 100], [30.01, 100.01]];
    expect(densifyLatLngPath(p, 0, 10)).toEqual(p);
  });
});
