/**
 * M1-T1.2 过峡束气宽度比(F4) + 开帐角度(F5) 测试：
 * - measureGorgeWidthRatio：蜂腰段(窄) vs 正常段(宽) 的最小宽度比语义；detectNarrowPass 既有 <0.4 行为不回归
 * - detectKaizhang.kaizhangAngleDeg：中出(0-15°)/偏出(15-40°)/旁出(>40°) 三档；平坦 DEM 无结果
 * - dragonXingjiaDelta：F4/F5 分档 delta（蜂腰 <0.6 +5 / 束气 0.6-0.8 +3 / 散漫 >0.8 -3；
 *   中出 ≤15° +5 / 偏出 15-40° +2 / 旁出 >40° -3），组合叠加、无字段为 0
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import type { DragonVein } from '../../src/engine/fengshui/yin/types';
import { detectNarrowPass, measureGorgeWidthRatio } from '../../src/engine/fengshui/yin/dragon_vein';
import { detectKaizhang } from '../../src/engine/fengshui/yin/dragon_classify';
import { dragonXingjiaDelta } from '../../src/engine/fengshui/yin/point_selection';

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 30,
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

/**
 * 东西向山脊 DEM（31×31，脊线 r=15）：
 * z(c,r) = 120 - k(c)·(r-15)²，垂直脊线方向（南北）抛物线下降，脊顶 120m。
 * k(c) 分两段：c ∈ [11,19] 蜂腰段（k 大 → 坡陡 → 横宽窄），其余正常段（k 小 → 横宽宽）。
 * 边界语义：centerElev - elev > 0.5 即视作过峡边界。
 *   k=0.0288 → 边界 dr = sqrt(0.5/0.0288) ≈ 4.17 格 ≈ 125m → 全宽 265m → ratio≈0.53
 *   k=0.0072 → 边界 dr = sqrt(0.5/0.0072) ≈ 8.33 格 ≈ 250m → 全宽 508m → ratio≈1.02
 *   k=0.12   → 边界 dr ≈ 2.04 格 ≈ 61m  → 全宽 133m → ratio≈0.27（真蜂腰鹤膝，detectNarrowPass 命中）
 */
function ridgeDEM(kNarrow: number, kNormal: number): DEMGrid {
  return createDEM(31, 31, (c, r) => {
    const k = (c >= 11 && c <= 19) ? kNarrow : kNormal;
    return 120 - k * (r - 15) ** 2;
  });
}

/** 沿脊线 r=15 的东西向路径（31 点） */
function ridgePath(dem: DEMGrid): [number, number][] {
  const path: [number, number][] = [];
  for (let c = 0; c < 31; c++) {
    const lat = 39.0 + (15 / 30) * 31 * 30 / 110540;
    const lng = 116.0 + (c / 30) * 31 * 30 / 111320;
    path.push([lat, lng]);
  }
  return path;
}

/**
 * 开帐 DEM（17×17，中心 (8,8)，resolution=30 → wingDist=200m）：
 * 以中心为原点，北翼对称轴方向 thetaWing（θ=0 正北），南翼在 θ=thetaWing+180（同轴反向）。
 * gauss(x) = exp(-(x/20)²) 为翼剖面（翼宽尺度 20m）。
 * dNorth/dSouth 为探测点到两翼轴线的垂直距离（米）。
 * 近点(<100m)：z = 93 + 15·gauss(dNorth) + 15·gauss(dSouth)（翼身较高）
 * 远点(>200m)：z = 72 - 22·gauss(dNorth) - 22·gauss(dSouth)（翼外低地，翼上更低）
 * 100-200m 线性插值过渡。
 * 中出 thetaWing=0 → dev=0；偏出 -30 → dev≈30；旁出 -50 → dev≈45。
 */
