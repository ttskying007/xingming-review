import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import {
  isRidgePoint,
  detectTerrainRange,
  classifyDragonLevelAdvanced,
  traceRidgeLine,
} from '../../src/engine/fengshui/yin/dragon_vein_trace';
import {
  classifyDragonLevel,
  calculateDragonStrength,
  detectTerrainType,
} from '../../src/engine/fengshui/yin/dragon_vein';
import { analyzeFourSymbols } from '../../src/engine/fengshui/yin/four_symbols';
import { computeOpenness } from '../../src/engine/fengshui/yin/terrain';
import type { DragonVein } from '../../src/engine/fengshui/types';

// ═══════════════════════════════════════════
// 辅助：创建合成 DEM 网格
// ═══════════════════════════════════════════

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
    width,
    height,
    data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

function setElev(dem: DEMGrid, col: number, row: number, elev: number): void {
  dem.data[row * dem.width + col] = elev;
}

// ═══════════════════════════════════════════
// Fix 1: isRidgePoint() 容差自适应
// ═══════════════════════════════════════════

describe('Fix 1: isRidgePoint 容差自适应', () => {
  it('平原地形：两侧仅低 0.2m 时应判为非山脊（容差=0.5m）', () => {
    const dem = createDEM(15, 15, 50.0);
    const cc = 7, cr = 7;
    setElev(dem, cc, cr, 50.0);
    // 行进方向=北(0°)，垂直=东西。所有 dist 1-3 均设低 0.2m
    for (let d = 1; d <= 3; d++) {
      setElev(dem, cc - d, cr, 49.8);
      setElev(dem, cc + d, cr, 49.8);
    }
    // flat: noiseTolerance = 0.5
    // 0.2m < 0.5m → 非山脊
    expect(isRidgePoint(dem, cc, cr, 0, 'flat')).toBe(false);
  });

  it('平原地形：两侧低 1m 时应判为山脊（超过 0.5m 容差）', () => {
    const dem = createDEM(15, 15, 50.0);
    const cc = 7, cr = 7;
    setElev(dem, cc, cr, 50.0);
    for (let d = 1; d <= 3; d++) {
      setElev(dem, cc - d, cr, 49.0);
      setElev(dem, cc + d, cr, 49.0);
    }
    // 1m > 0.5m → 是山脊
    expect(isRidgePoint(dem, cc, cr, 0, 'flat')).toBe(true);
  });

  it('山地地形：两侧低 1.5m 时应判为非山脊（容差=2m）', () => {
    const dem = createDEM(15, 15, 500.0);
    const cc = 7, cr = 7;
    setElev(dem, cc, cr, 500.0);
    // 所有 dist 1-3 均设低 1.5m
    for (let d = 1; d <= 3; d++) {
      setElev(dem, cc - d, cr, 498.5);
      setElev(dem, cc + d, cr, 498.5);
    }
    // mountain: noiseTolerance = 2.0
    // 1.5m < 2.0m → 498.5 > 498 → 非山脊
    expect(isRidgePoint(dem, cc, cr, 0, 'mountain')).toBe(false);
  });

  it('山地地形：两侧低 3m 时应判为山脊（超过 2m 容差）', () => {
    const dem = createDEM(15, 15, 500.0);
    const cc = 7, cr = 7;
    setElev(dem, cc, cr, 500.0);
    for (let d = 1; d <= 3; d++) {
      setElev(dem, cc - d, cr, 497.0);
      setElev(dem, cc + d, cr, 497.0);
    }
    // 3m > 2.0m → 是山脊
    expect(isRidgePoint(dem, cc, cr, 0, 'mountain')).toBe(true);
  });

  it('不传 terrainType 时默认使用山地容差（向后兼容）', () => {
    const dem = createDEM(15, 15, 500.0);
    const cc = 7, cr = 7;
    setElev(dem, cc, cr, 500.0);
    for (let d = 1; d <= 3; d++) {
      setElev(dem, cc - d, cr, 498.5);
      setElev(dem, cc + d, cr, 498.5);
    }
    // 不传 terrainType → noiseTolerance=2.0 → 1.5<2 → false
    expect(isRidgePoint(dem, cc, cr, 0)).toBe(false);
  });
});

