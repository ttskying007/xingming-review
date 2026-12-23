/**
 * B4217 — 龙脉提取里 `detectTerrainType` **每条脉重排一次全网格**
 *
 * ## 实测
 * 真 DEM 198×198（秦始皇陵，`/api/dem/copernicus` 实取）：
 * ```
 * extractDragonVeins           2,596ms
 *  └ detectTerrainType.relief  1,745ms（profile 42%）   ← 全网格 sort，只为透出高程分位
 * ```
 * 而 `detectTerrainType` 的返回值**只取决于 `centerStdDev`**；`relief` 是 B4043 加的"判定依据透出"。
 * 它被 `calculateDragonStrength()`（每条脉一次）调用 ⇒ 39k 个格子被排了 N 遍。
 *
 * ## 处置（两层）
 * 1. 记忆化：`WeakMap<Float32Array, {w,h,type,relief}>`（按 `dem.data` 引用 + 尺寸校验）；
 *    命中时**仍回填 `lastTerrainRelief`**，保证 B4043 的观测语义不变。
 * 2. 分位改用 `Float32Array.sort()`（原生数值升序，无 comparator）+ 只拷有效值。
 *
 * 实测：`extractDragonVeins 2,596 → 813ms`，完整引擎 `terrainMs 2,455 → 780ms`。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { DEMGrid } from '../../../src/engine/fengshui/yin/terrain';
import { detectTerrainType, getLastTerrainRelief, extractDragonVeins } from '../../../src/engine/fengshui/yin/dragon_vein.ts';

const SRC = readFileSync(new URL('../../../src/engine/fengshui/yin/dragon_vein.ts', import.meta.url), 'utf8');

function makeDEM(n: number, fill: (c: number, r: number) => number): DEMGrid {
  const data = new Float32Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) data[r * n + c] = fill(c, r);
  return {
    width: n, height: n, data, resolution: 10,
    bbox: [116.0, 39.0, 116.0 + n * 10 / 111320, 39.0 + n * 10 / 110540],
  } as DEMGrid;
}

/** 参考实现：JS 数组 + comparator 排序（= 优化前的算法），用于分位对拍 */
function refQuantiles(dem: DEMGrid) {
  const sorted = Array.from(dem.data).filter((v) => !isNaN(v)).sort((a, b) => a - b);
  const q = (p: number) => (sorted.length === 0 ? NaN : sorted[Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))]);
  return {
    min: Number((q(0) || 0).toFixed(1)),
    p5: Number((q(0.05) || 0).toFixed(1)),
    p50: Number((q(0.5) || 0).toFixed(1)),
    p95: Number((q(0.95) || 0).toFixed(1)),
    max: Number((q(1) || 0).toFixed(1)),
    robustRelief: Number(((q(0.95) || 0) - (q(0.05) || 0)).toFixed(1)),
  };
}

describe('B4217 锁1：分位数值与原算法等价（Float32Array.sort vs JS 数组 comparator）', () => {
  it('三类地形各一块：分位与参考实现一致', () => {
    const cases: Array<[string, DEMGrid]> = [
      ['flat', makeDEM(40, () => 50)],
      ['hilly', makeDEM(40, (c, r) => 50 + 20 * Math.sin(c / 3) + 10 * Math.cos(r / 5))],
      ['mountain', makeDEM(40, (c, r) => 100 + 400 * Math.exp(-((c - 20) ** 2 + (r - 20) ** 2) / 200))],
    ];
    for (const [label, dem] of cases) {
      detectTerrainType(dem);                     // 触发一次计算并写入 lastTerrainRelief
      const got = getLastTerrainRelief()!;
      const want = refQuantiles(dem);
      expect({ min: got.min, p5: got.p5, p50: got.p50, p95: got.p95, max: got.max, robustRelief: got.robustRelief })
        .toEqual(want);
      expect(got.samples).toBe(dem.width * dem.height);
      expect(label).toBeTruthy();
    }
  });

  it('含 NaN 的 DEM：只统计有效格（samples 与参考一致）', () => {
    const dem = makeDEM(30, (c, r) => ((c * 7 + r * 3) % 11 === 0 ? NaN : 100 + c + r));
    detectTerrainType(dem);
    const got = getLastTerrainRelief()!;
    const valid = Array.from(dem.data).filter((v) => !isNaN(v)).length;
    expect(got.samples).toBe(valid);
    expect(got).toMatchObject(refQuantiles(dem));
  });
});

