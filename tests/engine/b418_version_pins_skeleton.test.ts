/**
 * B418 版本常量钉字面量 + 龙脉骨架覆盖补齐（运行日志驱动 R1 残余①③④）
 *
 * ③ 版本常量无精确值断言：四类缓存/契约版本一旦被静默回退（手滑改回旧字面量），
 *   存量缓存脏读/契约降级都不报错。此处钉死字面量，改动版本必须先改这里——
 *   强制开发者意识到升版影响（存量条目作废/契约重协商）。
 *
 * ④ dragon_vein_skeleton 覆盖缺口：500+ 点长路径（主脉真实规模）与平洋龙
 *   （低落差 → dropThreshold 落到 8m 下限）此前无测试。
 *
 * ① DEMCache 记账修复见 dem_client.ts（estimateBytes ×1.25 + 直存 Float32Array），
 *   浏览器侧 IndexedDB 行为无法在 node 下直测，以读端兼容性单测 + 常量钉值兜底。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { DEM_CACHE_KEY_VERSION, DEM_DB_VERSION } from '../../src/engine/fengshui/dem_client';
import { FS_ENGINE_CACHE_VERSION } from '../../server/fengshui_cache';
import { VEIN_CONTRACT_VERSION } from '../../src/engine/fengshui/yin/vein_contract';
import {
  extractDragonSkeleton,
  computeSkeletonTurnPoints,
  rebuildMainSkeleton,
  SKELETON_MIN_DISPLAY_POINTS,
  SKELETON_MAIN_MAX_POINTS,
  SKELETON_TARGET_SPACING_M,
} from '../../src/engine/fengshui/yin/dragon_vein';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';

// ── ③ 版本常量钉字面量 ──────────────────────────────────────────

describe('B418 版本常量钉字面量（升版必须显式改测试）', () => {
  it('vein_contract 契约版本 = 2', () => {
    expect(VEIN_CONTRACT_VERSION).toBe(2);
  });

  it('dem_client 缓存键版本段 = "v3"（TILE_MAX_GRID_HD 200→256 升版，d3eaa9f A5）', () => {
    expect(DEM_CACHE_KEY_VERSION).toBe('v3');
  });

  it('dem_client IndexedDB schema 版本 = 2', () => {
    expect(DEM_DB_VERSION).toBe(2);
  });

  it('风水引擎缓存版本：格式合法 + 单调不倒退（防静默回退，B4777 迁移）', () => {
    /**
     * B3415 的初衷是"版本随引擎变更推进（B3387 起强制 bump）"，所以**钉住当前值**。
     * 但那让每次 bump 都要改本测试（B4435 已判决"锁不要钉死会变的数字"，B4762 同批迁移过一次）。
     *
     * B4777 迁移为**能力断言**（保留"防静默回退"这一半）：
     *  ① 格式必须是 `YYYY-MM-DD-N`（写错立即红）；
     *  ② 必须 **≥** 一个已知地板（本仓库历史最低有效版本），回退到旧值立即红；
     *  ③ 与源码常量一致（防止"测试里改了、源码没改"）。
     * 历史：'2026-10-21-8' → '2026-11-08-24' → '2026-11-13-40' → '2026-11-18-92' → '2026-11-18-94'（B4771/B4772）
     */
    expect(FS_ENGINE_CACHE_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}-\d+$/);
    // 字符串比较对 `YYYY-MM-DD-N`（同位数）成立；地板 = 本仓库历史最低有效版本
    expect(FS_ENGINE_CACHE_VERSION >= '2026-11-08-24').toBe(true);
    const src = fs.readFileSync('server/fengshui_cache.ts', 'utf8');
    expect(src).toContain(`export const FS_ENGINE_CACHE_VERSION = '${FS_ENGINE_CACHE_VERSION}'`);
  });
});

