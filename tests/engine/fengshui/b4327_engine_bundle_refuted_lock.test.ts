/**
 * B4327 —— 引擎侧"也用合并查询"被单次实测**否证并回退**（本锁防它无声复活）
 *
 * 想法：引擎 fan-out 有 3 条查询（`osmMs` 实测 6,770ms），UI 侧合并已省 35% ⇒ 引擎也照做。
 * 反证（真机 2km 无预取请求，同一实现对比）：`osmMs` **6,770ms → 10,082ms**、端到端 8.87s → **11.87s**。
 * 原因（结构性）：引擎是**两段式取水** ——
 *   ①「3.5 水系禁区」的 `earlyWaterMs`（本次 9,559ms，用于 `rasterizeWaterBodies` 掩膜）；
 *   ② 之后的 fan-out（water/roads/bridgeTower）。
 * 合并只作用于②，而①仍要单独一条水系查询 ⇒ **多出一次串行网络**，把 ①+② 从"两条"变成"三条"。
 *
 * ⇒ 回退引擎侧接线（UI 侧仍用 bundle，那是**一次**取数、没有 earlyWater 这一层）。
 * 若将来要做，必须先把「早期水系」与「fan-out 水系」合并成一次取数（结构改动，另立批次）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

describe('B4327 引擎侧合并已被否证并回退', () => {
  it('① 引擎不再调用 fetchOsmBundleMerged（保留 UI 侧使用）', () => {
    expect(ENGINE).not.toContain('fetchOsmBundleMerged');
    expect(ENGINE).not.toContain('osmMerged');
  });

  it('② 引擎仍走原来的三查询 + 错峰（B4049 的前提仍在）', () => {
    expect(ENGINE).toContain('const BRIDGE_STAGGER_MS = 600;');
    expect(ENGINE).toContain('timed(fetchOSMWaterBodies(centerLat, centerLng, Math.max(2000, osmRadius))');
    expect(ENGINE).toContain('timed(fetchOSMRoads(centerLat, centerLng, osmNearRadius)');
  });

  it('③ 反证：bundle 的导出仍在（UI 依赖它），不许因回退把它删掉', () => {
    const DEM = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
    expect(DEM).toContain('export async function fetchOsmBundleMerged(');
    const CLIENT = fs.readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf8');
    expect(CLIENT).toContain('fetchOsmBundleMerged(');
  });

  it('④ 两段式取水的事实写进注释（下次别只看到 osmMs 就动手）', () => {
    // 回退后的引擎源码里，earlyWater 段与 fan-out 段都还在
    expect(ENGINE).toContain('earlyWaterMs');
    expect(ENGINE).toContain('phaseTimings.wall');
  });
});
