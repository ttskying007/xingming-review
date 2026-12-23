/**
 * P2 主干合并（同脊碎片化修复）验收测试
 *
 * - A 主干合并：mergeSameRidgeVeins 两阶段（包含去重 + 端点衔接），
 *   端点衔接支持 end-start / end-end（过峡两侧对嘴断口）等 4 种组合，
 *   方向/高程双重门控防误接，空间哈希桶防 O(n²)。
 * - B 节点补充：DRAGON_CHAIN_MAX_DEPTH 3→5、DRAGON_CHAIN_MIN_ELEV_GAIN 20→15 参数化标定。
 * - C 合成 DEM 验证：双过峡长脊集成验证（合并前碎片 → 合并后无同脊平行短脉）。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { computeSlope, gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import {
  extractDragonVeins,
  mergeSameRidgeVeins,
  RIDGE_MERGE_DEFAULTS,
  DRAGON_CHAIN_MAX_DEPTH,
  DRAGON_CHAIN_MIN_ELEV_GAIN,
} from '../../src/engine/fengshui/yin/dragon_vein';
import { detectMultipleGorges } from '../../src/engine/fengshui/yin/dragon_vein';
import type { DragonVein } from '../../src/engine/fengshui/types';

// ═══════════════════════════════════
// fixtures
// ═══════════════════════════════════

function createDEM(
  width: number,
  height: number,
  fill: (col: number, row: number) => number,
  resolution: number = 90,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = fill(c, r);
    }
  }
  return {
    width,
    height,
    data,
    resolution,
    bbox: [116.0, 39.0,
      116.0 + width * resolution / (111320 * Math.cos(39 * Math.PI / 180)),
      39.0 + height * resolution / 110540],
  };
}

/** N-S 单脊（col=W/2），可选中央峡谷（切断脊线形成对嘴断口） */
function ridgeDEM(width = 60, height = 60, gorge?: { row: number; depth: number; sigma: number }, resolution = 90): DEMGrid {
  const mid = width / 2;
  return createDEM(width, height, (c, r) => {
    let e = 500 + 200 * Math.exp(-(((c - mid) / 6) ** 2)) - r * 0.5;
    if (gorge) {
      e -= gorge.depth
        * Math.exp(-(((c - mid) / gorge.sigma) ** 2))
        * Math.exp(-(((r - gorge.row) / 2.0) ** 2));
    }
    return Math.max(20, e);
  }, resolution);
}

function gridPath(dem: DEMGrid, cols: number[], rows: number[]): [number, number][] {
  return rows.map((r, i) => gridToCoord(dem, cols[i], r));
}

/** 手工构建脉碎片（绕过 trace，确定性测试缝合判据；pathFull 承载真实几何） */
function makeVein(dem: DEMGrid, pathFull: [number, number][], over: Partial<DragonVein> = {}): DragonVein {
  return {
    path: pathFull,
    pathFull,
    level: 'branch',
    strength: 50,
    ridgeContinuity: 0.8,
    sinuosity: 1.1,
    ...over,
  };
}

function rowOf(dem: DEMGrid, la: number): number {
  return Math.round(((dem.bbox[3] - la) / (dem.bbox[3] - dem.bbox[1])) * (dem.height - 1));
}

/** 同脊平行判定：shorter 的点落入 longer ±corridor 格走廊的比例 */
function corridorOverlap(dem: DEMGrid, a: DragonVein, b: DragonVein, corridor = 2): number {
  const pa = a.pathFull ?? a.path;
  const pb = b.pathFull ?? b.path;
  const [longer, shorter] = pa.length >= pb.length ? [pa, pb] : [pb, pa];
  const occupied = new Set<number>();
  for (const [la, ln] of longer) {
    const c = Math.round(((ln - dem.bbox[0]) / (dem.bbox[2] - dem.bbox[0])) * (dem.width - 1));
    const r = Math.round(((dem.bbox[3] - la) / (dem.bbox[3] - dem.bbox[1])) * (dem.height - 1));
    for (let dr = -corridor; dr <= corridor; dr++) {
      for (let dc = -corridor; dc <= corridor; dc++) {
        occupied.add((r + dr) * dem.width + (c + dc));
      }
    }
  }
  let hit = 0;
  for (const [la, ln] of shorter) {
    const c = Math.round(((ln - dem.bbox[0]) / (dem.bbox[2] - dem.bbox[0])) * (dem.width - 1));
    const r = Math.round(((dem.bbox[3] - la) / (dem.bbox[3] - dem.bbox[1])) * (dem.height - 1));
    if (occupied.has(r * dem.width + c)) hit++;
  }
  return shorter.length > 0 ? hit / shorter.length : 0;
}