function kaizhangDEM(thetaWingDeg: number): DEMGrid {
  const thetaWing = thetaWingDeg * Math.PI / 180;
  const uDc = Math.sin(thetaWing);   // 翼轴方向（米坐标系 dc 分量，东为正）
  const uDr = Math.cos(thetaWing);   // 翼轴方向（米坐标系 dr 分量，北为正）
  const gauss = (x: number) => Math.exp(-((x / 20) ** 2));
  return createDEM(17, 17, (c, r) => {
    const dcM = (c - 8) * 30;
    const drM = (r - 8) * 30;
    // 点到两翼轴线的垂直距离（|v × u|）
    const dNorth = Math.abs(dcM * uDr - drM * uDc);
    const dSouth = Math.abs(dcM * (-uDr) - drM * uDc);
    const dist = Math.sqrt(dcM * dcM + drM * drM);
    const zNear = 93 + 15 * gauss(dNorth) + 15 * gauss(dSouth);
    const zFar = 72 - 22 * gauss(dNorth) - 22 * gauss(dSouth);
    if (dist < 100) return zNear;
    if (dist > 200) return zFar;
    const t = (dist - 100) / 100;
    return zNear * (1 - t) + zFar * t;
  });
}

/** 穿过中心 (8,8) 的东西向路径（17 点，r=8 行） */
function kaizhangPath(dem: DEMGrid): [number, number][] {
  const path: [number, number][] = [];
  for (let c = 0; c < 17; c++) {
    const lat = 39.0 + (8 / 16) * 17 * 30 / 110540;
    const lng = 116.0 + (c / 16) * 17 * 30 / 111320;
    path.push([lat, lng]);
  }
  return path;
}

describe('M1-T1.2: F4 measureGorgeWidthRatio 过峡束气宽度比', () => {
  it('蜂腰 DEM：最窄处宽度比落入 0.4-0.65（束气区间，非散漫非真蜂腰）', () => {
    const dem = ridgeDEM(0.0288, 0.0072);
    const ratio = measureGorgeWidthRatio(dem, ridgePath(dem));
    expect(ratio).not.toBeNull();
    expect(ratio!).toBeGreaterThan(0.4);
    expect(ratio!).toBeLessThan(0.65);
  });

  it('无蜂腰 DEM（全段缓坡）：宽度比 > 0.85（散漫）', () => {
    const dem = ridgeDEM(0.0072, 0.0072);
    const ratio = measureGorgeWidthRatio(dem, ridgePath(dem));
    expect(ratio).not.toBeNull();
    expect(ratio!).toBeGreaterThan(0.85);
  });

  it('真蜂腰鹤膝 DEM（k=0.12）：宽度比 < 0.4，且 detectNarrowPass 命中（既有行为不回归）', () => {
    const dem = ridgeDEM(0.12, 0.12);
    const path = ridgePath(dem);
    const ratio = measureGorgeWidthRatio(dem, path);
    expect(ratio).not.toBeNull();
    expect(ratio!).toBeLessThan(0.4);
    const narrowPasses = detectNarrowPass(dem, path);
    expect(narrowPasses.length).toBeGreaterThan(0);
    expect(narrowPasses[0].widthRatio).toBeLessThan(0.4);
  });

  it('束气蜂腰（ratio≈0.53）不触发 detectNarrowPass（其阈值 <0.4）', () => {
    const dem = ridgeDEM(0.0288, 0.0072);
    const narrowPasses = detectNarrowPass(dem, ridgePath(dem));
    expect(narrowPasses).toEqual([]);
  });

  it('平坦 DEM 无过峡（两侧无下降边界，搜索到底 → 无有效点）', () => {
    const dem = createDEM(21, 21, 100);
    expect(measureGorgeWidthRatio(dem, [[116.0, 39.0], [116.001, 39.001], [116.002, 39.002], [116.003, 39.003], [116.004, 39.004]])).toBeNull();
  });
});

