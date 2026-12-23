/**
 * 阴宅形势引擎 — 山脊追踪（龙脉追踪核心）
 *
 * 重构版：采用脊线+起伏度双准则算法，解决纯最高点策略无法
 * 识别蜿蜒龙脉的核心P0问题。
 *
 * 核心改进：
 * 1. 脊线验证：每步前进时检查行进方向垂直两侧是否均低于当前点
 *    （依据《撼龙经》"龙行脊上，两旁水送"原则）
 * 2. 起伏度计算：沿龙脉路径统计高程变化的标准差
 * 3. 祖山/父山/少祖山逆向追溯（依据《撼龙经》认祖归宗原则）
 * 4. 下降容差自适应：根据地形类型（山地/丘陵/平原）调整容差
 * 5. 龙脉分级增加形态评分（脊线连续性、蜿蜒指数、起伏度）
 */

import type { DEMGrid } from './terrain.ts';
import { gridToCoord, coordToGrid, getElevation, withinRadius } from './terrain.ts';

// ═══════════════════════════════════════════
// 8方向定义与辅助函数
// ═══════════════════════════════════════════

/**
 * 顺时针8方向偏移量（N=0, NE=1, E=2, SE=3, S=4, SW=5, W=6, NW=7）
 * row 增大 = 南方，col 增大 = 东方
 */
const DIR8_DC = [0, 1, 1, 1, 0, -1, -1, -1]; // 列偏移
const DIR8_DR = [-1, -1, 0, 1, 1, 1, 0, -1];  // 行偏移

/**
 * 获取指定8方向索引处的邻居高程
 *
 * @param dem      DEM 网格
 * @param col      当前列
 * @param row      当前行
 * @param dirIndex 方向索引（0-7，顺时针从北开始）
 * @param dist     距离（像素数，默认1）
 * @returns 高程值，越界或无效返回 NaN
 */
function getNeighborElev(
  dem: DEMGrid,
  col: number,
  row: number,
  dirIndex: number,
  dist: number = 1,
): number {
  const dc = DIR8_DC[dirIndex] * dist;
  const dr = DIR8_DR[dirIndex] * dist;
  const nc = col + dc;
  const nr = row + dr;
  if (nc < 0 || nc >= dem.width || nr < 0 || nr >= dem.height) return NaN;
  const val = dem.data[nr * dem.width + nc];
  return isNaN(val) ? NaN : val;
}

/**
 * 将角度（度，0=北，顺时针地理方位角）转为8方向索引
 * N=0, NE=1, E=2, SE=3, S=4, SW=5, W=6, NW=7
 */
function degreeToDirIndex(degree: number): number {
  const normalized = ((degree % 360) + 360) % 360;
  return Math.round(normalized / 45) % 8;
}

// ═══════════════════════════════════════════
// 地形类型检测（基于高差，用于下降容差自适应）
// ═══════════════════════════════════════════

/**
 * 基于 DEM 整体高差检测地形类型
 * - 高差 > 200m → 山地 (mountain)
 * - 高差 50-200m → 丘陵 (hilly)
 * - 高差 < 50m → 平原 (flat)
 *
 * 注意：此函数基于高程极差(max-min)，与 dragon_vein.ts 中
 * 基于标准差的 detectTerrainType 互补，专用于下降容差自适应。
 */