// ═══════════════════════════════════════════
// Fix 2: 龙脉强度平原自适应 + 分级
// ═══════════════════════════════════════════

describe('Fix 2: 龙脉强度平原自适应', () => {
  it('detectTerrainType 对平原 DEM 应返回 flat', () => {
    const dem = createDEM(20, 20, 50);
    expect(detectTerrainType(dem)).toBe('flat');
  });

  it('detectTerrainType 对山地 DEM 应返回 mountain', () => {
    const dem = createDEM(20, 20, (c, r) => (c + r) * 15);
    expect(detectTerrainType(dem)).toBe('mountain');
  });

  it('calculateDragonStrength 平原 DEM 应含平原加分（>30）', () => {
    const dem = createDEM(30, 30, (c, r) => 50 + Math.sin(c * 0.5) * 0.5 + Math.cos(r * 0.3) * 0.3);
    const path: [number, number][] = [];
    for (let i = 5; i < 20; i++) {
      path.push([i, 15]);
    }
    const strength = calculateDragonStrength(path, dem);
    // 平原加分 30 + 其他基础分 → 应 > 30
    expect(strength).toBeGreaterThan(30);
  });

  it('classifyDragonLevel 平原分支：strength>40 + continuity>0.3 → main', () => {
    const vein: DragonVein = {
      path: [[0, 0], [1, 1]],
      level: 'sand',
      strength: 45,
      ridgeContinuity: 0.4,
    };
    expect(classifyDragonLevel(vein, [vein], 'flat')).toBe('main');
  });

  it('classifyDragonLevel 平原分支：strength>25 → branch', () => {
    const vein: DragonVein = {
      path: [[0, 0], [1, 1]],
      level: 'sand',
      strength: 30,
      ridgeContinuity: 0.2,
    };
    expect(classifyDragonLevel(vein, [vein], 'flat')).toBe('branch');
  });

  it('classifyDragonLevel 平原分支：strength≤25 → sand', () => {
    const vein: DragonVein = {
      path: [[0, 0], [1, 1]],
      level: 'sand',
      strength: 20,
    };
    expect(classifyDragonLevel(vein, [vein], 'flat')).toBe('sand');
  });

  it('classifyDragonLevel 山地分支：strength>40 + length<200 → sand', () => {
    // 山地标准：strength>40 + length>200 → branch
    // 此处 length 很短（2个点，~157m），不满足 length>200
    // 但 rank=0 < 3，需检查 strength>70（45<70）→ 不满足 main
    // 然后检查 strength>40 && length>200 → length 不够 → sand
    // 实际 createVeinLength: 两坐标距离约 157m < 200m
    const vein: DragonVein = {
      path: [[39.0, 116.0], [39.001, 116.001]], // ~157m
      level: 'sand',
      strength: 45,
    };
    const result = classifyDragonLevel(vein, [vein], 'mountain');
    // rank=0, strength=45 (not>70 for main), length~157 (not>200 for branch) → sand
    expect(result).toBe('sand');
  });
});

// ═══════════════════════════════════════════
// Fix 3: 平原无进展终止阈值
// ═══════════════════════════════════════════