function pathLenM(dem: DEMGrid, path: [number, number][]): number {
  let d = 0;
  for (let i = 1; i < path.length; i++) {
    const dlng = (path[i][1] - path[i - 1][1]) * 111320 * Math.cos(39 * Math.PI / 180);
    const dlat = (path[i][0] - path[i - 1][0]) * 110540;
    d += Math.sqrt(dlng * dlng + dlat * dlat);
  }
  return d;
}

// ═══════════════════════════════════
// 1. 端点衔接（缝合判据单元验证）
// ═══════════════════════════════════

describe('mergeSameRidgeVeins 端点衔接', () => {
  // 30m 分辨率：默认 endpointGapM=400 ≈ 13 格，断口距离落在门控敏感区
  const dem = ridgeDEM(60, 60, { row: 30, depth: 80, sigma: 3 }, 30);
  const slope = computeSlope(dem);
  const mid = 30;

  it('end-end 对嘴断口（过峡两侧）合并为一条主脉，跨峡连续且出现过峡节点', () => {
    // A：北翼 [r10→r28]（行进方向向南，缝端为 end）；B：南翼 [r50→r32]（行进方向向北，缝端为 end）
    const cols = new Array(19).fill(mid);
    const a = makeVein(dem, gridPath(dem, cols, Array.from({ length: 19 }, (_, i) => 10 + i)), { strength: 60 });
    const b = makeVein(dem, gridPath(dem, cols, Array.from({ length: 19 }, (_, i) => 50 - i)), { truncated: true });
    const veins = [a, b];
    mergeSameRidgeVeins(veins, dem, slope, 'mountain');
    expect(veins).toHaveLength(1);
    const rows = veins[0].pathFull!.map(([la]) => rowOf(dem, la));
    expect(Math.min(...rows)).toBeLessThanOrEqual(10);   // 覆盖北翼全段
    expect(Math.max(...rows)).toBeGreaterThanOrEqual(50); // 覆盖南翼全段
    // 过峡节点：缝合后路径跨中央峡谷，双降判定应识别
    expect(detectMultipleGorges(veins[0].pathFull!, dem).length).toBeGreaterThanOrEqual(1);
    // 元数据继承：truncated 任一为真；强度取成员最高
    expect(veins[0].truncated).toBe(true);
    expect(veins[0].strength).toBeGreaterThanOrEqual(60);
  });

  it('P1 回归：ib<ia 时槽位错位不得覆写丢失无关活脉', () => {
    // veins=[b,a,c]：b 在 a 前，a/b 缝合后 splice 使 a 左移，
    // 修复前 slot=ia 覆写的是左移进来的无关脉 c → 静默丢失
    const cols = new Array(19).fill(mid);
    const a = makeVein(dem, gridPath(dem, cols, Array.from({ length: 19 }, (_, i) => 10 + i)));
    const b = makeVein(dem, gridPath(dem, cols, Array.from({ length: 19 }, (_, i) => 50 - i)));
    const c = makeVein(dem, gridPath(dem, new Array(19).fill(mid - 20), Array.from({ length: 19 }, (_, i) => 10 + i)));
    const veins = [b, a, c];
    mergeSameRidgeVeins(veins, dem, slope, 'mountain');
    // b/a 缝合为一条；无关脉 c 必须存活（修复前被覆写丢失）
    expect(veins).toHaveLength(2);
    expect(veins).toContain(c);
  });

  it('end-start 直接续接合并（下游片段接在上游片段之后）', () => {
    const cols = new Array(15).fill(mid);
    const a = makeVein(dem, gridPath(dem, cols, Array.from({ length: 15 }, (_, i) => 8 + i)));
    const b = makeVein(dem, gridPath(dem, cols, Array.from({ length: 15 }, (_, i) => 34 + i)));
    const veins = [a, b];
    mergeSameRidgeVeins(veins, dem, slope, 'mountain');
    expect(veins).toHaveLength(1);
    const rows = veins[0].pathFull!.map(([la]) => rowOf(dem, la));
    expect(Math.min(...rows)).toBeLessThanOrEqual(8);
    expect(Math.max(...rows)).toBeGreaterThanOrEqual(48);
  });

  it('走向不一致（缝出方向急折 >60°）拒绝缝合', () => {
    const a = makeVein(dem, gridPath(dem, new Array(13).fill(mid), Array.from({ length: 13 }, (_, i) => 10 + i)));
    // B 端点相邻但出缝后立即折向东（急折落在端部 3 段窗口内）
    const bRows = Array.from({ length: 12 }, (_, i) => 34 + i);
    const bCols = bRows.map((_, i) => (i === 0 ? mid : mid + 2 * i));
    const b = makeVein(dem, gridPath(dem, bCols, bRows));
    const veins = [a, b];
    mergeSameRidgeVeins(veins, dem, slope, 'mountain');
    expect(veins).toHaveLength(2);
  });

  it('断口间距超限（>endpointGapM）拒绝缝合', () => {
    const a = makeVein(dem, gridPath(dem, new Array(10).fill(mid), Array.from({ length: 10 }, (_, i) => 5 + i)));
    // B 远离 A 端点（间隔 32 格 × 30m = 960m > 400m）
    const b = makeVein(dem, gridPath(dem, new Array(10).fill(mid), Array.from({ length: 10 }, (_, i) => 46 + i)));
    const veins = [a, b];
    mergeSameRidgeVeins(veins, dem, slope, 'mountain');
    expect(veins).toHaveLength(2);
  });

  it('链式多段缝合：A+B 后继续吸收 C（迭代收敛）', () => {
    const a = makeVein(dem, gridPath(dem, new Array(10).fill(mid), Array.from({ length: 10 }, (_, i) => 8 + i)));
    const b = makeVein(dem, gridPath(dem, new Array(10).fill(mid), Array.from({ length: 10 }, (_, i) => 24 + i)));
    const c = makeVein(dem, gridPath(dem, new Array(10).fill(mid), Array.from({ length: 10 }, (_, i) => 40 + i)));
    const veins = [a, b, c];
    mergeSameRidgeVeins(veins, dem, slope, 'mountain');
    expect(veins).toHaveLength(1);
    const rows = veins[0].pathFull!.map(([la]) => rowOf(dem, la));
    expect(Math.min(...rows)).toBeLessThanOrEqual(8);
    expect(Math.max(...rows)).toBeGreaterThanOrEqual(49);
  });

  it('链式标志继承：chainLinks 并集、pathSynthetic 任一为真', () => {
    const a = makeVein(dem, gridPath(dem, new Array(8).fill(mid), Array.from({ length: 8 }, (_, i) => 8 + i)),
      { chainLinks: [{ lat: 39.01, lng: 116.04, elev: 900, distance: 500 }], pathSynthetic: true });
    const b = makeVein(dem, gridPath(dem, new Array(8).fill(mid), Array.from({ length: 8 }, (_, i) => 20 + i)),
      { chainLinks: [{ lat: 39.02, lng: 116.04, elev: 850, distance: 300 }] });
    const veins = [a, b];
    mergeSameRidgeVeins(veins, dem, slope, 'mountain');
    expect(veins).toHaveLength(1);
    expect(veins[0].pathSynthetic).toBe(true);
    expect(veins[0].chainLinks!.length).toBe(2);
  });

  it('抗 O(n²)：100 条碎片合并限时完成且无死循环', () => {
    const veins: DragonVein[] = [];
    for (let i = 0; i < 100; i++) {
      veins.push(makeVein(dem, gridPath(dem, new Array(6).fill(mid),
        Array.from({ length: 6 }, (_, k) => 5 + i * 0.4 + k))));
    }
    const t0 = Date.now();
    mergeSameRidgeVeins(veins, dem, slope, 'mountain');
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(veins.length).toBeLessThan(100);
  });
});