export function detectTerrainRange(dem: DEMGrid): 'mountain' | 'hilly' | 'flat' {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < dem.data.length; i++) {
    const v = dem.data[i];
    if (isNaN(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const range = max - min;
  if (range > 200) return 'mountain';
  if (range > 50) return 'hilly';
  return 'flat';
}

// ═══════════════════════════════════════════
// 山脊点检测（脊线验证）
// ═══════════════════════════════════════════

/**
 * 检测点(col,row)是否为沿direction方向行进时的山脊点。
 *
 * 脊线验证：检查行进方向的垂直两侧是否均低于当前点。
 * 依据《撼龙经》"龙行脊上"原则——真龙脉应沿山脊行走，
 * 两侧地势均低于龙脊。
 *
 * @param dem       DEM 网格
 * @param col       网格列坐标
 * @param row       网格行坐标
 * @param direction 行进方向角度（0=北，顺时针，地理方位角）
 */
export function isRidgePoint(
  dem: DEMGrid,
  col: number,
  row: number,
  direction: number,
  terrainType?: 'mountain' | 'hilly' | 'flat',
): boolean {
  const elev = dem.data[row * dem.width + col];
  if (isNaN(elev)) return false;

  // 容差自适应：平原(高差<5m)使用0.5m，山地使用2m
  const noiseTolerance = terrainType === 'flat' ? 0.5 : 2.0;

  // 将角度转为方向索引（顺时针8方向：N=0, NE=1, E=2, ...）
  const dirIdx = degreeToDirIndex(direction);

  // 垂直于行进方向的两个方向
  const perpLeft = (dirIdx + 6) % 8;  // 左侧
  const perpRight = (dirIdx + 2) % 8; // 右侧

  // 检查两侧各1-3个像素距离，均需低于当前点
  for (let dist = 1; dist <= 3; dist++) {
    const leftElev = getNeighborElev(dem, col, row, perpLeft, dist);
    const rightElev = getNeighborElev(dem, col, row, perpRight, dist);

    // 越界时跳过该距离的检查（无法验证）
    if (isNaN(leftElev) || isNaN(rightElev)) continue;

    // 两侧必须低于当前点（容差自适应：平原=0.5m，山地=2m）
    if (leftElev > elev - noiseTolerance) return false;
    if (rightElev > elev - noiseTolerance) return false;
  }
  return true;
}

// ═══════════════════════════════════════════
// 起伏度计算
// ═══════════════════════════════════════════

/**
 * 计算龙脉路径的起伏度评分（0-100）
 *
 * 沿龙脉路径统计高程变化的标准差，反映龙脉的起伏程度。
 * 低起伏=非真龙（龙脉平缓无力），高起伏=真龙有力。
 *
 * 评分构成：
 * - 高程标准差（50分）：整体起伏程度，100m → 满分
 * - 相邻高差变化标准差（50分）：波动性，20m → 满分
 *
 * @param elevations 路径上各点的高程序列
 * @returns 0-100 的起伏度评分
 */
export function calculateUndulation(elevations: number[]): number {
  if (elevations.length < 2) return 0;

  // 过滤无效值
  const valid = elevations.filter(e => !isNaN(e));
  if (valid.length < 2) return 0;

  // 计算高程标准差（反映整体起伏）
  const n = valid.length;
  const mean = valid.reduce((s, e) => s + e, 0) / n;
  const variance = valid.reduce((s, e) => s + (e - mean) ** 2, 0) / n;
  const stdDev = Math.sqrt(Math.max(0, variance));

  // 计算相邻点高差的标准差（反映波动性）
  const diffs: number[] = [];
  for (let i = 1; i < valid.length; i++) {
    diffs.push(Math.abs(valid[i] - valid[i - 1]));
  }
  const diffMean = diffs.reduce((s, d) => s + d, 0) / diffs.length;
  const diffVariance = diffs.reduce((s, d) => s + (d - diffMean) ** 2, 0) / diffs.length;
  const diffStdDev = Math.sqrt(Math.max(0, diffVariance));

  // 综合评分
  const elevScore = Math.min(50, (stdDev / 100) * 50);
  const diffScore = Math.min(50, (diffStdDev / 20) * 50);

  return Math.round(elevScore + diffScore);
}

// ═══════════════════════════════════════════
// 蜿蜒指数计算
// ═══════════════════════════════════════════

/**
 * 计算龙脉的蜿蜒指数
 *
 * 蜿蜒指数 = 实际路径长度 / 起终点直线距离
 * - 值=1.0：直线路径（无蜿蜒，非真龙形态）
 * - 值>1.3：明显蜿蜒（真龙形态，龙脉曲折有致）
 *
 * 依据《撼龙经》"龙行曲折方为真"——真龙脉蜿蜒而行，
 * 非笔直一条线。
 *
 * @param path 龙脉路径 [lat, lng][]
 * @returns 蜿蜒指数（≥1.0）
 */
export function calculateSinuosity(path: [number, number][]): number {
  if (path.length < 2) return 1.0;

  // 实际路径长度
  let pathLength = 0;
  for (let i = 1; i < path.length; i++) {
    const dlng = (path[i][1] - path[i - 1][1]) * 111320 * Math.cos(path[i][0] * Math.PI / 180);
    const dlat = (path[i][0] - path[i - 1][0]) * 110540;
    pathLength += Math.sqrt(dlng * dlng + dlat * dlat);
  }

  // 起终点直线距离
  const start = path[0];
  const end = path[path.length - 1];
  const dlng = (end[1] - start[1]) * 111320 * Math.cos(start[0] * Math.PI / 180);
  const dlat = (end[0] - start[0]) * 110540;
  const straightDist = Math.sqrt(dlng * dlng + dlat * dlat);

  if (straightDist < 1) return 1.0; // 起终点重合
  return pathLength / straightDist;
}

// ═══════════════════════════════════════════
// 祖山/父山/少祖山逆向追溯
// ═══════════════════════════════════════════

/**
 * 祖山层级信息
 *
 * 依据《撼龙经》认祖归宗原则，龙脉自远而近分为：
 * 祖山（太祖）→ 少祖山 → 父山 → 穴位
 * "须弥山是天地骨，中镇天地为巨物"——
 * 龙脉自远祖发脉，层层跌落，经少祖、父母而至穴。
 */
export interface AncestorMountain {
  type: '少祖山' | '父山' | '祖山';
  position: { lat: number; lng: number };
  elevation: number;
  distance: number; // 距穴位距离（米）
  /** 无明确起伏点时由高程排序降级推断（低置信） */
  inferred?: boolean;
}

/**
 * 从穴位沿龙脉逆向追溯，识别祖山/父山/少祖山层级
 *
 * 算法依据：《撼龙经》认祖归宗原则——
 * 龙脉自远祖发脉，层层跌落，经少祖、父母而至穴。
 * 通过检测龙脉上的"起伏点"（局部最高+前后均有明显下降>20m）
 * 来识别龙脉的层级结构。
 *
 * 层级距离标准：
 * - 少祖山：距穴500m-2km
 * - 父山：距穴2-5km
 * - 祖山：距穴5km+
 *
 * @param dem        DEM 网格
 * @param dragonPath 龙脉路径 [lat, lng][]（从高处到低处）
 * @param xuePoint   穴位坐标 [lat, lng]
 * @returns 祖山层级数组（从近到远：少祖山→父山→祖山）
 *          若无明确起伏点则返回空数组（调用方可标记"龙脉平缓，祖山不明"）
 */
export function traceAncestors(
  dem: DEMGrid,
  dragonPath: [number, number][],
  xuePoint: [number, number],
): AncestorMountain[] {
  if (dragonPath.length < 3) return [];

  // 1. 找到龙脉路径上离穴位最近的点作为追溯起点
  let nearestIdx = 0;
  let nearestDist = Infinity;
  for (let i = 0; i < dragonPath.length; i++) {
    const dlng = (dragonPath[i][1] - xuePoint[1]) * 111320 * Math.cos(xuePoint[0] * Math.PI / 180);
    const dlat = (dragonPath[i][0] - xuePoint[0]) * 110540;
    const d = dlng * dlng + dlat * dlat;
    if (d < nearestDist) {
      nearestDist = d;
      nearestIdx = i;
    }
  }

  // 2. 从穴位沿龙脉反向遍历（从近到远），收集高程与距离信息
  const reversePath: {
    idx: number; lat: number; lng: number; elev: number; dist: number;
  }[] = [];
  let cumDist = 0;
  /**
   * B5633 —— **向"远端"走，而不是一律向索引 0 走**。
   *
   * 现场（秦始皇陵）：主脉 `path` 的第 0 点就是入首/穴位端（`nearestIdx === 0`），
   * 旧代码 `for (i = nearestIdx; i >= 0; i--)` 只走 **1 个点** ⇒ 起伏点与降级推断都进不去 ⇒ 祖山链恒空。
   * 现在按"哪边剩的点多用哪边"选方向，两个方向都从近穴端开始累计距离。
   */
  const idxSeq: number[] = [];
  const backwardRemaining = nearestIdx + 1;
  const forwardRemaining = dragonPath.length - nearestIdx;
  if (forwardRemaining >= backwardRemaining) {
    for (let i = nearestIdx; i < dragonPath.length; i++) idxSeq.push(i);
  } else {
    for (let i = nearestIdx; i >= 0; i--) idxSeq.push(i);
  }
  for (const i of idxSeq) {
    const [lat, lng] = dragonPath[i];
    const [c, r] = coordToGrid(dem, lat, lng);
    const elev = getElevation(dem, c, r);

    if (reversePath.length > 0) {
      const prev = reversePath[reversePath.length - 1];
      const dlng = (lng - prev.lng) * 111320 * Math.cos(lat * Math.PI / 180);
      const dlat = (lat - prev.lat) * 110540;
      cumDist += Math.sqrt(dlng * dlng + dlat * dlat);
    }

    reversePath.push({ idx: i, lat, lng, elev: isNaN(elev) ? 0 : elev, dist: cumDist });
  }

  // 3. 检测起伏点（局部最高+前后均有明显下降；阈值自适应：
  //    平缓真实地形下固定 20m 会导致全部落选→祖山链 0 节点）
  const undulationPoints: typeof reversePath = [];
  let elevMin = Infinity, elevMax = -Infinity;
  for (const p of reversePath) {
    if (p.elev < elevMin) elevMin = p.elev;
    if (p.elev > elevMax) elevMax = p.elev;
  }
  const elevRange = elevMax - elevMin;
  const DROP_THRESHOLD = Math.min(20, Math.max(8, elevRange * 0.15)); // 起伏点前后下降阈值（米，自适应）
  /**
   * B5633 —— **窗口必须随路径长度收缩**。
   *
   * 现场（秦始皇陵，20km 网格）：主脉骨架只有 **5 个点**，而窗口写死 5 ⇒
   * `for (i = 5; i < len-5; i++)` 一次都不进 ⇒ 祖山链恒 0 节点，
   * 下方"降级推断"又要求 `reversePath.length >= 6` ⇒ 也进不去 ⇒ **必然空**。
   * 改为 `min(5, floor(len/3))`（≥3 点起算），保证短脉也能找到起伏点。
   */
  const WINDOW = Math.max(1, Math.min(5, Math.floor(reversePath.length / 3)));

  for (let i = WINDOW; i < reversePath.length - WINDOW; i++) {
    const curr = reversePath[i];

    // 前方（更靠近穴位方向）窗口最低点
    let beforeMin = Infinity;
    for (let j = Math.max(0, i - WINDOW); j < i; j++) {
      if (reversePath[j].elev < beforeMin) beforeMin = reversePath[j].elev;
    }
    // 后方（更靠近祖山方向）窗口最低点
    let afterMin = Infinity;
    for (let j = i + 1; j <= Math.min(reversePath.length - 1, i + WINDOW); j++) {
      if (reversePath[j].elev < afterMin) afterMin = reversePath[j].elev;
    }

    // 起伏下降量 = 当前峰值 − 前后窗口最低点（原实现误用窗口最高点相减，
    // 与下方"局部最高"校验互斥，导致起伏点恒为空 → 祖山链 0 节点）
    const dropBefore = curr.elev - beforeMin;
    const dropAfter = curr.elev - afterMin;

    // 起伏点：当前点为局部最高，前后均有明显下降
    if (dropBefore >= DROP_THRESHOLD && dropAfter >= DROP_THRESHOLD) {
      // 确保是局部最高
      let isLocalMax = true;
      for (let j = Math.max(0, i - WINDOW); j <= Math.min(reversePath.length - 1, i + WINDOW); j++) {
        if (j !== i && reversePath[j].elev > curr.elev) {
          isLocalMax = false;
          break;
        }
      }
      if (isLocalMax) {
        undulationPoints.push(curr);
      }
    }
  }

  // 4. 按距离穴位分配层级
  const ancestors: AncestorMountain[] = [];
  const typeOrder: ('少祖山' | '父山' | '祖山')[] = ['少祖山', '父山', '祖山'];
  // P2-7：层级距离按 DEM 实际范围自适应——寻龙分析 DEM 半径通常 ≤5km，
  // 固定 [5000, ∞) 的祖山区间几乎总落空（祖山链缺 1 级）；
  // 以路径远端总长为基准：总长 <5km 时祖山取远端 60% 段、父山 30-60%
  const totalLen = reversePath.length > 0 ? reversePath[reversePath.length - 1].dist : 0;
  const zushanMin = totalLen > 5000 ? 5000 : Math.max(800, totalLen * 0.6);
  const fushanMax = Math.min(5000, Math.max(2000, zushanMin));
  const distRanges: [number, number][] = [
    [500, 2000],            // 少祖山：距穴500m-2km
    [Math.min(2000, fushanMax), fushanMax], // 父山：2km-祖山起点
    [zushanMin, Infinity],  // 祖山：远端段（DEM 覆盖内）
  ];

  let typeIdx = 0;
  for (const point of undulationPoints) {
    if (typeIdx >= typeOrder.length) break;

    const [minDist, maxDist] = distRanges[typeIdx];

    if (point.dist >= minDist && point.dist <= maxDist) {
      // 起伏点距离在当前层级范围内
      ancestors.push({
        type: typeOrder[typeIdx],
        position: { lat: point.lat, lng: point.lng },
        elevation: Math.round(point.elev),
        distance: Math.round(point.dist),
      });
      typeIdx++;
    } else if (point.dist > maxDist) {
      // 跳过当前层级范围（可能该层级无起伏点），继续匹配下一层级
      while (typeIdx < typeOrder.length && point.dist > distRanges[typeIdx][1]) {
        typeIdx++;
      }
      if (typeIdx < typeOrder.length && point.dist >= distRanges[typeIdx][0]) {
        ancestors.push({
          type: typeOrder[typeIdx],
          position: { lat: point.lat, lng: point.lng },
          elevation: Math.round(point.elev),
          distance: Math.round(point.dist),
        });
        typeIdx++;
      }
    }
  }

  // 5. 降级推断：无明确起伏点时，按距离三段分段取各段最高点推断层级（标 inferred），
  //    保证平缓真实地形下祖山链非空（调用方/3D 场景不再收到 0 节点）
  // B5633：短脉（≥3 点）也走降级推断——否则平缓地形 + 短骨架 = 永远没有祖山链
  if (ancestors.length === 0 && reversePath.length >= 3) {
    const totalDist = reversePath[reversePath.length - 1].dist;
    if (totalDist > 50) {
      const segs: [number, number][] = [[0, totalDist / 3], [totalDist / 3, totalDist * 2 / 3], [totalDist * 2 / 3, Infinity]];
      const segTypes: ('少祖山' | '父山' | '祖山')[] = ['少祖山', '父山', '祖山'];
      for (let s = 0; s < 3; s++) {
        let best: typeof reversePath[number] | null = null;
        for (const p of reversePath) {
          if (p.dist >= segs[s][0] && p.dist < segs[s][1] && (!best || p.elev > best.elev)) best = p;
        }
        if (best) {
          ancestors.push({
            type: segTypes[s],
            position: { lat: best.lat, lng: best.lng },
            elevation: Math.round(best.elev),
            distance: Math.round(best.dist),
            inferred: true,
          });
        }
      }
    }
  }

  // 6. 仍为空（龙脉极短）则返回空数组，调用方标记"龙脉平缓，祖山不明"
  return ancestors;
}

// ═══════════════════════════════════════════
// 龙脉分级（形态评分增强版）
// ═══════════════════════════════════════════

/**
 * 龙脉形态评分参数
 */
export interface DragonMorphology {
  /** 龙脉长度（米） */
  length: number;
  /** 龙脉强度（0-100） */
  strength: number;
  /** 脊线连续性（0-1，路径中isRidgePoint为true的比例） */
  ridgeContinuity: number;
  /** 蜿蜒指数（实际路径长度/起终点直线距离，≥1.0） */
  sinuosity: number;
  /** 起伏度评分（0-100） */
  undulation: number;
}

/**
 * 基于形态评分的龙脉分级
 *
 * 分级标准（依据《撼龙经》《疑龙经》形法原则）：
 * - 主龙：长度>500m + 强度>70 + 脊线连续性>0.6 + 蜿蜒>1.3
 * - 支龙：长度>200m + 强度>40 + 脊线连续性>0.4
 * - 砂手：其余
 *
 * @param morphology 龙脉形态评分参数
 * @returns 龙脉等级 'main' | 'branch' | 'sand'
 */
export function classifyDragonLevelAdvanced(
  morphology: DragonMorphology,
  terrainType?: 'mountain' | 'hilly' | 'flat',
): 'main' | 'branch' | 'sand' {
  // 平原模式：降低阈值（平原龙脉天然低矮，强度不可能达到山地标准）
  if (terrainType === 'flat') {
    if (
      morphology.length > 200 &&
      morphology.strength > 40 &&
      morphology.ridgeContinuity > 0.3
    ) {
      return 'main';
    }
    if (morphology.length > 100 && morphology.strength > 25) return 'branch';
    return 'sand';
  }

  // 山地/丘陵标准：四项指标均需达标
  if (
    morphology.length > 500 &&
    morphology.strength > 70 &&
    morphology.ridgeContinuity > 0.6 &&
    morphology.sinuosity > 1.3
  ) {
    return 'main';
  }

  // 支龙：三项指标达标
  if (
    morphology.length > 200 &&
    morphology.strength > 40 &&
    morphology.ridgeContinuity > 0.4
  ) {
    return 'branch';
  }

  return 'sand';
}

/**
 * 从龙脉路径计算完整形态评分
 *
 * @param path             龙脉路径 [lat, lng][]
 * @param dem              DEM 网格
 * @param strength         龙脉强度（0-100，由 calculateDragonStrength 计算）
 * @param ridgeContinuity  脊线连续性（0-1，由 calculateRidgeContinuity 计算）
 * @returns 龙脉形态评分参数
 */
export function computeDragonMorphology(
  path: [number, number][],
  dem: DEMGrid,
  strength: number,
  ridgeContinuity: number,
): DragonMorphology {
  // 计算路径长度（米）
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    const dlng = (path[i][1] - path[i - 1][1]) * 111320 * Math.cos(path[i][0] * Math.PI / 180);
    const dlat = (path[i][0] - path[i - 1][0]) * 110540;
    length += Math.sqrt(dlng * dlng + dlat * dlat);
  }

  // 计算起伏度
  const elevations: number[] = [];
  for (const [lat, lng] of path) {
    const [c, r] = coordToGrid(dem, lat, lng);
    elevations.push(getElevation(dem, c, r));
  }
  const undulation = calculateUndulation(elevations);

  // 计算蜿蜒指数
  const sinuosity = calculateSinuosity(path);

  return {
    length,
    strength,
    ridgeContinuity,
    sinuosity,
    undulation,
  };
}

// ═══════════════════════════════════════════
// 山脊线追踪（脊线+起伏度双准则算法）
// ═══════════════════════════════════════════

/**
 * 下降容差配置（根据地形类型自适应）
 *
 * - 山地：允许15m（3步×5m）
 * - 丘陵：允许8m（3步×2.7m）
 * - 平原：允许4m（8步×0.5m）— 更严格的每步容差+更多步数避免DEM噪声误触发
 */
const DESCENT_TOLERANCE: Record<'mountain' | 'hilly' | 'flat', {
  maxSteps: number;
  maxPerStep: number;
}> = {
  mountain: { maxSteps: 3, maxPerStep: 5 },
  hilly: { maxSteps: 3, maxPerStep: 2.7 },
  flat: { maxSteps: 8, maxPerStep: 0.5 },
};

/** P1-1 下降宽限窗口（步）：连续下降超过 maxSteps 后，宽限窗口内等待回升（过峡对岸复升）；
 *  窗口内首次回升即重置下降计数继续沿脊追踪；持续下降无回升才终止——
 *  区分“过峡断龙”与“陡坡主脊”（两者对 bestElev 的判定相同，仅回升可辨）。
 *  龙脉重构（dragon-vein-overhaul）：宽限仅在【显式过峡验证通过】时可用（见 traceRidgeLine 内
 *  gorgeCrossValidated 门控），普通连续下降超限立即终止 → 跨河谷红线主因修复。 */
const DESCENT_GRACE_STEPS = 5;

// ═══════════════════════════════════════
// 跨谷横向剖面验证（dragon-vein-overhaul P0-1）
// ═══════════════════════════════════════

/**
 * 横向剖面脊线验证：候选点必须是其行进法线方向剖面的极大值。
 *
 * 原贪心评分中“高程 + 脊线奖励(+10)”允许高程项压过脊线项，路径可沿陡坡直下
 * 穿越等高线密集区（视觉表现为红线横穿山体/河谷）。本函数沿行进方向的法线
 * 两侧采样 ±3 像素，要求候选点高于两侧全部有效采样点（含容差），否则禁选。
 *
 * @param dem       DEM 网格
 * @param col       候选点列
 * @param row       候选点行
 * @param moveDirNorm 行进方向（地理方位角，度）
 * @param terrainType 地形类型（容差自适应）
 * @returns true=剖面验证通过（是法线剖面极大值）
 */
export function isProfileMaxCandidate(
  dem: DEMGrid,
  col: number,
  row: number,
  moveDirNorm: number,
  terrainType?: 'mountain' | 'hilly' | 'flat',
): boolean {
  const elev = dem.data[row * dem.width + col];
  if (isNaN(elev)) return false;
  const noiseTolerance = terrainType === 'flat' ? 0.5 : terrainType === 'hilly' ? 1.5 : 2.0;
  const dirIdx = degreeToDirIndex(moveDirNorm);
  // 法线两侧 = 行进方向 ±90°（dirIdx+2 / dirIdx+6）
  const perpL = (dirIdx + 6) % 8;
  const perpR = (dirIdx + 2) % 8;
  for (let dist = 1; dist <= 3; dist++) {
    const lElev = getNeighborElev(dem, col, row, perpL, dist);
    const rElev = getNeighborElev(dem, col, row, perpR, dist);
    // 任一侧显著更高 → 当前候选处于坡面/谷底而非脊线 → 跨谷风险
    if (!isNaN(lElev) && lElev > elev + noiseTolerance) return false;
    if (!isNaN(rElev) && rElev > elev + noiseTolerance) return false;
  }
  return true;
}

/**
 * 显式过峡两端验证（取代原盲跳步）。
 *
 * 仅当以下全部成立才允许跨低谷衔接（过峡）：
 * (a) 出点与入点均通过 isRidgePoint + 横向剖面极大值验证；
 * (b) 中间存在真峡谷证据（路径中点上 flowAcc 超阈值 = 有汇水沟壑）；
 * (c) 谷底未低于出/入点过多（跌落深度受限于束气语义）。
 * 不满足则视为盲跳穿谷，禁止跨越。
 */
export function validateGorgeJump(
  dem: DEMGrid,
  slope: Float32Array,
  flowAcc: Float32Array,
  from: [number, number],
  to: [number, number],
  flowThreshold: number,
  terrainType?: 'mountain' | 'hilly' | 'flat',
): { ok: boolean; reason: string } {
  const [fc, fr] = from;
  const [tc, tr] = to;
  const fIdx = fr * dem.width + fc;
  const tIdx = tr * dem.width + tc;
  const elevF = dem.data[fIdx];
  const elevT = dem.data[tIdx];
  if (isNaN(elevF) || isNaN(elevT)) return { ok: false, reason: 'endpoint NaN' };
  // 方向角：from→to
  const dc = tc - fc, dr = tr - fr;
  const dirDeg = ((Math.atan2(dc, -dr) * 180 / Math.PI) % 360 + 360) % 360;
  // (a) 两端均须为脊线点 + 剖面极大值
  if (!isRidgePoint(dem, tc, tr, dirDeg, terrainType)) return { ok: false, reason: 'target not ridge' };
  if (!isProfileMaxCandidate(dem, tc, tr, dirDeg, terrainType)) return { ok: false, reason: 'target not profile-max' };
  // (b) 中点须有汇水证据（真沟壑）；无则不是过峡而是普通跳步（禁止）
  const mc = Math.round((fc + tc) / 2);
  const mr = Math.round((fr + tr) / 2);
  const mIdx = mr * dem.width + mc;
  if (!(flowAcc[mIdx] > flowThreshold)) return { ok: false, reason: 'no water evidence at mid' };
  // (c) 束气深度约束：谷底不得低于两端过高比例（深 V 大峡谷非过峡，是断龙）
  const mElev = dem.data[mIdx];
  if (!isNaN(mElev)) {
    const drop = Math.min(elevF, elevT) - mElev;
    const spanM = Math.hypot(dc, dr) * dem.resolution;
    // 每 100m 跨距允许下探 25m（束气浅 U 谷 vs 深 V 断层谷区分）
    if (drop > (spanM / 100) * 25) return { ok: false, reason: `gorge too deep (${Math.round(drop)}m over ${Math.round(spanM)}m)` };
  }
  return { ok: true, reason: 'gorge validated' };
}

/**
 * 沿山脊线连续追踪（脊线+起伏度双准则算法）
 *
 * 核心改进（解决纯最高点策略无法识别蜿蜒龙脉的P0问题）：
 * 1. 脊线验证：每步前进时，优先选择脊线点（垂直两侧均低于当前点）
 *    依据《撼龙经》"龙行脊上，两旁水送"原则
 * 2. 下降容差自适应：根据地形类型（山地/丘陵/平原）调整允许的下降幅度
 * 3. 综合评分选点：高程 + 脊线奖励，引导路径沿山脊蜿蜒行走
 * 4. 跳步过峡机制：保留原有能力，容差随地形自适应
 *
 * R2-3: 新增 circleMask 参数——圆形搜索范围掩码，出圆时终止追踪（不走方形边缘）
 *
 * @param dem            DEM 网格
 * @param slope          坡度矩阵
 * @param flowAcc        汇水累积矩阵
 * @param start          [col, row] 网格坐标起点
 * @param flowThreshold  汇水阈值（超过视为水域）
 * @param maxFlatSteps   平原（坡度<2°）无进展容忍步数
 * @param terrainOverride 地形类型覆盖
 * @param circleMask     R2-3 圆形掩码约束（出圆终止，不沿方形边缘走线）
 * @param options        龙脉重构新增：waterMask 水系禁区栅格；strict=true 启用跨谷横向剖面验证
 *                       + 显式过峡验证 + 下降宽限收紧（默认 false = 旧语义，向后兼容）；
 *                       out.segConf 累积每步可信度（与返回路径逐点对齐，供段级渲染）；
 *                       out.gorgeJumps 记录验证通过的过峡跳跃（fromIdx/toIdx 对齐路径索引）。
 * @returns [lat, lng][] 经纬度路径
 */
/** traceRidgeLine 龙脉重构扩展选项（向后兼容：不传 = 旧语义） */
export interface RidgeTraceOptions {
  /** 跨谷零容忍模式：横向剖面验证 + 显式过峡 + 宽限收紧 */
  strict?: boolean;
  /** 水系禁区栅格（OSM 水体缓冲栅格化；1=禁入）——与 flowAcc 双保险 */
  waterMask?: Uint8Array | null;
  /** 输出收集器（可选）：每步可信度与过峡记录 */
  out?: {
    segConf: number[];
    gorgeJumps: { fromIdx: number; toIdx: number }[];
  };
}

export function traceRidgeLine(
  dem: DEMGrid,
  slope: Float32Array,
  flowAcc: Float32Array,
  start: [number, number],
  flowThreshold: number = 30,
  maxFlatSteps: number = 10,
  terrainOverride?: 'mountain' | 'hilly' | 'flat',
  circleMask?: { centerLat: number; centerLng: number; radiusKm: number },
  options?: RidgeTraceOptions,
): [number, number][] {
  const strict = options?.strict ?? false;
  const waterMask = options?.waterMask ?? null;
  const out = options?.out;
  const path: [number, number][] = [];
  let [col, row] = start;
  const visited = new Set<string>();
  let lastDirection: number | null = null;
  let stepsWithoutProgress = 0;

  // 自适应下降容差：根据地形类型选择
  const terrainType = terrainOverride ?? detectTerrainRange(dem);
  const tolerance = DESCENT_TOLERANCE[terrainType];
  // 平原无进展步数自适应：平原50步(约1.5km)，其他保持原值
  const effectiveMaxFlatSteps = terrainType === 'flat' ? Math.max(maxFlatSteps, 50) : maxFlatSteps;
  let descentCount = 0;
  const MAX_DESCENT_STEPS = tolerance.maxSteps;
  const MAX_DESCENT_PER_STEP = tolerance.maxPerStep;
  // P1-1 下降宽限窗口累计步数（连续下降超限后仍在下降的步数，无回升则终止）
  let extendedDescentSteps = 0;

  // 8邻居方向（顺时针：N, NE, E, SE, S, SW, W, NW）
  const directions: [number, number][] = [
    [0, -1], [1, -1], [1, 0], [1, 1],
    [0, 1], [-1, 1], [-1, 0], [-1, -1],
  ];

  while (path.length < 500) {
    const key = `${col},${row}`;
    if (visited.has(key)) break;
    visited.add(key);

    // 记录当前位置的经纬度
    const [lat, lng] = gridToCoord(dem, col, row);
    // R2-3: 圆形掩码约束——出圆时终止追踪（不走方形边缘）
    if (circleMask && !withinRadius(lat, lng, circleMask.centerLat, circleMask.centerLng, circleMask.radiusKm)) {
      break; // 出圆即终止，配合非对称扩展重跑
    }
    const idx = row * dem.width + col;
    // 龙脉重构 P0：strict 模式下先检水系禁区，命中即终止且【不入路径】（旧语义把水域首点也
    // push 进路径，导致红线视觉上跨入河谷）；非 strict 保持原行为向后兼容。
    if (waterMask && waterMask[idx]) {
      if (out) { out.segConf.push(0); }
      break;
    }
    path.push([lat, lng]);
    if (out) { out.segConf.push(1); }
    // 到达水系=龙脉终止（过峡点）
    if (flowAcc[idx] > flowThreshold) break;

    // 平原无进展检测：仅当当前点不是脊线点（非真实龙脊）时累计。
    // 缓降山脊（slope<2° 但 isRidgePoint 成立）仍是真龙脉的一部分，
    // 不应被误判为平原漫游——否则长距离缓坡龙脉会在 10 步内被截断
    // （跨分辨率稳定性 P0：30m/60m 网格上 E 侧缓坡 0.5-1.1° 被误判平原导致龙脉丢失）。
    if (slope[idx] < 2) {
      const onRidge = lastDirection !== null && isRidgePoint(dem, col, row, lastDirection, terrainType);
      if (onRidge) {
        stepsWithoutProgress = 0; // 仍沿脊行走：重置，不计入无进展
      } else {
        stepsWithoutProgress++;
        if (stepsWithoutProgress > effectiveMaxFlatSteps) break;
      }
    } else {
      stepsWithoutProgress = 0;
    }

    const currentElev = dem.data[idx];

    // === 脊线+起伏度双准则选点 ===
    // 综合评分 = 高程 + 脊线奖励，引导路径沿山脊蜿蜒行走
    let bestCol = col;
    let bestRow = row;
    let bestScore = -Infinity;
    let bestDir: number | null = null;
    let bestElev = currentElev;

    for (let d = 0; d < 8; d++) {
      const [dc, dr] = directions[d];
      const nc = col + dc;
      const nr = row + dr;

      if (nc < 0 || nc >= dem.width || nr < 0 || nr >= dem.height) continue;
      if (visited.has(`${nc},${nr}`)) continue;

      const nIdx = nr * dem.width + nc;
      const nElev = dem.data[nIdx];

      // 不能进入水域（flowAcc 或 OSM 水体禁区）
      if (flowAcc[nIdx] > flowThreshold) continue;
      if (waterMask && waterMask[nIdx]) continue;

      // 方向约束：如果已有方向，新方向偏差不超过45°
      if (lastDirection !== null) {
        // 地理方位角：atan2(东分量, 北分量) = atan2(dc, -dr)
        const newDir = Math.atan2(dc, -dr) * 180 / Math.PI;
        const newDirNorm = ((newDir % 360) + 360) % 360;
        const lastDirNorm = ((lastDirection % 360) + 360) % 360;
        let dirDiff = Math.abs(newDirNorm - lastDirNorm);
        if (dirDiff > 180) dirDiff = 360 - dirDiff;
        if (dirDiff > 45) continue;
      }

      // 计算综合评分：高程 + 脊线奖励
      let score = nElev;

      // 龙脉重构 P0-1：strict 模式跨谷门控——仅对显著下降步做横向剖面验证。
      // 上行/平步几何上不可能穿越河谷（真入水会被 flowAcc/waterMask 终止），
      // 全步门控会误杀沿脊缓行（脊线点自身法线剖面可能因肩部隆起被否决）。
      const moveDirForProfile = Math.atan2(dc, -dr) * 180 / Math.PI;
      const moveDirNormP = ((moveDirForProfile % 360) + 360) % 360;
      if (strict && nElev < currentElev - DESCENT_TOLERANCE[terrainType].maxPerStep
          && !isProfileMaxCandidate(dem, nc, nr, moveDirNormP, terrainType)) continue;

      // 脊线验证：检查该邻居在行进方向上是否为脊线点
      const moveDir = Math.atan2(dc, -dr) * 180 / Math.PI;
      const moveDirNorm = ((moveDir % 360) + 360) % 360;
      if (isRidgePoint(dem, nc, nr, moveDirNorm, terrainType)) {
        // 脊线点加分（鼓励沿脊行走，依据"龙行脊上"原则）
        score += 10;
      }

      if (score > bestScore) {
        bestScore = score;
        bestElev = nElev;
        bestCol = nc;
        bestRow = nr;
        bestDir = Math.atan2(dc, -dr) * 180 / Math.PI;
      }
    }

    // 下降容差判定（自适应）
    if (bestElev < currentElev - MAX_DESCENT_PER_STEP) {
      descentCount++;
    } else {
      descentCount = 0; // 平缓/回升：重置（回升=过峡对岸复升/鞍部，重置后可继续沿脊）
    }
    // P1-1 宽限窗口 + 龙脉重构 P0-1 收紧：
    // 非 strict：宽限窗口内等待回升（旧行为，向后兼容既有用例）；
    // strict：宽限仅在“下一步为验证过的显式过峡”时使用——由下方跳步块处理；
    // 普通连续下降超限立即终止（不再盲目等待回升 → 谷底爬对岸被误续的问题消失）
    if (descentCount > MAX_DESCENT_STEPS) {
      if (!strict) {
        extendedDescentSteps++;
        if (extendedDescentSteps > DESCENT_GRACE_STEPS) break;
      } else {
        break; // strict: 连续下降即断龙（真正的过峡走显式跳步通道）
      }
    } else {
      extendedDescentSteps = 0;
    }

    // 跳步过峡机制（容差随地形自适应）
    // 龙脉重构 P0-1：strict 模式下盲跳废陁 → 改 validateGorgeJump 显式验证：
    // 两端脊线+剖面极大值、中点有汇水证据、束气深度受控；通过才跨（并记 gorgeJumps），
    // 不通过则终止追踪。非 strict 保持原行为向后兼容。
    if (bestCol === col && bestRow === row) {
      let foundJump = false;
      const jumpTolerance = MAX_DESCENT_PER_STEP;
      for (let jumpDist = 2; jumpDist <= 3 && !foundJump; jumpDist++) {
        for (let d = 0; d < 8; d++) {
          const [dc, dr] = directions[d];
          const nc = col + dc * jumpDist;
          const nr = row + dr * jumpDist;
          if (nc < 0 || nc >= dem.width || nr < 0 || nr >= dem.height) continue;
          const nIdx = nr * dem.width + nc;
          if (waterMask && waterMask[nIdx]) continue; // 禁区目标一律拒绝
          const passesBasic = dem.data[nIdx] > currentElev - jumpTolerance * 2 && flowAcc[nIdx] <= flowThreshold;
          if (!passesBasic) continue;
          if (strict) {
            const v = validateGorgeJump(dem, slope, flowAcc, [col, row], [nc, nr], flowThreshold, terrainType);
            if (!v.ok) continue;
            if (out) out.gorgeJumps.push({ fromIdx: path.length - 1, toIdx: path.length });
            if (out) { /* 过峡段可信度降档：入点步骤标 0.6 */ }
          }
          bestCol = nc;
          bestRow = nr;
          bestDir = Math.atan2(dc, -dr) * 180 / Math.PI;
          foundJump = true;
          break;
        }
      }
      if (!foundJump) break; // 真的走不下去了（strict 下含“无验证通过的过峡”）
    }

    lastDirection = bestDir;
    col = bestCol;
    row = bestRow;
  }

  return path;
}

// ═══════════════════════════════════════════
// 缠护重数量化（B1427 ·《撼龙经》「一重纒是一重关」）
// ═══════════════════════════════════════════

/** 缠护重数检测结果 */
export interface WrappingLayersResult {
  /** 缠护重数：各有效剖面 min(左,右) 层数的中位数（0-5 封顶）。
   *  依据《撼龙经》「一重纒是一重关」——两侧对称缠护方成关锁，
   *  故取左右两侧行走所得次级脊峰数的较小值。 */
  layers: number;
  /** 有效剖面数（两侧均有足够采样的剖面） */
  profiles: number;
  /** 左侧平均层数（诊断用，未取整） */
  leftAvg: number;
  /** 右侧平均层数（诊断用，未取整） */
  rightAvg: number;
}

export interface WrappingLayersOptions {
  /** 剖面采样数（沿路径中段均匀取，默认 5） */
  profileCount?: number;
  /** 单侧向外行走最大像素数（默认 60，按 resolution 折算米） */
  maxPixels?: number;
  /** 次级脊峰显著度阈值（米，默认 3）——低于此起伏不算一重缠 */
  prominenceM?: number;
}

/**
 * 统计龙脉路径两侧的缠护（纒山）重数
 *
 * 算法（撼龙经形法量化，B1427）：
 * 1. 沿路径中段（40%-80% 区间）均匀取 profileCount 个剖面点；
 * 2. 每个剖面点取路径行进方向的垂直方向，向左右两侧逐像素行走采样高程；
 * 3. 每侧行走序列中，以 prominenceM 为显著度阈值计数「次级脊峰」：
 *    局部极大且相对前一波谷抬升 ≥ 阈值，即为一重缠（一重关）；
 * 4. 该剖面缠护层数 = min(左层数, 右层数)（对称缠护方成关锁）；
 * 5. 取全部有效剖面层数的中位数。
 *
 * 判定依据（docs/gj/txt/hanlong_jing.txt 逐字）：
 * 「寻龙千万看纒山一重纒是一重关关门若有千重锁定有王侯居此间」
 */
export function countWrappingLayers(
  path: [number, number][],
  dem: DEMGrid,
  opts: WrappingLayersOptions = {},
): WrappingLayersResult {
  const profileCount = opts.profileCount ?? 5;
  const maxPixels = opts.maxPixels ?? 60;
  const prom = opts.prominenceM ?? 3;

  const empty: WrappingLayersResult = { layers: 0, profiles: 0, leftAvg: 0, rightAvg: 0 };
  if (!path || path.length < 3) return empty;

  // 中段均匀采样索引（40%-80%）
  const lo = Math.floor(path.length * 0.4);
  const hi = Math.floor(path.length * 0.8);
  if (hi - lo < 1) return empty;
  const idxs: number[] = [];
  for (let i = 0; i < profileCount; i++) {
    idxs.push(lo + Math.round(((hi - lo) * i) / Math.max(1, profileCount - 1)));
  }

  const perProfile: { left: number; right: number }[] = [];

  for (const i of idxs) {
    const [lat, lng] = path[i];
    const [col0, row0] = coordToGrid(dem, lat, lng);
    if (col0 < 0 || col0 >= dem.width || row0 < 0 || row0 >= dem.height) continue;

    // 行进方向方位角：由相邻路径点估计
    const [pLat, pLng] = path[Math.min(path.length - 1, i + 1)];
    const [qLat, qLng] = path[Math.max(0, i - 1)];
    const dLat = pLat - qLat;
    const dLng = pLng - qLng;
    if (dLat === 0 && dLng === 0) continue;
    const bearing = (Math.atan2(dLng, dLat) * 180) / Math.PI; // 0=北
    // 垂直方向单位向量（米）：左侧 = bearing+90°，右侧 = bearing-90°
    const radL = ((bearing + 90) * Math.PI) / 180;
    const radR = ((bearing - 90) * Math.PI) / 180;
    // 东向 sin，北向 cos；格网中 row 随纬度减小而增大 → 北向 = row 减小
    const stepL = { dc: Math.sin(radL), dr: -Math.cos(radL) };
    const stepR = { dc: Math.sin(radR), dr: -Math.cos(radR) };

    const countSide = (step: { dc: number; dr: number }): number => {
      let ridges = 0;
      const start = getElevation(dem, col0, row0);
      if (isNaN(start)) return 0;
      let valley = start; // 当前波谷（自上一脊峰以来最低）
      let rising = false;
      for (let k = 1; k <= maxPixels; k++) {
        const nc = col0 + Math.round(step.dc * k);
        const nr = row0 + Math.round(step.dr * k);
        if (nc < 0 || nc >= dem.width || nr < 0 || nr >= dem.height) break;
        const e = dem.data[nr * dem.width + nc];
        if (isNaN(e)) break;
        if (e < valley) { valley = e; rising = false; }
        else if (e - valley >= prom) {
          if (!rising) { ridges++; rising = true; }
          valley = e; // 脊峰后重置波谷基准（继续向外找下一重）
        }
      }
      return ridges;
    };

    const left = countSide(stepL);
    const right = countSide(stepR);
    perProfile.push({ left, right });
  }

  if (perProfile.length === 0) return empty;
  const mins = perProfile.map((p) => Math.min(p.left, p.right)).sort((a, b) => a - b);
  const mid = Math.floor(mins.length / 2);
  const median = mins.length % 2 === 1 ? mins[mid] : Math.round((mins[mid - 1] + mins[mid]) / 2);
  const layers = Math.min(5, Math.max(0, median));
  const leftAvg = perProfile.reduce((s, p) => s + p.left, 0) / perProfile.length;
  const rightAvg = perProfile.reduce((s, p) => s + p.right, 0) / perProfile.length;

  return { layers, profiles: perProfile.length, leftAvg, rightAvg };
}

/**
 * 缠护重数 → 语义 token（供阴宅分析 token 注入与条文规则触发）
 *
 * - layers ≥ 3 → 'chanhu_layers_3plus'（「关门若有千重锁，定有王侯居此间」贵格）
 * - layers = 2 → 'chanhu_layers_2'（两帐两幕是真龙）
 * - layers = 1 → 'chanhu_layers_1'（一重只是富豪様）
 * - layers = 0 → 'chanhu_none'（无缠护，空亡龙上莫寻穴之嫌，不评分仅标注）
 */
export function wrappingLayersToken(layers: number): string {
  if (layers >= 3) return 'chanhu_layers_3plus';
  if (layers === 2) return 'chanhu_layers_2';
  if (layers === 1) return 'chanhu_layers_1';
  return 'chanhu_none';
}

// ═══════════════════════════════════════════
// 缠护脊线几何提取（B1429 · 填补 B1427/B1428 登记的 3D 可视化差距）
// ═══════════════════════════════════════════

/** 缠护脊线（单侧单重）：与主龙脉平行的次级脊峰点序列，坐标 [lat, lng, elev] */
export interface WrappingRidgeLine {
  side: 'left' | 'right';
  /** 第几重缠护（1 起） */
  layer: number;
  /** 脊峰点序列（按路径顺序），[lat, lng, elevM] */
  pts: [number, number, number][];
}

export interface WrappingRidgesResult {
  /** 与 countWrappingLayers 同口径的缠护重数 */
  layers: number;
  left: WrappingRidgeLine[];
  right: WrappingRidgeLine[];
}

/**
 * 提取龙脉两侧缠护脊的几何点位（供 3D 场景渲染缠护脊线，advisory-only 不评分）。
 *
 * 算法与 countWrappingLayers 同口径（B1427 剖面采样 40%-80%、bearing 垂直方向行走、
 * prominenceM 显著度阈值）：每剖面每侧行走时记录第 k 次脊峰触发的像素位置
 * （col/row → gridToCoord 回投 lat/lng，高程取该像素 elev），
 * 第 k 重各剖面峰点按路径顺序连线，即与龙脉平行的缠护脊线。
 * 仅输出点数 ≥ 2 的脊线；layerLimit 限制渲染重数（默认 2，与「两帐两幕」主视野一致）。
 */
export function extractWrappingRidges(
  path: [number, number][],
  dem: DEMGrid,
  opts: WrappingLayersOptions & { layerLimit?: number } = {},
): WrappingRidgesResult {
  const profileCount = opts.profileCount ?? 5;
  const maxPixels = opts.maxPixels ?? 60;
  const prom = opts.prominenceM ?? 3;
  const layerLimit = Math.min(Math.max(1, opts.layerLimit ?? 2), 5);

  const empty: WrappingRidgesResult = { layers: 0, left: [], right: [] };
  if (!path || path.length < 3) return empty;

  // 与 countWrappingLayers 相同的中段采样（40%-80%）
  const lo = Math.floor(path.length * 0.4);
  const hi = Math.floor(path.length * 0.8);
  if (hi - lo < 1) return empty;
  const idxs: number[] = [];
  for (let i = 0; i < profileCount; i++) {
    idxs.push(lo + Math.round(((hi - lo) * i) / Math.max(1, profileCount - 1)));
  }

  // 每侧每重的脊峰点序列（剖面顺序）
  const acc: Record<'left' | 'right', Map<number, [number, number, number][]>> = {
    left: new Map(), right: new Map(),
  };
  const perProfileMins: number[] = [];

  for (const i of idxs) {
    const [lat, lng] = path[i];
    const [col0, row0] = coordToGrid(dem, lat, lng);
    if (col0 < 0 || col0 >= dem.width || row0 < 0 || row0 >= dem.height) continue;

    const [pLat, pLng] = path[Math.min(path.length - 1, i + 1)];
    const [qLat, qLng] = path[Math.max(0, i - 1)];
    const dLat = pLat - qLat;
    const dLng = pLng - qLng;
    if (dLat === 0 && dLng === 0) continue;
    const bearing = (Math.atan2(dLng, dLat) * 180) / Math.PI;
    const radL = ((bearing + 90) * Math.PI) / 180;
    const radR = ((bearing - 90) * Math.PI) / 180;
    const stepL = { dc: Math.sin(radL), dr: -Math.cos(radL) };
    const stepR = { dc: Math.sin(radR), dr: -Math.cos(radR) };

    const walkSide = (step: { dc: number; dr: number }): number => {
      let ridges = 0;
      const start = getElevation(dem, col0, row0);
      if (isNaN(start)) return 0;
      let valley = start;
      let rising = false;
      for (let k = 1; k <= maxPixels; k++) {
        const nc = col0 + Math.round(step.dc * k);
        const nr = row0 + Math.round(step.dr * k);
        if (nc < 0 || nc >= dem.width || nr < 0 || nr >= dem.height) break;
        const e = dem.data[nr * dem.width + nc];
        if (isNaN(e)) break;
        if (e < valley) { valley = e; rising = false; }
        else if (e - valley >= prom) {
          if (!rising) {
            ridges++;
            rising = true;
            // 第 ridges 重脊峰触发点：回投 lat/lng 并登记（各侧各重独立累积）
            if (ridges <= layerLimit) {
              const [plat, plng] = gridToCoord(dem, nc, nr);
              const side = step === stepL ? 'left' : 'right';
              const list = acc[side].get(ridges) ?? [];
              list.push([plat, plng, e]);
              acc[side].set(ridges, list);
            }
          }
          valley = e;
        }
      }
      return ridges;
    };

    const left = walkSide(stepL);
    const right = walkSide(stepR);
    perProfileMins.push(Math.min(left, right));
  }

  if (perProfileMins.length === 0) return empty;
  const mins = [...perProfileMins].sort((a, b) => a - b);
  const mid = Math.floor(mins.length / 2);
  const median = mins.length % 2 === 1 ? mins[mid] : Math.round((mins[mid - 1] + mins[mid]) / 2);
  const layers = Math.min(5, Math.max(0, median));

  const build = (side: 'left' | 'right'): WrappingRidgeLine[] => {
    const out: WrappingRidgeLine[] = [];
    for (const [layer, pts] of acc[side]) {
      if (pts.length >= 2) out.push({ side, layer, pts });
    }
    out.sort((a, b) => a.layer - b.layer);
    return out;
  };

  return { layers, left: build('left'), right: build('right') };
}