describe('Fix 3: 平原无进展终止阈值', () => {
  it('detectTerrainRange 对平原 DEM 应返回 flat', () => {
    const dem = createDEM(20, 20, (c, r) => 50 + ((c + r) % 3) * 0.5);
    expect(detectTerrainRange(dem)).toBe('flat');
  });

  it('detectTerrainRange 对山地 DEM 应返回 mountain', () => {
    const dem = createDEM(20, 20, (c, r) => (c + r) * 16);
    expect(detectTerrainRange(dem)).toBe('mountain');
  });

  it('traceRidgeLine 平原 terrainOverride 的 effectiveMaxFlatSteps 应 ≥ 50', () => {
    // 创建极缓坡平原 DEM
    const dem = createDEM(30, 30, (c, r) => 50 + c * 0.05);
    const slope = new Float32Array(30 * 30).fill(1); // 坡度=1° (<2°)
    const flowAcc = new Float32Array(30 * 30).fill(0);

    // terrainOverride='flat' → effectiveMaxFlatSteps = Math.max(10, 50) = 50
    const path = traceRidgeLine(dem, slope, flowAcc, [15, 15], 30, 10, 'flat');
    // 路径应能走超过 10 步（非平原则在 10 步后终止）
    expect(path.length).toBeGreaterThan(10);
  });

  it('traceRidgeLine 非平原时 maxFlatSteps 保持原值', () => {
    // 山地 DEM，坡度=1（低坡触发无进展检测）
    const dem = createDEM(30, 30, (c, r) => 500 + c * 0.5);
    const slope = new Float32Array(30 * 30).fill(1);
    const flowAcc = new Float32Array(30 * 30).fill(0);

    // terrainOverride='mountain' → effectiveMaxFlatSteps = maxFlatSteps = 5
    const path = traceRidgeLine(dem, slope, flowAcc, [15, 15], 30, 5, 'mountain');
    // 山地 effectiveMaxFlatSteps=5 → 路径应较短
    expect(path.length).toBeLessThanOrEqual(10);
  });
});

// ═══════════════════════════════════════════
// Fix 4: 平原下降容差
// ═══════════════════════════════════════════

describe('Fix 4: 平原下降容差配置', () => {
  it('平原下降容差：每步下降 0.3m < 0.5m maxPerStep → 不触发终止', () => {
    // 创建缓降 DEM：向南每行降 0.3m
    const dem = createDEM(30, 30, (c, r) => 50 - r * 0.3);
    const slope = new Float32Array(30 * 30);
    for (let i = 0; i < slope.length; i++) slope[i] = 5; // >2° 避免无进展检测
    const flowAcc = new Float32Array(30 * 30).fill(0);

    const path = traceRidgeLine(dem, slope, flowAcc, [15, 5], 30, 10, 'flat');
    // 每步下降 0.3m < 0.5m maxPerStep → descentCount 不增长
    expect(path.length).toBeGreaterThan(3);
  });

  it('山地下降容差：每步下降 3m < 5m maxPerStep → 不触发终止', () => {
    const dem = createDEM(30, 30, (c, r) => 500 - r * 3);
    const slope = new Float32Array(30 * 30);
    for (let i = 0; i < slope.length; i++) slope[i] = 15;
    const flowAcc = new Float32Array(30 * 30).fill(0);

    const path = traceRidgeLine(dem, slope, flowAcc, [15, 5], 30, 10, 'mountain');
    expect(path.length).toBeGreaterThan(3);
  });

  it('平原连续下降超过 0.5m/步 × 8步 → 路径应受限', () => {
    // 创建急降 DEM：向南每行降 2m（远超 0.5m maxPerStep）
    const dem = createDEM(30, 30, (c, r) => 50 - r * 2);
    const slope = new Float32Array(30 * 30);
    for (let i = 0; i < slope.length; i++) slope[i] = 10;
    const flowAcc = new Float32Array(30 * 30).fill(0);

    const pathFlat = traceRidgeLine(dem, slope, flowAcc, [15, 5], 30, 10, 'flat');
    const pathMountain = traceRidgeLine(dem, slope, flowAcc, [15, 5], 30, 10, 'mountain');
    // 平原容差更严（0.5m/步×8步=4m），山地更宽（5m/步×3步=15m）
    // 同一急降地形，平原路径应明显短于或等于山地路径
    expect(pathFlat.length).toBeLessThanOrEqual(pathMountain.length);
  });
});

// ═══════════════════════════════════════════
// Fix 5: 朱雀开阔度单位归一化
// ═══════════════════════════════════════════

