/**
 * M6-T6.2 回归测试：
 * 根因 R2：qualifiesMain 门槛苛刻（>70 分 + >500m + 蜿蜒≥1.05）导致无主脉时 UI 缺失；
 * 根因 R1：回退/兜底采样脱离龙脉，候选穴不沿龙脉（验收：龙穴-龙脉距离 <2 格）。
 * 断言：无达标主脉时 >800m 最强 branch 兜底升 main；候选点全部距最近龙脉 <2 格；
 * 回退采样剔除无龙脉点（collectNoVeinProximityPoints 非空）。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { coordToGrid } from '../../src/engine/fengshui/yin/terrain';
import { classifyDragonLevel } from '../../src/engine/fengshui/yin/dragon_vein';
import {
  generateXueCandidates,
  collectNoVeinProximityPoints,
} from '../../src/engine/fengshui/yin/point_selection';
import type { DragonVein } from '../../src/engine/fengshui/types';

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

/** 蜿蜒长脉（>800m：步长 0.0005°≈55m × 20 点 ≈1.1km） */
function longCurvedPath(n: number = 20): [number, number][] {
  const path: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    path.push([39.0 + i * 0.0005, 116.0 + Math.sin(i * 0.6) * 0.0012]);
  }
  return path;
}

/** 短蜿蜒脉（<800m 且 <500m：默认 7 点 6 段 ≈427m
 *  注：计划原夹具 n=10 因经度 sin 摆动段长 60-80m，实际 ≈614.5m 越过
 *  qualifiesMain 的 500m 门槛，使测试 1 的"无一条达标"前提失效（mainIdx≥0 跳过兜底） */
function shortCurvedPath(n: number = 7): [number, number][] {
  return longCurvedPath(n);
}

/** 候选点距最近龙脉的最小格距 */
function minDistCells(
  dem: DEMGrid,
  point: [number, number],
  dragonVeins: DragonVein[],
): number {
  const [pc, pr] = coordToGrid(dem, point[0], point[1]);
  let minD2 = Infinity;
  for (const vein of dragonVeins) {
    for (const [lat, lng] of vein.path) {
      const [c, r] = coordToGrid(dem, lat, lng);
      const dc = pc - c, dr = pr - r;
      const d2 = dc * dc + dr * dr;
      if (d2 < minD2) minD2 = d2;
      if (minD2 === 0) return 0;
    }
  }
  return Math.sqrt(minD2);
}

describe('M6-T6.2: 主脉兜底（无达标者时 >800m 最强 branch 升 main）', () => {
  it('全 branch 且无一条 qualifiesMain 时，>800m 者按强度降序第一个升 main', () => {
    const strong: DragonVein = {
      path: longCurvedPath(), level: 'branch', strength: 75, sinuosity: 1.02, // 蜿蜒不足不达标
    };
    const longButWeak: DragonVein = {
      path: longCurvedPath(25), level: 'branch', strength: 50, sinuosity: 1.3, // 长度够但强度不达标
    };
    const short: DragonVein = {
      path: shortCurvedPath(), level: 'branch', strength: 90, sinuosity: 1.3, // 强度够但 <500m 不达标
    };
    const all = [strong, longButWeak, short];
    expect(classifyDragonLevel(strong, all, 'mountain')).toBe('main');
    expect(classifyDragonLevel(longButWeak, all, 'mountain')).toBe('branch');
    expect(classifyDragonLevel(short, all, 'mountain')).toBe('branch');
  });

  it('兜底取降序输入的第一个满足者（find 语义，契约：调用方已按 strength 降序）', () => {
    // 乱序输入仅用于验证实现为 find（取第一个满足谓词者）而非“扫描全数组选强度最大”：
    // 若误改为 max-strength 扫描，弱长脉在前时 strongLong 将升 main 而本断言失败。
    // 生产形态（extractDragonVeins 分类前已 sort 降序）见下方 ordered 断言。
    const weakLong: DragonVein = {
      path: longCurvedPath(25), level: 'branch', strength: 50, sinuosity: 1.3,
    };
    const strongLong: DragonVein = {
      path: longCurvedPath(25), level: 'branch', strength: 75, sinuosity: 1.02,
    };
    const unordered = [weakLong, strongLong]; // 弱前强后（非生产输入）
    expect(classifyDragonLevel(weakLong, unordered, 'mountain')).toBe('main');
    expect(classifyDragonLevel(strongLong, unordered, 'mountain')).toBe('branch');
    const ordered = [strongLong, weakLong]; // 生产形态：降序 → 最强升 main、次强保持 branch
    expect(classifyDragonLevel(strongLong, ordered, 'mountain')).toBe('main');
    expect(classifyDragonLevel(weakLong, ordered, 'mountain')).toBe('branch');
  });

  it('synthetic 长脉不参与兜底', () => {
    const synth: DragonVein = {
      path: longCurvedPath(25), level: 'branch', strength: 60, sinuosity: 1.2, synthetic: true,
    };
    const real: DragonVein = {
      path: longCurvedPath(22), level: 'branch', strength: 55, sinuosity: 1.2,
    };
    const all = [synth, real];
    expect(classifyDragonLevel(synth, all, 'mountain')).toBe('branch');
    expect(classifyDragonLevel(real, all, 'mountain')).toBe('main');
  });

  it('有达标主脉时兜底不生效（原语义保持）', () => {
    const qualifies: DragonVein = {
      path: longCurvedPath(25), level: 'branch', strength: 85, sinuosity: 1.2,
    };
    const fallback: DragonVein = {
      path: longCurvedPath(25), level: 'branch', strength: 80, sinuosity: 1.2,
    };
    const all = [qualifies, fallback];
    expect(classifyDragonLevel(qualifies, all, 'mountain')).toBe('main');
    expect(classifyDragonLevel(fallback, all, 'mountain')).toBe('branch');
  });
});