// ═══════════════════════════════════
// 2. 包含去重（阶段 1）
// ═══════════════════════════════════

describe('mergeSameRidgeVeins 包含去重', () => {
  const dem = ridgeDEM();
  const slope = computeSlope(dem);
  const mid = 30;

  it('短碎片 ≥70% 落入长脉走廊 → 剔除，长脉保留', () => {
    const long = makeVein(dem, gridPath(dem, new Array(40).fill(mid), Array.from({ length: 40 }, (_, i) => 5 + i)));
    const short = makeVein(dem, gridPath(dem, new Array(15).fill(mid), Array.from({ length: 15 }, (_, i) => 15 + i)));
    const veins = [long, short];
    mergeSameRidgeVeins(veins, dem, slope, 'mountain');
    expect(veins).toHaveLength(1);
    expect(veins[0].pathFull!.length).toBe(40);
  });

  it('分叉支脉（<70% 重叠）保留，不误杀', () => {
    const main = makeVein(dem, gridPath(dem, new Array(40).fill(mid), Array.from({ length: 40 }, (_, i) => 5 + i)));
    // 支脉仅上半段与主脉共脊，下半段分叉向东
    const branchRows = Array.from({ length: 30 }, (_, i) => 5 + i);
    const branchCols = branchRows.map((_, i) => (i < 15 ? mid : mid + (i - 14) * 2));
    const branch = makeVein(dem, gridPath(dem, branchCols, branchRows));
    const veins = [main, branch];
    mergeSameRidgeVeins(veins, dem, slope, 'mountain');
    expect(veins).toHaveLength(2);
  });
});

