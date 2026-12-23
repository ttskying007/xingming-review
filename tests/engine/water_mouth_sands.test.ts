/**
 * R15-T1.6 水口砂六类 引擎测试：
 * - 罗星（水口下游独立峰）/ 罗城（外环列）/ 华表（双峰高耸对峙夹水）/
 * - 北辰（水口正中孤立尖体）/ 捍门（两岸对山夹锁）/ 鱼袋（低矮平顶印台）；
 * - 空输入防御与 fortress 复用。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import { detectWaterMouthSands } from '../../src/engine/fengshui/yin/water_method';
import type { WaterFeature } from '../../src/engine/fengshui/types';

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 90,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 构造去水（东向卯山）水口：路径末端即水口 gate */
function waterExitAt(dem: DEMGrid, gateC: number, gateR: number): WaterFeature {
  return {
    direction: '卯',
    distance: 900,
    flowType: '去水',
    path: [gridToCoord(dem, gateC - 10, gateR), gridToCoord(dem, gateC - 5, gateR), gridToCoord(dem, gateC, gateR)],
  };
}

describe('detectWaterMouthSands 水口砂六类（R15-T1.6）', () => {
  it('罗星：去水方向 300-1500m 内独立峰（高≥15m、前后2格均下降）', () => {
    // gate=(25,15) 基线 100m；去水方向 c=29 独立峰 140m（90m 网格下采样点落在 profile 中部）
    const dem = createDEM(40, 30, (c, r) => (c === 29 && r === 15) ? 140 : 100, 90);
    const xue = gridToCoord(dem, 15, 15);
    const sands = detectWaterMouthSands(xue, waterExitAt(dem, 25, 15), dem);

    const luoxing = sands.find(s => s.type === '罗星');
    expect(luoxing).toBeDefined();
    expect(luoxing!.desc).toContain('独立峰');
    expect(luoxing!.desc).toContain('主贵');
    expect(sands.every(s => s.distM > 0)).toBe(true);
  });

  it('华表：两翼峰均高>45m 且对称（高差≤25m）→ 华表', () => {
    // gate=(20,15) 基线 100m；南翼 r=12 峰 160m、北翼 r=18 峰 155m → 均高 57.5
    const dem = createDEM(40, 30, (c, r) => (r === 12 ? 160 : r === 18 ? 155 : 100), 90);
    const xue = gridToCoord(dem, 10, 15);
    const sands = detectWaterMouthSands(xue, waterExitAt(dem, 20, 15), dem);

    const huabiao = sands.find(s => s.type === '华表');
    expect(huabiao).toBeDefined();
    expect(huabiao!.desc).toContain('高耸如华表');
    // 华表与捍门互斥：均高>45 只出华表
    expect(sands.some(s => s.type === '捍门')).toBe(false);
  });

  it('捍门：两翼峰均高 25-45m 且对称 → 捍门（两岸夹锁）', () => {
    // gate=(20,15) 基线 100m；南翼 r=12 峰 135m、北翼 r=18 峰 132m → 均高 33.5
    const dem = createDEM(40, 30, (c, r) => (r === 12 ? 135 : r === 18 ? 132 : 100), 90);
    const xue = gridToCoord(dem, 10, 15);
    const sands = detectWaterMouthSands(xue, waterExitAt(dem, 20, 15), dem);

    const hanmen = sands.find(s => s.type === '捍门');
    expect(hanmen).toBeDefined();
    expect(hanmen!.desc).toContain('夹锁');
    expect(sands.some(s => s.type === '华表')).toBe(false);
  });

  it('北辰：水口正中 3×3 邻域孤立尖体（高出均值>10m）', () => {
    // gate=(20,15) elev 120，周围 8 格 100
    const dem = createDEM(40, 30, (c, r) => (c === 20 && r === 15) ? 120 : 100, 90);
    const xue = gridToCoord(dem, 10, 15);
    const sands = detectWaterMouthSands(xue, waterExitAt(dem, 20, 15), dem);

    const beichen = sands.find(s => s.type === '北辰');
    expect(beichen).toBeDefined();
    expect(beichen!.desc).toContain('镇水');
  });

  it('鱼袋：水口侧翼低矮平顶（相对高差 10-25m、2格邻域平坦）', () => {
    // gate=(20,15) 基线 100m；南侧 r=10..14 整片平顶 115m → 相对高差 15
    const dem = createDEM(40, 30, (c, r) => (r >= 10 && r <= 14) ? 115 : 100, 90);
    const xue = gridToCoord(dem, 10, 15);
    const sands = detectWaterMouthSands(xue, waterExitAt(dem, 20, 15), dem);

    const yudai = sands.find(s => s.type === '鱼袋');
    expect(yudai).toBeDefined();
    expect(yudai!.desc).toContain('印台');
  });

  it('罗城：复用 fortress 罗城点集（去水方位 ±90° 内屏障）', () => {
    const dem = createDEM(40, 30, 100, 90);
    const gate = gridToCoord(dem, 20, 15);
    // 绕水口 700m 八边形环列，去水方位（东）最近
    const fortress: [number, number][] = [];
    for (let a = 0; a < 360; a += 45) {
      fortress.push([
        gate[0] + Math.cos(a * Math.PI / 180) * 700 / 110540,
        gate[1] + Math.sin(a * Math.PI / 180) * 700 / (111320 * Math.cos(gate[0] * Math.PI / 180)),
      ]);
    }
    const xue = gridToCoord(dem, 10, 15);
    const sands = detectWaterMouthSands(xue, waterExitAt(dem, 20, 15), dem, { fortress });

    const luocheng = sands.find(s => s.type === '罗城');
    expect(luocheng).toBeDefined();
    expect(luocheng!.desc).toContain('罗城');
  });

  it('防御：平坦 DEM 无去水口/无 fortress → 空数组，不抛异常', () => {
    const dem = createDEM(30, 30, 100, 90);
    const xue = gridToCoord(dem, 15, 15);
    const sands = detectWaterMouthSands(xue, undefined, dem);
    expect(sands).toEqual([]);
  });
});