describe('M6-T6.2: 候选点-龙脉邻近硬约束（<2 格）', () => {
  it('沿龙脉采样：所有候选距最近龙脉 <2 格', () => {
    // 山脊 DEM：c=8 列脊线（高程 100），两侧每格降 8m → 坡度 atan(8/90)≈5.1°∈[3,15] 满足优选；
    // 脊线汇水低不触发水域排除。vein 偏移 +0.006° → 采样点 c≈6-9 贴脊线、远离边界（edgeMargin=4）。
    // 注：longCurvedPath(30) 主路径采样 startIdx=12/endIdx=27/步长 3 → 6 点 ≥5 不触发回退
    // （longCurvedPath(20) 仅 4 点会触发回退 → 回退点远离龙脉被邻近过滤 → 空候选断言失败）
    const dem = createDEM(40, 40, (c, r) => 100 - Math.abs(c - 8) * 8, 90);
    const vein: DragonVein = {
      path: longCurvedPath(30).map(([la, ln]) => [la, ln + 0.006] as [number, number]),
      level: 'main', strength: 80,
    };
    const candidates = generateXueCandidates(dem, [vein]);
    expect(candidates.length).toBeGreaterThan(0);
    for (const cand of candidates) {
      expect(minDistCells(dem, cand, [vein])).toBeLessThan(2);
    }
  });

  it('回退采样剔除无龙脉点：collectNoVeinProximityPoints 收集到 ≥2 格点', () => {
    // 短龙脉贴左上角 + 平缓 DEM → 主路径候选不足触发回退，回退点远离龙脉
    const dem = createDEM(40, 40, (c, r) => 100 + Math.sin(c * 0.3) * 3 + Math.cos(r * 0.25) * 3, 90);
    const corner: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      corner.push([39.001 + i * 0.0003, 116.001 + i * 0.0003]); // 贴左上角短脉
    }
    const vein: DragonVein = { path: corner, level: 'branch', strength: 40 };
    // 独立收集：均匀网格点大多远离龙脉 → 收集接口应返回非空（证明剔除机制存在）
    const gridPts: [number, number][] = [];
    for (let c = 4; c < 36; c += 5) {
      for (let r = 4; r < 36; r += 5) gridPts.push([39.0 + (r / 39) * 0.032, 116.0 + (c / 39) * 0.032]);
    }
    const removed = collectNoVeinProximityPoints(dem, gridPts, [vein]);
    expect(removed.length).toBeGreaterThan(0);
    // B3415（B3388 语义变更）：全部候选都远离龙脉时**不再清空**（否则平原兜底短脉 → 0 穴 → 报告组装崩溃）。
    // 锁意改为：正常过滤时结果必须全部 <2 格；若触发「全灭兜底」，则候选保留（非空）但全部 ≥2 格。
    const candidates = generateXueCandidates(dem, [vein]);
    const kept = candidates.filter((cand) => minDistCells(dem, cand, [vein]) < 2);
    if (kept.length === candidates.length) {
      expect(candidates.length).toBeGreaterThan(0);
    } else {
      expect(kept.length).toBe(0);
      expect(candidates.length).toBeGreaterThan(0);
    }
  });

  it('dragonVeins 为空时约束不生效（无龙脉场景放行）', () => {
    const dem = createDEM(40, 40, (c, r) => 100 + Math.sin(c * 0.4) * 4 + Math.cos(r * 0.35) * 4, 90);
    const candidates = generateXueCandidates(dem, []);
    expect(candidates.length).toBeGreaterThan(0);
  });
});
