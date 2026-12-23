import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import {
  computeFlowAccumulation,
  computeSlope,
  coordToGrid,
  gridToCoord,
} from '../../src/engine/fengshui/yin/terrain';
import {
  chainTraceDragon,
  limitTurns,
  simplifyPathDP,
  countSharpTurns,
  veinRenderStyle,
  extractFlatDragonVeins,
  extractDragonVeins,
  resamplePathByDistance,
  detectCurtainSpread,
  detectMultipleGorges,
  detectGorgeMorphs,
  evaluateTuoxie,
} from '../../src/engine/fengshui/yin/dragon_vein';
import type { WaterFeature } from '../../src/engine/fengshui/types';

// ═══════════════════════════════════════════
// 辅助（与 dragon_classify.test.ts 同模式）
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
    // bbox 经度跨度按 cos(39°) 曲率修正：否则每像素物理间距 = resolution×cos(lat)（90m→71m），
    // computeSlope 用 resolution 计算会把坡度低估 cos(lat) 倍，导致跨分辨率行为不一致
    bbox: [116.0, 39.0, 116.0 + width * resolution / (111320 * Math.cos(39 * Math.PI / 180)), 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 沿网格列/行序列生成经纬度路径 */
function gridPath(dem: DEMGrid, cells: [number, number][]): [number, number][] {
  return cells.map(([c, r]) => gridToCoord(dem, c, r));
}

/** 内联转折计数（与引擎 isTurningPointPath 同角度逻辑，测试独立实现） */
function countTurns(path: [number, number][], thresholdDeg = 30): number {
  let turns = 0;
  for (let i = 1; i < path.length - 1; i++) {
    const prev = path[i - 1], curr = path[i], next = path[i + 1];
    const a1 = Math.atan2(curr[0] - prev[0], curr[1] - prev[1]) * 180 / Math.PI;
    const a2 = Math.atan2(next[0] - curr[0], next[1] - curr[1]) * 180 / Math.PI;
    let diff = Math.abs(a2 - a1);
    if (diff > 180) diff = 360 - diff;
    if (diff > thresholdDeg) turns++;
  }
  return turns;
}

/** 强折返路径：相邻段约 174° 转向（每段交替 y=30/50），共 n 个转折点 */
function buildZigzagPath(n: number): [number, number][] {
  const path: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    path.push([10 + i, i % 2 === 0 ? 30 : 50]);
  }
  return path;
}

/** 相邻段方向变化均值（spec 3.4 平顺平滑量化）：每点转向角取绝对差、总体平均，越小越平顺 */
function meanTurnAngle(path: [number, number][]): number {
  if (path.length < 3) return 0;
  let total = 0;
  let count = 0;
  for (let i = 1; i < path.length - 1; i++) {
    const prev = path[i - 1], curr = path[i], next = path[i + 1];
    const a1 = Math.atan2(curr[0] - prev[0], curr[1] - prev[1]) * 180 / Math.PI;
    const a2 = Math.atan2(next[0] - curr[0], next[1] - curr[1]) * 180 / Math.PI;
    let diff = Math.abs(a2 - a1);
    if (diff > 180) diff = 360 - diff;
    total += diff;
    count++;
  }
  return count > 0 ? total / count : 0;
}

/** D1 山地龙脉测试地形：窄高斯缓弯主脊（σ=6、高差 250m）+ 沿脊低频起伏
 *  关键参数保证 traceRidgeLine 能追踪出 ≥67 点龙脉（minPathLength=round(2000/30)）：
 *  - 垂直方向每格降 ≈3.4m >> 山地容差 2m → isRidgePoint 稳定通过（脊线奖励引导沿脊走）
 *  - 脊顶垂直梯度 ~6.6° 恒 >2° → 不触发无进展终止（maxFlatSteps=10）
 *  - 沿脊起伏每步 ≤0.84m < 5m 下降容差 → 不触发下降终止（maxPerStep=5）
 *  - 脊顶为分水岭（flowAcc 低）→ 不触发汇水终止（flowThreshold=90）
 *  - 远离脊的平坦区坡度 <2° → 无进展 10 步终止，不产生长路径假龙 */
function buildMountainDEM(): DEMGrid {
  return createDEM(160, 90, (c, r) => {
    const ridgeRow = 40 + 10 * Math.sin(c / 40); // 缓弯主脊（每步方向变化 ≤14°，远小于 45° 步长约束）
    const ridge = 250 * Math.exp(-((r - ridgeRow) ** 2) / 72);
    const along = 8 * Math.sin((c * 2 * Math.PI) / 60); // 沿脊起伏：脊顶局部峰作为多起点（c=15/45/75…）
    return 100 + ridge + along;
  });
}

// ═══════════════════════════════════════════
// limitTurns 转折上限
// ═══════════════════════════════════════════