describe('B4217 锁2：记忆化（同一 DEM 只判一次，但观测面仍刷新）', () => {
  it('同一 dem 连续调用：结果一致，lastTerrainRelief 仍可读', () => {
    const dem = makeDEM(40, (c, r) => 100 + c * 2 + r);
    const a = detectTerrainType(dem);
    const reliefA = { ...getLastTerrainRelief()! };
    const b = detectTerrainType(dem);
    expect(b).toBe(a);
    expect(getLastTerrainRelief()).toEqual(reliefA);
  });

  it('换一块 DEM 后（缓存命中/未命中）lastTerrainRelief 跟着变，不残留上一块', () => {
    const flat = makeDEM(40, () => 50);
    const mountain = makeDEM(40, (c, r) => 100 + 500 * Math.exp(-((c - 20) ** 2 + (r - 20) ** 2) / 100));
    expect(detectTerrainType(flat)).toBe('flat');
    const r1 = getLastTerrainRelief()!;
    expect(detectTerrainType(mountain)).toBe('mountain');
    const r2 = getLastTerrainRelief()!;
    expect(r2.p95).toBeGreaterThan(r1.p95);
    // 回到第一块（走缓存命中分支）——观测面必须回到它的数值
    expect(detectTerrainType(flat)).toBe('flat');
    expect(getLastTerrainRelief()).toEqual(r1);
  });

  it('同 data 但尺寸不同（极端）⇒ 不吃错缓存', () => {
    const data = new Float32Array(1600);
    const a = { width: 40, height: 40, data, resolution: 10, bbox: [116, 39, 116.01, 39.01] } as DEMGrid;
    const b = { width: 20, height: 80, data, resolution: 10, bbox: [116, 39, 116.01, 39.01] } as DEMGrid;
    expect(detectTerrainType(a)).toBe('flat');
    expect(detectTerrainType(b)).toBe('flat');
    // 触发过一次重算即可（尺寸校验生效的证据：缓存里现在是 b 的尺寸）
    expect(SRC).toContain('cached.w === width && cached.h === height');
  });
});

describe('B4217 锁3：源码口径（不许再退回全量 filter+sort）', () => {
  it('分位用 Float32Array.sort（无 comparator），且只拷有效值', () => {
    expect(SRC).toContain('const buf = new Float32Array(count);');
    expect(SRC).toContain('out.sort();');
    expect(SRC).not.toContain('data.filter((v) => !isNaN(v)).slice().sort((a, b) => a - b)');
  });

  it('记忆化命中时回填 lastTerrainRelief（B4043 观测面不许丢）', () => {
    expect(SRC).toContain('lastTerrainRelief = cached.relief;');
    expect(SRC).toContain('__TERRAIN_CACHE.set(data, { w: width, h: height, type, relief: lastTerrainRelief });');
  });
});

describe('B4217 锁4：端到端——龙脉数量与主脉结论不变', () => {
  it('同一块 DEM 连续提取两次：脉数/主脉路径一致（记忆化不改变结果）', () => {
    const dem = makeDEM(60, (c, r) => {
      const ridge = c >= 6 ? Math.max(100, 340 - 4 * (c - 6)) : 340;
      return 100 + (ridge - 100) * Math.exp(-((r - 30) ** 2) / 50);
    });
    const a = extractDragonVeins(dem);
    const b = extractDragonVeins(dem);
    expect(b.length).toBe(a.length);
    expect(b.map((v) => v.path.length)).toEqual(a.map((v) => v.path.length));
    expect(a.length).toBeGreaterThan(0);
  });
});
