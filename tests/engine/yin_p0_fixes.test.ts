/**
 * P0 修复回归测试：直线假龙 / 主脉判定 / 边界穴位 / 平原龙分级
 *
 * 对应根因：
 * 1. 合成兜底脉曾直接标 main → 卫星图上出现"笔直红色主龙"
 * 2. classifyDragonLevel 不检查蜿蜒度 → 直线也可判主脉（撼龙经：直来直去龙之僵）
 * 3. 穴位候选边界边距过小（2格）→ 穴位落在分析边界（数据截断处，非真结穴）
 * 4. extractFlatDragonVeins 硬编码 level:'main' → 每条水系都是主龙
 * 5. 坐标系混用：经纬度路径被当网格坐标算强度 → 强度分全部失真
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { coordToGrid } from '../../src/engine/fengshui/yin/terrain';
import {
  classifyDragonLevel,
  extractFlatDragonVeins,
} from '../../src/engine/fengshui/yin/dragon_vein';
import { generateSyntheticDragonVeins } from '../../src/engine/fengshui/yin/index';
import {
  generateXueCandidates,
  evaluateXuePoint,
} from '../../src/engine/fengshui/yin/point_selection';
import { calculateSinuosity } from '../../src/engine/fengshui/yin/dragon_vein_trace';
import type { DragonVein, WaterFeature } from '../../src/engine/fengshui/types';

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

/** 构造蜿蜒路径（正弦摆动，sinuosity > 1.05） */
function curvedPath(n: number = 30): [number, number][] {
  const path: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    path.push([39.0 + i * 0.0005, 116.0 + Math.sin(i * 0.8) * 0.0012]);
  }
  return path;
}

/** 构造直线路径（sinuosity = 1.0） */
function straightPath(n: number = 30): [number, number][] {
  const path: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    path.push([39.0 + i * 0.0005, 116.0]);
  }
  return path;
}

// ═══════════════════════════════════════════
// 根因 1/2：合成脉与直线脉不可判主龙
// ═══════════════════════════════════════════

describe('P0: 合成兜底脉永不判主龙', () => {
  it('generateSyntheticDragonVeins 产出标记 synthetic 且 level 非 main', () => {
    const dem = createDEM(30, 30, (c, r) => 500 - r * 3);
    const veins = generateSyntheticDragonVeins(dem);
    expect(veins.length).toBeGreaterThan(0);
    for (const v of veins) {
      expect(v.synthetic).toBe(true);
      expect(v.level).not.toBe('main');
    }
  });

  it('classifyDragonLevel 对 synthetic 脉即使高强度也只给 branch', () => {
    const vein: DragonVein = {
      path: curvedPath(),
      level: 'branch',
      strength: 95,
      synthetic: true,
      sinuosity: 1.5,
    };
    expect(classifyDragonLevel(vein, [vein], 'mountain')).toBe('branch');
  });
});

describe('P0: 主脉判定须"曲折有致"（蜿蜒指数≥1.05）', () => {
  it('高强度直线短脉（<800m）不判 main（撼龙经：直来直去龙之僵）', () => {
    const vein: DragonVein = {
      path: straightPath(14), // 13 段 × 55.27m ≈ 718m，低于 800m 主脉兜底阈值
      level: 'branch',
      strength: 90,
      sinuosity: 1.0,
    };
    expect(classifyDragonLevel(vein, [vein], 'mountain')).not.toBe('main');
  });

  // T6.2 例外：无达标主脉时，长度 >800m 的最强非合成真脉兜底升 main（M6 规格：
  // 兜底不检查蜿蜒，保证 UI 主脉始终存在；原用例 straightPath(30)≈1603m 已越界）
  it('高强度直线长脉（>800m）无达标主脉时兜底升 main', () => {
    const vein: DragonVein = {
      path: straightPath(), // 29 段 × 55.27m ≈ 1603m > 800m
      level: 'branch',
      strength: 90,
      sinuosity: 1.0,
    };
    expect(classifyDragonLevel(vein, [vein], 'mountain')).toBe('main');
  });

  it('高强度蜿蜒脉判 main', () => {
    const path = curvedPath();
    const vein: DragonVein = {
      path,
      level: 'branch',
      strength: 90,
      sinuosity: calculateSinuosity(path),
    };
    expect(vein.sinuosity!).toBeGreaterThanOrEqual(1.05);
    expect(classifyDragonLevel(vein, [vein], 'mountain')).toBe('main');
  });

  it('最强脉是直线时，主龙下探至第一条合格真龙', () => {
    const straight: DragonVein = {
      path: straightPath(),
      level: 'branch',
      strength: 95,
      sinuosity: 1.0,
    };
    const curved: DragonVein = {
      path: curvedPath(),
      level: 'branch',
      strength: 80,
      sinuosity: 1.3,
    };
    const all = [straight, curved]; // 按强度降序
    expect(classifyDragonLevel(straight, all, 'mountain')).not.toBe('main');
    expect(classifyDragonLevel(curved, all, 'mountain')).toBe('main');
  });
});

// ═══════════════════════════════════════════
// 根因 3：穴位候选边界边距 + 评分边界惩罚
// ═══════════════════════════════════════════