// ═══════════════════════════════════
// 3. 合成 DEM 集成验证（双过峡长脊）
// ═══════════════════════════════════

describe('extractDragonVeins 双过峡长脊（合并前 vs 合并后）', () => {
  // 对称双峡谷 fixture（实测：合并前 5 条碎片、含「main 却短于最长支脉」悖论）
  function twoGorgeRidge(W = 80, H = 80): DEMGrid {
    const mid = W / 2;
    return createDEM(W, H, (c, r) => {
      const base = 900 - r * 4;
      const cross = 220 * Math.exp(-(((c - mid) / 9) ** 2));
      const bump1 = 45 * Math.exp(-(((c - mid) / 5) ** 2) - (((r - 18) / 4) ** 2));
      const bump2 = 35 * Math.exp(-(((c - mid) / 5) ** 2) - (((r - 44) / 4) ** 2));
      const bump3 = 30 * Math.exp(-(((c - mid) / 5) ** 2) - (((r - 68) / 4) ** 2));
      const g1 = 130 * Math.exp(-(((c - mid) / 3.2) ** 2) - (((r - 31) / 2.2) ** 2));
      const g2 = 130 * Math.exp(-(((c - mid) / 3.2) ** 2) - (((r - 56) / 2.2) ** 2));
      return Math.max(50, base + cross + bump1 + bump2 + bump3 - g1 - g2);
    });
  }

  it('合并后碎片数下降、无同脊平行短脉残留、主脉几何完好', () => {
    const dem = twoGorgeRidge();
    const before = extractDragonVeins(dem, {
      // 测试缝：等效关闭合并取「合并前」基线（见 extractDragonVeins.ridgeMergeOpts 注释）
      ridgeMergeOpts: { endpointGapM: 0.001, containFraction: 1.001 },
    });
    const after = extractDragonVeins(dem);

    // 碎片收敛：合并剔除同脊重复认领（实测 5→3）
    expect(before.length).toBeGreaterThanOrEqual(4);
    expect(before.length - after.length).toBeGreaterThanOrEqual(2);

    // 合并后两两之间不再有 ≥70% 走廊重叠的平行短脉
    for (let i = 0; i < after.length; i++) {
      for (let j = i + 1; j < after.length; j++) {
        expect(corridorOverlap(dem, after[i], after[j])).toBeLessThan(0.7);
      }
    }

    // 合并前存在「level=main 却比同辈最长脉更短」的碎片化悖论
    const beforeMaxLen = Math.max(...before.map(v => pathLenM(dem, v.pathFull ?? v.path)));
    const beforeMain = before.find(v => v.level === 'main');
    expect(beforeMain).toBeDefined();
    expect(pathLenM(dem, beforeMain!.pathFull ?? beforeMain!.path)).toBeLessThan(beforeMaxLen);

    // 合并后最长脉保留长轴几何（≥2.5km）且不低于合并前最长脉
    const afterMaxLen = Math.max(...after.map(v => pathLenM(dem, v.pathFull ?? v.path)));
    expect(afterMaxLen).toBeGreaterThanOrEqual(2500);
    expect(afterMaxLen).toBeGreaterThanOrEqual(beforeMaxLen - 1);

    // 契约安全：每条脉 pathFull 完整、骨架不增点
    for (const v of after) {
      expect(v.pathFull!.length).toBeGreaterThan(0);
      expect(v.path.length).toBeLessThanOrEqual(v.pathFull!.length);
    }
  });
});

// ═══════════════════════════════════
// 4. 节点补充参数标定（任务 B）
// ═══════════════════════════════════

describe('链式追溯参数标定（developer_note 见 dragon_vein.ts 常量注释）', () => {
  it('DRAGON_CHAIN_MAX_DEPTH=5 / DRAGON_CHAIN_MIN_ELEV_GAIN=15 已参数化导出', () => {
    expect(DRAGON_CHAIN_MAX_DEPTH).toBe(5);
    expect(DRAGON_CHAIN_MIN_ELEV_GAIN).toBe(15);
    // 默认合并参数齐备（端点衔接三重门控）
    expect(RIDGE_MERGE_DEFAULTS.endpointGapM).toBe(400);
    expect(RIDGE_MERGE_DEFAULTS.headingToleranceDeg).toBe(60);
    expect(RIDGE_MERGE_DEFAULTS.endpointElevTolM).toBe(60);
    expect(RIDGE_MERGE_DEFAULTS.containFraction).toBe(0.7);
  });
});