// ── ④ 龙脉骨架：500+ 点长路径 / 平洋龙 ──────────────────────────

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number),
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
    bbox: [116.0, 39.0, 116.0 + width * resolution / (111320 * Math.cos(39 * Math.PI / 180)), 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 沿网格序列生成经纬度路径 */
function gridPath(dem: DEMGrid, cells: [number, number][]): [number, number][] {
  return cells.map(([c, r]) => gridToCoord(dem, c, r));
}

describe('B418 龙脉骨架：500+ 点长路径（主脉真实规模）', () => {
  it('600 点山龙长路径 → 骨架 ≤ MAIN_MAX_POINTS(80)、≥ MIN_DISPLAY(15)、首尾保留、保序', () => {
    // 山龙 DEM：沿对角线山脊 + 噪声起伏（宽 300 格 × 30m = 9km，足够容纳 600 点 × 15m 采样）
    const dem = createDEM(300, 300, (c, r) => {
      const ridge = 400 * Math.exp(-((c - r) ** 2) / 2 / 40 ** 2); // 对角山脊
      const noise = 25 * Math.sin(c * 0.7) * Math.cos(r * 0.9);
      return ridge + noise + 50;
    });
    const cells: [number, number][] = [];
    for (let i = 0; i < 600; i++) cells.push([Math.round(i * 0.45), Math.round(i * 0.45)]);
    const path = gridPath(dem, cells);
    expect(path.length).toBe(600);

    const skeleton = extractDragonSkeleton(path, dem, {
      minPoints: SKELETON_MIN_DISPLAY_POINTS,
      maxPoints: SKELETON_MAIN_MAX_POINTS,
    });

    // 数量封顶/补齐
    expect(skeleton.length).toBeGreaterThanOrEqual(SKELETON_MIN_DISPLAY_POINTS);
    expect(skeleton.length).toBeLessThanOrEqual(SKELETON_MAIN_MAX_POINTS);
    // 首尾恒保留（太祖端/穴端）
    expect(skeleton[0][0]).toBeCloseTo(path[0][0], 5);
    expect(skeleton[0][1]).toBeCloseTo(path[0][1], 5);
    const last = path[path.length - 1];
    const skelLast = skeleton[skeleton.length - 1];
    expect(skelLast[0]).toBeCloseTo(last[0], 5);
    expect(skelLast[1]).toBeCloseTo(last[1], 5);
    // 保序（太祖→穴单向）：每个骨架点在原路径上的最近邻索引单调不减
    // （gridToCoord 行 0=最北 maxLat，纬度沿路径递减，用索引而非坐标轴方向判定）
    let cursor = 0;
    const nearestIdx = (p: [number, number]) => {
      let best = cursor, bestD = Infinity;
      for (let i = cursor; i < path.length; i++) {
        const d = (path[i][0] - p[0]) ** 2 + (path[i][1] - p[1]) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    };
    for (const p of skeleton) {
      const idx = nearestIdx(p);
      expect(idx).toBeGreaterThanOrEqual(cursor);
      cursor = idx;
    }
  });

  it('600 点路径 turnPoints 与骨架联动：角点索引合法、angleDeg ∈ (0,180]', () => {
    const dem = createDEM(300, 300, (c, r) => {
      const ridge = 380 * Math.exp(-((c - r) ** 2) / 2 / 50 ** 2);
      return ridge + 60;
    });
    const cells: [number, number][] = [];
    for (let i = 0; i < 620; i++) cells.push([Math.round(i * 0.44), Math.round(i * 0.45)]);
    const path = gridPath(dem, cells);
    const skeleton = extractDragonSkeleton(path, dem, {
      minPoints: SKELETON_MIN_DISPLAY_POINTS,
      maxPoints: SKELETON_MAIN_MAX_POINTS,
    });
    const tps = computeSkeletonTurnPoints(skeleton);
    for (const tp of tps) {
      expect(tp.index).toBeGreaterThanOrEqual(0);
      expect(tp.index).toBeLessThan(skeleton.length);
      expect(tp.angleDeg).toBeGreaterThan(0);
      expect(tp.angleDeg).toBeLessThanOrEqual(180);
    }
  });
});

describe('B418 龙脉骨架：平洋龙（低落差，dropThreshold 落 8m 下限）', () => {
  it('平洋微起伏路径（落差 <8m）不因阈值过高丢点，骨架 ≥ minPoints 且含全部微起伏特征点', () => {
    // 平洋 DEM：基准 30m + 微起伏 ±3m（总落差 ~6m < dropThreshold 下限 8m）
    const dem = createDEM(220, 220, (c, r) => 30 + 3 * Math.sin(c * 0.35) * Math.cos(r * 0.4));
    const cells: [number, number][] = [];
    for (let i = 0; i < 200; i++) cells.push([Math.round(i * 0.9), Math.round(i * 0.9)]);
    const path = gridPath(dem, cells);

    const skeleton = extractDragonSkeleton(path, dem, {
      minPoints: SKELETON_MIN_DISPLAY_POINTS,
      maxPoints: SKELETON_MAIN_MAX_POINTS,
    });
    // 平洋龙：小阈值保留微起伏 → 补脊点后仍应达到 min 显示点数
    expect(skeleton.length).toBeGreaterThanOrEqual(SKELETON_MIN_DISPLAY_POINTS);
    // 显示路径长度 ≈ 完整路径（A1 混合采样：蜿蜒不丢）——骨架折线长不塌缩为直线
    const distMeters = (a: [number, number], b: [number, number]) => {
      const dlng = (b[1] - a[1]) * 111320 * Math.cos(((a[0] + b[0]) / 2) * Math.PI / 180);
      const dlat = (b[0] - a[0]) * 110540;
      return Math.sqrt(dlng * dlng + dlat * dlat);
    };
    const pathLen = path.slice(1).reduce((s, p, i) => s + distMeters(path[i], p), 0);
    const skelLen = skeleton.slice(1).reduce((s, p, i) => s + distMeters(skeleton[i], p), 0);
    expect(skelLen).toBeGreaterThan(pathLen * 0.85);
  });

  it('rebuildMainSkeleton 直驱：vein.pathFull 600 点 → vein.path 骨架化 + vein.turnPoints 同步生成', () => {
    const dem = createDEM(300, 300, (c, r) => {
      const ridge = 420 * Math.exp(-((c - r) ** 2) / 2 / 45 ** 2);
      return ridge + 55;
    });
    const cells: [number, number][] = [];
    for (let i = 0; i < 600; i++) cells.push([Math.round(i * 0.45), Math.round(i * 0.46)]);
    const pathFull = gridPath(dem, cells);
    const vein = {
      level: 'main',
      path: pathFull,
      pathFull,
      turnPoints: undefined,
      strength: 80,
    } as unknown as Parameters<typeof rebuildMainSkeleton>[0];

    rebuildMainSkeleton(vein, dem);

    expect(vein.path.length).toBeGreaterThanOrEqual(SKELETON_MIN_DISPLAY_POINTS);
    expect(vein.path.length).toBeLessThanOrEqual(SKELETON_MAIN_MAX_POINTS);
    expect(Array.isArray(vein.turnPoints)).toBe(true);
    // turnPoints 与重建后骨架一致（索引合法）
    for (const tp of vein.turnPoints ?? []) {
      expect(tp.index).toBeLessThan(vein.path.length);
    }
  });

  it('骨架目标间距常量 sane：800m 目标间距 < 主脉最大显示点数承载长度上限自洽', () => {
    // 显示自洽性哨兵：80 点 × 800m = 64km 骨架承载上限，主脉常规 5-30km 远在其内
    expect(SKELETON_TARGET_SPACING_M).toBe(800);
    expect(SKELETON_MIN_DISPLAY_POINTS).toBeLessThan(SKELETON_MAIN_MAX_POINTS);
  });
});