describe('limitTurns 龙脉转折上限', () => {
  it('转折超过 maxTurns 时保留制分段：完整路径保留 + 每段转折 ≤maxTurns + 段间首尾相接', () => {
    const path = buildZigzagPath(20); // 19 个有效转折
    const res = limitTurns(path, 8, 30);
    expect(res.truncated).toBe(true);
    expect(res.synthetic).toBeUndefined(); // 保留制不再直连合成收尾
    // R15-T1.1 完整路径保留（祖山→穴位整条不丢点），不再截断丢弃
    expect(res.path).toEqual(path);
    // 分段：首段为主干（continuation=false），续接段标记 continuation=true
    expect(res.segments.length).toBeGreaterThan(1);
    expect(res.segments[0].continuation).toBeFalsy();
    expect(res.segments.slice(1).every(s => s.continuation === true)).toBe(true);
    // 每段内转折 ≤ maxTurns（独立 30° 阈值计数）
    for (const seg of res.segments) {
      expect(countTurns(path.slice(seg.start, seg.end + 1), 30)).toBeLessThanOrEqual(8);
    }
    // 覆盖完整性：首段从头、末段到尾，段间首尾相接（无缝衔接：下一段 start = 上一段 end + 1）
    expect(res.segments[0].start).toBe(0);
    expect(res.segments[res.segments.length - 1].end).toBe(path.length - 1);
    for (let i = 1; i < res.segments.length; i++) {
      // W8 收紧：段间必须零缺口（start = 上一段 end + 1）；缺口会导致渲染端按段连绘跳点
      expect(res.segments[i].start).toBe(res.segments[i - 1].end + 1);
    }
  });

  it('W8 段间零缺口：稀疏转折路径（转折 index 不相邻）分段后仍无缝衔接', () => {
    // 每 3 点一个 90° 折返：转折 index=3,6,9,...,27（9 个 > maxTurns=8），相邻转折不相邻
    // （旧实现段起点取下一段首转折 index，段间出现 [25,26] 缺口；修复后 start = 上一段 end + 1）
    const path: [number, number][] = [];
    for (let i = 0; i <= 29; i++) {
      path.push([10 + i * 0.5, Math.floor(i / 3) % 2 === 0 ? 30 : 31]);
    }
    const res = limitTurns(path, 8, 30);
    expect(res.truncated).toBe(true);
    expect(res.path).toEqual(path);
    // 覆盖完整性：首段从头、末段到尾，段间零缺口（全路径每点都被某段覆盖）
    expect(res.segments[0].start).toBe(0);
    expect(res.segments[res.segments.length - 1].end).toBe(path.length - 1);
    for (let i = 1; i < res.segments.length; i++) {
      expect(res.segments[i].start).toBe(res.segments[i - 1].end + 1);
    }
    // 每段内转折 ≤ maxTurns（独立 30° 阈值计数）
    for (const seg of res.segments) {
      expect(countTurns(path.slice(seg.start, seg.end + 1), 30)).toBeLessThanOrEqual(8);
    }
  });

  it('转折不超过 maxTurns 时原样返回且 truncated=false', () => {
    const path = buildZigzagPath(4); // 3 个转折
    const res = limitTurns(path, 8, 30);
    expect(res.truncated).toBe(false);
    expect(res.path).toEqual(path);
    expect(res.segments).toEqual([{ start: 0, end: path.length - 1 }]);
  });

  it('路径过短（<4 点）时原样返回', () => {
    const res = limitTurns([[10, 30], [11, 31]], 8, 30);
    expect(res.truncated).toBe(false);
    expect(res.path).toEqual([[10, 30], [11, 31]]);
  });

  it('maxTurns ≤0 时钳制为 1（clamp 守卫）：单转折路径未超限、不截断', () => {
    // 恰好 1 个 90° 转折；maxTurns=0 被钳制为 1 → 未超限（避免除零/死循环）
    const path: [number, number][] = [[0, 0], [1, 0], [2, 0], [2, 1]];
    const res = limitTurns(path, 0, 30);
    expect(res.truncated).toBe(false);
    expect(res.path).toEqual(path);
    expect(res.segments).toEqual([{ start: 0, end: path.length - 1 }]);
  });

  it('maxTurns ≤0 时钳制为 1：多转折路径走保留制分段而非死循环', () => {
    // 2 个 90° 转折：钳制后仍超限 → 保留制分段（完整路径 + continuation 标记）
    const path: [number, number][] = [[0, 0], [1, 0], [1, 10], [2, 10], [3, 10]];
    const res = limitTurns(path, 0, 30);
    expect(res.truncated).toBe(true);
    expect(res.path).toEqual(path);
    expect(res.segments.length).toBeGreaterThan(1);
    expect(res.segments[0].continuation).toBeFalsy();
    expect(res.segments.slice(1).every(s => s.continuation === true)).toBe(true);
    expect(res.segments[res.segments.length - 1].end).toBe(path.length - 1);
  });
});

// ═══════════════════════════════════════════
// simplifyPathDP 抽稀
// ═══════════════════════════════════════════