describe('M1-T1.2: F5 detectKaizhang.kaizhangAngleDeg 开帐角度', () => {
  it('中出（翼对称轴正对垂直方向 θ=0°）：判定开帐且角度 ≤15°', () => {
    const dem = kaizhangDEM(0);
    const results = detectKaizhang(dem, kaizhangPath(dem));
    expect(results.length).toBeGreaterThan(0);
    expect(results.every(r => (r.kaizhangAngleDeg ?? 0) <= 15)).toBe(true);
  });

  it('偏出（θ=-30°）：至少一个检测点角度落入 15-40°（偏出档）', () => {
    const dem = kaizhangDEM(-30);
    const results = detectKaizhang(dem, kaizhangPath(dem));
    expect(results.length).toBeGreaterThan(0);
    expect(results.some(r => {
      const a = r.kaizhangAngleDeg ?? 0;
      return a > 15 && a <= 40;
    })).toBe(true);
  });

  it('旁出（θ=-50°）：至少一个检测点角度 >40°（旁出档）', () => {
    const dem = kaizhangDEM(-50);
    const results = detectKaizhang(dem, kaizhangPath(dem));
    expect(results.length).toBeGreaterThan(0);
    expect(results.some(r => (r.kaizhangAngleDeg ?? 0) > 40)).toBe(true);
  });

  it('平坦 DEM：无开帐结果（无翼形，lWing=0）', () => {
    const dem = createDEM(17, 17, 100);
    expect(detectKaizhang(dem, kaizhangPath(dem))).toEqual([]);
  });
});

describe('M1-T1.2: dragonXingjiaDelta F4/F5 分档 delta', () => {
  const veinWith = (p: Partial<DragonVein>): DragonVein => p as DragonVein;

  it('F4 过峡分档：<0.6 蜂腰 +5 / 0.6-0.8 束气 +3 / >0.8 散漫 -3', () => {
    expect(dragonXingjiaDelta(veinWith({ gorgeWidthRatio: 0.5 }))).toBe(5);
    expect(dragonXingjiaDelta(veinWith({ gorgeWidthRatio: 0.59 }))).toBe(5);
    expect(dragonXingjiaDelta(veinWith({ gorgeWidthRatio: 0.6 }))).toBe(3);
    expect(dragonXingjiaDelta(veinWith({ gorgeWidthRatio: 0.79 }))).toBe(3);
    expect(dragonXingjiaDelta(veinWith({ gorgeWidthRatio: 0.8 }))).toBe(-3);
    expect(dragonXingjiaDelta(veinWith({ gorgeWidthRatio: 0.9 }))).toBe(-3);
  });

  it('F5 开帐分档：≤15° 中出 +5 / 15-40° 偏出 +2 / >40° 旁出 -3', () => {
    expect(dragonXingjiaDelta(veinWith({ kaizhangAngle: 0 }))).toBe(5);
    expect(dragonXingjiaDelta(veinWith({ kaizhangAngle: 15 }))).toBe(5);
    expect(dragonXingjiaDelta(veinWith({ kaizhangAngle: 15.1 }))).toBe(2);
    expect(dragonXingjiaDelta(veinWith({ kaizhangAngle: 30 }))).toBe(2);
    expect(dragonXingjiaDelta(veinWith({ kaizhangAngle: 40 }))).toBe(2);
    expect(dragonXingjiaDelta(veinWith({ kaizhangAngle: 40.1 }))).toBe(-3);
    expect(dragonXingjiaDelta(veinWith({ kaizhangAngle: 50 }))).toBe(-3);
  });

  it('组合叠加：蜂腰+中出 = +10；缺字段 = 0', () => {
    expect(dragonXingjiaDelta(veinWith({ gorgeWidthRatio: 0.5, kaizhangAngle: 10 }))).toBe(10);
    expect(dragonXingjiaDelta(veinWith({ gorgeWidthRatio: 0.9, kaizhangAngle: 50 }))).toBe(-6);
    expect(dragonXingjiaDelta(veinWith({}))).toBe(0);
  });
});