describe('Fix 5: 朱雀开阔度单位归一化', () => {
  it('computeOpenness 返回值范围应为 0-100', () => {
    const dem = createDEM(30, 30, (c, r) => {
      const centerR = 15;
      return 100 - Math.max(0, (r - centerR)) * 3;
    });
    const openness = computeOpenness(dem, 15, 15, 180, 300);
    expect(openness).toBeGreaterThanOrEqual(0);
    expect(openness).toBeLessThanOrEqual(100);
  });

  it('computeOpenness 平坦地形应返回 0', () => {
    const dem = createDEM(30, 30, 100);
    expect(computeOpenness(dem, 15, 15, 180, 300)).toBe(0);
  });

  it('computeOpenness 大落差地形应返回高值', () => {
    const dem = createDEM(30, 30, (c, r) => 200 - Math.max(0, (r - 15)) * 20);
    const openness = computeOpenness(dem, 15, 15, 180, 300);
    expect(openness).toBeGreaterThan(50);
  });

  it('analyzeFourSymbols 朱雀评分应在 0-100 范围', () => {
    const dem = createDEM(40, 40, (c, r) => {
      const dc = c - 20, dr = r - 20;
      return 100 + Math.sin(dc * 0.3) * 30 + Math.cos(dr * 0.2) * 20;
    });
    const center: [number, number] = [
      dem.bbox[1] + (dem.bbox[3] - dem.bbox[1]) * 0.5,
      dem.bbox[0] + (dem.bbox[2] - dem.bbox[0]) * 0.5,
    ];
    const result = analyzeFourSymbols(dem, center, 180);
    expect(result.zhuque.score).toBeGreaterThanOrEqual(0);
    expect(result.zhuque.score).toBeLessThanOrEqual(100);
  });

  it('analyzeFourSymbols 前方有朝山时朱雀评分应较高', () => {
    // 中心 100m，前方 400m 处有高 120m 的"朝山"（relHeight>10）
    const dem = createDEM(60, 60, (c, r) => {
      // 基础平坦 100m
      let h = 100;
      // 在南方（r>30）制造一个高地（朝山），距中心约 15 像素 × 30m = 450m
      if (r >= 40 && r <= 50 && c >= 25 && c <= 35) {
        h = 120; // 比中心高 20m
      }
      return h;
    });
    const center: [number, number] = [
      dem.bbox[1] + (dem.bbox[3] - dem.bbox[1]) * 0.5,
      dem.bbox[0] + (dem.bbox[2] - dem.bbox[0]) * 0.5,
    ];
    const result = analyzeFourSymbols(dem, center, 180); // 朝南
    // 有朝山 + 距离 300-1500m → score=80
    expect(result.zhuque.score).toBeGreaterThanOrEqual(60);
  });
});

// ═══════════════════════════════════════════
// 综合：山地场景行为不变
// ═══════════════════════════════════════════

describe('约束：山地场景行为不变', () => {
  it('classifyDragonLevelAdvanced 山地标准不受平原分支影响', () => {
    const result = classifyDragonLevelAdvanced({
      length: 600,
      strength: 80,
      ridgeContinuity: 0.7,
      sinuosity: 1.5,
      undulation: 60,
    });
    expect(result).toBe('main');
  });

  it('classifyDragonLevelAdvanced 不达标应降级', () => {
    const result = classifyDragonLevelAdvanced({
      length: 100,
      strength: 30,
      ridgeContinuity: 0.2,
      sinuosity: 1.1,
      undulation: 20,
    });
    expect(result).toBe('sand');
  });

  it('isRidgePoint 山地容差(2m)不影响山地判断', () => {
    const dem = createDEM(15, 15, 800);
    setElev(dem, 7, 7, 800);
    for (let d = 1; d <= 3; d++) {
      setElev(dem, 7 - d, 7, 796);
      setElev(dem, 7 + d, 7, 796);
    }
    // 4m > 2m → 是山脊
    expect(isRidgePoint(dem, 7, 7, 0, 'mountain')).toBe(true);
  });
});