describe('simplifyPathDP 道格拉斯-普克抽稀', () => {
  it('共线中间点被抽稀为首尾两点', () => {
    const dem = createDEM(40, 40, 100);
    const path = gridPath(dem, [[10, 10], [20, 10], [30, 10], [40, 10]]);
    const out = simplifyPathDP(path, 0.0001);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual(path[0]);
    expect(out[1]).toEqual(path[path.length - 1]);
  });

  it('容差 0 时保留全部点', () => {
    const path = buildZigzagPath(20);
    expect(simplifyPathDP(path, 0)).toHaveLength(path.length);
  });

  it('大容差抽取骨架：点数显著减少且保留首尾', () => {
    const dem = createDEM(60, 60, 100);
    const cells: [number, number][] = [[10, 30]];
    for (let i = 1; i <= 20; i++) cells.push([10 + i, i % 2 === 0 ? 26 : 34]);
    const path = gridPath(dem, cells);
    const out = simplifyPathDP(path, 0.001);
    expect(out.length).toBeLessThan(path.length);
    expect(out.length).toBeGreaterThanOrEqual(2);
    expect(out[0]).toEqual(path[0]);
    expect(out[out.length - 1]).toEqual(path[path.length - 1]);
  });
});

// ═══════════════════════════════════════════
// countSharpTurns 转折计数
// ═══════════════════════════════════════════

describe('countSharpTurns 强转折计数', () => {
  it('90° 折返路径：>45° 转折数 = 段数 - 1', () => {
    const path = buildZigzagPath(10);
    expect(countSharpTurns(path, 45)).toBe(9);
  });

  it('直线路径无强转折', () => {
    const dem = createDEM(20, 20, 100);
    const path = gridPath(dem, [[5, 10], [10, 10], [15, 10]]);
    expect(countSharpTurns(path, 45)).toBe(0);
  });
});

// ═══════════════════════════════════════════
// D1 平原龙脉（extractFlatDragonVeins）
// ═══════════════════════════════════════════

describe('D1 平原龙脉总量与短水系过滤', () => {
  it('多条弯曲水系时龙脉总数 ≤6（水系 + 辅助脉合计）', () => {
    // 微起伏平原 DEM：缓坡正弦波纹，保证 micro-relief 判定可过
    const dem = createDEM(80, 80, (c, r) => 50 + Math.sin(c / 8) * 3 + Math.sin(r / 10) * 2);
    const rivers: [number, number][][] = [];
    for (let k = 0; k < 3; k++) {
      const pts: [number, number][] = [];
      const colBase = 20 + k * 20;
      for (let i = 0; i < 40; i++) {
        pts.push(gridToCoord(dem, colBase + Math.round(Math.sin(i / 5) * 6), 10 + i));
      }
      rivers.push(pts);
    }
    const waterFeatures: WaterFeature[] = rivers.map(path => ({
      direction: '南', distance: 500, flowType: '河', path,
    }));
    const veins = extractFlatDragonVeins(dem, waterFeatures);
    expect(veins.length).toBeLessThanOrEqual(6);
  });

  it('短水系（<8 点）不产生水龙（无 strength>40 的龙脉）', () => {
    const dem = createDEM(40, 40, 60);
    const shortRiver: [number, number][] =
      gridPath(dem, [[10, 10], [11, 11], [12, 12], [13, 13], [14, 14], [15, 15]]);
    const veins = extractFlatDragonVeins(dem, [
      { direction: '南', distance: 300, flowType: '溪', path: shortRiver },
    ]);
    // 水龙强度 = 40 + 长度加分 + 环绕加分，必然 >40；辅助脉恒为 30
    expect(veins.filter(v => v.strength > 40)).toHaveLength(0);
  });

  it('水系满额 6 条时辅助脉不再补充（总量不越界）', () => {
    // 6 条长弯曲水系：水系段可打满 MAX_FLAT_VEINS，辅助脉 push 前应被拦截
    const dem = createDEM(100, 100, (c, r) => 50 + Math.sin(c / 8) * 3 + Math.sin(r / 10) * 2);
    const rivers: [number, number][][] = [];
    for (let k = 0; k < 6; k++) {
      const pts: [number, number][] = [];
      const colBase = 12 + k * 13;
      for (let i = 0; i < 45; i++) {
        pts.push(gridToCoord(dem, colBase + Math.round(Math.sin(i / 5) * 6), 8 + i));
      }
      rivers.push(pts);
    }
    const waterFeatures: WaterFeature[] = rivers.map(path => ({
      direction: '南', distance: 600, flowType: '河', path,
    }));
    const veins = extractFlatDragonVeins(dem, waterFeatures);
    expect(veins.length).toBeLessThanOrEqual(6);
  });
});

// ═══════════════════════════════════════════
// D1 山地龙脉（extractDragonVeins）
// ═══════════════════════════════════════════

describe('D1 山地龙脉转折上限', () => {
  it('提取的每条龙脉转折分段不截断：完整路径保留、每段转折 ≤24（R15-T1.1 保留制）', () => {
    // 合成山地 DEM：窄高斯缓弯主脊（σ=6、高差 250m）+ 沿脊低频起伏（详见 buildMountainDEM）
    const veins = extractDragonVeins(buildMountainDEM());
    expect(veins.length).toBeGreaterThan(0);
    for (const vein of veins) {
      if (vein.path.length >= 4) {
        if (vein.segments && vein.segments.length > 0) {
          // 保留制契约：首段从头、末段到尾（无截断丢弃），每段内转折 ≤ maxTurns(24)
          expect(vein.segments[0].start).toBe(0);
          expect(vein.segments[vein.segments.length - 1].end).toBe(vein.path.length - 1);
          for (const seg of vein.segments) {
            expect(countTurns(vein.path.slice(seg.start, seg.end + 1), 25)).toBeLessThanOrEqual(24);
          }
        } else {
          // 防御：无 segments 字段时按整条路径口径校验
          expect(countTurns(vein.path, 25)).toBeLessThanOrEqual(24);
        }
      }
    }
  });

  it('每条龙脉相邻段方向变化均值 < 27°（spec 3.4 平顺平滑量化；P1-3 保留短支龙后短脉转向略大）', () => {
    const veins = extractDragonVeins(buildMountainDEM());
    expect(veins.length).toBeGreaterThan(0);
    for (const vein of veins) {
      if (vein.path.length >= 4) {
        expect(meanTurnAngle(vein.path)).toBeLessThan(27);
      }
    }
  });
});