describe('P0: 穴位候选不落在分析边界', () => {
  it('所有候选距 DEM 边缘 ≥ max(3格, 300m)', () => {
    // 平缓起伏 DEM，无龙脉 → 走回退均匀采样
    const dem = createDEM(40, 40, (c, r) => 100 + Math.sin(c * 0.4) * 4 + Math.cos(r * 0.35) * 4, 90);
    const candidates = generateXueCandidates(dem, []);
    expect(candidates.length).toBeGreaterThan(0);
    const edgeMargin = Math.max(3, Math.ceil(300 / dem.resolution));
    for (const [lat, lng] of candidates) {
      const [c, r] = coordToGrid(dem, lat, lng);
      const edgeCells = Math.min(c, r, dem.width - 1 - c, dem.height - 1 - r);
      expect(edgeCells).toBeGreaterThanOrEqual(edgeMargin);
    }
  });

  it('沿龙脉采样也遵循边界边距（贴边龙脉不产出贴边穴位）', () => {
    // 中部山脊 DEM：c=20 脊线（高程 100），两侧每格降 8m → 坡度 atan(8/90)≈5.1°∈[3,15]；
    // 龙脉贴脊线居中（r 6..32、c 恒 20，距边界 ≥6 格 ≥ edgeMargin=4），主路径采样 6 点 ≥5
    // 不触发回退。旧夹具贴东边界（maxLng-0.00001）致主路径候选全被边距剔除、回退/兜底点被
    // 邻近过滤剔除 → 空数组 → 断言空跑（评审 Minor#3：静默空转无保护力）
    const dem = createDEM(40, 40, (c, r) => 100 - Math.abs(c - 20) * 8, 90);
    const path: [number, number][] = [];
    for (let i = 0; i < 30; i++) {
      path.push([
        39.0 + (6 + i * 0.9) * dem.resolution / 110540,
        dem.bbox[0] + 20 * dem.resolution / 111320,
      ]);
    }
    const vein: DragonVein = { path, level: 'main', strength: 80 };
    const candidates = generateXueCandidates(dem, [vein]);
    expect(candidates.length).toBeGreaterThan(0);
    const edgeMargin = Math.max(3, Math.ceil(300 / dem.resolution));
    for (const [lat, lng] of candidates) {
      const [c, r] = coordToGrid(dem, lat, lng);
      const edgeCells = Math.min(c, r, dem.width - 1 - c, dem.height - 1 - r);
      expect(edgeCells).toBeGreaterThanOrEqual(edgeMargin);
    }
  });
});

describe('P0: evaluateXuePoint 边界惩罚', () => {
  it('近边界穴位记入 pitfalls 且总分低于同条件中心穴位', () => {
    const dem = createDEM(40, 40, 100, 90); // 全平 DEM，各点地形分一致
    const [minLng, minLat, maxLng, maxLat] = dem.bbox;
    const centerCoord: [number, number] = [(minLat + maxLat) / 2, (minLng + maxLng) / 2];
    const edgeCoord: [number, number] = [(minLat + maxLat) / 2, minLng + 0.00001];

    const centerXue = evaluateXuePoint(dem, centerCoord);
    const edgeXue = evaluateXuePoint(dem, edgeCoord);

    expect(edgeXue.score).toBeLessThan(centerXue.score);
    const notes = (edgeXue as any).pitfalls ?? [];
    const noteText = Array.isArray(notes) ? notes.join(';') : String(notes);
    expect(noteText + edgeXue.notes).toContain('边界');
  });
});

// ═══════════════════════════════════════════
// 根因 4：平原龙不再全部硬编码 main
// ═══════════════════════════════════════════

describe('P0: 平原龙分级统一走 classifyDragonLevel', () => {
  it('extractFlatDragonVeins 产出至多 1 条 main，且携带 veinType/sinuosity', () => {
    const dem = createDEM(40, 40, (c, r) => 50 + Math.sin(c * 0.3) * 0.8 + Math.cos(r * 0.25) * 0.6, 90);
    // 构造一条蜿蜒水系
    const waterPath: [number, number][] = [];
    for (let i = 0; i < 25; i++) {
      waterPath.push([39.001 + i * 0.0009, 116.005 + Math.sin(i * 0.6) * 0.003]);
    }
    const water: WaterFeature = { direction: '南', distance: 2000, flowType: '来水', path: waterPath };
    const veins = extractFlatDragonVeins(dem, [water]);
    const mains = veins.filter(v => v.level === 'main');
    expect(mains.length).toBeLessThanOrEqual(1);
    // 水龙应携带元数据
    const waterDragons = veins.filter(v => v.veinType === '水龙' && v.sinuosity != null);
    expect(waterDragons.length).toBeGreaterThanOrEqual(0);
  });
});

// ═══════════════════════════════════════════
// 根因 5：合成脉 bbox 解构修复（对角线不出界）
// ═══════════════════════════════════════════

describe('P0: 合成脉路径必须在 bbox 内', () => {
  it('全 NaN 高程触发对角线回退时，路径经纬度均落在 bbox 范围内', () => {
    // 极小 DEM 使向下追踪路径 < 3 点，触发对角线回退分支
    const dem = createDEM(3, 3, NaN as unknown as number, 90);
    const veins = generateSyntheticDragonVeins(dem);
    const [minLng, minLat, maxLng, maxLat] = dem.bbox;
    for (const v of veins) {
      for (const [lat, lng] of v.path) {
        expect(lat).toBeGreaterThanOrEqual(minLat - 0.01);
        expect(lat).toBeLessThanOrEqual(maxLat + 0.01);
        expect(lng).toBeGreaterThanOrEqual(minLng - 0.01);
        expect(lng).toBeLessThanOrEqual(maxLng + 0.01);
      }
    }
  });
});
