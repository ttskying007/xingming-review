/**
 * B5645（审计 GEO-01）—— 穴位连线与分支点吸附：**线段投影 + 米制阈值**。
 *
 * 审计给出的反例（原实现按"顶点 + 平方度"比较）：
 *   穴 (30.001, 110.005)，东西向线 (30,110) → (30,110.01)
 *   - 顶点法：命中经度 110（沿线路偏 ~482 m，垂距 111 m）
 *   - 正确：垂足经度 110.005（垂距 111 m）
 *   分支阈值：`closestDist < 0.0001` 是**平方度**，sqrt = 0.01° ≈ 1,113 m，
 *   而注释写"~11米内" ⇒ 量纲差 100 倍。本批统一为 `BRANCH_ATTACH_MAX_M = 11`。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  findClosestPointOnPath,
  findBranchAttachPoint,
  BRANCH_ATTACH_MAX_M,
} from '../../src/components/visualizations/terrain_map/terrain_map_helpers.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 纬度 1° ≈ 110,540 m；经度 1° ≈ 111,320·cos(lat) m（与实现同口径） */
const dLatM = (deg: number) => deg * 110540;
const dLngM = (deg: number, lat: number) => deg * 111320 * Math.cos((lat * Math.PI) / 180);

describe('B5645 GEO-01 · 点到折线最近点（线段投影）', () => {
  it('审计反例：穴 (30.001,110.005) 对东西向线 ⇒ 垂足经度 110.005（不是顶点 110）', () => {
    const hit = findClosestPointOnPath([30.001, 110.005], [[30, 110], [30, 110.01]]);
    expect(hit).not.toBeNull();
    // 垂足经度精确落在查询点经线上（线段内部，非端点）
    expect(hit!.point[1]).toBeCloseTo(110.005, 9);
    expect(hit!.point[0]).toBeCloseTo(30, 9);
    // 垂距 ≈ 0.001° 纬差 = 110.54 m（审计写 ~111 m）
    expect(hit!.distM).toBeGreaterThan(105);
    expect(hit!.distM).toBeLessThan(116);
  });

  it('高纬（60°）：经差按 cos(lat) 折算，投影胜过顶点（顶点法会多算沿线路分量）', () => {
    // 查询点在 (60.006, 60.0)，线在 lat=60 上从 lng 59.99 到 60.01
    const hit = findClosestPointOnPath([60.006, 60], [[60, 59.99], [60, 60.01]]);
    expect(hit).not.toBeNull();
    expect(hit!.point[1]).toBeCloseTo(60, 9);
    // 正确垂距 = 0.006° 纬差 ≈ 663 m；最近的"顶点"距离 = hypot(663, 556) ≈ 866 m
    expect(hit!.distM).toBeCloseTo(dLatM(0.006), 0);
    const nearestVertex = Math.hypot(dLatM(0.006), dLngM(0.01, 60));
    expect(nearestVertex).toBeGreaterThan(hit!.distM + 150);
  });

  it('零长段（重复点）退化为端点；单点路径返回自身；空路径返回 null', () => {
    const dup = findClosestPointOnPath([30.001, 110], [[30, 110], [30, 110]]);
    expect(dup!.point).toEqual([30, 110]);
    expect(dup!.distM).toBeCloseTo(dLatM(0.001), 0);

    const single = findClosestPointOnPath([30.001, 110], [[30, 110]]);
    expect(single!.point).toEqual([30, 110]);

    expect(findClosestPointOnPath([30, 110], [])).toBeNull();
  });

  it('投影点落在端点外时被钳到端点（t=0 / t=1）', () => {
    const before = findClosestPointOnPath([29.999, 110], [[30, 110], [30, 110.01]]);
    expect(before!.point[0]).toBeCloseTo(30, 9);
    const after = findClosestPointOnPath([30, 110.02], [[30, 110], [30, 110.01]]);
    expect(after!.point[1]).toBeCloseTo(110.01, 9);
  });
});

describe('B5645 GEO-01 · 分支点吸附阈值（米制 11 m）', () => {
  const mainPath: Array<[number, number]> = [[30, 110], [30, 110.01]];

  it('5.6 m 应入：分支起点在线上方 5.6 m', () => {
    const attach = findBranchAttachPoint([30 + 5.6 / 110540, 110.005], mainPath);
    expect(attach).not.toBeNull();
    expect(attach![0]).toBeCloseTo(30, 9);
    expect(attach![1]).toBeCloseTo(110.005, 9);
  });

  it('111 m 应拒：分支起点在线上方 111 m', () => {
    const attach = findBranchAttachPoint([30 + 111 / 110540, 110.005], mainPath);
    expect(attach).toBeNull();
  });

  it('阈值是米制 11，而不是平方度 0.0001（量纲回归锁）', () => {
    expect(BRANCH_ATTACH_MAX_M).toBe(11);
    // 0.01° 纬差 ≈ 1,105 m ⇒ 必须被拒（旧阈值 1,113 m 会放过它）
    expect(findBranchAttachPoint([30.01, 110.005], mainPath)).toBeNull();
  });
});

describe('B5645 GEO-01 · 接线锁（TerrainMap 两处都走投影）', () => {
  const TERRAIN = read('src/components/visualizations/TerrainMap.tsx');

  it('主 effect 与增量路径都调用 findBranchAttachPoint（2 处）', () => {
    expect(TERRAIN.split('findBranchAttachPoint(').length - 1).toBe(2);
  });

  it('不再残留"平方度 < 0.0001"的分支阈值', () => {
    expect(TERRAIN).not.toContain('closestDist < 0.0001');
  });

  it('增量路径的分支点也绑定弹窗（审计：首绘/增量行为一致）', () => {
    const inc = TERRAIN.slice(TERRAIN.indexOf('const mainVeins2 ='));
    const seg = inc.slice(0, inc.indexOf('// 连接线'));
    expect(seg).toContain("bindPopup('分支点')");
  });

  it('穴位连线用 findNearestVeinPoint（内部已改为投影，不是顶点）', () => {
    const HELPERS = read('src/components/visualizations/terrain_map/terrain_map_helpers.ts');
    const fn = HELPERS.slice(HELPERS.indexOf('function findNearestVeinPoint('));
    expect(fn.slice(0, 600)).toContain('findClosestPointOnPath(point, vein.path)');
    expect(fn.slice(0, 600)).not.toContain('for (const vp of vein.path)');
  });
});