// ═══════════════════════════════════════════
// R15-T1.1 链式追溯（chainTraceDragon）
// ═══════════════════════════════════════════

describe('R15-T1.1 链式追溯（祖山→父山→穴位完整链路）', () => {
  /** 双峰脊线 DEM：父山 A(34,20)≈387m、祖山峰顶在 c=28≈460m（B 中心 27 距其仅 1 格，
   *  高差 >20m 可接续），间距 7 格 < 邻域半径 8（80×90 网格 → floor(80/10)=8）；
   *  脊线行方向 σr²=20 保证 isRidgePoint 两侧 1 格降幅 >2m 容差可通过；
   *  沿脊从 A 到祖山峰单调上升 → traceRidgeLine 首段方向 = 正西（incomingDir=270°） */
  function buildChainDEM(): DEMGrid {
    return createDEM(80, 90, (c, r) => {
      const zushan = 300 * Math.exp(-((c - 27) ** 2) / 36);
      const fushan = 210 * Math.exp(-((c - 34) ** 2) / 32);
      const ridge = (zushan + fushan) * Math.exp(-((r - 20) ** 2) / 20);
      return 100 + ridge;
    }, 30);
  }

  it('从父山起点追踪：上游找到祖山峰并标注衔接节点，路径覆盖祖山段', () => {
    const dem = buildChainDEM();
    const slope = computeSlope(dem);
    const flowAcc = computeFlowAccumulation(dem);
    const { path, chainLinks } = chainTraceDragon(dem, slope, flowAcc, [34, 20], 30, 10, 'mountain');
    // 父山 A → 祖山峰完整链路：路径长度 ≥10（A→脊峰 6 步 + 祖山尾段）
    expect(path.length).toBeGreaterThanOrEqual(10);
    // 衔接节点：找到显著更高的祖山峰（>400m，A≈387m + minElevGain 20m）
    expect(chainLinks.length).toBeGreaterThanOrEqual(1);
    expect(chainLinks[0].elev).toBeGreaterThan(400);
    // 路径上存在距祖山 B(27,20) ≤2 格（≈<60m）的点——祖山段被覆盖而非截断丢弃
    let hasAncestorPoint = false;
    for (const [la, ln] of path) {
      const [pc, pr] = coordToGrid(dem, la, ln);
      if (Math.abs(pc - 27) <= 2 && Math.abs(pr - 20) <= 2) { hasAncestorPoint = true; break; }
    }
    expect(hasAncestorPoint).toBe(true);
  });

  it('多级祖山链（祖山→太祖）：衔接节点逐级标注 chainLinks≥2（2026-08-28 回归哨兵）', () => {
    // 三个尖峰（σ²=8，峰间深谷阻断迹线拼接但 findUpstreamPeak 可跨越找到）：
    // 父山 (38,20)=480、祖山 (26,20)=540、太祖 (14,20)=600；从父山峰顶起追：
    // 初始迹线在陡降段被容差终止 → 逐级找到祖山/太祖（增益 ≥15、同向、脊线点）
    // → 路径不可验证但节点照实标注 → chainLinks=2（原 onPath break 逻辑下恒为 ≤1）
    const dem = createDEM(60, 40, (c, r) => {
      const ridge = Math.exp(-((r - 20) ** 2) / 4); // 侧向陡窄（首步沿脊西行）
      const peaks = 500 * Math.exp(-((c - 14) ** 2) / 8)
        + 440 * Math.exp(-((c - 26) ** 2) / 8)
        + 380 * Math.exp(-((c - 38) ** 2) / 8);
      return 100 + (100 + peaks) * ridge + (1 - ridge) * 20;
    }, 90);
    const slope = computeSlope(dem);
    const flowAcc = computeFlowAccumulation(dem);
    const { chainLinks } = chainTraceDragon(dem, slope, flowAcc, [38, 20], 30, 10, 'mountain');
    expect(chainLinks.length).toBeGreaterThanOrEqual(2);
    // 节点高程逐级递增（上游方向）
    expect(chainLinks[0].elev).toBeLessThan(chainLinks[1].elev);
    expect(chainLinks[1].elev).toBeGreaterThan(550);
  });
});

// ═══════════════════════════════════════════
// T3 固定间距重采样（resamplePathByDistance）
// 节点稳定性核心：节点密度与 DEM 分辨率解耦
// ═══════════════════════════════════════════

