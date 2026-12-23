/**
 * B1213 永久锁：风障要素扩展——风的阻挡变向（N4 残余收敛）
 *
 * 用户点名（2026-09-24 需求整理 N4）：「风的阻挡变向（岩/壁/植被浓密/路/水/峰）——这些你都没有迭代」。
 * 原计划 B1201 名额被参考图对标收敛批次挤占，本批补齐。
 * 实装：computeWindExposure 增加可选 obstacles（上游遮蔽步进衰减模型，非 CFD）——
 * 障碍线栅格化 → 沿来风反方向回溯 K 格线性衰减 → 下游倍率衰减（不穿透 minShelter 下限）；
 * YinTerrain3DScene 从 OSM 水体/道路 + 外环境标注（山体/建筑/水/路）构建风障，
 * 步道（isTrail）排除。诚实化：strength 为类型缺省经验值非实测；缺省数据时行为同纯地形风场（向后兼容）。
 */
import { describe, it, expect } from 'vitest';
import { computeWindExposure } from '../../src/engine/fengshui/yin/hydrology_flow';
import { coordToGrid } from '../../src/engine/fengshui/yin/terrain';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { readFileSync } from 'fs';

const SCENE = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
const HF = readFileSync('src/engine/fengshui/yin/hydrology_flow.ts', 'utf-8');
const ENGINE = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');

// 均质平地（无地形坡向/起伏 → 倍率恒 1，风影效果可隔离验证）
const dem: DEMGrid = {
  width: 64, height: 64, data: new Float32Array(64 * 64).fill(50),
  bbox: [110.0, 30.0, 110.03, 30.03], resolution: 30,
};

describe('B1213 行为锁（风障上游遮蔽）', () => {
  it('① 无 obstacles 时向后兼容：hasObstacles=false，倍率场与旧模型一致', () => {
    const r = computeWindExposure(dem, { windDirDeg: 0, windSpeedMs: 3 });
    expect(r.hasObstacles).toBe(false);
    expect(r.obstacleShadow.length).toBe(0);
    expect(r.obstacleKinds).toEqual([]);
    // 均质平地：全部中性
    expect(r.shelterCells).toBe(0);
    expect(r.speedupCells).toBe(0);
  });

  it('② 北风（0°）遇南侧林带：林带下风方（北侧）倍率下降、上风方不变', () => {
    // 北风 = 风从北吹向南？气象约定 0°=北风=风**来自**北 → 吹向南方。
    // 改用南风（180°：来自南，吹向北）：林带放在南侧，其下风方（北侧）应有风影。
    const windDirDeg = 180; // 南风，吹向北
    // 林带：横贯 bbox 南部（lat ≈ 30.006，即中心以南 ~1km），东西向
    const vegetation = {
      kind: 'vegetation' as const,
      coords: Array.from({ length: 20 }, (_, i) => [30.006, 110.0 + 0.0015 * i] as [number, number]),
      strength: 0.9,
      nominalHeightM: 15,
    };
    const r = computeWindExposure(dem, { windDirDeg, windSpeedMs: 3, obstacles: [vegetation] });
    expect(r.hasObstacles).toBe(true);
    expect(r.obstacleKinds).toContain('vegetation');
    expect(r.obstacleShelterCells).toBeGreaterThan(0);
    // 中心点（lat 30.015）位于林带下风方约 0.9km（步进按格，0.9km=30 格 > K=10，超出衰减窗）。
    // 取紧贴林带北侧 5 格（150m）处验证：
    const [c, r0] = coordToGrid(dem, 30.0075, 110.015); // 林带北侧 ~150m
    const idx = r0 * dem.width + c;
    expect(r.speedRatio[idx]).toBeLessThan(1);
    // 林带上风方（更南，lat 30.003）不受遮蔽：地形中性+无风影 → 倍率仍为 1
    const [c2, r2] = coordToGrid(dem, 30.003, 110.015);
    expect(r.speedRatio[r2 * dem.width + c2]).toBe(1);
  });

  it('③ 风影不穿透 minShelter 下限且统计重算一致', () => {
    const wall = {
      kind: 'building' as const,
      coords: Array.from({ length: 20 }, (_, i) => [30.008, 110.0 + 0.0015 * i] as [number, number]),
      strength: 1.0,
      nominalHeightM: 30,
    };
    const r = computeWindExposure(dem, { windDirDeg: 180, windSpeedMs: 4, minShelter: 0.4, obstacles: [wall] });
    expect(r.minRatio).toBeGreaterThanOrEqual(0.4);
    expect(r.speedupCells + r.shelterCells + r.neutralCells).toBe(dem.width * dem.height);
  });
});

describe('B1213 源码锁（场景接线 + 溯源）', () => {
  it('④ YinTerrain3DScene 构建 obstacles：OSM 水/路 + envFeatures 映射，步道排除', () => {
    const S = SCENE.replace(/\r\n/g, '\n');
    expect(S).toContain("kind: 'water', coords: wb.coordinates, strength: 0.3");
    expect(S).toContain("kind: 'road', coords: rd.coordinates, strength: 0.25");
    expect(S).toContain("kind: 'mountain', coords: ef.points, strength: 0.8");
    expect(S).toContain("kind: 'building', coords: ef.points, strength: 0.6");
    expect(S).toContain('if (rd.isTrail) continue');
  });

  it('⑤ 引擎 windField 点击详情含风障溯源字段', () => {
    expect(ENGINE).toContain('hasObstacles:');
    expect(ENGINE).toContain('obstacleKinds:');
  });

  it('⑥ 引擎端诚实化注释存在（类型缺省值非实测 / 非 CFD）', () => {
    expect(HF).toContain('类型缺省值非实测');
    expect(HF).toContain('非 CFD');
  });
});
