import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import { generateXueCandidates } from '../../src/engine/fengshui/yin/point_selection';
import { traceAncestors } from '../../src/engine/fengshui/yin/dragon_vein_trace';
import type { DragonVein } from '../../src/engine/fengshui/types';

// ═══════════════════════════════════════════
// 辅助：创建合成 DEM 网格（与 fengshui_yin_dragon.test.ts 同构）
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

// ═══════════════════════════════════════════
// W4.1: 陡峭真实 DEM 下 0 穴位修复（自适应阈值 + 最终兜底）
// ═══════════════════════════════════════════

describe('W4.1: generateXueCandidates 陡峭 DEM 兜底', () => {
  it('全域陡坡（≈33.7°）+ 无龙脉时仍应返回 >0 个候选（最终兜底生效）', () => {
    // 90m 分辨率、每格高差 60m 的均匀陡坡（秦岭级），旧逻辑下候选恒为 0
    const dem = createDEM(60, 60, (c) => 3000 - c * 60, 90);
    const candidates = generateXueCandidates(dem, [] as DragonVein[]);

    expect(candidates.length).toBeGreaterThan(0);
    // 兜底候选上限 15，且坐标应落在 DEM bbox 内
    expect(candidates.length).toBeLessThanOrEqual(15);
    const [minLng, minLat, maxLng, maxLat] = dem.bbox;
    for (const [lat, lng] of candidates) {
      expect(lat).toBeGreaterThanOrEqual(minLat);
      expect(lat).toBeLessThanOrEqual(maxLat);
      expect(lng).toBeGreaterThanOrEqual(minLng);
      expect(lng).toBeLessThanOrEqual(maxLng);
    }
  });

  it('平缓 DEM 正常路径不受影响（回退采样仍产出候选，非兜底路径）', () => {
    // 缓坡 ≈1.9°（每格 1m / 30m），回退采样应直接通过地形检查
    const dem = createDEM(60, 60, (c) => 100 + c * 1, 30);
    const candidates = generateXueCandidates(dem, [] as DragonVein[]);
    expect(candidates.length).toBeGreaterThan(15); // 多于兜底上限 → 走的是正常回退采样
  });
});

// ═══════════════════════════════════════════
// W4.2: 平缓龙脉祖山链降级推断（inferred 标记）
// ═══════════════════════════════════════════

describe('W4.2: traceAncestors 平缓龙脉降级链', () => {
  it('平缓地形无起伏点时应返回分段最高点降级链（非空且 inferred=true）', () => {
    // 高程极差约 7.5m → DROP_THRESHOLD = max(8, 7.5*0.15) = 8，无任何起伏点入选
    const dem = createDEM(40, 40, (c) => 100 + c * 0.25, 30);
    // 龙脉：沿行 20 从高列（祖山端）走向低列（穴端），10 点、步距 3 格 = 90m，总距约 810m
    const dragonPath: [number, number][] = [];
    for (let c = 34; c >= 7; c -= 3) {
      dragonPath.push(gridToCoord(dem, c, 20));
    }
    const xuePoint = dragonPath[dragonPath.length - 1];
    const ancestors = traceAncestors(dem, dragonPath, xuePoint);

    expect(ancestors.length).toBeGreaterThan(0);
    for (const a of ancestors) {
      expect(a.inferred).toBe(true);
    }
    // 三段降级应覆盖到祖山层级
    expect(ancestors.map(a => a.type)).toContain('祖山');
  });

  it('龙脉极短（<3 点）仍返回空数组（不产生伪造链）', () => {
    const dem = createDEM(20, 20, 100, 30);
    const shortPath: [number, number][] = [gridToCoord(dem, 5, 10), gridToCoord(dem, 8, 10)];
    expect(traceAncestors(dem, shortPath, shortPath[1])).toEqual([]);
  });

  it('起伏明显的山地仍走正常起伏点检测（不误用降级链）', () => {
    // 构造带明显起伏（波峰间落差 ≥60m）的山地龙脉
    const dem = createDEM(80, 40, (c) => 500 + Math.sin(c * 0.35) * 120 + c * 2, 30);
    const dragonPath: [number, number][] = [];
    for (let c = 76; c >= 4; c -= 1) {
      dragonPath.push(gridToCoord(dem, c, 20));
    }
    const xuePoint = dragonPath[dragonPath.length - 1];
    const ancestors = traceAncestors(dem, dragonPath, xuePoint);
    // 起伏地形应产出正常链（非 inferred）
    if (ancestors.length > 0) {
      expect(ancestors.some(a => a.inferred !== true)).toBe(true);
    }
  });
});
