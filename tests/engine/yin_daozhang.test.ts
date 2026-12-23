/**
 * 倒杖十二法判定测试 — 《葬法倒杖》落地验证
 *
 * 构造不同来脉缓急/受脉方式的 DEM+龙脉，验证 determineDaozhang 判定链。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import type { DragonVein } from '../../src/engine/fengshui/types';
import { determineDaozhang } from '../../src/engine/fengshui/yin/daozhang_method';

const SIZE = 60;
const RES = 30; // 30m/格
const BASE_LAT = 40;
const BASE_LNG = 116;
const LAT_PER_CELL = RES / 110540;
const LNG_PER_CELL = RES / (111320 * Math.cos(BASE_LAT * Math.PI / 180));

/** 构造 DEM：北高南低，坡度由 dropPerCell 控制（米/格） */
function buildSlopeDEM(dropPerCell: number, bump?: { c: number; r: number; h: number }): DEMGrid {
  const data = new Float32Array(SIZE * SIZE);
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      let elev = 500 - r * dropPerCell;
      if (bump) {
        const d2 = (c - bump.c) ** 2 + (r - bump.r) ** 2;
        elev += bump.h * Math.exp(-d2 / 8);
      }
      data[r * SIZE + c] = elev;
    }
  }
  return {
    width: SIZE, height: SIZE, data,
    bbox: [BASE_LNG, BASE_LAT, BASE_LNG + SIZE * LNG_PER_CELL, BASE_LAT + SIZE * LAT_PER_CELL],
    resolution: RES,
  };
}

/** 网格坐标 → 经纬度（与 DEM bbox 对应：row 0 = maxLat 北端） */
function gridCoord(c: number, r: number): [number, number] {
  const maxLat = BASE_LAT + SIZE * LAT_PER_CELL;
  return [maxLat - r * LAT_PER_CELL, BASE_LNG + c * LNG_PER_CELL];
}

/** 沿网格列 30 从北向南的主脉（脊线） */
function buildVein(rows: number[]): DragonVein {
  return {
    path: rows.map(r => gridCoord(30, r)),
    level: 'main',
    name: '测试主脉',
    strength: 80,
    ridgeContinuity: 0.9,
  };
}

describe('determineDaozhang — 倒杖十二法判定', () => {
  it('无龙脉或脉过短返回 null', () => {
    const dem = buildSlopeDEM(1);
    expect(determineDaozhang(dem, gridCoord(30, 50), [])).toBeNull();
    const short: DragonVein = { ...buildVein([0, 2]), path: buildVein([0, 2]).path };
    expect(determineDaozhang(dem, gridCoord(30, 50), [short])).toBeNull();
  });

  it('脉缓中正、脉尽处正受 → 顺杖', () => {
    // dropPerCell=1 → 坡度 atan(1/30)≈1.9°（脉缓），穴位在脉尾端正上
    const dem = buildSlopeDEM(1);
    const vein = buildVein([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    const res = determineDaozhang(dem, gridCoord(30, 50), [vein]);
    expect(res).not.toBeNull();
    expect(res!.method).toBe('顺杖');
    expect(res!.approachSlope).toBeLessThan(5);
    expect(res!.distToVein).toBeLessThan(35);
  });

  it('来脉急且穴远脱脉 → 离杖', () => {
    // dropPerCell=8 → 坡度 atan(8/30)≈15°（脉急），穴位距脉 >90m（4格开外）
    const dem = buildSlopeDEM(8);
    const vein = buildVein([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    const res = determineDaozhang(dem, gridCoord(40, 50), [vein]); // 偏东 10 格 ≈300m
    expect(res).not.toBeNull();
    expect(res!.method).toBe('离杖');
    expect(res!.approachSlope).toBeGreaterThan(12);
    expect(res!.distToVein).toBeGreaterThan(90);
  });

  it('势强脉急、粘脉稍离 → 缀杖', () => {
    // 脉急，穴位距脉 35-90m（2格≈60m）
    const dem = buildSlopeDEM(8);
    const vein = buildVein([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    const res = determineDaozhang(dem, gridCoord(32, 50), [vein]);
    expect(res).not.toBeNull();
    expect(res!.method).toBe('缀杖');
  });

  it('来脉急而正受平处 → 逆杖', () => {
    const dem = buildSlopeDEM(8);
    const vein = buildVein([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    const res = determineDaozhang(dem, gridCoord(30, 50), [vein]);
    expect(res).not.toBeNull();
    expect(res!.method).toBe('逆杖');
  });

  it('穴在脉腰正受 → 穿杖', () => {
    // 中等坡度（不缓不急也可，direct+atWaist 在顺杖之后判定）→ 用缓脉+腰部
    const dem = buildSlopeDEM(1);
    const vein = buildVein([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    // 最近点 index 5（row30）→ relPos≈0.56 腰部
    const res = determineDaozhang(dem, gridCoord(30, 30), [vein]);
    expect(res).not.toBeNull();
    expect(res!.method).toBe('穿杖');
  });

  it('优先取 main 级龙脉判定', () => {
    const dem = buildSlopeDEM(1);
    const main = buildVein([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    const branch: DragonVein = {
      path: [gridCoord(10, 5), gridCoord(10, 25), gridCoord(10, 45)],
      level: 'branch', name: '支脉', strength: 95, ridgeContinuity: 0.8,
    };
    const res = determineDaozhang(dem, gridCoord(30, 50), [branch, main]);
    expect(res).not.toBeNull();
    // 穴在主脉尾端正上 → 顺杖（若误取支脉则距离 >90m 判离/截杖）
    expect(res!.method).toBe('顺杖');
  });

  it('返回值包含量化指标且置信度合法', () => {
    const dem = buildSlopeDEM(3);
    const vein = buildVein([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    const res = determineDaozhang(dem, gridCoord(30, 50), [vein]);
    expect(res).not.toBeNull();
    expect(res!.confidence).toBeGreaterThan(0);
    expect(res!.confidence).toBeLessThanOrEqual(1);
    expect(typeof res!.approachSlope).toBe('number');
    expect(typeof res!.distToVein).toBe('number');
    expect(res!.reason.length).toBeGreaterThan(0);
  });
});
