/**
 * M1-T1.1 曲率与坡形测试：
 * - computeCurvature（剖面曲率，Horn 同法 3×3 差分）：凸丘 > 0 / 凹谷 < 0 / 直坡 ≈ 0 / 平坦无 NaN
 * - computePlanCurvature（平面曲率）：对称丘 = 剖面曲率（各向同性）；山脊沿脊线方向为 0、垂直方向凸
 * - classifySlopeForm：convex / concave / straight 阈值语义 + NaN 安全
 * - 边界一圈置 0（与 computeSlope 同模式，3×3 邻域不完整）
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import {
  computeCurvature,
  computePlanCurvature,
  classifySlopeForm,
} from '../../src/engine/fengshui/yin/terrain';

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

/** 21×21 抛物丘顶：z = 100 - k'·((c-10)²+(r-10)²)，中心 (10,10) 上凸 */
function humpDEM(k: number): DEMGrid {
  return createDEM(21, 21, (c, r) => 100 - k * ((c - 10) ** 2 + (r - 10) ** 2));
}

/** 凹盆（丘顶反转）：z = 100 + k'·((c-10)²+(r-10)²) */
function bowlDEM(k: number): DEMGrid {
  return createDEM(21, 21, (c, r) => 100 + k * ((c - 10) ** 2 + (r - 10) ** 2));
}

/** 沿 c 方向的山脊（脊线沿 r，垂直于脊线方向凸） */
function ridgeDEM(k: number): DEMGrid {
  return createDEM(21, 21, (c) => 100 - k * (c - 10) ** 2);
}

describe('M1-T1.1: computeCurvature 剖面曲率', () => {
  it('凸丘（抛物丘顶）内部曲率 > 0（上凸），中心顶点 p=q=0 返回 0 不除零', () => {
    const curv = computeCurvature(humpDEM(100));
    // 理论值 prof = 2k'/L² = 200/900 ≈ 0.2222（与距顶点距离无关）
    for (let r = 1; r < 20; r++) {
      for (let c = 1; c < 20; c++) {
        if (c === 10 && r === 10) {
          expect(curv[r * 21 + c]).toBe(0); // 顶点梯度为零 → 曲率按守卫置 0
        } else {
          expect(curv[r * 21 + c]).toBeGreaterThan(0.2);
        }
      }
    }
  });

  it('凹谷（反转抛物）内部曲率 < 0（下凹）', () => {
    const curv = computeCurvature(bowlDEM(100));
    for (let r = 1; r < 20; r++) {
      for (let c = 1; c < 20; c++) {
        if (c === 10 && r === 10) continue;
        expect(curv[r * 21 + c]).toBeLessThan(-0.2);
      }
    }
  });

  it('直坡（线性斜面）曲率 ≈ 0', () => {
    const curv = computeCurvature(createDEM(21, 21, (c) => 100 + 5 * c));
    for (let r = 1; r < 20; r++) {
      for (let c = 1; c < 20; c++) {
        expect(Math.abs(curv[r * 21 + c])).toBeLessThan(1e-6);
      }
    }
  });

  it('山脊：垂直脊线方向凸（剖面曲率 > 0）', () => {
    const curv = computeCurvature(ridgeDEM(100));
    for (let r = 1; r < 20; r++) {
      for (let c = 1; c < 20; c++) {
        if (c === 10) continue; // 脊顶 p=0
        expect(curv[r * 21 + c]).toBeGreaterThan(0.2);
      }
    }
  });

  it('平坦面全 0、无 NaN/Infinity', () => {
    const curv = computeCurvature(createDEM(21, 21, 100));
    expect(curv.length).toBe(21 * 21);
    for (let i = 0; i < curv.length; i++) {
      expect(Number.isFinite(curv[i])).toBe(true);
      expect(curv[i]).toBe(0);
    }
  });

  it('边界一圈置 0（与 computeSlope 同模式）', () => {
    const curv = computeCurvature(humpDEM(100));
    for (let c = 0; c < 21; c++) {
      expect(curv[0 * 21 + c]).toBe(0);
      expect(curv[20 * 21 + c]).toBe(0);
    }
    for (let r = 0; r < 21; r++) {
      expect(curv[r * 21 + 0]).toBe(0);
      expect(curv[r * 21 + 20]).toBe(0);
    }
  });
});

describe('M1-T1.1: computePlanCurvature 平面曲率', () => {
  it('对称丘：plan = profile（各向同性凸）', () => {
    const plan = computePlanCurvature(humpDEM(100));
    const prof = computeCurvature(humpDEM(100));
    for (let r = 1; r < 20; r++) {
      for (let c = 1; c < 20; c++) {
        if (c === 10 && r === 10) continue;
        expect(Math.abs(plan[r * 21 + c] - prof[r * 21 + c])).toBeLessThan(1e-6);
        expect(plan[r * 21 + c]).toBeGreaterThan(0.2);
      }
    }
  });

  it('山脊：沿脊线方向 plan ≈ 0（直线脊，水流沿脊线两侧发散）', () => {
    const plan = computePlanCurvature(ridgeDEM(100));
    for (let r = 1; r < 20; r++) {
      for (let c = 1; c < 20; c++) {
        if (c === 10) continue;
        expect(Math.abs(plan[r * 21 + c])).toBeLessThan(1e-6);
      }
    }
  });

  it('凹盆：plan < 0（各向同性汇聚）', () => {
    const plan = computePlanCurvature(bowlDEM(100));
    for (let r = 1; r < 20; r++) {
      for (let c = 1; c < 20; c++) {
        if (c === 10 && r === 10) continue;
        expect(plan[r * 21 + c]).toBeLessThan(-0.2);
      }
    }
  });
});

describe('M1-T1.1: classifySlopeForm 坡形分类', () => {
  it('强凸（k\'=100，prof≈0.222）→ convex', () => {
    const curv = computeCurvature(humpDEM(100));
    expect(classifySlopeForm(curv[11 * 21 + 11])).toBe('convex');
    expect(classifySlopeForm(curv[11 * 21 + 10])).toBe('convex');
  });

  it('强凹 → concave', () => {
    const curv = computeCurvature(bowlDEM(100));
    expect(classifySlopeForm(curv[11 * 21 + 11])).toBe('concave');
  });

  it('直坡 / 平坦 → straight', () => {
    const curv = computeCurvature(createDEM(21, 21, (c) => 100 + 5 * c));
    expect(classifySlopeForm(curv[10 * 21 + 10])).toBe('straight');
    const flat = computeCurvature(createDEM(21, 21, 100));
    expect(classifySlopeForm(flat[10 * 21 + 10])).toBe('straight');
    expect(classifySlopeForm(0)).toBe('straight');
  });

  it('弱曲率（低于默认阈值 0.01）→ straight', () => {
    // k'=2 → prof = 4/900 ≈ 0.00444 < 0.01
    const curv = computeCurvature(humpDEM(2));
    for (let r = 1; r < 20; r++) {
      for (let c = 1; c < 20; c++) {
        if (c === 10 && r === 10) continue;
        expect(classifySlopeForm(curv[r * 21 + c])).toBe('straight');
      }
    }
  });

  it('NaN 输入安全 → straight（不抛异常）', () => {
    expect(classifySlopeForm(NaN)).toBe('straight');
    expect(classifySlopeForm(Infinity)).toBe('straight');
  });

  it('顶点零曲率 → straight（凸丘中心）', () => {
    const curv = computeCurvature(humpDEM(100));
    expect(classifySlopeForm(curv[10 * 21 + 10])).toBe('straight');
  });
});
