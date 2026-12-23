/**
 * R15-T1.4 出脉三格 + 入首五格 引擎测试：
 * - detectCurtainSpread 输出 exitBearing/axisBearing（出脉三格渲染契约：出口段/穿心方向方位角）；
 * - classifyApproachPattern 五格分类（直入/横入/飞入/游入/回入）与优先级（飞入 > 游入 > 回入 > 横入 > 直入）。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { coordToGrid, gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import { detectCurtainSpread, classifyApproachPattern } from '../../src/engine/fengshui/yin/dragon_vein';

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

describe('detectCurtainSpread 出脉三格方位角输出（R15-T1.4）', () => {
  it('T形两翼对称山脊：中出 + exitBearing/axisBearing 指向主脉走向（东 90°）', () => {
    // 主脉沿 r=20 直线东行，两侧 r=18/r=22 对称翼峰（升 40m），r=17/r=23 起下降
    const dem = createDEM(40, 40, (c, r) => {
      if (c < 5 || c > 35) return 250;
      if (r === 20) return 300;          // 主脉
      if (r === 21 || r === 19) return 320;
      if (r === 22 || r === 18) return 340; // 翼峰
      if (r === 23 || r === 17) return 300;
      if (r === 24 || r === 16) return 280;
      return 250;
    }, 90);
    const col5 = 5, col21 = 21, row20 = 20;
    // 路径需 ≥7 点（引擎循环 i∈[2, len-4) 要求前后各 2 点可采），沿 r=20 直线东行；
    // 用 gridToCoord 反算精确落格（手动 +offset 存在浮点误差会偏到 r=19）
    const veinPath: [number, number][] = [7, 11, 15, 19, 23, 27, 31, 35].map(c => gridToCoord(dem, c, row20));
    void col5; void col21;

    const info = detectCurtainSpread(veinPath, dem);
    expect(info).not.toBeNull();
    expect(info!.aspect).toBe('中出');
    expect(info!.exitBearing).toBeGreaterThan(89);
    expect(info!.exitBearing).toBeLessThan(91);
    expect(info!.axisBearing).toBeGreaterThan(89);
    expect(info!.axisBearing).toBeLessThan(91);
    expect(info!.width).toBeGreaterThan(0);
    // 两翼端点对称：到主脉距离接近（左右翼峰各距主脉 2 格）；
    // 用引擎同款 coordToGrid 反算行号（gridToCoord 输出 lat 经手写 helper 有浮点偏差）
    const lwR = coordToGrid(dem, info!.leftWing[0], info!.leftWing[1])[1];
    const rwR = coordToGrid(dem, info!.rightWing[0], info!.rightWing[1])[1];
    expect(Math.abs(Math.abs(lwR - row20) - Math.abs(rwR - row20))).toBeLessThanOrEqual(0.5);
  });
});

describe('classifyApproachPattern 入首五格（R15-T1.4）', () => {
  it('直入：入首段与坐向近平行（夹角≈0°），无高差/折返', () => {
    const dem = createDEM(40, 40, 100, 90);
    // 朝东直行（坐向=90° 朝东）
    const approach: [number, number][] = [
      [39.004, 116.010], [39.004, 116.012], [39.004, 116.014], [39.004, 116.016], [39.004, 116.018],
    ];
    const r = classifyApproachPattern(approach, approach[approach.length - 1], dem, { sittingDeg: 90 });
    expect(r).not.toBeNull();
    expect(r!.pattern).toBe('直入');
    expect(r!.angleDeg).toBeLessThan(10);
    expect(r!.turnCount).toBe(0);
  });

  it('横入：入首段与坐向近垂直（夹角≈90°）', () => {
    const dem = createDEM(40, 40, 100, 90);
    // 朝北直行（0°），坐向 90°（朝东）→ 垂直
    const approach: [number, number][] = [
      [39.000, 116.014], [39.001, 116.014], [39.002, 116.014], [39.003, 116.014], [39.004, 116.014],
    ];
    const r = classifyApproachPattern(approach, approach[approach.length - 1], dem, { sittingDeg: 90 });
    expect(r).not.toBeNull();
    expect(r!.pattern).toBe('横入');
    expect(r!.angleDeg).toBeGreaterThan(80);
  });

  it('飞入：入首起点→穴位高差 ≥60m（优先级最高，覆盖平行走向）', () => {
    // 高程随列下降：c=12 约 280m → c=22 约 180m
    const dem = createDEM(40, 40, (c) => 400 - c * 10, 90);
    const approach: [number, number][] = [
      [39.004, 116.010], [39.004, 116.012], [39.004, 116.014], [39.004, 116.016], [39.004, 116.018],
    ];
    const r = classifyApproachPattern(approach, approach[approach.length - 1], dem, { sittingDeg: 90 });
    expect(r).not.toBeNull();
    expect(r!.pattern).toBe('飞入');
    expect(r!.elevDrop).toBeGreaterThanOrEqual(60);
  });

  it('游入：入首段内显著折返 ≥2 次（蛇形，优先于回入）', () => {
    const dem = createDEM(40, 40, 100, 90);
    // 东→北→西→南 连续 90° 折返
    const approach: [number, number][] = [
      [39.000, 116.000], [39.000, 116.004], [39.002, 116.004], [39.002, 116.000], [39.000, 116.000],
    ];
    const r = classifyApproachPattern(approach, approach[approach.length - 1], dem, { sittingDeg: 90 });
    expect(r).not.toBeNull();
    expect(r!.pattern).toBe('游入');
    expect(r!.turnCount).toBeGreaterThanOrEqual(2);
  });

  it('回入：持续同向回环累计 ≥120° 且无显著折返', () => {
    const dem = createDEM(40, 40, 100, 90);
    // 东北→东→东南→南：每点 45° 同向转向，累计 135°
    const approach: [number, number][] = [
      [39.000, 116.000], [39.001, 116.001], [39.001, 116.002], [39.000, 116.003], [38.999, 116.003],
    ];
    const r = classifyApproachPattern(approach, approach[approach.length - 1], dem, { sittingDeg: 90 });
    expect(r).not.toBeNull();
    expect(r!.pattern).toBe('回入');
    expect(r!.loopAngle).toBeGreaterThanOrEqual(120);
  });

  it('入首段不足 3 点返回 null', () => {
    const dem = createDEM(40, 40, 100, 90);
    const approach: [number, number][] = [[39.0, 116.0], [39.0, 116.001]];
    expect(classifyApproachPattern(approach, [39.0, 116.001], dem, { sittingDeg: 90 })).toBeNull();
  });

  it('缺省坐向：以来龙入首前段方向为参照（直行仍判直入）', () => {
    const dem = createDEM(40, 40, 100, 90);
    const approach: [number, number][] = [
      [39.004, 116.010], [39.004, 116.012], [39.004, 116.014], [39.004, 116.016], [39.004, 116.018],
    ];
    const r = classifyApproachPattern(approach, approach[approach.length - 1], dem);
    expect(r).not.toBeNull();
    expect(r!.pattern).toBe('直入');
  });
});