describe('T3 resamplePathByDistance 固定间距重采样', () => {
  it('直线路径：中间段间距恒定（±1%）、首尾保留、末段 < 1.5×spacing', () => {
    // 20 点、每点沿纬度间隔 0.0012°（≈132.6m），总长约 2519m
    const path: [number, number][] = [];
    for (let i = 0; i < 20; i++) path.push([39.0 + i * 0.0012, 116.0]);
    const out = resamplePathByDistance(path, 250);
    expect(out[0]).toEqual(path[0]);
    expect(out[out.length - 1]).toEqual(path[path.length - 1]);
    // 中间段间距 ∈ [0.99, 1.01] × 250m（末段外）
    for (let i = 1; i < out.length - 2; i++) {
      const d = (out[i + 1][0] - out[i][0]) * 110540;
      expect(d).toBeGreaterThan(247.5);
      expect(d).toBeLessThan(252.5);
    }
    // 末段 < 1.5 × 250 = 375m
    const lastSeg = (out[out.length - 1][0] - out[out.length - 2][0]) * 110540;
    expect(lastSeg).toBeLessThan(375);
  });

  it('短路径（总长 < spacing）保留首尾两点', () => {
    const path: [number, number][] = [[39.0, 116.0], [39.0009, 116.0]]; // ≈99.5m
    const out = resamplePathByDistance(path, 250);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual(path[0]);
    expect(out[1]).toEqual(path[1]);
  });

  it('同一物理路径的不同密度采样 → 重采样节点数一致（差 ≤1）', () => {
    // 4.2km 直线，用 30m/60m/90m 不同间隔采样模拟不同 DEM 分辨率的追踪输出
    const mkPath = (res: number): [number, number][] => {
      const path: [number, number][] = [];
      for (let x = 0; x <= 4200; x += res) path.push([39.0 + x / 110540, 116.0]);
      return path;
    };
    const counts = [30, 60, 90].map(res => resamplePathByDistance(mkPath(res), 250).length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    expect(counts[0]).toBeGreaterThan(10); // 并非意外截断成短路径
  });

  it('非法 fixedSpacing（0/负数/NaN）守卫：返回原路径副本且不死循环', () => {
    // 若缺守卫：fixedSpacing=0 → while (carry+segLen>=0) 恒真死循环；负数同理；NaN 行为不确定
    const path: [number, number][] = [[39.0, 116.0], [39.0012, 116.0], [39.0024, 116.0]];
    for (const sp of [0, -150, NaN]) {
      const out = resamplePathByDistance(path, sp);
      expect(out).toEqual(path); // 退化为原路径
      expect(out).not.toBe(path); // 返回副本而非引用
    }
  });
});

// ═══════════════════════════════════════════
// T3 主脉节点数跨分辨率稳定（波动 < 20%）
// 同一物理地形（4.8km×2.7km 主脊）在 30/60/90m 分辨率下
// 提取的最长龙脉节点数应一致（≈ 脊长/250m）
// ═══════════════════════════════════════════

describe('T3 主脉节点数跨分辨率稳定', () => {
  /** 物理化主脊 DEM：脊线在 y=1200m 直行（高斯脊宽 σ=√64800≈180m）、峰顶驼峰在 x=450m
   *  （W 侧 σ=150m 陡、E 侧 σ=3000m 缓——保证从峰顶出发追踪方向确定为向东）。
   *  非可分离设计：沿 x 的峰高随 y 高斯衰减（峰只存在于峰顶行附近）+ 全局南坡 0.01m/m。
   *  消除可分离地形"沿峰横贯所有行"→ Float32 平台行伪峰（30m 网格 r=77/80/83 幻影龙脉） */
  function ridgeDemAt(resolution: number): DEMGrid {
    const width = Math.round(4800 / resolution);
    const height = Math.round(2700 / resolution);
    return createDEM(width, height, (c, r) => {
      const xM = c * resolution;
      const yM = r * resolution;
      const dyM = yM - 1200;
      const g = Math.exp(-(dyM * dyM) / 64800);
      const dx = xM - 450;
      const sigma = dx < 0 ? 150 : 3000;
      const along = 250 * Math.exp(-(dx * dx) / (2 * sigma * sigma));
      return 100 + (180 + along) * g - 0.01 * dyM;
    }, resolution);
  }

  it('30/60/90m 分辨率下最长龙脉节点数波动 < 20%（且 ≥3），龙脉条数一致', () => {
    const counts = [30, 60, 90].map(res => {
      const veins = extractDragonVeins(ridgeDemAt(res));
      expect(veins.length).toBeGreaterThan(0); // 三个分辨率都必须提取出龙脉
      // path 现为骨架（用户诉求：主脉 5-50 / 支脉 3-12 高低点）——跨分辨率断言骨架点数稳定
      return veins.reduce((max, v) => Math.max(max, v.path.length), 0);
    });
    // 骨架化后取高低极值点：该合成单脊被分级为 branch → 走支脉参数
    // （minPoints 3 补插下限），跨分辨率骨架点波动应 < 20%
    expect(Math.max(...counts) / Math.min(...counts)).toBeLessThan(1.2);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(3);
    // 节点"时多时少"修复验证：同一物理地形三分辨率龙脉条数必须一致（1/1/1），
    // 且最长脉骨架点数一致（18/18/18）——幻影伪峰已被非可分离地形+平台过滤双杀
    const veinsCounts = [30, 60, 90].map(res => extractDragonVeins(ridgeDemAt(res)).length);
    expect(Math.max(...veinsCounts)).toBeLessThanOrEqual(2); // 不出现分辨率特有的幻影脉
    expect(Math.max(...veinsCounts) - Math.min(...veinsCounts)).toBeLessThanOrEqual(1);
  });

  it('平坦平台 DEM（3×3 极差 < 0.5m）不产生幻影龙脉（平台峰过滤）', () => {
    // 可分离平坦微起伏：平台区行内完全平坦（Float32 下差异不可分辨）——
    // 修复前平台行全部判定为局部峰 → 幻影龙脉；平台峰过滤后应无龙脉
    const dem = createDEM(160, 90, (c, r) => {
      const dyM = (r * 30) - 1200;
      const g = Math.exp(-(dyM * dyM) / 64800);
      const along = 250 * Math.exp(-((c * 30 - 450) ** 2) / (2 * 3000 * 3000));
      return 100 + (180 + along) * g; // 无南坡：远离峰顶行（g≈0）为完全平坦平台
    });
    const veins = extractDragonVeins(dem);
    // 平台区无峰 → 只有峰顶行 1 条真脉；若平台峰过滤失效会冒出多条幻影脉
    expect(veins.length).toBeLessThanOrEqual(1);
  });
});

// ═══════════════════════════════════════════
// R15-T1.2 开帐真形态检测（垂直剖面两翼探测）
// ═══════════════════════════════════════════

describe('R15-T1.2 开帐真形态检测（垂直剖面两翼探测）', () => {
  /** T 形山脊 DEM：主脉沿 c=40 南北延伸（高 100m 脊），r=40 处东西两侧对称翼峰
   *   （c=36/c=44 峰值 150m，沿 r 高斯衰减）→ 垂直剖面呈现"先升后降"对称余气山体。
   *   关键参数：翼峰 lift=47m ≥ minLift 15m；峰位 k=4 ≤ halfSpan-1；峰后降 97m 显著；
   *   两侧 lift 差 0 ≤ max(15, 0.5×47)、峰位差 0 ≤ 3 → 对称性通过。 */
  function buildTDEM(): DEMGrid {
    return createDEM(100, 80, (c, r) => {
      const main = 100 * Math.exp(-((c - 40) ** 2) / 4);
      const wingL = 150 * Math.exp(-((c - 36) ** 2) / 4) * Math.exp(-((r - 40) ** 2) / 4);
      const wingR = 150 * Math.exp(-((c - 44) ** 2) / 4) * Math.exp(-((r - 40) ** 2) / 4);
      return 100 + main + wingL + wingR;
    });
  }

  /** 普通单脊 DEM：只有南北主脊、无两翼余气 → 垂直剖面单调下降，不应误报开帐 */
  function buildPlainRidgeDEM(): DEMGrid {
    return createDEM(100, 80, (c, r) => {
      const main = 200 * Math.exp(-((c - 40) ** 2) / 6);
      return 100 + main + 0.5 * r;
    });
  }

  it('T 形山脊：检测到开帐，两翼端点关于主脉对称（lift 差=0、峰位差=0）', () => {
    const dem = buildTDEM();
    // 主脉沿 c=40 南北直行（r=10..70，隔 5 格共 13 点），探测点 i=4 位于翼峰横脊 r=40
    const path = gridPath(dem, Array.from({ length: 13 }, (_, k) => [40, 10 + k * 5] as [number, number]));
    const res = detectCurtainSpread(path, dem);
    expect(res).not.toBeNull();
    if (!res) return;

    // 出脉格：出口段与穿心方向同向 → 中出（穿心，最贵）
    expect(res.aspect).toBe('中出');
    expect(res.width).toBeGreaterThan(0);

    // 两翼端点对称性：与 pos 的网格距离差 ≤ 1 格（30m）
    const [c0, r0] = coordToGrid(dem, res.pos[0], res.pos[1]);
    const [lc, lr] = coordToGrid(dem, res.leftWing[0], res.leftWing[1]);
    const [rc, rr] = coordToGrid(dem, res.rightWing[0], res.rightWing[1]);
    const distL = Math.hypot(lc - c0, lr - r0);
    const distR = Math.hypot(rc - c0, rr - r0);
    expect(Math.abs(distL - distR)).toBeLessThanOrEqual(1);
    // 两翼分居主脉两侧（垂直方向上异号）
    expect((lc - c0) * (rc - c0) + (lr - r0) * (rr - r0)).toBeLessThan(0);
    // 两翼端点高程均显著高于开帐点（余气山体）
    const elevAt = (p: [number, number]): number => {
      const [c, r] = coordToGrid(dem, p[0], p[1]);
      return dem.data[r * dem.width + c];
    };
    expect(elevAt(res.leftWing)).toBeGreaterThan(elevAt(res.pos) + 15);
    expect(elevAt(res.rightWing)).toBeGreaterThan(elevAt(res.pos) + 15);
  });

  it('普通单脊（无两翼）：返回 null，不误报开帐', () => {
    const dem = buildPlainRidgeDEM();
    const path = gridPath(dem, Array.from({ length: 13 }, (_, k) => [40, 10 + k * 5] as [number, number]));
    const res = detectCurtainSpread(path, dem);
    expect(res).toBeNull();
  });

  it('短路径守卫：路径 < 5 点返回 null，不抛异常', () => {
    const dem = buildTDEM();
    const path = gridPath(dem, [[40, 20], [40, 30], [40, 40]]);
    expect(detectCurtainSpread(path, dem)).toBeNull();
  });
});

// ═══════════════════════════════════════════
// R15-T1.3 过峡形态细分（蜂腰/鹤膝）与束气脱卸
// ═══════════════════════════════════════════

describe('R15-T1.3 过峡形态细分与束气脱卸', () => {
  /** 蜂腰 DEM：前后双峰（r=34/46，lift 90m）为过峡提供双降；峡口两侧 c=39/c=41
   *   窄夹峙墙（σ=0.8、lift 120m）→ 垂直剖面半高线仅延伸 ±1 格（谷宽比 0.25）
   *   → 双峰夹峙细窄如蜂腰。路径 c=40、r=20..56 每格 37 点（windowSize=6 时
   *   峰在过峡点 ±6 窗口内、鹤膝凸节检查范围 ±3 之外）。 */
  function buildWaistDEM(): DEMGrid {
    return createDEM(80, 70, (c, r) => {
      const front = 90 * Math.exp(-((r - 34) ** 2) / 4);
      const back = 90 * Math.exp(-((r - 46) ** 2) / 4);
      const wallL = 120 * Math.exp(-((c - 39) ** 2) / 0.8);
      const wallR = 120 * Math.exp(-((c - 41) ** 2) / 0.8);
      return 100 + front + back + wallL + wallR;
    });
  }

  it('蜂腰：峡口双峰夹峙、谷宽比 ≤0.45，形态判定为蜂腰', () => {
    const dem = buildWaistDEM();
    const path = gridPath(dem, Array.from({ length: 37 }, (_, k) => [40, 20 + k] as [number, number]));
    const res = detectGorgeMorphs(path, dem);
    expect(res.length).toBeGreaterThan(0);
    const waist = res.find(m => m.morph === '蜂腰');
    expect(waist).toBeDefined();
    if (!waist) return;
    expect(waist.waistRatio).toBeLessThanOrEqual(0.45);
    expect(waist.elevDiff).toBeGreaterThanOrEqual(20);
    // 过峡点落在峡底（c=40, r=40 附近）
    const [gc, gr] = coordToGrid(dem, waist.pos[0], waist.pos[1]);
    expect(Math.abs(gc - 40)).toBeLessThanOrEqual(1);
    expect(Math.abs(gr - 40)).toBeLessThanOrEqual(1);
  });

  it('鹤膝：峡底近旁有凸节（相对两侧谷肩高 30m）→ 鹤膝优先于蜂腰', () => {
    const dem = createDEM(80, 70, (c, r) => {
      const front = 90 * Math.exp(-((r - 34) ** 2) / 4);
      const back = 90 * Math.exp(-((r - 46) ** 2) / 4);
      const wallL = 120 * Math.exp(-((c - 39) ** 2) / 0.8);
      const wallR = 120 * Math.exp(-((c - 41) ** 2) / 0.8);
      const knee = 30 * Math.exp(-((r - 41) ** 2) / 0.5); // 峡底 r=41 凸节（相对前后谷肩 +30m）
      return 100 + front + back + wallL + wallR + knee;
    });
    const path = gridPath(dem, Array.from({ length: 37 }, (_, k) => [40, 20 + k] as [number, number]));
    const res = detectGorgeMorphs(path, dem);
    expect(res.some(m => m.morph === '鹤膝')).toBe(true);
  });

  it('束气脱卸：沿脉 600m/高差 10m → 有效；距穴过近 → 无效', () => {
    // 单调缓升 DEM：束气点 r=40 高 120、穴位 r=20 低 110（高差 10m），沿脉 20 格=600m
    const dem = createDEM(80, 70, (c, r) => 100 + 0.5 * r);
    const path = gridPath(dem, Array.from({ length: 51 }, (_, k) => [40, 10 + k] as [number, number]));
    const constriction = gridToCoord(dem, 40, 40);
    const xueFar = gridToCoord(dem, 40, 20);
    const xueNear = gridToCoord(dem, 40, 38);
    const valid = evaluateTuoxie(path, constriction, xueFar, dem);
    expect(valid).not.toBeNull();
    if (!valid) return;
    expect(valid.valid).toBe(true);
    expect(valid.distM).toBeGreaterThanOrEqual(500);
    expect(valid.distM).toBeLessThanOrEqual(700);
    expect(valid.dropM).toBeGreaterThanOrEqual(5);
    const invalid = evaluateTuoxie(path, constriction, xueNear, dem);
    expect(invalid).not.toBeNull();
    if (!invalid) return;
    expect(invalid.valid).toBe(false);
    expect(invalid.distM).toBeLessThan(100);
  });
});

describe('A9 跨块续接 veinRenderStyle', () => {
  it('crossBlock 龙脉半透明虚线（0.2）', () => {
    const normal = veinRenderStyle({ level: 'main' });
    expect(normal.opacity).toBe(0.92);
    const cb = veinRenderStyle({ level: 'main', crossBlock: true });
    expect(cb.opacity).toBe(0.2);
    expect(cb.dashArray).toBe('3,5');
    const cbBranch = veinRenderStyle({ level: 'branch', crossBlock: true });
    expect(cbBranch.opacity).toBe(0.2);
  });
});


describe('R1 过峡自适应阈值与数量上限', () => {
  it('山地大起伏（400m 范围）：自适应阈值抬高，只保留显著过峡', () => {
    // 高程 700→500→620→420→540→340→460→260（每段 ~100m 台阶），范围 ~440m
    const dem = createDEM(30, 60, (_c, r) => {
      const steps = [700, 500, 620, 420, 540, 340, 460, 260];
      const seg = Math.floor(r / 7);
      return steps[Math.min(seg, steps.length - 1)];
    });
    const cells: [number, number][] = [];
    for (let r = 2; r <= 55; r++) cells.push([15, r]);
    const path = gridPath(dem, cells);
    const gorges = detectMultipleGorges(path, dem);
    // 440m 范围 → 自适应阈值 = clamp(440*0.08=35) = 35m；每段 ~100m 落差，每段应检出 1 个
    expect(gorges.length).toBeGreaterThan(0);
    expect(gorges.length).toBeLessThanOrEqual(8);
  });

  it('显式传入阈值时尊重调用方（不覆盖）', () => {
    const dem = createDEM(20, 20, 100);
    const cells: [number, number][] = [];
    for (let r = 2; r <= 17; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    // 显式 dropThreshold=999 → 无任何过峡（调用方定制优先）
    const gorges = detectMultipleGorges(path, dem, 999);
    expect(gorges).toEqual([]);
  });

  it('过峡数量封顶 8 个（剧烈震荡地形防爆炸）', () => {
    // 每 3 行一个 60m 起伏 → 16 个候选，封顶后仅 8 个
    const dem = createDEM(20, 60, (_c, r) => (Math.floor(r / 3) % 2 === 0 ? 300 : 240));
    const cells: [number, number][] = [];
    for (let r = 2; r <= 55; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    const gorges = detectMultipleGorges(path, dem);
    expect(gorges.length).toBeLessThanOrEqual(8);
  });
});

describe('R2 过峡势过滤（看势不看数量）', () => {
  it('单向陡坡非过峡：两侧夹束对称度不足 0.35 时剔除', () => {
    // 一侧从 300 降到 100（单向陡坡），另一侧平缓——min/max 对称度低 → 非束气
    const dem = createDEM(20, 40, (_c, r) => (r < 10 ? 300 : r < 20 ? 100 : 120));
    const cells: [number, number][] = [];
    for (let r = 2; r <= 37; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    const gorges = detectMultipleGorges(path, dem);
    // 单向坡（前 300→100 后 100→120）对称度 < 0.35 → 不判为过峡
    expect(gorges).toEqual([]);
  });

  it('对称夹束谷：两侧均深降且对称 → 判为过峡', () => {
    // 300 → 100（谷底）→ 300，两侧对称 200m 深降
    const dem = createDEM(20, 30, (_c, r) => (r < 12 ? 300 : r < 18 ? 100 : 300));
    const cells: [number, number][] = [];
    for (let r = 3; r <= 26; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    const gorges = detectMultipleGorges(path, dem);
    expect(gorges.length).toBeGreaterThan(0);
  });

  it('山龙大起伏：小谷（相对深度不足）不判为过峡，大谷判为过峡', () => {
    // 高程 700→650→690→640→680→640→660（小起伏段）+ 一段 700→300 大降（真过峡）
    const dem = createDEM(30, 50, (_c, r) => {
      if (r < 20) return [700, 650, 690, 640, 680, 640, 660][r % 7];
      return r < 30 ? 700 - (r - 20) * 40 : 300; // 700→300 大降
    });
    const cells: [number, number][] = [];
    for (let r = 2; r <= 45; r++) cells.push([15, r]);
    const path = gridPath(dem, cells);
    const gorges = detectMultipleGorges(path, dem);
    // 大起伏段（relDepth 足够）判出过峡；小谷相对 400m 范围不显著 → 少报
    expect(gorges.length).toBeGreaterThan(0);
    expect(gorges.length).toBeLessThanOrEqual(4);
  });

  it('平原龙微弱但对称的起伏：低范围下小落差也算过峡（势相对该脉定义）', () => {
    // 高程范围仅 15m（平原），但谷底两侧对称夹束（20→15→20）
    const dem = createDEM(20, 30, (_c, r) => (r < 10 || r >= 16 ? 20 : 15));
    const cells: [number, number][] = [];
    for (let r = 3; r <= 26; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    // 显式小阈值：平原龙势弱，用 3m 落差即可测出束气谷
    const gorges = detectMultipleGorges(path, dem, 3);
    expect(gorges.length).toBeGreaterThan(0);
  });
});
