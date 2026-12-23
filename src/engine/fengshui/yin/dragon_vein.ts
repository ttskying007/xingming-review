/**
 * 阴宅形势引擎 — 来龙识别
 *
 * 基于 DEM 提取山脊线（龙脉），判定龙脉等级、
 * 计算龙脉强度及分析来龙走向。
 * 支持山区（峰值追踪）和平原（平洋龙法，以水定龙）。
 */

import type { ApproachPatternInfo, CurtainSpreadInfo, DragonVein, DragonVeinFeatures, DragonRouteFeature, DragonRouteInfo, DragonShiInfo, GorgeMorphInfo, SevenEssentialsItem, SevenEssentialsResult, TuoxieInfo, WaterFeature } from '../types.ts';
import type { DEMGrid } from './terrain.ts';
import {
  getElevation,
  gridDistance,
  bearingBetween,
  degreeToMountain,
  gridToCoord,
  coordToGrid,
  computeSlope,
  computeFlowAccumulation,
  sampleElevationAt,
} from './terrain.ts';
import { traceRidgeLine, isRidgePoint, calculateSinuosity, calculateUndulation, type RidgeTraceOptions } from './dragon_vein_trace.ts';
export { isRidgePoint } from './dragon_vein_trace.ts';
import { detectKaizhang } from './dragon_classify.ts';
import { classifyNineStarPeak } from './nine_star_peaks.ts';
import { assessPlainDragonLaw } from './plain_dragon_law.ts';

// ═══════════════════════════════════════════
// 局部峰值检测
// ═══════════════════════════════════════════

/**
 * 找到所有局部峰值作为龙脉起点
 * 使用 5×5 窗口检测，并按汇水面积排序（优先高汇水峰值）
 * @param dem       DEM 网格
 * @param flowAcc   汇水累积矩阵
 * @param threshold 最低阈值（平原用低值 3，山区用默认 5）
 */
function findLocalPeaks(
  dem: DEMGrid,
  flowAcc: Float32Array,
  threshold: number = 5,
): [number, number][] {
  const { width, height } = dem;
  const peaks: { col: number; row: number; acc: number }[] = [];

  // 窗口大小根据网格尺寸自适应（避免小网格中窗口占比过大）
  const windowRadius = Math.max(1, Math.min(2, Math.floor(Math.min(width, height) / 10)));
  // 搜索步长恒定 1（节点稳定性核心修复）：峰值检测的搜索密度与 DEM 分辨率解耦。
  // 若按分辨率自适应步长（小网格 1、大网格 3），同一物理峰顶在 30/60/90m 网格下
  // 可能落在或错过搜索格点，局部峰检测退化为浮点噪声 → 龙脉起点随机漂移、
  // "节点时多时少"。全格点扫描 + 窗口半径自适应，成本可控（≤30 万格 × 25 邻域比较）。
  const step = 1;

  for (let r = threshold; r < height - threshold; r += step) {
    for (let c = threshold; c < width - threshold; c += step) {
      const elev = getElevation(dem, c, r);
      if (isNaN(elev)) continue;
      let isPeak = true;
      for (let dr = -windowRadius; dr <= windowRadius && isPeak; dr++) {
        for (let dc = -windowRadius; dc <= windowRadius && isPeak; dc++) {
          if (dr === 0 && dc === 0) continue;
          const ne = getElevation(dem, c + dc, r + dr);
          if (!isNaN(ne) && ne > elev) isPeak = false;
        }
      }
      if (isPeak) {
        // 平台峰过滤（防幻影龙脉）：3×3 邻域高程极差 < 0.5m 判定为平坦平台。
        // 真实地形平坦区（平原/湖泊/梯田）在 Float32 下接近常数，5×5 窗口内
        // "无严格更高邻居"判定易被浮点精度触发 → 幻影局部峰 → 幻影龙脉
        // （节点"时多时少"根因之一：平台行伪峰随分辨率/对齐变化而增减）。
        // 平台上的"峰"无寻龙意义（无下降趋势，追不出真脉），直接丢弃。
        const FLAT_PEAK_ELEV_RANGE = 0.5; // 米（90m×90m 内高差 < 0.5m ≈ 坡度 < 0.3°）
        let lo = Infinity;
        let hi = -Infinity;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const ne = getElevation(dem, c + dc, r + dr);
            if (isNaN(ne)) continue;
            if (ne < lo) lo = ne;
            if (ne > hi) hi = ne;
          }
        }
        if (hi - lo < FLAT_PEAK_ELEV_RANGE) continue;
        const idx = r * width + c;
        peaks.push({ col: c, row: r, acc: flowAcc[idx] });
      }
    }
  }

  // 按汇水面积降序（重要山峰优先）
  peaks.sort((a, b) => b.acc - a.acc);

  // 峰值去抖（节点稳定性）：非极大抑制——按汇水降序贪心保留，抑制切比雪夫
  // 距离 ≤2 格（约 60-180m）内的邻近峰，消除同一山脊上随 DEM 分辨率流动的重复峰
  const MIN_PEAK_SPACING = 2;
  const kept: { col: number; row: number; acc: number }[] = [];
  for (const p of peaks) {
    if (kept.some(k => Math.abs(k.col - p.col) <= MIN_PEAK_SPACING && Math.abs(k.row - p.row) <= MIN_PEAK_SPACING)) continue;
    kept.push(p);
  }
  return kept.map(p => [p.col, p.row] as [number, number]);
}

// ═══════════════════════════════════════════
// 龙脉提取
// ═══════════════════════════════════════════

/**
 * 基于 DEM 提取山脊线（龙脉）
 * 算法：找到局部峰值，沿山脊线向下追踪，直到到达水系或平原
 */
export function extractDragonVeins(
  dem: DEMGrid,
  opts: {
    minPathMeters?: number;
    minShortMeters?: number;
    strict?: boolean;
    waterMask?: Uint8Array | null;
    /** P2 主干合并调参/测试缝：透传 mergeSameRidgeVeins（developer_note：
     *  测试用 {endpointGapM:0.001, containFraction:1.001} 可等效关闭合并取"合并前"基线） */
    ridgeMergeOpts?: RidgeMergeOptions;
  } = {},
): DragonVein[] {
  const slope = computeSlope(dem);
  const flowAcc = computeFlowAccumulation(dem);
  // 龙脉重构 P0-1：strict（跨谷零容忍）+ OSM 水系禁区透传
  const chainOpts: RidgeTraceOptions | undefined = opts.strict || opts.waterMask
    ? { strict: opts.strict ?? false, waterMask: opts.waterMask ?? null }
    : undefined;

  // 步骤1：找到所有局部峰值作为龙脉起点
  const peaks = findLocalPeaks(dem, flowAcc);

  // 步骤2：从每个峰值沿山脊线向下追踪
  const veins: DragonVein[] = [];
  const visitedGlobal = new Set<number>();

  // 根据网格分辨率自适应阈值
  const resolution = dem.resolution;
  // 汇水阈值随分辨率增大而降低（粗分辨率下汇水像素更少）
  const flowThreshold = Math.max(5, Math.round(30 * 90 / Math.max(resolution, 90)));
  // P1-3 两级门槛：短支龙（≥minShortMeters=150m 或 ≥4 点）保留为 branch/sand 候选，
  // 不再被 2km 硬门槛整体丢弃（此前 500m-2km 真实短支龙在提取阶段被丢弃 → 山地“只有长脊、支龙稀少”）
  const minShortPathLength = Math.max(4, Math.round((opts.minShortMeters ?? 150) / resolution));
  // 平原坡度无进展容忍步数
  const maxFlatSteps = Math.max(5, Math.round(10 * 90 / Math.max(resolution, 90)));

  // 根据地形类型自适应追踪参数
  const terrainType = detectTerrainType(dem);

  for (const peak of peaks) {
    const key = peak[1] * dem.width + peak[0];
    if (visitedGlobal.has(key)) continue;

    // R15-T1.1 链式追溯：主脉入口由单峰追踪升级为链式（复用 traceAncestors 逆向逻辑正向化），
    // 确保 祖山→少祖→父山→穴位 完整链路；再走保留制不硬截断（祖山段不丢）
    const { path: tracedPath, chainLinks } = chainTraceDragon(dem, slope, flowAcc, peak, flowThreshold, maxFlatSteps, terrainType, DRAGON_CHAIN_MIN_ELEV_GAIN, chainOpts);
    // P1-4 显式定向：统一约定 path[0]=祖山端、path[end]=结穴端（与 straightenDragonRoute 一致）。
    // traceRidgeLine 从局部峰出发按“高程+脊线奖励”评分可能上溯到更高祖山（Case B：起点为肩峰时
    // path 反向：path[0]=穴侧、path[end]=祖山侧），导致 30m 结穴段加密/入首方位/截断语义全错。
    // 以两端高程判定：末端显著高于首端说明路径是上溯方向 → 反转。
    let path = tracedPath;
    if (path.length >= 3) {
      const sElev = sampleElevationAt(dem, path[0][0], path[0][1], NaN);
      const eElev = sampleElevationAt(dem, path[path.length - 1][0], path[path.length - 1][1], NaN);
      if (Number.isFinite(sElev) && Number.isFinite(eElev) && eElev > sElev + 5) {
        path = path.slice().reverse();
      }
    }
    if (path.length >= minShortPathLength) { // 保留 ≥150m 短支龙（main 由最终 classifyDragonLevel 判定）
      veins.push(buildVeinFromTracedPath(path, dem, slope, terrainType, chainLinks));

      // 标记起点已使用
      visitedGlobal.add(key);
    }
  }

  // P2 主干合并：同脊碎片化修复（主脉过短/节点少）——同一条长脊被多个局部峰
  // 分别认领时，长主干被切成多条短脉；合并后主脉长度/节点数恢复完整链路
  mergeSameRidgeVeins(veins, dem, slope, terrainType, opts.ridgeMergeOpts);

  // 按强度排序并进一步分类等级
  veins.sort((a, b) => b.strength - a.strength);
  for (const vein of veins) {
    vein.level = classifyDragonLevel(vein, veins, terrainType);
    vein.strengthGrade = gradeStrength(vein.strength);
    vein.veinType = '山龙';
    // A1：主脉终分类后重建显示骨架（主脉密度档 + 转折点），修复显示坍缩
    if (vein.level === 'main') rebuildMainSkeleton(vein, dem);
    // 检测沿脉多个过峡点（用完整路径 pathFull，骨架太简找不到过峡——用户诉求：过峡数量与穴位关联）
    /**
     * B4707 —— 过峡检出：主判据（双降）在真实地形上 **0/8**（连 5m 门槛都是 0，B4706 已证）。
     * 这里补一条**局部极小**回退（与 2D `detectGorges` 同构：`h[i] < h[i-1] && h[i] < h[i+1]`，落差 ≥5m），
     * 并记录来源，避免"引擎永远没有过峡、2D 靠本地兜底"这种两套口径。
     */
    const fullPath = vein.pathFull ?? vein.path;
    const doubleDrop = detectMultipleGorges(fullPath, dem);
    if (doubleDrop.length > 0) {
      vein.gorges = doubleDrop;
      vein.gorgeSource = 'double-drop';
    } else {
      const localMin = detectLocalMinimaGorges(fullPath, dem, 5);
      vein.gorges = localMin;
      vein.gorgeSource = localMin.length > 0 ? 'local-minima' : undefined;
    }
    // M1-T1.2：F4 过峡束气宽度比（全程最窄横宽/正常宽度）+ F5 开帐角度（帐臂偏出穿心垂直方向的角度）
    vein.gorgeWidthRatio = measureGorgeWidthRatio(dem, vein.pathFull ?? vein.path) ?? undefined;
    const kaizhang = detectKaizhang(dem, vein.pathFull ?? vein.path);
    const kw = kaizhang.find(k => k.kaizhangAngleDeg != null);
    vein.kaizhangAngle = kw ? kw.kaizhangAngleDeg : undefined;
  }

  // 龙脉重构 P0-2 主脉唯一性硬保证：classifyDragonLevel 已保证至多一条 main，
  // 但防御性复检——若仍出现多条（未来重构回归），将除最强外的全部降为 branch
  const mainCount = veins.filter(v => v.level === 'main').length;
  if (mainCount > 1) {
    let seenMain = false;
    for (const v of veins) {
      if (v.level !== 'main') continue;
      if (!seenMain) { seenMain = true; continue; }
      v.level = 'branch';
    }
  }

  return veins;
}

// ═══════════════════════════════════════════
// R15-T1.1 链式追溯（主脉入口单峰 → 链式）
// ═══════════════════════════════════════════

/** 链式追溯的祖山级衔接节点（主脉起点上游更高段落） */
export interface ChainLink {
  lat: number;
  lng: number;
  elev: number;
  /** 与主脉原起点的直线距离（米） */
  distance: number;
}

/**
 * 在起点邻域内寻找"更上游"祖山峰：高程显著更高 + 脊线点 + 来龙反方向约束。
 * 复用 traceAncestors 的"起伏点分层"思想正向化——起点若只是少祖/父山级局部峰，
 * 上游方向（来龙反方向）邻域内存在显著更高的脊线格点时，即为可接续的祖山段。
 * @param anchor       当前龙脉起点（网格坐标 [col,row]）
 * @param incomingDir  上游来向（度，0=北；候选点应在此方向 ±60° 内）
 * @param minElevGain  最小高程增益（米；默认 20m，与 traceAncestors 起伏阈值同量级）
 */
function findUpstreamPeak(
  dem: DEMGrid,
  anchor: [number, number],
  incomingDir: number | null,
  minElevGain: number,
  terrainType?: 'mountain' | 'hilly' | 'flat',
): { pos: [number, number]; elev: number } | null {
  const { width, height } = dem;
  const [ac, ar] = anchor;
  // 邻域半径按米标定（developer_note 2026-08-28：原 cell 制 max 10 格在 30m 分辨率仅 300m、
  // 90m 也仅 900m，真实 DEM 祖山常在 1-2km 外 → 实测 chainLinks=1 祖山链没接上的主因之一。
  // 目标 reach = min(2000m, 24×resolution)（cap 24 格：30m→720m、90m→1980m；
  // 30m 分辨率下 reach 受 cap 限制未达 2km，待真实数据复核后另行标定）；
  // 旁侧山干扰由 ±60° 方向约束 + 脊线约束 + minElevGain 三重门控过滤）
  const radius = Math.max(6, Math.min(24, Math.round(2000 / dem.resolution)));
  const anchorElev = getElevation(dem, ac, ar);
  if (isNaN(anchorElev)) return null;
  let best: { pos: [number, number]; elev: number } | null = null;
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      const nc = ac + dc, nr = ar + dr;
      if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue;
      const elev = getElevation(dem, nc, nr);
      if (isNaN(elev) || elev < anchorElev + minElevGain) continue;
      // 方向约束：候选相对 anchor 的方位应落在来龙上游方向 ±60° 内（旁侧山不接）
      if (incomingDir != null) {
        const dir = Math.atan2(dc, -dr) * 180 / Math.PI; // 地理方位角：atan2(东, 北)
        let diff = Math.abs(((dir - incomingDir + 540) % 360) - 180);
        if (diff > 60) continue;
      }
      // 脊线约束：候选点沿"来龙方向"应构成山脊（真龙脊，非旁侧孤峰）
      const ridgeDir = incomingDir ?? 0;
      if (!isRidgePoint(dem, nc, nr, ridgeDir, terrainType)) continue;
      if (!best || elev > best.elev) best = { pos: [nc, nr], elev };
    }
  }
  return best;
}

/** 拼接两段脊线路径：上游 up 尾部与下游 path 头部对齐去重（未接上则返回 null，宁缺毋滥） */
function mergeChainPaths(
  up: [number, number][],
  down: [number, number][],
  dem: DEMGrid,
): [number, number][] | null {
  if (up.length < 2 || down.length < 2) return null;
  const matchCell = (a: [number, number], b: [number, number]) => {
    const [ac, ar] = coordToGrid(dem, a[0], a[1]);
    const [bc, br] = coordToGrid(dem, b[0], b[1]);
    return Math.abs(ac - bc) <= 1 && Math.abs(ar - br) <= 1;
  };
  // 在 up 尾部找与 down[0]（原起点）重合的点作为衔接点
  let cut = -1;
  for (let i = up.length - 1; i >= 0; i--) {
    if (matchCell(up[i], down[0])) { cut = i; break; }
  }
  if (cut < 0) return null;
  return [...up.slice(0, cut + 1), ...down.slice(1)];
}

/**
 * R15-T1.1 链式追溯：主脉入口由单峰追踪升级为链式。
 * 从峰值沿脊线正向追踪后，反复检测起点上游是否还有更高祖山段
 * （高程显著更高 + 脊线点 + 来龙反方向约束），有则从该峰重新追踪并拼接，
 * 直到无更上游祖山（或深度上限 3 层：祖山→少祖→父山）。
 * 确保 祖山→少祖→父山→穴位 完整链路，消除单峰截断导致的祖山段缺失。
 *
 * @param start [col, row] 网格坐标起点
 * @param chainOpts 龙脉重构：透传给 traceRidgeLine 的 strict/waterMask 选项（跨谷零容忍）
 * @returns { path: 链式拼接后的完整龙脉路径 [lat,lng][]; chainLinks: 祖山级衔接节点 }
 */
export function chainTraceDragon(
  dem: DEMGrid,
  slope: Float32Array,
  flowAcc: Float32Array,
  start: [number, number],
  flowThreshold: number = 30,
  maxFlatSteps: number = 10,
  terrainType?: 'mountain' | 'hilly' | 'flat',
  minElevGain: number = 20,
  chainOpts?: RidgeTraceOptions,
): { path: [number, number][]; chainLinks: ChainLink[] } {
  let path = traceRidgeLine(dem, slope, flowAcc, start, flowThreshold, maxFlatSteps, terrainType,
    undefined, chainOpts);
  const chainLinks: ChainLink[] = [];
  let anchor = start;
  for (let depth = 0; depth < DRAGON_CHAIN_MAX_DEPTH; depth++) {
    if (path.length < 2) break;
    // 上游方向 = path 首段方向（traceRidgeLine 按“高程+脊线奖励”评分，
    // 从局部峰出发优先走向更高处=祖山/上游方向，故首段方向即上游方向）
    const [lat0, lng0] = path[0];
    const [lat1, lng1] = path[Math.min(1, path.length - 1)];
    const downDir = Math.atan2(lng1 - lng0, lat1 - lat0) * 180 / Math.PI;
    const incomingDir = ((downDir % 360) + 360) % 360;
    const upstream = findUpstreamPeak(dem, anchor, incomingDir, minElevGain, terrainType);
    if (!upstream) break;
    const [clat, clng] = gridToCoord(dem, upstream.pos[0], upstream.pos[1]);
    const dlng = (clng - lng0) * 111320 * Math.cos(clat * Math.PI / 180);
    const dlat = (clat - lat0) * 110540;
    const chainLink: ChainLink = {
      lat: clat,
      lng: clng,
      elev: Math.round(upstream.elev),
      distance: Math.round(Math.sqrt(dlng * dlng + dlat * dlat)),
    };
    // 祖山峰已在当前路径上（网格 ≤2 格）：只标注衔接节点不重复拼接
    // （避免“父山已追踪到祖山”时再拼出折返回头路）
    let onPath = false;
    for (const [la, ln] of path) {
      const [pc, pr] = coordToGrid(dem, la, ln);
      if (Math.abs(upstream.pos[0] - pc) <= 2 && Math.abs(upstream.pos[1] - pr) <= 2) { onPath = true; break; }
    }
    if (onPath) {
      chainLinks.push(chainLink);
      // 接续推进（developer_note 2026-08-28：原 break 使首次 onPath 后深度上限 5 形同虚设，
      // 多级祖山链永远只标 1 节点——实测生产 chainLinks=1 的另一主因。advance anchor 至
      // 该祖山峰继续找更上游节点，每级仍受高程增益/方向/脊线三重门控约束）
      anchor = upstream.pos;
      continue;
    }
    const upPath = traceRidgeLine(dem, slope, flowAcc, upstream.pos, flowThreshold, maxFlatSteps, terrainType,
      undefined, chainOpts);
    if (upPath.length < 3) {
      // 上游峰存在但不可迹线（过峡/陡降/平坦阻断）：节点照实标注（祖山峰高程/距离真实），
      // 路径不拼接（宁缺毋滥约束的是路径不是节点标注）；anchor 推进继续找更上游节点
      chainLinks.push(chainLink);
      anchor = upstream.pos;
      continue;
    }
    const merged = mergeChainPaths(upPath, path, dem);
    if (!merged || merged.length <= path.length + 1) {
      // 拼接无实质增量：同上节点照实标注，路径不动，anchor 推进继续
      chainLinks.push(chainLink);
      anchor = upstream.pos;
      continue;
    }
    chainLinks.push(chainLink);
    path = merged;
    anchor = upstream.pos;
  }
  return { path, chainLinks };
}

// ═══════════════════════════════════════════
// 链式追溯标定参数（P2 节点补充：主脉节点少修复）
// ═══════════════════════════════════════════

/** 链式追溯深度上限（developer_note：原 3→5 层；标定依据：祖山→少祖→父山→太宗→太祖
 *  五级链路为传统寻龙完整层级，合成 DEM 多级脊实测第 5 层后无实质增量。配合
 *  findUpstreamPeak 的 ±60° 方向约束 + 脊线约束，深挖不会误接旁侧山） */
export const DRAGON_CHAIN_MAX_DEPTH = 5;

/** 链式上溯最小高程增益（米，developer_note：原 20→15；标定依据：过峡缓坡祖山段
 *  高程增益常 <20m 被 20 阈值误杀导致祖山段缺失；15 为合成 DEM 实测下限——
 *  低于 15 旁侧肩峰混入率上升，方向+脊线约束无法完全过滤） */
export const DRAGON_CHAIN_MIN_ELEV_GAIN = 15;

// ═══════════════════════════════════════════
// P2 同脊主干合并（主脉过短/节点少修复）
// ═══════════════════════════════════════════

/** 主干合并默认参数（developer_note：合成 DEM 双过峡长脊标定，见 tests/engine/dragon_vein_merge.test.ts） */
export const RIDGE_MERGE_DEFAULTS = {
  /** 端点衔接距离（米）：过峡两侧断点间距典型 100-300m，400 覆盖宽峡且方向/高程双重门控防误接 */
  endpointGapM: 400,
  /** 走向夹角容差（度）：衔接前后走向与缝合方向须一致（《撼龙经》行龙贵曲忌急折，>60° 非同脊） */
  headingToleranceDeg: 60,
  /** 衔接端点高程差容差（米）：同脊衔接点（过峡底/脊线延续）高程应接近 */
  endpointElevTolM: 60,
  /** 同脊包含判定走廊（格）：碎片脉点落入长脉走廊即视为重复认领 */
  corridorCells: 2,
  /** 包含比例阈值：超过该比例被长脉覆盖 → 判定同脊重复认领剔除 */
  containFraction: 0.7,
} as const;

export interface RidgeMergeOptions {
  endpointGapM?: number;
  headingToleranceDeg?: number;
  endpointElevTolM?: number;
  corridorCells?: number;
  containFraction?: number;
}

/** 方位角（度 0=北顺时针；与 chainTraceDragon 同一简化口径，差值比较不受 cos 修正影响） */
function bearingDeg(a: [number, number], b: [number, number]): number {
  return ((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) % 360 + 360) % 360;
}

/** 角差（0-180） */
function angDiff(a: number, b: number): number {
  return Math.abs(((a - b + 540) % 360) - 180);
}

/**
 * 端部流向：路径在该端点处的行进方向（内部第 k≤3 段合向量指向端点）。
 * 衔接判定：A 端流向 ≈ 缝合方向（A 流入缝），B 端流向 +180° ≈ 缝合方向（B 从缝流入体内）。
 */
function endpointFlowHeading(path: [number, number][], atEnd: boolean): number {
  const k = Math.min(3, path.length - 1);
  if (path.length < 2) return NaN;
  const inner = atEnd ? path[path.length - 1 - k] : path[k];
  const tip = atEnd ? path[path.length - 1] : path[0];
  return bearingDeg(inner, tip);
}

/**
 * 从追踪原始路径构建 DragonVein（extractDragonVeins 主循环与主干合并共用，
 * 保证合并重建与单峰提取的平滑/强度/保真口径完全一致）。
 * @param path 追踪原始路径；orient=true（默认）执行 P1-4 定向（约定 path[0]=祖山端），
 *             主干合并拼接方向已由衔接判定保证时传 false 跳过重定向
 */
function buildVeinFromTracedPath(
  path: [number, number][],
  dem: DEMGrid,
  slope: Float32Array,
  terrainType: 'mountain' | 'hilly' | 'flat' | undefined,
  chainLinks: ChainLink[],
  opts?: { orient?: boolean },
): DragonVein {
  // P1-4 显式定向：统一约定 path[0]=祖山端、path[end]=结穴端（与 straightenDragonRoute 一致）。
  // traceRidgeLine 从局部峰出发按"高程+脊线奖励"评分可能上溯到更高祖山（Case B：起点为肩峰时
  // path 反向：path[0]=穴侧、path[end]=祖山侧），导致 30m 结穴段加密/入首方位/截断语义全错。
  // 以两端高程判定：末端显著高于首端说明路径是上溯方向 → 反转。
  if ((opts?.orient ?? true) && path.length >= 3) {
    const sElev = sampleElevationAt(dem, path[0][0], path[0][1], NaN);
    const eElev = sampleElevationAt(dem, path[path.length - 1][0], path[path.length - 1][1], NaN);
    if (Number.isFinite(sElev) && Number.isFinite(eElev) && eElev > sElev + 5) {
      path = path.slice().reverse();
    }
  }
  // R15-T1.1 保留制：不再硬截断（默认 maxTurns=24/thresholdDeg=25），
  // 完整路径保留并按转折切分 segments 供渲染端整条连绘
  const limitedResult = limitTurns(path);
  const limitedPath = limitedResult.path;
  // M6-T6.1 路径保真：100m 重采样（末 20% 结穴段 60m 加密）+ 弦长参数化保形平滑。
  // 60m→100m：降点数 ~40%（用户实机：60m 每格 1 点过密/转折来回多）；
  // 兼顾平滑（meanTurnAngle < 27° 规格：100m 下约 26° 达标，120m 超 32°）。
  const smoothed = resamplePathByDistance(smoothPath(limitedPath), 100, 60, 0.2);
  // traceRidgeLine 返回 [lat,lng] 路径；强度计算需网格坐标 [col,row]，先转换
  // （修复坐标系混用：此前直接传经纬度导致强度分全部失真、主脉判错）
  const gridPath = path.map(([la, ln]) => coordToGrid(dem, la, ln));
  let strength = calculateDragonStrength(gridPath, dem, slope);

  // 蜿蜒度调整：《撼龙经》"直来直去龙之僵"，近直线龙降权，曲折有致小幅加分
  const sinuosity = calculateSinuosity(smoothed);
  if (sinuosity < 1.03) strength = Math.round(strength * 0.7);
  else if (sinuosity > 1.15) strength = Math.min(100, strength + 5);

  // 边界截断检测：末点落在 DEM 边缘附近 = 被分析范围截断而非自然收尾（入首/结咽不可信）
  const [endC, endR] = gridPath[gridPath.length - 1];
  // P2-6：起点（祖山侧）落边缘同样截断——chainTraceDragon 只向上游扩展，
  // 起点在边缘的祖山段被静默截断（strength 不降权、渲染端无虚线提示）
  const [startC, startR] = gridPath[0];
  const edgeMargin = 2;
  const truncated = endC <= edgeMargin || endR <= edgeMargin ||
    endC >= dem.width - 1 - edgeMargin || endR >= dem.height - 1 - edgeMargin ||
    startC <= edgeMargin || startR <= edgeMargin ||
    startC >= dem.width - 1 - edgeMargin || startR >= dem.height - 1 - edgeMargin;
  if (truncated) strength = Math.max(0, strength - 15);

  // D1 转折惩罚：每处 >45° 强转折扣 5 分（扣减下限为原强度一半），
  // 折返过密的"之字形"龙脉降权（《撼龙经》：行龙贵曲忌急折）
  // 注：统计完整原始 path（与 strength 基数口径一致），截断仅影响渲染路径
  const sharpTurns = countSharpTurns(path, 45);
  if (sharpTurns > 0) {
    strength = Math.max(Math.round(strength * 0.5), strength - sharpTurns * 5);
  }

  const veinLevel = classifyDragonLevelFromPath(path, dem);
  // 骨架混合采样（A1，2026-08-29）：极值点 + 等距脊点混合，显示路径长度≈完整路径（蜿蜒不丢）。
  // 主脉显示点 15-80 自适应（原 5-50 纯极值采样把 11km 蜿蜒长脊坍缩到 8 点 7km，
  // 诊断 S1 实测）；支脉维持 3-12 稀疏口径（用户反馈支脉与主脉同级稀疏）。
  const skeleton = extractDragonSkeleton(smoothed, dem, veinLevel === 'main'
    ? { minPoints: SKELETON_MIN_DISPLAY_POINTS, maxPoints: SKELETON_MAIN_MAX_POINTS }
    : { minPoints: 3, maxPoints: 12 });
  return {
    path: skeleton,
    // 完整路径（平滑前 limitedPath，保留真实起伏）：供过峡检测/形态分析等
    // 需要全路径的计算——smoothed 经 smoothPath 抹平凹陷，过峡检测找不到局部低谷
    pathFull: limitedPath as [number, number][],
    level: veinLevel,
    strength,
    ridgeContinuity: calculateRidgeContinuity(path, dem, terrainType),
    sinuosity,
    truncated: truncated || undefined,
    // M6-T6.1：路径保真元数据（渲染端消费 pathFidelity/pathSynthetic）
    pathSynthetic: limitedResult.synthetic || undefined,
    pathFidelity: computePathFidelity(path, smoothed, dem),
    // 骨架线转折点（A2）：在显示骨架上重算（索引即骨架路径索引，渲染端
    // drawTurnAngleLabels 按坐标 <60m 就近匹配可直接消费）；无转折输出空数组（宁缺毋滥）
    turnPoints: computeSkeletonTurnPoints(skeleton),
    // R15-T1.1 链式追溯衔接节点（祖山级，供渲染端标注"链式接续"）
    chainLinks: chainLinks.length > 0 ? chainLinks : undefined,
  };
}

/** 两端点间距离（米） */
function distMeters(a: [number, number], b: [number, number]): number {
  const dlng = (b[1] - a[1]) * 111320 * Math.cos(((a[0] + b[0]) / 2) * Math.PI / 180);
  const dlat = (b[0] - a[0]) * 110540;
  return Math.sqrt(dlng * dlng + dlat * dlat);
}

/**
 * P2 同脊主干合并（主脉过短/节点少修复）：原地合并 veins 中的同脊碎片。
 *
 * 背景：visitedGlobal 只防同峰重复起 trace，同一条长脊上的多个局部峰
 * （祖山/肩峰/峡侧峰）会各自产出独立短脉——长主干碎片化、主脉长度与
 * 过峡/转折节点数被截断。两阶段修复：
 *
 * 阶段 1（包含去重）：按长度降序扫描，碎片脉 ≥containFraction 的点落入
 *   更长脉走廊（corridorCells 格内）→ 判定同脊重复认领，剔除
 *   （碎片信息已由长脉几何覆盖，truncated/chainLinks 以长脉自身为准——更完整可信）。
 * 阶段 2（端点衔接）：断点间距 ≤endpointGapM + 前后走向一致（headingToleranceDeg）
 *   + 高程连续（endpointElevTolM）→ 拼接为一条主脉；支持 4 种端点组合
 *   （end-start/end-end/start-start/start-end，end-end 为过峡两侧对嘴断口的典型形态），
 *   迭代直到无新增合并（链式 3+ 段）。合并段经与单峰提取完全相同的
 *   buildVeinFromTracedPath 管线重建（平滑/强度/保真口径一致），
 *   继承成员最高强度、truncated/pathSynthetic 任一标记与全部 chainLinks。
 *
 * 契约安全：只减少脉条数/延长路径；main 唯一性由下游 classifyDragonLevel 保证；
 * 消费方（VeinListPanel/YinMapView/xingjia_xue/assembleStandardOutput）无感知。
 * 复杂度：阶段 1 O(n·L)（走廊查格）、阶段 2 端点空间哈希桶 3×3 邻域比对，避免 O(n²)。
 */
export function mergeSameRidgeVeins(
  veins: DragonVein[],
  dem: DEMGrid,
  slope: Float32Array,
  terrainType: 'mountain' | 'hilly' | 'flat' | undefined,
  opts: RidgeMergeOptions = {},
): void {
  if (veins.length < 2) return;
  const gapM = opts.endpointGapM ?? RIDGE_MERGE_DEFAULTS.endpointGapM;
  const headTol = opts.headingToleranceDeg ?? RIDGE_MERGE_DEFAULTS.headingToleranceDeg;
  const elevTol = opts.endpointElevTolM ?? RIDGE_MERGE_DEFAULTS.endpointElevTolM;
  const corridor = opts.corridorCells ?? RIDGE_MERGE_DEFAULTS.corridorCells;
  const containFrac = opts.containFraction ?? RIDGE_MERGE_DEFAULTS.containFraction;

  const fullPath = (v: DragonVein): [number, number][] => v.pathFull ?? v.path;

  // ── 阶段 1：包含去重（长脉吸收短碎片）──
  const order = veins.slice().sort((a, b) => fullPath(b).length - fullPath(a).length);
  const occupied = new Uint8Array(dem.width * dem.height);
  const markPoints = (path: [number, number][]): void => {
    for (const [la, ln] of path) {
      const [c, r] = coordToGrid(dem, la, ln);
      if (c >= 0 && c < dem.width && r >= 0 && r < dem.height) occupied[r * dem.width + c] = 1;
    }
  };
  const containedFraction = (path: [number, number][]): number => {
    let hit = 0;
    let total = 0;
    for (const [la, ln] of path) {
      const [c, r] = coordToGrid(dem, la, ln);
      if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) continue;
      total++;
      let near = false;
      for (let dr = -corridor; dr <= corridor && !near; dr++) {
        for (let dc = -corridor; dc <= corridor; dc++) {
          const nc = c + dc, nr = r + dr;
          if (nc < 0 || nc >= dem.width || nr < 0 || nr >= dem.height) continue;
          if (occupied[nr * dem.width + nc]) { near = true; break; }
        }
      }
      if (near) hit++;
    }
    return total > 0 ? hit / total : 0;
  };
  const accepted: DragonVein[] = [];
  for (const v of order) {
    if (accepted.length > 0 && containedFraction(fullPath(v)) >= containFrac) continue; // 同脊重复认领，剔除
    accepted.push(v);
    markPoints(fullPath(v));
  }

  // ── 阶段 2：端点衔接（过峡两侧断口拼接）──
  const cellLat = gapM / 110540;
  const midLat = dem.bbox[1] + (dem.bbox[3] - dem.bbox[1]) / 2;
  const cellLng = gapM / (111320 * Math.cos(midLat * Math.PI / 180));
  const bucketKey = (pt: [number, number]): string =>
    Math.floor(pt[0] / cellLat) + ':' + Math.floor(pt[1] / cellLng);
  interface EndRec { vein: DragonVein; atEnd: boolean; pt: [number, number]; }
  const buckets = new Map<string, EndRec[]>();
  const bucketInsert = (rec: EndRec): void => {
    const k = bucketKey(rec.pt);
    const arr = buckets.get(k);
    if (arr) arr.push(rec); else buckets.set(k, [rec]);
  };
  const refreshEndpoints = (v: DragonVein): void => {
    const p = fullPath(v);
    bucketInsert({ vein: v, atEnd: false, pt: p[0] });
    bucketInsert({ vein: v, atEnd: true, pt: p[p.length - 1] });
  };
  for (const v of accepted) refreshEndpoints(v);

  const alive = new Set(accepted);
  const members = new Map<DragonVein, DragonVein[]>();
  let mergedAny = true;
  let guard = 0;
  while (mergedAny && guard++ < accepted.length + 2) {
    mergedAny = false;
    for (const a of [...alive]) {
      if (!alive.has(a) || mergedAny) continue;
      const aPath = fullPath(a);
      for (const aEnd of [true, false] as const) {
        const seamA = aEnd ? aPath[aPath.length - 1] : aPath[0];
        const flowA = endpointFlowHeading(aPath, aEnd);
        if (!Number.isFinite(flowA)) continue;
        const bi = Math.floor(seamA[0] / cellLat);
        const bj = Math.floor(seamA[1] / cellLng);
        // 格宽=gapM 时，两相距 ≤gapM 的点桶索引差可达 2（边界效应）→ 扫描半径 2
        for (let di = -2; di <= 2 && !mergedAny; di++) {
          for (let dj = -2; dj <= 2 && !mergedAny; dj++) {
            const arr = buckets.get((bi + di) + ':' + (bj + dj));
            if (!arr) continue;
            for (const rec of arr) {
              const b = rec.vein;
              if (b === a || !alive.has(b)) continue;
                    if (distMeters(seamA, rec.pt) > gapM) continue;
              const elevA = sampleElevationAt(dem, seamA[0], seamA[1], NaN);
              const elevB = sampleElevationAt(dem, rec.pt[0], rec.pt[1], NaN);
              if (!Number.isFinite(elevA) || !Number.isFinite(elevB)) continue;
              if (Math.abs(elevA - elevB) > elevTol) continue;
              const seamDir = bearingDeg(seamA, rec.pt);
                    if (angDiff(flowA, seamDir) > headTol) continue; // A 须流向缝
              const bPath = fullPath(b);
              const flowB = endpointFlowHeading(bPath, rec.atEnd);
              if (!Number.isFinite(flowB)) continue;
              // B 从缝流入体内 = 其端部行进方向的反向
                    if (angDiff(flowB, (seamDir + 180) % 360) > headTol) continue;
              // 方向组合：A 缝端为 end → A 正序；B 缝端为 end → B 反序后拼接
              const aOri = aEnd ? aPath.slice() : aPath.slice().reverse();
              const bOri = rec.atEnd ? bPath.slice().reverse() : bPath.slice();
              // 拼接去重：B 头部落入 A 尾端走廊（corridor+1 格）内的点跳过
              const [lc, lr] = coordToGrid(dem, aOri[aOri.length - 1][0], aOri[aOri.length - 1][1]);
              let cut = 0;
              while (cut < bOri.length) {
                const [c, r] = coordToGrid(dem, bOri[cut][0], bOri[cut][1]);
                if (Math.abs(c - lc) > corridor + 1 || Math.abs(r - lr) > corridor + 1) break;
                cut++;
              }
              if (bOri.length - cut < 2) continue; // 无实质增量（宁缺毋滥）
              const mergedPath: [number, number][] = [...aOri, ...bOri.slice(cut)];
              // 元数据继承：truncated/pathSynthetic 任一、chainLinks 并集、强度取成员最高
              const allMem = [...(members.get(a) ?? [a]), ...(members.get(b) ?? [b])];
              const chains = allMem.flatMap(m => m.chainLinks ?? []);
              const rebuilt = buildVeinFromTracedPath(mergedPath, dem, slope, terrainType, chains, { orient: false });
              rebuilt.truncated = allMem.some(m => m.truncated) || rebuilt.truncated || undefined;
              rebuilt.pathSynthetic = allMem.some(m => m.pathSynthetic) || rebuilt.pathSynthetic || undefined;
              rebuilt.strength = Math.max(rebuilt.strength, ...allMem.map(m => m.strength));
              // 就地替换：a 槽位放合并结果，b 移除。若 ib<ia，splice 使 a 左移一位，
              // slot 必须同步减一，否则覆写原 ia+1 位置左移进来的另一条活脉（P1，复评发现）
              const ia = veins.indexOf(a);
              const ib = veins.indexOf(b);
              const slot = ia >= 0 ? (ib >= 0 && ib < ia ? ia - 1 : ia) : ib;
              if (ib >= 0) veins.splice(ib, 1);
              if (slot >= 0 && slot < veins.length) veins[slot] = rebuilt;
              else veins.push(rebuilt);
              members.delete(a);
              members.delete(b);
              members.set(rebuilt, allMem);
              alive.delete(a);
              alive.delete(b);
              alive.add(rebuilt);
              // 端点桶更新：移除 a/b 四端，插入 rebuilt 两端
              for (const [k, arr2] of buckets) {
                const filtered = arr2.filter(r2 => r2.vein !== a && r2.vein !== b);
                if (filtered.length !== arr2.length) buckets.set(k, filtered);
              }
              refreshEndpoints(rebuilt);
              mergedAny = true;
              break;
            }
          }
        }
      }
    }
  }

  // 阶段 1 剔除项（不在 accepted/alive 中）从输出移除
  for (let i = veins.length - 1; i >= 0; i--) {
    if (!alive.has(veins[i])) veins.splice(i, 1);
  }
}

// ═══════════════════════════════════════════
// 龙脉等级分类
// ═══════════════════════════════════════════

/**
 * 判定龙脉等级
 *
 * @requires allVeins 已按 strength 降序（extractDragonVeins 分类前已 sort）；
 *           主脉兜底依赖该顺序：find 返回第一个满足者即“最强真脉”
 */
export function classifyDragonLevel(
  vein: DragonVein,
  allVeins: DragonVein[],
  terrainType?: 'mountain' | 'hilly' | 'flat',
): 'main' | 'branch' | 'sand' {
  const length = calculateVeinLength(vein);

  // 合成兜底脉：低置信，永不判主龙（避免直线假龙被渲染为红色主脉）
  if (vein.synthetic) {
    return vein.strength > 40 ? 'branch' : 'sand';
  }

  // 平原分支：平原龙脉强度天然较低，使用独立门槛
  if (terrainType === 'flat') {
    // P2-8：平原水龙强度易顶格（strength=min(100, 40+长度*0.08+环绕*0.3)，2km 即顶格）——
    // 原逻辑多条同时 >40 全判 main，2D 渲染多条红色主线、主龙唯一性失效；
    // 改为仅“最强 1 条”可 main（allVeins 已按 strength 降序，findIndex 首命中即最强）
    const mainIdx = allVeins.findIndex((v) => !v.synthetic && v.strength > 40 && (v.ridgeContinuity ?? 0) > 0.3);
    if (mainIdx >= 0) {
      if (allVeins[mainIdx] === vein) return 'main';
      return vein.strength > 25 ? 'branch' : 'sand';
    }
    if (vein.strength > 25) return 'branch';
    return 'sand';
  }

  // 山地/丘陵标准：仅 1 条可判主龙，且须"曲折有致"（蜿蜒指数≥1.05）。
  // 若最强脉是直线，则顺序下探第一条满足条件的真龙（撼龙经：直来直去龙之僵）
  const qualifiesMain = (v: DragonVein): boolean => {
    if (v.synthetic) return false;
    const s = v.sinuosity ?? calculateSinuosity(v.path);
    return v.strength > 70 && calculateVeinLength(v) > 500 && s >= 1.05;
  };
  const mainIdx = allVeins.findIndex(qualifiesMain);
  if (mainIdx >= 0 && allVeins[mainIdx] === vein) return 'main';
  // M6-T6.2 主脉兜底：无达标主龙时，非合成、强度 >40 且长度 >800m 的最强真脉升 main
  // （allVeins 已按强度降序，find 返回第一个满足者即最强；保证 UI 主脉始终存在。
  //  强度门槛与下方 branch 门槛对齐，避免 sand 级长脉在无主龙时越级升 main）
  if (mainIdx < 0) {
    const fallback = allVeins.find(v => !v.synthetic && v.strength > 40 && calculateVeinLength(v) > 800);
    if (fallback === vein) return 'main';
  }
  // 4.1 支脉展开（用户需求）：branch 门槛放宽（strength>25 且 length>150m），
  // 保证主要支脉达标可见；synthetic 脉永不升 main 的规则保留（4.1 需求 1a）
  if (vein.strength > 25 && length > 150) return 'branch';
  return 'sand';
}

/**
 * 从网格路径初步分类龙脉等级（追踪阶段用）
 */
function classifyDragonLevelFromPath(
  path: [number, number][],
  dem: DEMGrid,
): 'main' | 'branch' | 'sand' {
  // 初分类最高只给 branch：main 由终分类（classifyDragonLevel 按强度排名）产生
  if (path.length > 10) return 'branch';
  return 'sand';
}

// ═══════════════════════════════════════════
// 山脊连续性评分
// ═══════════════════════════════════════════

/**
 * 计算路径的山脊连续性得分（0-1）
 * 沿路径采样检测每个点是否为山脊点，返回山脊点占比。
 *
 * @param path 龙脉路径 [lat, lng][]
 * @param dem  DEM 网格
 * @returns 0-1 之间的连续性得分
 */
export function calculateRidgeContinuity(
  path: [number, number][],
  dem: DEMGrid,
  terrainType?: 'mountain' | 'hilly' | 'flat',
): number {
  if (path.length < 3) return 0;

  let ridgeCount = 0;
  let totalCount = 0;

  // 每隔 3 个点采样一次（避免过密采样导致计算冗余）
  for (let i = 1; i < path.length - 1; i += 3) {
    const [c, r] = coordToGrid(dem, path[i][0], path[i][1]);
    if (c < 3 || c >= dem.width - 3 || r < 3 || r >= dem.height - 3) continue;

    totalCount++;

    // 计算该点的行进方向
    const [prevC, prevR] = coordToGrid(dem, path[Math.max(0, i - 1)][0], path[Math.max(0, i - 1)][1]);
    const [nextC, nextR] = coordToGrid(dem, path[Math.min(path.length - 1, i + 1)][0], path[Math.min(path.length - 1, i + 1)][1]);
    const dir = Math.atan2(nextC - prevC, -(nextR - prevR)) * 180 / Math.PI;

    if (isRidgePoint(dem, c, r, dir, terrainType)) {
      ridgeCount++;
    }
  }

  return totalCount > 0 ? ridgeCount / totalCount : 0;
}

// ═══════════════════════════════════════════
// 龙脉强度
// ═══════════════════════════════════════════

/**
 * 计算龙脉强度（基于长度、高程差、宽度、连续性、山脊连续性、坡度、密度）
 * 返回 0-100
 *
 * 评分构成：
 * - 长度分（25 分）：最长 2000 米
 * - 高程差分（15 分）：最大高差 200 米
 * - 龙脉宽度分（15 分）：两侧坡度变化
 * - 连续性分（10 分）：路径无断裂
 * - 山脊连续性（15 分）：路径沿山脊行走的比例
 * - 坡度加分（10 分）：坡度大 = 龙脉明显
 * - 路径密度分（10 分）：采样点密度
 *
 * @param path  路径网格坐标 [col, row][]
 * @param dem   DEM 网格
 * @param slope 坡度矩阵
 */
export function calculateDragonStrength(
  path: [number, number][],
  dem: DEMGrid,
  slope?: Float32Array,
): number {
  if (path.length < 2) return 0;

  // 长度分（最长 2000 米 = 25 分）
  let totalDist = 0;
  for (let i = 1; i < path.length; i++) {
    totalDist += gridDistance(dem, path[i - 1][0], path[i - 1][1], path[i][0], path[i][1]);
  }
  const lengthScore = Math.min(25, (totalDist / 2000) * 25);

  // 高程差分（最大高差 200 米 = 15 分）
  const elevations = path
    .map(([c, r]) => getElevation(dem, c, r))
    .filter(e => !isNaN(e));
  if (elevations.length < 2) return lengthScore;

  const maxElev = Math.max(...elevations);
  const minElev = Math.min(...elevations);
  const elevDiff = maxElev - minElev;
  const elevScore = Math.min(15, (elevDiff / 200) * 15);

  // 龙脉宽度分（两侧坡度变化，15 分）
  let widthScore = 0;
  for (let i = 2; i < path.length - 2; i += 3) {
    const [c, r] = path[i];
    if (c < 3 || c >= dem.width - 3 || r < 3 || r >= dem.height - 3) continue;
    const centerElev = getElevation(dem, c, r);
    if (isNaN(centerElev)) continue;
    const leftElev = getElevation(dem, c - 3, r);
    const rightElev = getElevation(dem, c + 3, r);
    if (!isNaN(leftElev) && !isNaN(rightElev)) {
      const widthDrop = Math.abs(centerElev - leftElev) + Math.abs(centerElev - rightElev);
      widthScore += Math.min(3, widthDrop * 0.3);
    }
  }
  widthScore = Math.min(15, widthScore);

  // 连续性分（无断裂，10 分）
  let gaps = 0;
  for (let i = 1; i < path.length; i++) {
    const dist = gridDistance(dem, path[i - 1][0], path[i - 1][1], path[i][0], path[i][1]);
    if (dist > dem.resolution * 5) gaps++;
  }
  const continuityScore = Math.max(0, 10 - gaps * 3);

  // 山脊连续性分（15 分）
  const ridgeCont = calculateRidgeContinuity(path, dem);
  const ridgeScore = Math.round(ridgeCont * 15);

  // 坡度加分（如果提供了坡度矩阵，坡度大 = 龙脉明显，10 分）
  let slopeBonus = 0;
  if (slope) {
    let slopeSum = 0;
    let slopeCount = 0;
    for (let i = 0; i < path.length; i += 3) {
      const [c, r] = path[i];
      const idx = r * dem.width + c;
      if (idx >= 0 && idx < slope.length) {
        slopeSum += slope[idx];
        slopeCount++;
      }
    }
    const avgSlope = slopeCount > 0 ? slopeSum / slopeCount : 0;
    slopeBonus = Math.min(10, avgSlope * 0.5);
  }

  // 路径密度分（10 分）
  const pathScore = Math.min(10, (path.length / 50) * 10);

  // 基础总分
  const baseScore = lengthScore + elevScore + widthScore + continuityScore + ridgeScore + slopeBonus + pathScore;

  // 平原自适应加分（平原龙脉天然低矮，需额外评分因子）
  const terrainType = detectTerrainType(dem);
  if (terrainType === 'flat') {
    // 平原加分：+30
    const flatBonus = 30;
    // 水绕度评分（0-15）：龙脉周围低洼区域比例
    const waterSurroundBonus = calculateWaterSurroundScore(path, dem);
    // 微地形起伏评分（0-10）：沿路径微小起伏的标准差
    const microTerrainBonus = calculateMicroTerrainScore(path, dem);
    return Math.min(100, Math.round(baseScore + flatBonus + waterSurroundBonus + microTerrainBonus));
  }

  return Math.round(baseScore);
}

/**
 * 平原水绕度评分（0-15）
 * 检查龙脉路径周围低洼区域（汇水区）的比例
 * 依据“水绕便是龙”原则——平原龙脉以水环绕为贵
 */
function calculateWaterSurroundScore(
  path: [number, number][],
  dem: DEMGrid,
): number {
  if (path.length < 3) return 0;

  let surroundedCount = 0;
  const checkRadius = 3; // 网格像素半径

  for (let i = 0; i < path.length; i += 2) {
    const [c, r] = path[i];
    const centerElev = getElevation(dem, c, r);
    if (isNaN(centerElev)) continue;

    let lowerCount = 0;
    let totalNeighbors = 0;
    for (let dr = -checkRadius; dr <= checkRadius; dr++) {
      for (let dc = -checkRadius; dc <= checkRadius; dc++) {
        if (dr === 0 && dc === 0) continue;
        const ne = getElevation(dem, c + dc, r + dr);
        if (!isNaN(ne)) {
          totalNeighbors++;
          if (ne < centerElev - 0.3) lowerCount++;
        }
      }
    }
    // 如果周围有超过 60% 的邻居低于当前点，认为被水环绕
    if (totalNeighbors > 0 && lowerCount / totalNeighbors > 0.6) {
      surroundedCount++;
    }
  }

  const ratio = surroundedCount / Math.ceil(path.length / 2);
  return Math.min(15, Math.round(ratio * 15));
}

/**
 * 平原微地形起伏评分（0-10）
 * 沿龙脉路径统计微小高程变化的标准差
 * 平原龙脉虽低矮，但应有微小起伏（“平地二寸为龙”）
 */
function calculateMicroTerrainScore(
  path: [number, number][],
  dem: DEMGrid,
): number {
  if (path.length < 3) return 0;

  const elevations: number[] = [];
  for (const [c, r] of path) {
    const e = getElevation(dem, c, r);
    if (!isNaN(e)) elevations.push(e);
  }
  if (elevations.length < 3) return 0;

  // 计算相邻点高差的绝对值序列
  const diffs: number[] = [];
  for (let i = 1; i < elevations.length; i++) {
    diffs.push(Math.abs(elevations[i] - elevations[i - 1]));
  }

  // 微起伏标准差（理想平原龙脉：相邻高差0.2-2m）
  const mean = diffs.reduce((s, d) => s + d, 0) / diffs.length;
  const variance = diffs.reduce((s, d) => s + (d - mean) ** 2, 0) / diffs.length;
  const stdDev = Math.sqrt(Math.max(0, variance));

  // 评分：stdDev 在 0.3-2.0 范围内得分最高
  if (stdDev < 0.1) return 2; // 太平坦，无龙气
  if (stdDev > 3) return 3;   // 太崎驱，非平原特征
  // 理想范围：0.3-2.0 → 满分10
  return Math.min(10, Math.round(stdDev * 8));
}

// ═══════════════════════════════════════════
// 龙脉走向分析
// ═══════════════════════════════════════════

/** 分析龙脉走向 + G2 入首五式分类（直龙/横龙/飞龙/游龙/回龙） */
export function analyzeDragonDirection(vein: DragonVein): {
  fromDirection: string;
  toDirection: string;
  turns: number;
  /** G2：入首式（直/横/飞/游/回龙入首） */
  ruShouType?: string;
} {
  const path = vein.path;
  if (path.length < 2) {
    return { fromDirection: '子', toDirection: '午', turns: 0 };
  }

  // 入首段加权：取近穴（路径末端）向前累计约 300m 的段落计算来龙方位，
  // 避免长龙多折时全程 start→end 方向失真
  const end = path[path.length - 1];
  let approachStart = path[0];
  let accum = 0;
  for (let i = path.length - 1; i > 0; i--) {
    const sdlat = (path[i][0] - path[i - 1][0]) * 110540;
    const sdlng = (path[i][1] - path[i - 1][1]) * 111320 * Math.cos(path[i][0] * Math.PI / 180);
    accum += Math.sqrt(sdlat * sdlat + sdlng * sdlng);
    approachStart = path[i - 1];
    if (accum >= 300) break;
  }

  const dlng = end[1] - approachStart[1];
  const dlat = end[0] - approachStart[0];
  let bearing = Math.atan2(dlng, dlat) * (180 / Math.PI);
  if (bearing < 0) bearing += 360;

  const fromDirection = degreeToMountain(bearing);
  const toDirection = degreeToMountain((bearing + 180) % 360);

  let turns = 0;
  let prevBearing = -999;
  for (let i = 1; i < path.length; i++) {
    const pdlng = path[i][1] - path[i - 1][1];
    const pdlat = path[i][0] - path[i - 1][0];
    if (pdlng === 0 && pdlat === 0) continue;
    let b = Math.atan2(pdlng, pdlat) * (180 / Math.PI);
    if (b < 0) b += 360;
    if (prevBearing >= 0) {
      let diff = Math.abs(b - prevBearing);
      if (diff > 180) diff = 360 - diff;
      if (diff > 30) turns++;
    }
    prevBearing = b;
  }

  return { fromDirection, toDirection, turns, ruShouType: classifyRuShouQuick(path, 300) };
}

/**
 * G2 入首五式快速分类（仅依赖 path 方向，不依赖 DEM 高程）：
 * - 直龙入首：入首方向与来龙全程方向一致（夹角 <30°）
 * - 横龙入首：入首方向与来龙方向近垂直（60-120°）
 * - 飞龙入首：入首段方向偏转（默认走飞龙，更精确的含 DEM 校验见 dragon_classify.classifyRushou）
 * - 游龙入首：入首段趋平（方向不确定）
 * - 回龙入首：入首段方向反转（>150°），翻身顾祖
 * 注：完整的入首五式分类含 DEM 高程特征（潜龙/飞龙判别），见 dragon_classify.ts classifyRushou。
 */
export function classifyRuShouQuick(path: [number, number][], approachMeters = 300): string {
  if (path.length < 4) return '直龙入首'; // 短脉默认直入
  // 全程方向（首段 → 末点）
  const p0 = path[0];
  const p1 = path[path.length - 1];
  const dlngTotal = p1[1] - p0[1];
  const dlatTotal = p1[0] - p0[0];
  if (Math.abs(dlngTotal) < 1e-9 && Math.abs(dlatTotal) < 1e-9) return '直龙入首';
  const bearingTotal = (Math.atan2(dlngTotal, dlatTotal) * 180 / Math.PI + 360) % 360;
  // 入首段方向（末段 approachMeters 反向）
  let start = path.length - 1;
  let accum = 0;
  for (let i = path.length - 1; i > 0; i--) {
    const sdlat = (path[i][0] - path[i - 1][0]) * 110540;
    const sdlng = (path[i][1] - path[i - 1][1]) * 111320 * Math.cos(path[i][0] * Math.PI / 180);
    accum += Math.sqrt(sdlat * sdlat + sdlng * sdlng);
    start = i - 1;
    if (accum >= approachMeters) break;
  }
  const endPt = path[path.length - 1];
  const stPt = path[start];
  const dlngAppr = endPt[1] - stPt[1];
  const dlatAppr = endPt[0] - stPt[0];
  let bearingAppr = Math.atan2(dlngAppr, dlatAppr) * (180 / Math.PI);
  if (bearingAppr < 0) bearingAppr += 360;
  let diff = Math.abs(bearingAppr - bearingTotal);
  if (diff > 180) diff = 360 - diff;
  // 回龙：入首方向相对全程反向（>150°）
  if (diff > 150) return '回龙入首';
  // 横龙：近垂直
  if (diff > 60 && diff < 120) return '横龙入首';
  // 飞/游：入首段高程趋势（上升=飞龙仰高，趋平=游龙落平）
  // （无 DEM 时按入首段与全程长度比粗略：入首段短且总长长大致为直龙）
  return diff <= 30 ? '直龙入首' : '飞龙入首';
}

// ═══════════════════════════════════════════
// 地形类型检测
// ═══════════════════════════════════════════

/**
 * 检测地形类型
 * 基于 DEM 高程标准差判断：
 * - stdDev > 50m → 山地 (mountain)
 * - stdDev > 10m → 丘陵 (hilly)
 * - else → 平原 (flat)
 */
/**
 * B4217 — `detectTerrainType` 曾被**每条龙脉调用一次**，而每次都要 `sort` 整幅网格。
 *
 * 实测（真 DEM 198×198，秦始皇陵）：`extractDragonVeins` **2.6s**，
 * CPU profile 里 `detectTerrainType` 的 `relief` IIFE 占 **1,745ms（42%）** ——
 * 而返回值**只取决于 `centerStdDev`**，`relief` 纯粹是 B4043 加的"透出判定依据"。
 * 也就是说：为了给报告附一份高程分位，热循环里把 39k 个格子排了 N 遍。
 *
 * 两层处置：
 * 1. **记忆化**（按 `dem.data` 引用，尺寸校验）—— 同一份 DEM 只判一次；
 *    命中时仍回填 `lastTerrainRelief`，保证观测面（B4043）语义不变；
 * 2. **分位改用 `Float32Array.sort()`**（原生数值升序，无 comparator），
 *    并只拷有效值 —— 单次成本也降下来。
 */
const __TERRAIN_CACHE = new WeakMap<Float32Array, {
  w: number; h: number;
  type: 'mountain' | 'hilly' | 'flat';
  relief: TerrainRelief;
}>();

export function detectTerrainType(dem: DEMGrid): 'mountain' | 'hilly' | 'flat' {
  const { data, width, height } = dem;
  const cached = __TERRAIN_CACHE.get(data);
  if (cached && cached.w === width && cached.h === height) {
    lastTerrainRelief = cached.relief;   // 观测面保持一致（B4043：读它的时机紧随本函数）
    return cached.type;
  }
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let i = 0; i < data.length; i++) {
    const v = data[i];
    if (!isNaN(v)) {
      sum += v;
      sumSq += v * v;
      count++;
    }
  }
  if (count === 0) return 'flat';
  const mean = sum / count;
  const variance = sumSq / count - mean * mean;
  const stdDev = Math.sqrt(Math.max(0, variance));
  // B2768（用户反馈⑥西安市区被分类「山地」）：全图 stdDev 被窗口边缘山地拉爆
  // （如西安市区 DEM 窗口含秦岭北缘）→ 补中心区（中间 1/2 宽高）stdDev：
  // 点穴在窗口中心，点周地貌以中心区为准；全图高差而中心平坦 → 不判 mountain。
  const centerStdDev = (() => {
    const x0 = Math.floor(width * 0.25), x1 = Math.ceil(width * 0.75);
    const y0 = Math.floor(height * 0.25), y1 = Math.ceil(height * 0.75);
    let cs = 0, csq = 0, cn = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const v = data[y * width + x];
        if (!isNaN(v)) { cs += v; csq += v * v; cn++; }
      }
    }
    if (cn === 0) return stdDev;
    const cm = cs / cn;
    return Math.sqrt(Math.max(0, csq / cn - cm * cm));
  })();
  /**
   * B4043 — **把判定依据透出**（此前只返回 `'mountain'|'hilly'|'flat'`，无法回答"凭什么"）。
   *
   * 现场（2026-11-08，`audit_judgement_trigger_rate` 12 地块）：**全部判 mountain**，含北京平原、
   * 成都盆地、哈尔滨、珠江三角洲 —— 而合成 DEM 的单测是正常的（flat→flat、mountain→mountain）。
   * 所以要么真实 DEM 的 centerStdDev 确实 >50，要么这个阈值对"城市 DSM（含建筑/树冠）"不合适。
   * **不猜阈值**：先把 stdDev / 中心区 stdDev / 高程分位一起透出，再拿 12 地块的真实分布定档。
   */
  const relief = (() => {
    // B4217：`Float32Array.sort()` 是原生数值升序（无需 comparator），比 JS 数组 + 比较器快一个量级
    const sorted = (() => {
      let k = 0;
      const buf = new Float32Array(count);
      for (let i = 0; i < data.length; i++) {
        const v = data[i];
        if (!isNaN(v)) buf[k++] = v;
      }
      const out = k === buf.length ? buf : buf.subarray(0, k);
      out.sort();
      return out;
    })();
    const q = (p: number) => (sorted.length === 0 ? NaN : sorted[Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))]);
    return {
      stdDev: Number(stdDev.toFixed(2)),
      centerStdDev: Number(centerStdDev.toFixed(2)),
      min: Number((q(0) || 0).toFixed(1)),
      p5: Number((q(0.05) || 0).toFixed(1)),
      p50: Number((q(0.5) || 0).toFixed(1)),
      p95: Number((q(0.95) || 0).toFixed(1)),
      max: Number((q(1) || 0).toFixed(1)),
      /** p95−p5：比 stdDev 更抗建筑/树冠等 outlier */
      robustRelief: Number(((q(0.95) || 0) - (q(0.05) || 0)).toFixed(1)),
      samples: count,
    };
  })();

  // B2768 口径：点穴在窗口中心 → 中心区 stdDev 为主判；全图 stdDev 仅作同档上限参考
  // （全图山地但中心平坦 → 以中心为准降档；中心山地 → 中心 stdDev 直接命中 mountain）
  const effStdDev = centerStdDev;
  lastTerrainRelief = {
    ...relief,
    effStdDev: Number(effStdDev.toFixed(2)),
    verdict: effStdDev > 50 ? 'mountain' : effStdDev > 10 ? 'hilly' : 'flat',
  };
  const type: 'mountain' | 'hilly' | 'flat' = effStdDev > 50 ? 'mountain' : effStdDev > 10 ? 'hilly' : 'flat';
  __TERRAIN_CACHE.set(data, { w: width, h: height, type, relief: lastTerrainRelief });
  return type;
}

/**
 * B4043 — 最近一次 `detectTerrainType` 的判定依据快照（供引擎写入 `details`，便于"凭什么判山龙"可核）。
 * 模块级单槽足够：分析是单线程顺序调用，读它的时机紧随 `detectTerrainType`。
 */
export interface TerrainRelief {
  stdDev: number; centerStdDev: number; effStdDev: number;
  min: number; p5: number; p50: number; p95: number; max: number;
  robustRelief: number; samples: number;
  verdict: 'mountain' | 'hilly' | 'flat';
}
let lastTerrainRelief: TerrainRelief | null = null;

export function getLastTerrainRelief(): TerrainRelief | null {
  return lastTerrainRelief;
}

// ═══════════════════════════════════════════
// 平原寻龙：以水系定龙脉（平洋龙法）
// ═══════════════════════════════════════════

/**
 * 平原寻龙（平洋龙法）
 * 经典方法："水绕便是龙"
 * 1. 以主要河流路径作为"水龙"
 * 2. 在河流弯曲处内侧（凸岸）标记为龙脉位置
 * 3. 在河流交汇处标记为穴位候选
 * 4. 以微地形高点辅助定位
 */
export function extractFlatDragonVeins(
  dem: DEMGrid,
  waterFeatures: WaterFeature[],
  opts: { elevTolerance?: number; minVerifiedPoints?: number } = {},
): DragonVein[] {
  // R4：平原空结果时二次放宽阈值重试（elevTolerance 越大越宽松、minVerifiedPoints 越小越易成脉），
  //      而非降级回山区算法（山区算法在平原微地形上会产生假主龙）
  const elevTolerance = opts.elevTolerance ?? 0.5;
  const minVerifiedPoints = opts.minVerifiedPoints ?? 3;
  const veins: DragonVein[] = [];
  // D1 平原龙脉总数上限：水系 + 辅助脉合计 ≤6（仅保留少量主干，避免密集成网）
  const MAX_FLAT_VEINS = 6;
  const { width, height, resolution } = dem;

  // 自适应偏移距离：根据 DEM 分辨率调整（30m→~200m偏移，90m→~400m）
  const offsetMeters = Math.max(100, resolution * 5);
  const offsetDeg = offsetMeters / 111320;

  // 对每条水系，在其凸岸（弯曲内侧）追踪“水龙”
  for (const wf of waterFeatures) {
    // D1 短水系预过滤：<8 点的水系不产生水龙（过短无法形成稳定龙势）
    if (!wf.path || wf.path.length < 8) continue;

    // 沿水系路径，在凸岸侧偏移生成龙脉路径
    const rawDragonPath: [number, number][] = [];

    for (let i = 1; i < wf.path.length - 1; i++) {
      const prev = wf.path[i - 1];
      const curr = wf.path[i];
      const next = wf.path[i + 1];

      // 计算弯曲方向
      const dx1 = next[0] - prev[0];
      const dy1 = next[1] - prev[1];
      const cross = dx1 * (curr[1] - prev[1]) - dy1 * (curr[0] - prev[0]);

      const perpAngle = Math.atan2(dy1, dx1) + Math.PI / 2;
      const sign = cross > 0 ? 1 : -1;

      const offsetLat = curr[0] + sign * offsetDeg * Math.cos(perpAngle);
      const offsetLng = curr[1] + sign * offsetDeg * Math.sin(perpAngle);

      rawDragonPath.push([offsetLat, offsetLng]);
    }

    if (rawDragonPath.length < 3) continue;

    // D1 抽稀：逐点凸岸偏移过密，DP 抽稀去冗余（容差 0.0004° ≈ 45m），
    // 同时避免平滑后转折计数虚高
    const simplifiedRaw = simplifyPathDP(rawDragonPath, 0.0004);
    if (simplifiedRaw.length < 3) continue;

    // 微地形验证：每个点检查是否为局部微高地（相对于水体更高）
    const verifiedPath: [number, number][] = [];
    for (const [lat, lng] of simplifiedRaw) {
      const [c, r] = coordToGrid(dem, lat, lng);
      if (c < 1 || c >= width - 1 || r < 1 || r >= height - 1) continue;
      const dragonElev = dem.data[r * width + c];
      if (isNaN(dragonElev)) continue;

      // 检查对应的水体点高程
      const [wc, wr] = coordToGrid(dem, lat, lng);
      // 查找附近的水体点（在偏移反方向上）
      let waterElev = dragonElev;
      const searchR = Math.max(2, Math.round(offsetMeters / resolution));
      for (let dr = -searchR; dr <= searchR; dr++) {
        for (let dc = -searchR; dc <= searchR; dc++) {
          const nr = wr + dr, nc = wc + dc;
          if (nr >= 0 && nr < height && nc >= 0 && nc < width) {
            const e = dem.data[nr * width + nc];
            if (!isNaN(e) && e < waterElev) waterElev = e;
          }
        }
      }

      // 龙脉点应高于附近水体（微地形原则；R4 放宽重试时抬高容差）
      if (dragonElev >= waterElev - elevTolerance) {
        verifiedPath.push([lat, lng]);
      }
    }

    if (verifiedPath.length >= minVerifiedPoints) {
      // 计算水系长度和水系环绕度
      let waterLen = 0;
      for (let i = 1; i < wf.path.length; i++) {
        const dlng = (wf.path[i][1] - wf.path[i - 1][1]) * 111320;
        const dlat = (wf.path[i][0] - wf.path[i - 1][0]) * 110540;
        waterLen += Math.sqrt(dlng * dlng + dlat * dlat);
      }

      // 水系环绕度：龙脉路径周围有多少比例被水体包围
      const encircleScore = computeWaterEncirclement(dem, verifiedPath, wf);

      // R15-T1.1 保留制：水龙不再硬截断（与山龙统一口径，完整路径保留）
      const limitedFlat = limitTurns(verifiedPath).path;
      // 节点稳定性：水龙同样按固定地理间距重采样，与山地龙脉口径一致
      const smoothedFlat = resamplePathByDistance(smoothPath(limitedFlat, 0.3));
      // 水龙同样骨架化（用户反馈：支脉上千点未减）：展示线取骨架，pathFull 供点穴/形态计算
      const flatSkeleton = extractDragonSkeleton(smoothedFlat, dem, { minPoints: 3, maxPoints: 12 });
      veins.push({
        path: flatSkeleton,
        pathFull: smoothedFlat,
        // 不再硬编码 main：终分级在末尾统一由 classifyDragonLevel 平原分支判定
        level: 'branch',
        strength: Math.min(100, 40 + waterLen * 0.08 + encircleScore * 0.3),
        // 平洋龙以水环绕度作连续性代理（"水绕便是龙"）
        ridgeContinuity: Math.min(1, encircleScore / 100 + 0.2),
        sinuosity: calculateSinuosity(smoothedFlat),
        veinType: '水龙',
        // W11 以水定龙回溯链：水龙链式追溯衔接节点（水系溯源段代表节点，
        // 对齐山龙 chainTraceDragon 的 chainLinks 语义，供渲染端标注"链式追溯"）
        chainLinks: buildFlatWaterChainLinks(dem, wf),
        // B3383 平洋龙法：藕断丝连 / 过处如丝如线 / 水绕缠护（纯判据，不改既有强度与分级）
        plainDragon: assessPlainDragonLaw(smoothedFlat, dem, encircleScore),
      });
      // D1 总量上限：水系 + 辅助脉合计 ≤6
      if (veins.length >= MAX_FLAT_VEINS) break;
    }
  }

  // 补充：在微地形高点生成辅助龙脉
  const slope = computeSlope(dem);
  const flowAcc = computeFlowAccumulation(dem);
  const flatThreshold = Math.max(1, Math.min(3, Math.floor(Math.min(width, height) / 8)));
  const peaks = findLocalPeaks(dem, flowAcc, flatThreshold);
  const flatFlowThreshold = Math.max(3, Math.round(30 * 90 / Math.max(resolution, 90)));
  const flatMaxSteps = Math.max(3, Math.round(10 * 90 / Math.max(resolution, 90)));
  // D1 辅助脉：仅取汇水达标峰值中的前 3 个（此前 slice(0,5) 无汇水过滤，易堆出密集假龙）
  const helperPeaks = peaks
    .filter(([c, r]) => {
      const idx = r * width + c;
      return idx >= 0 && idx < flowAcc.length && flowAcc[idx] >= flatFlowThreshold;
    })
    .slice(0, 3);
  for (const peak of helperPeaks) {
    // D1 总量上限：水系已满 6 条时辅助脉不再补充（push 前拦截，避免第 7 条越界）
    if (veins.length >= MAX_FLAT_VEINS) break;
    const path = traceRidgeLine(dem, slope, flowAcc, peak, flatFlowThreshold, flatMaxSteps);
    if (path.length >= 3) {
      // R15-T1.1 保留制：辅助脉不再硬截断（与山龙统一口径，完整路径保留）
      const limitedHelper = limitTurns(path).path;
      // 辅助脉同样骨架化 + pathFull（与水龙/山龙口径一致）
      const helperFull = smoothPath(limitedHelper);
      veins.push({
        path: extractDragonSkeleton(helperFull, dem, { minPoints: 3, maxPoints: 12 }),
        pathFull: helperFull,
        level: path.length > 10 ? 'branch' : 'sand',
        strength: 30,
        veinType: '水龙',
      });
      // D1 总量上限：水系 + 辅助脉合计 ≤6
      if (veins.length >= MAX_FLAT_VEINS) break;
    }
  }

  // B3385 平原零脉兜底：水系与汇水峰俱无时（城区平原常见），
  // 退到「微高地起伏脉」——不伪造主龙（strength 20 / level sand / plainFallback 标记），
  // 仅保证用户能看到地形起伏走向，不出现「0 条龙脉」的空结果。
  if (veins.length === 0) {
    for (const v of buildPlainFallbackVeins(dem)) veins.push(v);
  }

  // 统一终分级：按强度排序后走平原分支门槛（与山龙提取流程对齐）
  veins.sort((a, b) => b.strength - a.strength);
  for (const vein of veins) {
    vein.level = classifyDragonLevel(vein, veins, 'flat');
    vein.strengthGrade = gradeStrength(vein.strength);
    // A1：平原主龙（水龙）同样终分类后重建显示骨架，口径与山龙一致
    if (vein.level === 'main') rebuildMainSkeleton(vein, dem);
  }

  return veins;
}

/**
 * W11 以水定龙回溯链：生成水龙链式追溯衔接节点（chainLinks）。
 * 水龙路径由水系凸岸偏移生成，起点对应水系上游段；取水系前 1/4 溯源段中
 * 均匀采样的 2-3 个代表节点（含源头），对齐山龙 chainTraceDragon 的
 * "主脉起点上游接续段"语义。elev 取 DEM 网格高程，distance 为距水系
 * 末端（下游汇聚端/穴位方向）的水平距离（米）。
 */
/**
 * B3385 平原零脉兜底：在「无水系、无汇水峰」的平坦区，按微高地起伏提取 1-2 条低置信脉。
 * 判据（developer_note 标定）：
 *  - 候选 = 3×3 局部最高点，且高于中位高程 ≥0.1m、5×5 邻域起伏 ≥0.2m（微高即可）
 *  - 路径 = 脊轴双向行走（B3392：原「8 邻域最陡下降」在平地上数步即停，轨迹仅 ~60m，平洋判据无从成立）
 *  - 强度固定 20（< branch 门槛 25），永不为 main；带 plainFallback 标记供前端诚实标注
 */
function buildPlainFallbackVeins(dem: DEMGrid): DragonVein[] {
  const { width, height } = dem;
  if (width < 8 || height < 8) return [];
  const vals: number[] = [];
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const v = getElevation(dem, c, r);
      if (Number.isFinite(v)) vals.push(v);
    }
  }
  if (vals.length === 0) return [];
  vals.sort((a, b) => a - b);
  const median = vals[Math.floor(vals.length / 2)];
  const cands: Array<{ r: number; c: number; relief: number }> = [];
  for (let r = 2; r < height - 2; r++) {
    for (let c = 2; c < width - 2; c++) {
      const v = getElevation(dem, c, r);
      if (!Number.isFinite(v) || v <= median + 0.1) continue;
      let isMax = true;
      for (let dr = -1; dr <= 1 && isMax; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const n = getElevation(dem, c + dc, r + dr);
          if (Number.isFinite(n) && n > v) { isMax = false; break; }
        }
      }
      if (!isMax) continue;
      let lo = v;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const n = getElevation(dem, c + dc, r + dr);
          if (Number.isFinite(n) && n < lo) lo = n;
        }
      }
      const relief = v - lo;
      if (relief >= 0.2) cands.push({ r, c, relief });
    }
  }
  cands.sort((a, b) => b.relief - a.relief);

  const out: DragonVein[] = [];
  const used: Array<[number, number]> = [];
  for (const cand of cands) {
    if (out.length >= 2) break;
    if (used.some(([ur, uc]) => Math.hypot(ur - cand.r, uc - cand.c) < 5)) continue;
    // B3392：长距离串珠追踪——原实现只做 8 邻域最陡下降，平坦城区两步即停（实机 4 点/61m），
    // 平洋判据（节点≥3/间距≤400m）无从成立。改为「沿局部脊轴双向行走」：
    // 先用 16 方向 × 半径 2..6 格的平均高程定出脊轴（最高/最低两向），
    // 再沿两向各走 ≤30 步（每步 2 格），只要高程不低于「峰高 − max(0.3, 起伏×0.6)」即继续。
    const peakEl = getElevation(dem, cand.c, cand.r);
    const dropTol = Math.max(0.3, cand.relief * 0.6);
    const axisVec = (() => {
      let bestA = 0, bestV = -Infinity, worstA = 0, worstV = Infinity;
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8;
        const dr = Math.sin(a), dc = Math.cos(a);
        let sum = 0, n = 0;
        for (let d = 2; d <= 6; d++) {
          const rr = Math.round(cand.r + dr * d);
          const cc = Math.round(cand.c + dc * d);
          if (rr < 0 || cc < 0 || rr >= height || cc >= width) continue;
          const v = getElevation(dem, cc, rr);
          if (Number.isFinite(v)) { sum += v; n++; }
        }
        const mean = n ? sum / n : -Infinity;
        if (mean > bestV) { bestV = mean; bestA = a; }
        if (mean < worstV) { worstV = mean; worstA = a; }
      }
      return { a: bestA, b: worstA };
    })();
    const walk = (angle: number): Array<[number, number]> => {
      const pts: Array<[number, number]> = [];
      const dr = Math.sin(angle), dc = Math.cos(angle);
      let r = cand.r, c = cand.c;
      for (let step = 0; step < 30; step++) {
        let placed = false;
        for (const advance of [2, 1]) {
          const nr = Math.round(r + dr * advance);
          const nc = Math.round(c + dc * advance);
          if (nr < 0 || nc < 0 || nr >= height || nc >= width) break;
          const v = getElevation(dem, nc, nr);
          if (Number.isFinite(v) && v >= peakEl - dropTol) { r = nr; c = nc; pts.push([r, c]); placed = true; break; }
        }
        if (!placed) break;
      }
      return pts;
    };
    const back = walk(axisVec.a);
    const fwd = walk(axisVec.b);
    const path: Array<[number, number]> = [...back.reverse(), [cand.r, cand.c], ...fwd];
    if (path.length < 2) continue;
    used.push([cand.r, cand.c]);
    out.push({
      path,
      pathFull: path,
      level: 'sand',
      strength: 20,
      veinType: '水龙',
      plainFallback: true,
      // B3386：兜底脉同样跑平洋龙法（水绕未知传 -1），让平原用户仍能看到藕断丝连/如丝判据
      plainDragon: assessPlainDragonLaw(path, dem),
      ridgeContinuity: 0.2,
      sinuosity: calculateSinuosity(path),
    });
  }
  return out;
}

function buildFlatWaterChainLinks(dem: DEMGrid, wf: WaterFeature): ChainLink[] {
  if (!wf.path || wf.path.length < 4) return [];
  const links: ChainLink[] = [];
  const headLen = Math.max(3, Math.floor(wf.path.length / 4));
  const picks = Math.min(3, headLen);
  const [endLat, endLng] = wf.path[wf.path.length - 1];
  for (let i = 0; i < picks; i++) {
    const [lat, lng] = wf.path[Math.floor((i * (headLen - 1)) / Math.max(1, picks - 1))];
    const [c, r] = coordToGrid(dem, lat, lng);
    let elev = 0;
    if (c >= 0 && c < dem.width && r >= 0 && r < dem.height) {
      const e = dem.data[r * dem.width + c];
      if (!isNaN(e)) elev = Math.round(e);
    }
    const dlng = (lng - endLng) * 111320 * Math.cos(lat * Math.PI / 180);
    const dlat = (lat - endLat) * 110540;
    links.push({ lat, lng, elev, distance: Math.round(Math.sqrt(dlng * dlng + dlat * dlat)) });
  }
  return links;
}

/**
 * 计算龙脉路径的水系环绕度（0-100）
 * 检查龙脉路径周围有多少比例被水体（高汇水区）环绕
 */
function computeWaterEncirclement(
  dem: DEMGrid,
  dragonPath: [number, number][],
  waterFeature: WaterFeature,
): number {
  if (!waterFeature.path || waterFeature.path.length < 3) return 0;

  let surroundedCount = 0;
  const checkRadius = 0.003; // ~300m 检查半径

  for (const [lat, lng] of dragonPath) {
    // 检查龙脉点周围是否有水体路径经过
    let nearWater = 0;
    for (const [wlat, wlng] of waterFeature.path) {
      const dlat = Math.abs(wlat - lat);
      const dlng = Math.abs(wlng - lng);
      if (dlat < checkRadius && dlng < checkRadius) {
        nearWater++;
      }
    }
    // 如果周围有3个以上水体点，认为该点被水环绕
    if (nearWater >= 3) surroundedCount++;
  }

  return dragonPath.length > 0
    ? Math.round((surroundedCount / dragonPath.length) * 100)
    : 0;
}

// ═══════════════════════════════════════════
// 路径平滑（Catmull-Rom 样条）
// ═══════════════════════════════════════════

/**
 * 弦长参数化（centripetal）Catmull-Rom 平滑（M6-T6.1 路径保真核心）：
 * 均匀参数化在不等距节点处产生过冲摆动/削峰（根因 R1）；centripetal（alpha=0.5）
 * 按弦长平方根分配参数，曲线严格过节点、保留真实起伏（>30m 级起伏即节点本身），
 * 仅平滑节点间摆动噪声。签名与旧实现兼容（_tension 保留，centripetal 不使用）。
 * @param path     路径坐标数组 [lat, lng]
 * @param _tension 张力参数（默认 0.5，兼容旧调用，centripetal 实现不使用）
 * @param segments 每段插值细分数（默认 3）
 */
/** 骨架混合采样目标间距（米，developer_note 工程标定值，真实场景待复核）：
 *  显示路径目标点数 = ceil(路径总长/此值)，极值不足处等距补脊点，保证显示路径
 *  长度≈完整路径（偏差 <10%）、蜿蜒形状不丢失（诊断 S1：纯极值采样 73 点→8 点） */
export const SKELETON_TARGET_SPACING_M = 800;
/** 主脉骨架显示点数下限（developer_note）：低于此值长脊在 2D/3D 呈直线观感（用户抱怨节点少） */
export const SKELETON_MIN_DISPLAY_POINTS = 15;
/** 主脉骨架显示点数上限（A1：50→80，配合 800m 间距支撑 15km 级主脉） */
export const SKELETON_MAIN_MAX_POINTS = 80;
/** 骨架显示路径转折判定阈值（度，developer_note 标定值）：相邻段方位角差 ≥ 此值记转折点 */
export const SKELETON_TURN_THRESHOLD_DEG = 25;

/**
 * 骨架显示路径转折点重算（A2）：相邻段方位角差 ≥ SKELETON_TURN_THRESHOLD_DEG 记为转折。
 * 返回索引基于传入路径（即 vein.path 骨架，渲染端 drawTurnAngleLabels 可直接消费）。
 * 宁缺毋滥：无转折返回空数组，不凑数。
 */
export function computeSkeletonTurnPoints(
  path: readonly [number, number][],
): { index: number; angleDeg: number }[] {
  const turns: { index: number; angleDeg: number }[] = [];
  for (let i = 1; i < path.length - 1; i++) {
    const angle = turnAngleAt(path, i);
    if (angle >= SKELETON_TURN_THRESHOLD_DEG) {
      turns.push({ index: i, angleDeg: Math.round(angle) });
    }
  }
  return turns;
}

/**
 * A1 主脉骨架重建：终分类判 main 后从 pathFull 按主脉密度档重建显示骨架。
 * 背景：构建期 classifyDragonLevelFromPath 恒返 branch（初分类最高只给 branch，
 * main 由强度排名终分类产生），主脉骨架从未吃到主脉档（15-80）——所有脉按
 * 支脉档 {3,12} 骨架化，17.98km 主脉显示坍缩到 12 点（探针实测），
 * 这正是用户「主脉过短/节点少」的根因之一。
 * 管线与 buildVeinFromTracedPath 一致：smoothPath → 100m 重采样 → 混合采样 → 转折点。
 */
/** 主脉骨架重建（B418/R1④：改为导出，测试可直驱验证 500+ 点长路径/平洋龙分支） */
export function rebuildMainSkeleton(vein: DragonVein, dem: DEMGrid): void {
  if (!vein.pathFull || vein.pathFull.length < 2) return;
  const smoothed = resamplePathByDistance(smoothPath(vein.pathFull as [number, number][]), 100, 60, 0.2);
  const skeleton = extractDragonSkeleton(smoothed, dem, {
    minPoints: SKELETON_MIN_DISPLAY_POINTS,
    maxPoints: SKELETON_MAIN_MAX_POINTS,
  });
  vein.path = skeleton;
  vein.turnPoints = computeSkeletonTurnPoints(skeleton);
}

/**
 * 基于高程的龙脉骨架提取（用户核心诉求：按高低落差取关键点，非几何抽稀）
 *
 * 原理：沿龙脉路径采样 DEM 高程 → 识别局部峰/谷（高低点）→ 按地形自适应落差
 * 阈值去重近似点 → 保序（太祖→穴单向，不来回）→ A1 混合采样：极值点基础上按
 * SKELETON_TARGET_SPACING_M 等距补脊点（显示路径长度≈完整路径，蜿蜒不丢）→
 * 数量 minPoints-maxPoints 封顶/补齐。返回骨架点数远少于全路径（主脉数百点 → 15-80）。
 *
 * @param path 龙脉路径 [lat,lng][]（100m 重采样后）
 * @param dem DEM 网格（高程采样）
 * @param opts.minPoints 最少点数；maxPoints 最多（主脉调用方传 15/80）
 */
export function extractDragonSkeleton(
  path: readonly [number, number][],
  dem: DEMGrid,
  opts: { minPoints?: number; maxPoints?: number } = {},
): [number, number][] {
  const minPoints = opts.minPoints ?? 5;
  const maxPoints = opts.maxPoints ?? 50;
  if (path.length <= minPoints) return [...path] as [number, number][];

  // 1) 采样高程（越界 NaN 用邻近插值/跳过）
  const elevs: number[] = path.map(([lat, lng]) => {
    try {
      const [c, r] = coordToGrid(dem, lat, lng);
      return getElevation(dem, c, r);
    } catch { return NaN; }
  });
  const valid = elevs.filter(e => Number.isFinite(e));
  const elevRange = valid.length > 0 ? Math.max(...valid) - Math.min(...valid) : 0;
  // 地形自适应落差阈值：山龙（落差大）用大阈值降噪，平原龙（落差小）用小阈值保留微起伏
  // 上限 60m 防山龙过度删点，下限 8m 防平原龙全部保留
  const dropThreshold = Math.min(60, Math.max(8, elevRange * 0.12));

  // 2) 局部极值（峰/谷）：比较前后各 2 点，严格大于/小于才算
  const extremeIdxs: number[] = [0, path.length - 1]; // 首尾恒保留（太祖端/穴端）
  for (let i = 2; i < path.length - 2; i++) {
    const e = elevs[i];
    if (!Number.isFinite(e)) continue;
    const before = [elevs[i - 2], elevs[i - 1]];
    const after = [elevs[i + 1], elevs[i + 2]];
    const isPeak = before.every(v => Number.isFinite(v) && e > v) && after.every(v => Number.isFinite(v) && e > v);
    const isValley = before.every(v => Number.isFinite(v) && e < v) && after.every(v => Number.isFinite(v) && e < v);
    if (isPeak || isValley) extremeIdxs.push(i);
  }
  // 保序
  extremeIdxs.sort((a, b) => a - b);

  // 3) 去重：相邻极值落差 < 阈值（高低几乎一样）或间距过近 → 合并
  const keepIdx: number[] = [];
  for (const i of extremeIdxs) {
    const last = keepIdx[keepIdx.length - 1];
    if (last === undefined) { keepIdx.push(i); continue; }
    const lastElev = elevs[last];
    const curElev = elevs[i];
    const sameHeight = Number.isFinite(lastElev) && Number.isFinite(curElev) && Math.abs(curElev - lastElev) < dropThreshold;
    const tooClose = Math.abs(i - last) <= 3; // 网格 3 格内视为同一起伏
    if (!(sameHeight || tooClose)) keepIdx.push(i);
  }

  // 4) A1 混合采样：极值点 + 等距脊点并集。目标点数按真实路径总长自适应
  //    （ceil(总长/800m)，钳 [minPoints, maxPoints]），极值不足处等距补脊点，
  //    避免纯极值采样把长蜿蜒脊坍缩成 8 点直线（诊断 S1 实测）。
  let totalLenM = 0;
  for (let i = 1; i < path.length; i++) totalLenM += distMeters(path[i - 1], path[i]);
  const target = Math.min(maxPoints, Math.max(minPoints, Math.ceil(totalLenM / SKELETON_TARGET_SPACING_M)));
  const union = new Set(keepIdx);
  if (target > union.size) {
    const stepIdx = (path.length - 1) / (target - 1);
    for (let k = 0; k < target; k++) union.add(Math.round(k * stepIdx));
  }
  let result: [number, number][] = [...union].sort((a, b) => a - b).map(i => [path[i][0], path[i][1]] as [number, number]);
  if (result.length > maxPoints) {
    const step = (path.length - 1) / (maxPoints - 1);
    result = [];
    for (let k = 0; k < maxPoints; k++) {
      const idx = Math.round(k * step);
      result.push([path[idx][0], path[idx][1]]);
    }
  } else if (result.length < minPoints) {
    // 极值不足（平原微起伏）：等距补插到 minPoints，保证连续性与最少骨架
    const step = (path.length - 1) / (minPoints - 1);
    result = [];
    for (let k = 0; k < minPoints; k++) {
      const idx = Math.round(k * step);
      result.push([path[idx][0], path[idx][1]]);
    }
  }
  return result;
}

export function smoothPath(
  path: [number, number][],
  _tension: number = 0.5,
  segments: number = 3,
): [number, number][] {
  if (path.length < 3) return path;
  // 过滤重复点：零间距段使 t 间隔为 0，CR 递推在重复点处退化失真
  // （上游 traceRidgeLine 可能产出重复点；resamplePathByDistance 亦跳过零距段）
  const pts: [number, number][] = [];
  for (const p of path) {
    if (pts.length === 0 || coordDistM(pts[pts.length - 1], p) > 0) pts.push(p);
  }
  if (pts.length < 3) return path;
  const alpha = 0.5;
  // 弦长参数序列：t[i] = Σ dist(p[k-1], p[k])^alpha
  const t: number[] = [0];
  for (let i = 1; i < pts.length; i++) {
    t.push(t[i - 1] + Math.pow(coordDistM(pts[i - 1], pts[i]), alpha));
  }
  const smoothed: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const t0 = t[Math.max(0, i - 1)];
    const t1 = t[i];
    const t2 = t[i + 1];
    const t3 = t[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < segments; s++) {
      const tNow = t1 + (t2 - t1) * (s / segments);
      // 单分量 centripetal CR 递推（t 参数在外推区间 [t0,t3] 内均合法；分母差极小处保护）
      const lerp = (u: number, v: number, tu: number, tv: number): number =>
        Math.abs(tv - tu) < 1e-9 ? u : u + (v - u) * (tNow - tu) / (tv - tu);
      const interp = (ch: number): number => {
        const a1 = lerp(p0[ch], p1[ch], t0, t1);
        const a2 = lerp(p1[ch], p2[ch], t1, t2);
        const a3 = lerp(p2[ch], p3[ch], t2, t3);
        const b1 = lerp(a1, a2, t0, t2);
        const b2 = lerp(a2, a3, t1, t3);
        return lerp(b1, b2, t1, t2);
      };
      smoothed.push([interp(0), interp(1)]);
    }
  }
  smoothed.push(pts[pts.length - 1]);
  return smoothed;
}

/** 两坐标间距离（米，WGS84 近似，与 calculateVeinLength 同口径） */
function coordDistM(a: [number, number], b: [number, number]): number {
  const midLat = (a[0] + b[0]) / 2;
  const dlng = (b[1] - a[1]) * 111320 * Math.cos(midLat * Math.PI / 180);
  const dlat = (b[0] - a[0]) * 110540;
  return Math.sqrt(dlng * dlng + dlat * dlat);
}

/**
 * 固定地理间距重采样（节点稳定性核心修复）：
 * 沿路径按固定间距（米）重新取点，使节点密度与 DEM 分辨率解耦——同一物理路径
 * 无论 30m/60m/90m 分辨率，重采样后节点数一致（≈ 路径总长 / fixedSpacing），
 * 消除"节点时多时少"。相邻采样点间距严格等于 fixedSpacing（末段除外）。
 * M6-T6.1：新增尾部结穴段加密——tailSpacing 传入时，路径末 tailRatio 占比
 * 区间改用更密间距（如 60m 主体 + 末 20% 30m，结穴段入首精度更高）。
 * @param path         原始路径 [lat, lng]
 * @param fixedSpacing 固定间距（米，默认 150——水龙路径兼容；山龙显式传 60）
 * @param tailSpacing  尾部结穴段间距（米，可选；未传则全程 fixedSpacing）
 * @param tailRatio    尾部占比（默认 0.2）
 * 注：切换间距瞬间若已累积距离 carry > tailSpacing，采样点经负 t 外推沿当前段反向
 * 回溯（C1 连续输入下精确命中；折线输入在折角处可能偏移）。本引擎管线输入均为
 * smoothPath 输出（C1），安全；外部直接传折线时请勿在尾部切换间距。
 */
export function resamplePathByDistance(
  path: readonly [number, number][],
  fixedSpacing: number = 150,
  tailSpacing?: number,
  tailRatio: number = 0.2,
): [number, number][] {
  // 防御：fixedSpacing 非法（0/负数 → while 条件恒真死循环；NaN → 行为不确定）时退化为原路径
  if (!Number.isFinite(fixedSpacing) || fixedSpacing <= 0) return [...path] as [number, number][];
  // 防御：tailSpacing 非法（≤0 同样死循环、NaN 塌缩路径）时忽略尾部加密参数
  if (tailSpacing != null && (!Number.isFinite(tailSpacing) || tailSpacing <= 0)) tailSpacing = undefined;
  if (path.length < 2) return [...path] as [number, number][];
  const out: [number, number][] = [[path[0][0], path[0][1]]];
  let carry = 0; // 已累积但未达下一个采样点的距离
  let usedSpacing = fixedSpacing; // 末段判定使用的间距（尾部段以 tailSpacing 计）
  for (let i = 1; i < path.length; i++) {
    const b = path[i];
    let cur = path[i - 1];
    let segLen = coordDistM(cur, b);
    if (!(segLen > 0)) continue; // 重复点跳过
    // 尾部结穴段切换更密间距（按索引比例近似，平滑后路径近均匀分段）
    const spacing = tailSpacing != null && i / path.length >= 1 - tailRatio ? tailSpacing : fixedSpacing;
    usedSpacing = spacing;
    while (carry + segLen >= spacing) {
      const need = spacing - carry;
      const t = need / segLen;
      const pl = cur[0] + (b[0] - cur[0]) * t;
      const pn = cur[1] + (b[1] - cur[1]) * t;
      out.push([pl, pn]);
      carry = 0;
      segLen -= need;
      cur = [pl, pn];
    }
    carry += segLen;
  }
  // 尾部：保留末点（首尾语义）；与最后采样点过近则替换，避免超短段破坏间距均匀
  const end = path[path.length - 1];
  const lastSampled = out[out.length - 1];
  if (out.length === 1 || coordDistM(lastSampled, end) > usedSpacing * 0.5) {
    out.push(end);
  } else {
    out[out.length - 1] = end;
  }
  return out;
}

// ═══════════════════════════════════════════
// D1 转折控制：限转折 / 强转折计数 / DP 抽稀
// ═══════════════════════════════════════════

/** 相邻三点转向角（度；与渲染端 isTurningPoint 同逻辑） */
function turnAngleAt(
  path: readonly [number, number][],
  i: number,
): number {
  if (i === 0 || i >= path.length - 1) return 0;
  const prev = path[i - 1], curr = path[i], next = path[i + 1];
  const a1 = Math.atan2(curr[0] - prev[0], curr[1] - prev[1]) * 180 / Math.PI;
  const a2 = Math.atan2(next[0] - curr[0], next[1] - curr[1]) * 180 / Math.PI;
  let diff = Math.abs(a2 - a1);
  if (diff > 180) diff = 360 - diff;
  return diff;
}

/** 相邻三点转向角检测（>thresholdDeg 视为有效转折） */
function isTurningPointPath(
  path: readonly [number, number][],
  i: number,
  thresholdDeg: number,
): boolean {
  return turnAngleAt(path, i) > thresholdDeg;
}

/** 统计路径上转向角超过 thresholdDeg 的转折点数（D1 转折惩罚用） */
export function countSharpTurns(
  path: readonly [number, number][],
  thresholdDeg = 45,
): number {
  let turns = 0;
  for (let i = 1; i < path.length - 1; i++) {
    if (isTurningPointPath(path, i, thresholdDeg)) turns++;
  }
  return turns;
}

/** 转折分段信息（R15-T1.1 保留制：每段内转折数 ≤ maxTurns） */
export interface LimitTurnsSegment {
  /** 段起点在原始路径中的索引（含） */
  start: number;
  /** 段终点在原始路径中的索引（含） */
  end: number;
  /** 是否续接段（超限后的低置信段，渲染端半透明/虚线提示） */
  continuation?: boolean;
}

/** 单处转折明细（供渲染端标注转角度数） */
export interface LimitTurnsTurn {
  /** 转折点在原始路径中的索引 */
  index: number;
  /** 转向角（度，四舍五入） */
  angleDeg: number;
}

export interface LimitTurnsResult {
  /** 完整路径（R15-T1.1 保留制：全部点保留，不再截断丢弃/直连收尾） */
  path: [number, number][];
  /** 是否发生转折超限（超限时仍返回完整路径，仅标记供渲染端提示） */
  truncated: boolean;
  /** 兼容字段：保留制下不再直连合成，恒为 undefined */
  synthetic?: boolean;
  /** 分段信息（转折超限时切分为主干段+续接段；未超限时为全段） */
  segments: LimitTurnsSegment[];
  /** 全部有效转折点明细（>thresholdDeg），供渲染端标注转角度数 */
  turns: LimitTurnsTurn[];
}

/**
 * 龙脉路径转折控制（D1 规格：转折 ≤10，理想 3-6）。
 * R15-T1.1 保留制重构（消除"截断丢弃/直连收尾"根因，保证 祖山→穴位 完整链路）：
 * - 转折未超限：原样返回，segments=[全段]；
 * - 转折超限：**不再丢弃任何点**——完整路径保留，按转折点序列切分为
 *   "主干段+续接段"（每段内转折数 ≤ maxTurns）输出 segments，渲染端整条连绘、
 *   续接段以低置信样式（半透明/虚线）提示；turns 明细供标注转角度数。
 * @param path        龙脉路径 [lat, lng]
 * @param maxTurns    单段允许的最大转折数（默认 24：全程保留前提下不再硬截断）
 * @param thresholdDeg 转折角度阈值（默认 25°：比旧 30° 更敏感，配合审峡/转折标注）
 */
export function limitTurns(
  path: readonly [number, number][],
  maxTurns = 24,
  thresholdDeg = 25,
): LimitTurnsResult {
  // R15-T1.1 健壮性：maxTurns ≤ 0 时钳制为 1（每段至少容纳 1 个转折，避免除零/死循环）
  maxTurns = Math.max(1, Math.floor(maxTurns) || 1);
  if (path.length < 4) {
    return {
      path: [...path],
      truncated: false,
      segments: path.length > 1 ? [{ start: 0, end: path.length - 1 }] : [],
      turns: [],
    };
  }

  // 1. 收集全部有效转折点（index + 转向角）
  const turns: LimitTurnsTurn[] = [];
  for (let i = 1; i < path.length - 1; i++) {
    const angle = turnAngleAt(path, i);
    if (angle > thresholdDeg) turns.push({ index: i, angleDeg: Math.round(angle) });
  }

  // 2. 未超限：原样返回
  if (turns.length <= maxTurns) {
    return {
      path: [...path],
      truncated: false,
      segments: [{ start: 0, end: path.length - 1 }],
      turns,
    };
  }

  // 3. 保留制分段：每段 ≤ maxTurns 个转折，段间无缝首尾相接（下一段 start = 上一段 end + 1，
  //    零重叠零缺口；转折点全部落在某段内，非转折路径点由 path 全长覆盖）
  const segments: LimitTurnsSegment[] = [];
  const segCount = Math.ceil(turns.length / maxTurns);
  for (let s = 0; s < segCount; s++) {
    const lastTurnIdx = turns[Math.min((s + 1) * maxTurns, turns.length) - 1].index;
    // W8 段间零缺口：下一段 start = 上一段 end + 1。旧实现用下一段首转折 index 作起点，
    // 转折点不相邻（真实龙脉常态）时段间出现缺口，渲染端按段连绘会跳过缺口路径点形成视觉截直
    const start = s === 0 ? 0 : segments[s - 1].end + 1;
    const end = s === segCount - 1 ? path.length - 1 : lastTurnIdx;
    segments.push({ start, end, continuation: s > 0 });
  }

  return { path: [...path], truncated: true, segments, turns };
}

/**
 * Douglas-Peucker 抽稀（引擎层纯函数，替代渲染端 Leaflet simplify 用于水龙路径）
 * @param path      路径坐标 [lat, lng]
 * @param tolerance 容差（度；0.0004° ≈ 45m）
 */
export function simplifyPathDP(
  path: readonly [number, number][],
  tolerance: number,
): [number, number][] {
  if (path.length < 3) return [...path];
  const keep: boolean[] = new Array(path.length).fill(false);
  keep[0] = true;
  keep[path.length - 1] = true;

  const perpDist = (p: [number, number], a: [number, number], b: [number, number]): number => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len === 0) return Math.sqrt((p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2);
    return Math.abs((p[1] - a[1]) * dx - (p[0] - a[0]) * dy) / len;
  };

  const stack: [number, number][] = [[0, path.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let maxDist = 0, maxIdx = -1;
    for (let i = start + 1; i < end; i++) {
      const d = perpDist(path[i], path[start], path[end]);
      if (d > maxDist) { maxDist = d; maxIdx = i; }
    }
    if (maxIdx >= 0 && maxDist > tolerance) {
      keep[maxIdx] = true;
      stack.push([start, maxIdx], [maxIdx, end]);
    }
  }
  return path.filter((_, i) => keep[i]);
}

/**
 * 路径保真度：smoothed 每点距原始脊线最近格点的 RMS 偏差（格）。
 * M6-T6.1 验收：合成 DEM 已知脊线场景 RMS <1 格；>1 格视为低保真段
 * （2D/3D 绘制端据此虚线化，见 veinRenderStyle）。
 * @param original 原始脊线路径 [lat, lng]（traceRidgeLine 输出）
 * @param smoothed 平滑/重采样后路径 [lat, lng]
 * @param dem      网格（坐标 → 格索引）
 */
export function computePathFidelity(
  original: readonly [number, number][],
  smoothed: readonly [number, number][],
  dem: DEMGrid,
): number {
  const origGrid = original.map(([la, ln]) => coordToGrid(dem, la, ln));
  let sumSq = 0;
  let count = 0;
  for (const [la, ln] of smoothed) {
    const [c, r] = coordToGrid(dem, la, ln);
    let minD2 = Infinity;
    for (const [oc, orr] of origGrid) {
      const dc = c - oc;
      const dr = r - orr;
      const d2 = dc * dc + dr * dr;
      if (d2 < minD2) minD2 = d2;
      if (minD2 === 0) break;
    }
    if (minD2 < Infinity) { sumSq += minD2; count++; }
  }
  return count > 0 ? Math.sqrt(sumSq / count) : 0;
}

/** T6.3 绘制样式决策输出（2D 折线 / 3D 管道共同消费） */
export interface VeinRenderStyle {
  /** 虚线样式（'8,4' 等；undefined = 实线）。低保真段（pathFidelity>1）虚线化 */
  dashArray?: string;
  /** 不透明度。truncated 脉半透明显示不隐藏（验收 §11.3） */
  opacity: number;
}

/**
 * 龙脉渲染样式决策（M6-T6.3 统一决策源）：
 * - 低保真段（pathFidelity>1）：虚线化（主脉 6,4 / 支脉 4,4 / 砂脉保持 5,5）+ 降不透明度；
 * - truncated 脉：半透明显示不隐藏（0.6/0.4/0.2），替代旧"被隐藏"行为（根因 R3）；
 * - 正常主脉保持实线 0.92（Task0.1 恢复全量的视觉基线）。
 */
export function veinRenderStyle(vein: { level?: string; truncated?: boolean; pathFidelity?: number; crossBlock?: boolean }): VeinRenderStyle {
  const lowFidelity = (vein.pathFidelity ?? 0) > 1;
  const truncated = !!vein.truncated;
  const crossBlock = !!vein.crossBlock;
  if (crossBlock) {
    return { dashArray: '3,5', opacity: 0.2 };
  }
  if (vein.level === 'main') {
    return {
      dashArray: lowFidelity ? '6,4' : undefined,
      opacity: truncated ? 0.6 : lowFidelity ? 0.7 : 0.92,
    };
  }
  if (vein.level === 'branch') {
    return {
      dashArray: lowFidelity ? '4,4' : '8,4',
      opacity: truncated ? 0.4 : lowFidelity ? 0.45 : 0.55,
    };
  }
  return { dashArray: '5,5', opacity: truncated ? 0.2 : 0.3 };
}

// ═══════════════════════════════════════════
// 辅助
// ═══════════════════════════════════════════

/** 计算龙脉长度（米，基于坐标间距离） */
function calculateVeinLength(vein: DragonVein): number {
  const path = vein.path;
  if (path.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const dlng = (path[i][1] - path[i - 1][1]) * 111320 * Math.cos(path[i][0] * Math.PI / 180);
    const dlat = (path[i][0] - path[i - 1][0]) * 110540;
    total += Math.sqrt(dlng * dlng + dlat * dlat);
  }
  return total;
}

// ═══════════════════════════════════════════
// 分支关系树
// ═══════════════════════════════════════════

/** 龙脉分支关系树 */
export interface DragonVeinTree {
  main: DragonVein;
  branches: DragonVein[];
  sands: DragonVein[];
  relationships: Array<{
    parent: number;
    child: number;
    type: 'branch' | 'sand';
  }>;
}

/**
 * 构建龙脉分支关系树
 */
export function buildDragonVeinHierarchy(veins: DragonVein[]): DragonVeinTree {
  if (veins.length === 0) {
    return {
      main: { path: [], level: 'main', strength: 0 },
      branches: [],
      sands: [],
      relationships: [],
    };
  }

  const sorted = [...veins].sort((a, b) => b.strength - a.strength);
  const main = sorted[0];
  const branches: DragonVein[] = [];
  const sands: DragonVein[] = [];
  const relationships: Array<{
    parent: number;
    child: number;
    type: 'branch' | 'sand';
  }> = [];

  for (let i = 1; i < sorted.length; i++) {
    const vein = sorted[i];
    if (vein.level === 'branch' || vein.strength > 40) {
      branches.push(vein);
    } else {
      sands.push(vein);
    }
  }

  // P2-4：branch 父子关系用距离阈值——分支与主脉最近点 <2km 挂 main，否则视为独立支脉（父 -1）
  // （原实现算出 minDist 但未参与判定，parent 恒为 0，树状分级渲染无真实父子层级）
  const PARENT_DIST_DEG = 0.02; // ≈2km（纬度），分支“近主脉”判定
  for (let bi = 0; bi < branches.length; bi++) {
    const branch = branches[bi];
    if (branch.path.length === 0 || main.path.length === 0) {
      relationships.push({ parent: -1, child: bi + 1, type: 'branch' });
      continue;
    }
    const [bx, by] = branch.path[0];
    let minDist = Infinity;
    for (const [mx, my] of main.path) {
      const d = Math.sqrt((bx - mx) ** 2 + (by - my) ** 2);
      if (d < minDist) minDist = d;
    }
    relationships.push({
      parent: minDist < PARENT_DIST_DEG ? 0 : -1,
      child: bi + 1,
      type: 'branch',
    });
  }

  for (const sand of sands) {
    if (sand.path.length === 0) continue;
    const [sx, sy] = sand.path[0];
    let minDist = Infinity;
    let parentIdx = 0;

    for (const [mx, my] of main.path) {
      const d = Math.sqrt((sx - mx) ** 2 + (sy - my) ** 2);
      if (d < minDist) {
        minDist = d;
        parentIdx = 0;
      }
    }

    for (let bi = 0; bi < branches.length; bi++) {
      for (const [bx, by] of branches[bi].path) {
        const d = Math.sqrt((sx - bx) ** 2 + (sy - by) ** 2);
        if (d < minDist) {
          minDist = d;
          parentIdx = bi + 1;
        }
      }
    }

    relationships.push({
      parent: parentIdx,
      child: branches.length + sands.indexOf(sand) + 1,
      type: 'sand',
    });
  }

  return { main, branches, sands, relationships };
}

// ═══════════════════════════════════════════
// 寻龙核心要素
// ═══════════════════════════════════════════

/**
 * 祖山识别（太祖山）
 */
export function findAncestorMountain(
  mainVein: DragonVein,
  dem: DEMGrid,
): [number, number] | null {
  const { path } = mainVein;
  if (path.length < 2) return null;

  let maxElev = -Infinity;
  let ancestor: [number, number] | null = null;

  for (const [lat, lng] of path) {
    const [c, r] = coordToGrid(dem, lat, lng);
    const elev = getElevation(dem, c, r);
    if (!isNaN(elev) && elev > maxElev) {
      maxElev = elev;
      ancestor = [lat, lng];
    }
  }
  return ancestor;
}

/**
 * 父山识别（父母山）
 */
export function findParentMountain(
  mainVein: DragonVein,
  xuePoint: [number, number],
  dem: DEMGrid,
): [number, number] | null {
  const { path } = mainVein;
  if (path.length === 0) return null;

  let peakElev = -Infinity;
  let peakIdx = 0;
  for (let i = 0; i < path.length; i++) {
    const [c, r] = coordToGrid(dem, path[i][0], path[i][1]);
    const elev = getElevation(dem, c, r);
    if (!isNaN(elev) && elev > peakElev) {
      peakElev = elev;
      peakIdx = i;
    }
  }

  const searchStart = Math.max(0, peakIdx - 5);
  const searchEnd = Math.min(path.length - 1, peakIdx + 5);

  let minDist = Infinity;
  let parent: [number, number] | null = null;
  for (let i = searchStart; i <= searchEnd; i++) {
    const [lat, lng] = path[i];
    const dlng = (lng - xuePoint[1]) * 111320 * Math.cos(xuePoint[0] * Math.PI / 180);
    const dlat = (lat - xuePoint[0]) * 110540;
    const d = Math.sqrt(dlng * dlng + dlat * dlat);
    if (d > 50 && d < minDist) {
      minDist = d;
      parent = [lat, lng];
    }
  }
  return parent;
}

/**
 * 龙脉强度分级（强/中/弱）
 * 依据《撼龙经》“龙强则穴真”原则
 */
function gradeStrength(strength: number): '强' | '中' | '弱' {
  if (strength >= 70) return '强';
  if (strength >= 40) return '中';
  return '弱';
}

/**
 * 检测龙脉路径上多个过峡点
 * 过峡 = 龙脉上两峰间的明显凹陷（前后下降均超过阈值的局部最低点）
 *
 * @param veinPath 龙脉路径 [lat, lng][]
 * @param dem      DEM 网格
 * @param dropThreshold 前后下降阈值（米）
 * @returns 过峡坐标数组
 */
export function detectMultipleGorges(
  veinPath: [number, number][],
  dem: DEMGrid,
  dropThreshold?: number,
): [number, number][] {
  if (veinPath.length < 5) return [];

  const elevations: number[] = veinPath.map(([lat, lng]) => {
    const [c, r] = coordToGrid(dem, lat, lng);
    return getElevation(dem, c, r);
  });

  // R1 自适应阈值：按龙脉高程范围动态调整，山龙（大起伏）用大阈值降噪，平原龙用小阈值保留微弱形态。
  // 显式传入 dropThreshold 时尊重调用方（如 detectGorgeMorphs 定制），未传时自适应。
  const validElevs = elevations.filter(e => !isNaN(e));
  const elevRange = validElevs.length > 0 ? Math.max(...validElevs) - Math.min(...validElevs) : 0;
  const adaptiveThreshold = Math.min(80, Math.max(15, elevRange * 0.08));
  const effectiveThreshold = dropThreshold ?? adaptiveThreshold;

  const gorges: [number, number][] = [];
  const windowSize = Math.max(3, Math.min(8, Math.floor(veinPath.length / 6)));

  for (let i = windowSize; i < elevations.length - windowSize; i++) {
    if (isNaN(elevations[i])) continue;

    // 前方局部最高
    let maxBefore = elevations[i];
    for (let j = Math.max(0, i - windowSize); j < i; j++) {
      if (!isNaN(elevations[j]) && elevations[j] > maxBefore) maxBefore = elevations[j];
    }
    // 后方局部最高
    let maxAfter = elevations[i];
    for (let j = i + 1; j <= Math.min(elevations.length - 1, i + windowSize); j++) {
      if (!isNaN(elevations[j]) && elevations[j] > maxAfter) maxAfter = elevations[j];
    }

    const dropBefore = maxBefore - elevations[i];
    const dropAfter = maxAfter - elevations[i];

    if (dropBefore >= effectiveThreshold && dropAfter >= effectiveThreshold) {
      // 势评估（看势不看数量）：真过峡 = 两侧夹束对称 + 相对该脉起伏显著。
      // 对称束气度：min/max 接近 1 = 蜂腰式两侧夹束；偏斜（单侧陡坡）非过峡。
      // 相对深度：较浅一侧也须达到该脉高程范围的显著比例（山龙大起伏下小谷不算势）。
      const symmetry = Math.min(dropBefore, dropAfter) / Math.max(dropBefore, dropAfter);
      const relDepth = Math.min(dropBefore, dropAfter) / Math.max(1, elevRange);
      if (symmetry < 0.35) continue;          // 单侧陡坡：非束气
      if (relDepth < 0.05) continue;          // 相对不显著：非真过峡（数量由势决定，不固定）
      // 确保与上一个过峡点距离足够（避免重复检测）
      const lastGorge = gorges[gorges.length - 1];
      if (lastGorge) {
        const [lastLat, lastLng] = lastGorge;
        const [currLat, currLng] = veinPath[i];
        const dlng = (currLng - lastLng) * 111320;
        const dlat = (currLat - lastLat) * 110540;
        const d = Math.sqrt(dlng * dlng + dlat * dlat);
        if (d < 100) continue; // 距离太近，跳过
      }
      gorges.push(veinPath[i]);
    }
  }

  return gorges;
}

/**
 * 过峡检测（单点）——返回龙脉路径上第一个过峡点
 */
/**
 * B4707 —— **局部极小过峡**（回退判据）。
 *
 * 由来：`detectMultipleGorges` 要求"前局部最高→后局部最高"的**双降 V 型**，在平滑后的真实主脉上
 * 实测 0/8（连 5m 门槛都是 0 处，B4706）；而 2D 侧一直用简单的"相邻三点低点"兜底，两套口径互不一致。
 * 本函数把 2D 那条判据搬到引擎（**只作为回退**，主判据仍是双降），并给出来源标记供面板/审计区分。
 *
 * @param minDrop 相邻两侧的最小落差（米），默认 5m（与 B4706 的诊断口径一致）
 */
export function detectLocalMinimaGorges(
  veinPath: [number, number][],
  dem: DEMGrid,
  minDrop = 5,
): [number, number][] {
  if (!Array.isArray(veinPath) || veinPath.length < 3) return [];
  const elev = veinPath.map(([lat, lng]) => {
    const [c, r] = coordToGrid(dem, lat, lng);
    return getElevation(dem, c, r);
  });
  const out: [number, number][] = [];
  for (let i = 1; i < elev.length - 1; i++) {
    const [a, b, c] = [elev[i - 1], elev[i], elev[i + 1]];
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) continue;
    if (b < a && b < c && Math.min(a - b, c - b) >= minDrop) out.push(veinPath[i]);
  }
  return out;
}

export function detectGorge(
  veinPath: [number, number][],
  dem: DEMGrid,
): [number, number] | null {
  const gorges = detectMultipleGorges(veinPath, dem);
  return gorges.length > 0 ? gorges[0] : null;
}

/**
 * 过峡形态细分（R15-T1.3）
 *
 * 在 detectMultipleGorges 双降判定基础上，对每个过峡点做垂直剖面（±halfSpan 格）
 * 依谷宽比（半高线收窄度）与峰形分类。注意：detectMultipleGorges 标记的是
 * "进入谷地"的第一个双降点而非谷底最低点，故先做谷底精确定位（±windowSize
 * 窗口内最低点）再分析，避免降差/形态误判。
 * - 蜂腰：两侧山体夹峙、半高线距中心近（谷窄），束气最紧；
 * - 鹤膝：谷底中心相对谷肩有凸节（峡中起泡）；
 * - 串珠：左右双峰显著且峰距远（两峰夹峡成串）；
 * - 崩洪：降幅大且谷宽（水势冲刷之形）；
 * - 一般：以上皆非。
 *
 * @param veinPath 龙脉路径 [lat, lng]
 * @param dem      DEM 网格
 * @param opts     halfSpan 剖面半宽（格，默认 4）、dropThreshold 双降阈值（m，默认 20）
 * @returns 过峡形态数组（含形态、谷宽比、依据描述）
 */
export function detectGorgeMorphs(
  veinPath: [number, number][],
  dem: DEMGrid,
  opts?: { halfSpan?: number; dropThreshold?: number },
): GorgeMorphInfo[] {
  const halfSpan = opts?.halfSpan ?? 4;
  const dropThreshold = opts?.dropThreshold ?? 20;
  const gorges = detectMultipleGorges(veinPath, dem, dropThreshold);
  if (gorges.length === 0) return [];

  const results: GorgeMorphInfo[] = [];
  for (const g of gorges) {
    // 定位过峡点在路径中的索引（detectMultipleGorges 返回路径上坐标）
    let idx = -1;
    let bestD = Infinity;
    veinPath.forEach((p, i) => {
      const d = (p[0] - g[0]) ** 2 + (p[1] - g[1]) ** 2;
      if (d < bestD) { bestD = d; idx = i; }
    });
    if (idx < 2 || idx >= veinPath.length - 2) continue;

    // 谷底精确定位：detectMultipleGorges 标记的是进入谷地的首个双降点，
    // 其 ±4 窗口可能只有一侧有峰（另一侧仍是谷底）导致降差≈0；
    // 故在同窗口 ±windowSize 内找路径最低点作为真正的峡底再分析。
    const windowSize = Math.max(3, Math.min(8, Math.floor(veinPath.length / 6)));
    let bottomIdx = idx;
    let bottomElev = Infinity;
    for (let j = Math.max(0, idx - windowSize); j <= Math.min(veinPath.length - 1, idx + windowSize); j++) {
      const [jc, jr] = coordToGrid(dem, veinPath[j][0], veinPath[j][1]);
      const e = getElevation(dem, jc, jr);
      if (isFinite(e) && e < bottomElev) { bottomElev = e; bottomIdx = j; }
    }
    idx = bottomIdx;
    if (idx < 2 || idx >= veinPath.length - 2) continue;

    // 剖面中心取谷底路径点（非 detectMultipleGorges 的首个双降点）
    const [c, r] = coordToGrid(dem, veinPath[idx][0], veinPath[idx][1]);
    if (c < halfSpan || c >= dem.width - halfSpan || r < halfSpan || r >= dem.height - halfSpan) continue;
    const base = getElevation(dem, c, r);
    if (!isFinite(base)) continue;

    // 局部走向（前后各 2 点差分）→ 垂直剖面方向
    const [cp, rp] = coordToGrid(dem, veinPath[idx - 2][0], veinPath[idx - 2][1]);
    const [cn, rn] = coordToGrid(dem, veinPath[idx + 2][0], veinPath[idx + 2][1]);
    let dirC = cn - cp, dirR = rn - rp;
    const dirLen = Math.sqrt(dirC * dirC + dirR * dirR);
    if (dirLen < 1e-6) continue;
    dirC /= dirLen; dirR /= dirLen;
    const perpC = -dirR, perpR = dirC;

    const prof: number[] = [];
    for (let k = -halfSpan; k <= halfSpan; k++) {
      prof.push(getElevation(dem, Math.round(c + perpC * k), Math.round(r + perpR * k)));
    }
    const center = halfSpan;

    // 过峡高程差：沿路径前后 4 点窗口最高 - 峡底
    let maxBefore = base, maxAfter = base;
    for (let j = Math.max(0, idx - 4); j < idx; j++) {
      const [jc, jr] = coordToGrid(dem, veinPath[j][0], veinPath[j][1]);
      const e = getElevation(dem, jc, jr);
      if (isFinite(e) && e > maxBefore) maxBefore = e;
    }
    for (let j = idx + 1; j <= Math.min(veinPath.length - 1, idx + 4); j++) {
      const [jc, jr] = coordToGrid(dem, veinPath[j][0], veinPath[j][1]);
      const e = getElevation(dem, jc, jr);
      if (isFinite(e) && e > maxAfter) maxAfter = e;
    }
    const elevDiff = Math.min(maxBefore - base, maxAfter - base);
    if (elevDiff < dropThreshold) continue;

    // 谷宽比：两侧剖面达到半高线（base + 40% 降幅）的最远格数占比，越小越窄
    const halfLift = base + Math.max(5, elevDiff * 0.4);
    let leftReach = 0, rightReach = 0;
    for (let k = 1; k <= halfSpan; k++) {
      if (isFinite(prof[center - k]) && prof[center - k] >= halfLift) leftReach = k;
      if (isFinite(prof[center + k]) && prof[center + k] >= halfLift) rightReach = k;
    }
    const waistRatio = (leftReach + rightReach) / (2 * halfSpan);

    // 左右峰值（双峰判定）
    let leftPeak = base, rightPeak = base;
    for (let k = 1; k <= halfSpan; k++) {
      if (isFinite(prof[center - k])) leftPeak = Math.max(leftPeak, prof[center - k]);
      if (isFinite(prof[center + k])) rightPeak = Math.max(rightPeak, prof[center + k]);
    }
    const twinPeaks = (leftPeak - base >= dropThreshold) && (rightPeak - base >= dropThreshold);

    // 鹤膝：谷底中心相对两侧谷肩有凸节（沿路径剖面，峡底附近先升后降的小凸）
    let craneKnee = false;
    for (let j = Math.max(1, idx - 3); j <= Math.min(veinPath.length - 2, idx + 3); j++) {
      if (j === idx) continue;
      const [jc, jr] = coordToGrid(dem, veinPath[j][0], veinPath[j][1]);
      const [jc1, jr1] = coordToGrid(dem, veinPath[j - 1][0], veinPath[j - 1][1]);
      const [jc2, jr2] = coordToGrid(dem, veinPath[j + 1][0], veinPath[j + 1][1]);
      const p = getElevation(dem, jc, jr);
      const pp = getElevation(dem, jc1, jr1);
      const pn = getElevation(dem, jc2, jr2);
      if (isFinite(p) && isFinite(pp) && isFinite(pn) && p > pp + 8 && p > pn + 8) {
        craneKnee = true;
        break;
      }
    }

    let morph: GorgeMorphInfo['morph'];
    let desc: string;
    if (craneKnee && waistRatio <= 0.55) {
      morph = '鹤膝';
      desc = `峡中起节（谷肩凸起），形如鹤膝；束气最紧，节为气束再化之枢`;
    } else if (twinPeaks && waistRatio <= 0.45) {
      morph = '蜂腰';
      desc = `两侧山体夹峙、谷宽比 ${Math.round(waistRatio * 100)}%，细窄如蜂腰，束气收聚有力`;
    } else if (twinPeaks && (leftReach >= halfSpan || rightReach >= halfSpan)) {
      morph = '串珠';
      desc = `两峰夹峡成串（左右峰高差 ${Math.round(leftPeak - base)}m/${Math.round(rightPeak - base)}m），如珠串相连`;
    } else if (elevDiff >= 60 && waistRatio >= 0.6) {
      morph = '崩洪';
      desc = `降幅 ${Math.round(elevDiff)}m 且谷宽 ${Math.round(waistRatio * 100)}%，水势崩洪冲刷之形`;
    } else {
      morph = '一般';
      desc = `过峡降幅 ${Math.round(elevDiff)}m，形制平常`;
    }

    // 同一峡口去重：多个过峡点经谷底定位收敛到同一谷底时仅输出一次（距离 <100m）
    if (results.length > 0) {
      const last = results[results.length - 1].pos;
      const dlng = (veinPath[idx][1] - last[1]) * 111320;
      const dlat = (veinPath[idx][0] - last[0]) * 110540;
      if (Math.sqrt(dlng * dlng + dlat * dlat) < 100) continue;
    }

    results.push({
      pos: veinPath[idx],
      elevDiff: Math.round(elevDiff),
      morph,
      waistRatio: Math.round(waistRatio * 100) / 100,
      desc,
    });
  }
  return results;
}

/**
 * 束气脱卸评估（R15-T1.3）
 *
 * 以束气点→穴位的沿脉距离与高差判定脱卸（气过峡而化）是否有效：
 * 沿脉距离 100~2000m 且高差 5~400m 为有效；过短则气未化、过长则气已散。
 *
 * @param veinPath    龙脉路径 [lat, lng]
 * @param constriction 束气点（detectConstriction 产出）
 * @param xuePoint    穴位坐标 [lat, lng]
 * @param dem         DEM 网格
 * @returns 脱卸评估（无效/无束气点返回 null 由调用方忽略）
 */
export function evaluateTuoxie(
  veinPath: [number, number][],
  constriction: [number, number] | null,
  xuePoint: [number, number],
  dem: DEMGrid,
): TuoxieInfo | null {
  if (!constriction || veinPath.length < 2) return null;

  // 定位束气点与穴位的路径索引（取最近点）
  const findIdx = (p: [number, number]): number => {
    let best = 0, bestD = Infinity;
    veinPath.forEach((q, i) => {
      const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  };
  const ci = findIdx(constriction);
  const xi = findIdx(xuePoint);
  const [a, b] = ci <= xi ? [ci, xi] : [xi, ci];

  // 沿脉距离（经纬度近似米，逐段累加）
  let distM = 0;
  for (let i = a; i < b; i++) {
    const [lat1, lng1] = veinPath[i];
    const [lat2, lng2] = veinPath[i + 1];
    const dlat = (lat1 - lat2) * 110540;
    const dlng = (lng1 - lng2) * 111320 * Math.cos(lat1 * Math.PI / 180);
    distM += Math.sqrt(dlat * dlat + dlng * dlng);
  }

  // 高差：束气点高程 - 穴位高程
  const [cc, cr] = coordToGrid(dem, constriction[0], constriction[1]);
  const [xc, xr] = coordToGrid(dem, xuePoint[0], xuePoint[1]);
  const dropM = getElevation(dem, cc, cr) - getElevation(dem, xc, xr);

  const valid = distM >= 100 && distM <= 2000 && dropM >= 5 && dropM <= 400;
  const desc = valid
    ? `束气距穴 ${Math.round(distM)}m、高差 ${Math.round(dropM)}m，脱卸有效（气过峡而化，徐行入穴）`
    : `束气距穴 ${Math.round(distM)}m、高差 ${Math.round(dropM)}m，脱卸不足/过度，束气作用减弱`;
  return { distM: Math.round(distM), dropM: Math.round(dropM), valid, desc };
}

/**
 * 开帐真形态检测（R15-T1.2 垂直剖面两翼探测）
 *
 * 旧实现为"其他龙脉分支起点靠近主脉 ≤200m"的间接近似，非真"两翼展开"。
 * 现重写：沿主脉每点取垂直方向 ±halfSpan 格高程剖面，检测对称的"余气山体"——
 * 每侧剖面高程先升后降（翼峰距主脉谷底 lift ≥ minLift 且峰后显著下降），
 * 两侧 lift 相近、峰位对称。输出两翼端点 + 宽度 + 出脉格（中出/左出/右出）。
 *
 * @param veinPath 主脉路径 [lat, lng]
 * @param dem      DEM 网格
 * @param opts     halfSpan 剖面半宽（格，默认 6）、minLift 翼峰最小高差（m，默认 15）
 * @returns 开帐信息（pos=开帐点，leftWing/rightWing=两翼端点，width=两翼水平距离，
 *          aspect=主脉出口段与穿心方向的夹角格：|θ|<25°=中出，否则按偏转方向分左/右出）
 */
/**
 * B4708 —— 开帐诊断：沿主脉逐点量"两翼最大抬升（米）"。
 *
 * 由来：`detectCurtainSpread` 要求 lift ≥15m、且两侧对称（差 ≤max(15, 0.5·max)）、峰位差 ≤3 格、
 * 峰后还要显著下降 —— 实测 8 个地块 **0/8**，连降到 6m 都不成立（B4705）。
 * 本条只做**测量**，返回最大抬升，供面板/审计回答"差多少"；判据与实现都不动。
 */
export function measureCurtainMaxLift(
  veinPath: [number, number][],
  dem: DEMGrid,
  halfSpan = 6,
): number {
  if (!Array.isArray(veinPath) || veinPath.length < 5) return 0;
  let maxLift = 0;
  for (let i = 2; i < veinPath.length - 3; i += 2) {
    const [c0, r0] = coordToGrid(dem, veinPath[i][0], veinPath[i][1]);
    if (c0 < halfSpan || c0 >= dem.width - halfSpan || r0 < halfSpan || r0 >= dem.height - halfSpan) continue;
    const [cp, rp] = coordToGrid(dem, veinPath[i - 2][0], veinPath[i - 2][1]);
    const [cn, rn] = coordToGrid(dem, veinPath[i + 2][0], veinPath[i + 2][1]);
    let dirC = cn - cp, dirR = rn - rp;
    const dirLen = Math.sqrt(dirC * dirC + dirR * dirR);
    if (dirLen < 1e-6) continue;
    dirC /= dirLen; dirR /= dirLen;
    const perpC = -dirR, perpR = dirC;
    for (const sign of [-1, 1]) {
      const prof: number[] = [];
      for (let k = 0; k <= halfSpan; k++) {
        prof.push(getElevation(dem, Math.round(c0 + sign * perpC * k), Math.round(r0 + sign * perpR * k)));
      }
      const base = prof[0];
      if (!Number.isFinite(base)) continue;
      for (let k = 1; k < prof.length; k++) {
        if (!Number.isFinite(prof[k])) continue;
        maxLift = Math.max(maxLift, prof[k] - base);
      }
    }
  }
  return Math.round(maxLift * 10) / 10;
}

export interface CurtainSpreadDiagnostics {
  /** 采样到的候选点数（两侧都出现"先升后降"形） */
  samples: number;
  /** 实测最大单侧抬升（米） */
  maxLift: number;
  /** 两侧抬升差的最小值（米，越小越对称；Infinity = 无样本） */
  minLiftDiff: number;
  /** 两侧峰位差的最小值（格） */
  minPeakGap: number;
  /** 峰后下降是否曾满足过（≥max(5, peak×0.05)） */
  afterDropOk: boolean;
  /**
   * B4709b —— **逐级通过数**（同一采样点的顺序过滤）：
   * 只有"哪一级先归零"才说明卡点；分别取最小值会被不同样本拼出来的"看起来都过"骗过去。
   */
  passLift: number;
  passDrop: number;
  passSym: number;
  passGap: number;
  /** B4709c：峰后下降的**实际门槛**（max(5, 峰高×5%)）——该式按**绝对海拔**放大，需领域复核。 */
  dropNeedMax: number;
}

function runCurtainSpread(
  veinPath: [number, number][],
  dem: DEMGrid,
  opts?: { halfSpan?: number; minLift?: number },
): { info: CurtainSpreadInfo | null; diag: CurtainSpreadDiagnostics } {
  const halfSpan = opts?.halfSpan ?? 6;
  const minLift = opts?.minLift ?? 15;
  const diag: CurtainSpreadDiagnostics = {
    samples: 0, maxLift: 0, minLiftDiff: Number.POSITIVE_INFINITY, minPeakGap: Number.POSITIVE_INFINITY, afterDropOk: false,
    passLift: 0, passDrop: 0, passSym: 0, passGap: 0, dropNeedMax: 0,
  };
  if (veinPath.length < 5) return { info: null, diag };

  let best: { info: CurtainSpreadInfo; score: number } | null = null;

  // 沿主脉隔点采样探测（相邻网格方向变化小，隔点降噪降耗）
  for (let i = 2; i < veinPath.length - 3; i += 2) {
    const [c0, r0] = coordToGrid(dem, veinPath[i][0], veinPath[i][1]);
    if (c0 < halfSpan || c0 >= dem.width - halfSpan || r0 < halfSpan || r0 >= dem.height - halfSpan) continue;

    // 局部走向（用前后各 2 点差分平均）
    const [cp, rp] = coordToGrid(dem, veinPath[i - 2][0], veinPath[i - 2][1]);
    const [cn, rn] = coordToGrid(dem, veinPath[i + 2][0], veinPath[i + 2][1]);
    let dirC = cn - cp, dirR = rn - rp;
    const dirLen = Math.sqrt(dirC * dirC + dirR * dirR);
    if (dirLen < 1e-6) continue;
    dirC /= dirLen; dirR /= dirLen;
    const perpC = -dirR, perpR = dirC; // 垂直方向（网格坐标）

    // 两侧垂直剖面（最近邻采样）
    const profL: number[] = [], profR: number[] = [];
    for (let k = 0; k <= halfSpan; k++) {
      profL.push(getElevation(dem, Math.round(c0 - perpC * k), Math.round(r0 - perpR * k)));
      profR.push(getElevation(dem, Math.round(c0 + perpC * k), Math.round(r0 + perpR * k)));
    }

    // 单侧"余气山体"判定：先升后降，翼峰显著高于主脉谷底
    const sideHump = (prof: number[]): { peakK: number; lift: number; afterDrop: number; peakElev: number } | null => {
      const base = prof[0];
      if (!isFinite(base)) return null;
      let peak = -Infinity, peakK = -1;
      for (let k = 1; k < prof.length; k++) {
        if (isFinite(prof[k]) && prof[k] > peak) { peak = prof[k]; peakK = k; }
      }
      if (peakK < 2) return null;              // 峰太贴主脉，不算两翼
      if (peakK >= prof.length - 1) return null; // 峰在剖面边缘，未确认"后降"
      const lift = peak - base;
      let afterMin = peak;
      for (let k = peakK + 1; k < prof.length; k++) if (isFinite(prof[k])) afterMin = Math.min(afterMin, prof[k]);
      const afterDrop = peak - afterMin;
      /**
       * B4709：**不再因 lift 小就直接返回 null** —— 否则"抬升不够"与"两侧不对称"永远分不开
       * （B4708 实测抬升 15.5/29.3m 已达标却仍无结果）。lift/afterDrop 的判定移到调用点。
       */
      return { peakK, lift, afterDrop, peakElev: peak };
    };

    const l = sideHump(profL), r = sideHump(profR);
    if (!l || !r) continue;

    // B4709：先记诊断（抬升/对称差/峰位差/峰后下降），再按原判据过滤
    diag.samples += 1;
    diag.maxLift = Math.max(diag.maxLift, l.lift, r.lift);
    diag.minLiftDiff = Math.min(diag.minLiftDiff, Math.abs(l.lift - r.lift));
    diag.minPeakGap = Math.min(diag.minPeakGap, Math.abs(l.peakK - r.peakK));
    const need = (h: { peakElev: number }) => Math.max(5, h.peakElev * 0.05);
    diag.dropNeedMax = Math.max(diag.dropNeedMax, need(l), need(r));
    const dropOk = (h: { afterDrop: number; peakElev: number }) => h.afterDrop >= need(h);
    if (dropOk(l) && dropOk(r)) diag.afterDropOk = true;

    /**
     * 判据**逐条按原实现顺序**复现（只是把 sideHump 内部的 lift/afterDrop 判定搬到这里，
     * 以便在"不通过"时仍能记录诊断）：
     *   ① 两侧 lift ≥ minLift；② 峰后显著下降 ≥ max(5, peakElev×0.05)；
     *   ③ 两侧 lift 差 ≤ max(15, 0.5·max)；④ 峰位差 ≤ 3 格。
     */
    if (l.lift < minLift || r.lift < minLift) continue;
    diag.passLift += 1;
    if (!dropOk(l) || !dropOk(r)) continue;
    diag.passDrop += 1;
    const maxLift = Math.max(l.lift, r.lift);
    if (Math.abs(l.lift - r.lift) > Math.max(15, 0.5 * maxLift)) continue;
    diag.passSym += 1;
    if (Math.abs(l.peakK - r.peakK) > 3) continue;
    diag.passGap += 1;

    // 出脉格：主脉出口段（开帐点后 3 点走向）与穿心方向（=局部走向 dir）的夹角
    const outIdx = Math.min(i + 3, veinPath.length - 1);
    const [ce, re] = coordToGrid(dem, veinPath[outIdx][0], veinPath[outIdx][1]);
    let outC = ce - c0, outR = re - r0;
    const outLen = Math.sqrt(outC * outC + outR * outR) || 1;
    outC /= outLen; outR /= outLen;
    const dot = outC * dirC + outR * dirR;
    // 地理叉积（lat/lng 平面）：dirGeo × outGeo > 0 = 偏右（朝北时东=右）
    const dirLat = veinPath[i + 2][0] - veinPath[i - 2][0];
    const dirLng = veinPath[i + 2][1] - veinPath[i - 2][1];
    const outLat = veinPath[outIdx][0] - veinPath[i][0];
    const outLng = veinPath[outIdx][1] - veinPath[i][1];
    const cross = dirLat * outLng - dirLng * outLat;
    const angDeg = Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI;
    const aspect: CurtainSpreadInfo['aspect'] = angDeg < 25 ? '中出' : (cross > 0 ? '右出' : '左出');

    // B2606 迎送检测（《人子须知》L476「或有穿心而无迎送」= 假龙）：
    //   送 = 出口段两侧伴行山体（出口段中点两侧剖面抬升）；迎 = 出口段前方横拦山体（前方剖面显著高于出口段）
    const midIdx = Math.min(i + 2, veinPath.length - 1);
    const [mc, mr] = coordToGrid(dem, veinPath[midIdx][0], veinPath[midIdx][1]);
    const elevHere = getElevation(dem, c0, r0);
    // 送：出口段中点两侧各 2-4 格，任一侧存在显著山体（高于当地 ≥10m）即计该侧
    const songSide = (sign: number): boolean => {
      for (let k = 2; k <= 4; k++) {
        const e = getElevation(dem, Math.round(mc + perpC * sign * k), Math.round(mr + perpR * sign * k));
        if (isFinite(e) && e - elevHere >= 10) return true;
      }
      return false;
    };
    const hasL = songSide(-1), hasR = songSide(1);
    const song: '双侧' | '单侧' | '无' = hasL && hasR ? '双侧' : (hasL || hasR ? '单侧' : '无');
    // 迎：出口段前方 3-6 格（沿出口方向）存在横拦山体（高于出口段 ≥12m）
    let ying = false;
    for (let k = 3; k <= 6; k++) {
      const e = getElevation(dem, Math.round(mc + outC * k), Math.round(mr + outR * k));
      if (isFinite(e) && e - elevHere >= 12) { ying = true; break; }
    }
    const yingSong = { song, ying, note: `送=${song}(${hasL ? '左' : ''}${hasR ? '右' : ''}) 迎=${ying ? '有' : '无'}` };

    const leftWing: [number, number] = gridToCoord(dem, Math.round(c0 - perpC * l.peakK), Math.round(r0 - perpR * l.peakK));
    const rightWing: [number, number] = gridToCoord(dem, Math.round(c0 + perpC * r.peakK), Math.round(r0 + perpR * r.peakK));
    const width = gridDistance(dem, c0, r0, Math.round(c0 - perpC * l.peakK), Math.round(r0 - perpR * l.peakK))
      + gridDistance(dem, c0, r0, Math.round(c0 + perpC * r.peakK), Math.round(r0 + perpR * r.peakK));

    const info: CurtainSpreadInfo = {
      pos: [veinPath[i][0], veinPath[i][1]],
      leftWing,
      rightWing,
      width,
      aspect,
      // R15-T1.4 出脉三格渲染契约：出口段/穿心方向地理方位角（0=北顺时针），
      // 供渲染端画方向箭头 + 标注偏差角（出口段相对帐轴的偏转）
      exitBearing: bearingBetween(dem, c0, r0, ce, re),
      axisBearing: bearingBetween(dem, cp, rp, cn, rn),
      exitAngleDeg: Math.round(angDeg * 10) / 10,
      yingSong,
    };
    // 评分：翼峰越高、两侧越对称 → 越像真开帐；B2606 假龙门控（《人子须知》L476）：
    //   脉不穿心（中出候选但偏角 ≥20°）扣分；穿心而无迎送扣分（真穿心必有迎送）
    let score = Math.min(l.lift, r.lift) - Math.abs(l.lift - r.lift) - Math.abs(l.peakK - r.peakK);
    if (angDeg >= 20) score -= 8;                     // 脉不穿心
    if (angDeg < 25 && (yingSong.song === '无' || !yingSong.ying)) score -= 6; // 穿心而无迎送
    if (!best || score > best.score) best = { info, score };
  }

  return { info: best ? best.info : null, diag };
}

/** 开帐（两翼展布）判定（对外行为不变） */
export function detectCurtainSpread(
  veinPath: [number, number][],
  dem: DEMGrid,
  opts?: { halfSpan?: number; minLift?: number },
): CurtainSpreadInfo | null {
  return runCurtainSpread(veinPath, dem, opts).info;
}

/** B4709：开帐诊断（抬升/对称差/峰位差/峰后下降）——只读，不改判定 */
export function detectCurtainSpreadDiagnostics(
  veinPath: [number, number][],
  dem: DEMGrid,
  opts?: { halfSpan?: number; minLift?: number },
): CurtainSpreadDiagnostics {
  return runCurtainSpread(veinPath, dem, opts).diag;
}

/**
 * 入首提取
 */
export function extractApproach(
  veinPath: [number, number][],
  _xuePoint: [number, number],
  nPoints: number = 5,
): [number, number][] {
  if (veinPath.length === 0) return [];
  const start = Math.max(0, veinPath.length - nPoints);
  return veinPath.slice(start);
}

// ═══════════════════════════════════════════
// 入首五格（R15-T1.4）
// ═══════════════════════════════════════════

/**
 * 地理方位角（经纬度平面，与 terrain.bearingBetween 同口径：0=北、90=东、顺时针）
 * 纯函数：不依赖 DEM，供入首五格在 [lat, lng] 路径上直接计算。
 */
function geoBearing(from: [number, number], to: [number, number]): number {
  const dx = to[1] - from[1]; // 东为正
  const dy = to[0] - from[0]; // 北为正（lat 增 = 北，与网格 row 相反）
  const deg = Math.atan2(dx, dy) * 180 / Math.PI;
  return deg < 0 ? deg + 360 : deg;
}

/** 方位角差归一化到 [0, 180]（同向/反向都折叠为最小夹角） */
function bearingDiff(a: number, b: number): number {
  let d = Math.abs(a - b) % 360;
  if (d > 180) d = 360 - d;
  return d;
}

export interface ApproachPatternOptions {
  /** 穴位坐向（度，0=北顺时针，即入首的参照朝向）；缺省时以来龙入首前段方向为参照 */
  sittingDeg?: number;
  /** 飞入高差阈值（米，默认 60） */
  dropThreshold?: number;
}

/**
 * 入首五格分类（R15-T1.4，依据《撼龙经》入首之法）：
 * - 直入：入首段走向与坐向近平行（|夹角|<45°），来龙正面穿堂；
 * - 横入：近垂直（≥45°），侧身入局；
 * - 飞入：入首起点→穴位高差大（≥dropThreshold），如从高处跃落结穴；
 * - 游入：入首段内反复折返（显著转折 ≥2），蜿蜒游动入局；
 * - 回入：入首段持续同向回环（累计转向 ≥120°），抱穴回身。
 * 分类优先级：飞入 > 游入 > 回入 > 横入 > 直入（与计划 1.4 一致）。
 * @param approach 入首段（extractApproach 输出，路径末 nPoints 点）
 * @param xuePoint 穴位坐标 [lat, lng]
 * @param dem       DEM 网格（求入首起点/穴位高差）
 */
export function classifyApproachPattern(
  approach: readonly [number, number][],
  xuePoint: [number, number],
  dem: DEMGrid,
  opts?: ApproachPatternOptions,
): ApproachPatternInfo | null {
  if (approach.length < 3) return null;
  const dropThreshold = opts?.dropThreshold ?? 60;

  // 入首段走向：末段（最后两点）；来龙参照方向：入首起点→前段方向
  const lastBearing = geoBearing(approach[approach.length - 2], approach[approach.length - 1]);
  const refDeg = opts?.sittingDeg ?? geoBearing(approach[0], approach[Math.min(2, approach.length - 1)]);
  // 与坐向夹角折叠到 [0,90]：0=平行（直入）、90=垂直（横入）
  const angleDeg = Math.min(bearingDiff(lastBearing, refDeg), 90);

  // 高差：入首起点高程 - 穴位高程（正=入首处更高，飞入）
  const startElev = getElevation(dem, ...coordToGrid(dem, approach[0][0], approach[0][1]));
  const xueElev = getElevation(dem, ...coordToGrid(dem, xuePoint[0], xuePoint[1]));
  const elevDrop = isFinite(startElev) && isFinite(xueElev) ? startElev - xueElev : 0;

  // 折返次数与累计回环角：沿入首段逐点算有符号转向，累计并统计显著转折
  // 阈值 60°：仅显著折返（蛇形急转）计入 turnCount；45° 级同向缓转只累计回环角（供回入判定）
  let signedSum = 0;
  let turnCount = 0;
  for (let i = 1; i < approach.length - 1; i++) {
    const b1 = geoBearing(approach[i - 1], approach[i]);
    const b2 = geoBearing(approach[i], approach[i + 1]);
    let d = b2 - b1;
    if (d > 180) d -= 360;
    else if (d < -180) d += 360;
    signedSum += d;
    if (Math.abs(d) >= 60) turnCount++;
  }
  const loopAngle = Math.abs(signedSum);

  // 分类（优先级从高到低：飞入 > 游入 > 回入 > 横入 > 直入）
  let pattern: ApproachPatternInfo['pattern'];
  let confidence: number;
  if (elevDrop >= dropThreshold) {
    pattern = '飞入';
    confidence = Math.min(1, 0.5 + elevDrop / (dropThreshold * 3));
  } else if (turnCount >= 2) {
    pattern = '游入';
    confidence = Math.min(1, 0.5 + turnCount / 4);
  } else if (loopAngle >= 120) {
    pattern = '回入';
    confidence = Math.min(1, 0.5 + loopAngle / 240);
  } else if (angleDeg >= 45) {
    pattern = '横入';
    confidence = Math.min(1, 0.4 + angleDeg / 90);
  } else {
    pattern = '直入';
    confidence = Math.min(1, 0.6 + (90 - angleDeg) / 200);
  }

  const desc = `入首与坐向夹角 ${angleDeg.toFixed(0)}°、高差 ${elevDrop.toFixed(0)}m、折返 ${turnCount} 次、累计转向 ${loopAngle.toFixed(0)}°，判定为「${pattern}」`;
  return { pattern, desc, angleDeg: Math.round(angleDeg), elevDrop: Math.round(elevDrop), turnCount, loopAngle: Math.round(loopAngle), confidence: Math.round(confidence * 100) / 100 };
}

/**
 * 束气检测
 */
export function detectConstriction(
  veinPath: [number, number][],
  dem: DEMGrid,
): [number, number] | null {
  if (veinPath.length < 3) return null;

  let maxSlopeSum = 0;
  let result: [number, number] | null = null;

  for (let i = 1; i < veinPath.length - 1; i++) {
    const [c, r] = coordToGrid(dem, veinPath[i][0], veinPath[i][1]);
    if (c < 2 || c >= dem.width - 2 || r < 2 || r >= dem.height - 2) continue;

    const [cPrev, rPrev] = coordToGrid(dem, veinPath[i - 1][0], veinPath[i - 1][1]);
    const [cNext, rNext] = coordToGrid(dem, veinPath[i + 1][0], veinPath[i + 1][1]);
    const dirC = cNext - cPrev;
    const dirR = rNext - rPrev;
    const dirLen = Math.sqrt(dirC * dirC + dirR * dirR);
    if (dirLen === 0) continue;

    const perpC = -dirR / dirLen;
    const perpR = dirC / dirLen;

    const leftElev = getElevation(dem, Math.round(c + perpC * 2), Math.round(r + perpR * 2));
    const rightElev = getElevation(dem, Math.round(c - perpC * 2), Math.round(r - perpR * 2));
    const centerElev = getElevation(dem, c, r);

    if (isNaN(leftElev) || isNaN(rightElev) || isNaN(centerElev)) continue;

    const slopeSum = Math.abs(leftElev - centerElev) + Math.abs(rightElev - centerElev);
    if (slopeSum > maxSlopeSum) {
      maxSlopeSum = slopeSum;
      result = veinPath[i];
    }
  }

  return result;
}

/**
 * 罗城检测
 */
export function detectFortress(
  xuePoint: [number, number],
  dem: DEMGrid,
  radius: number = 1000,
): [number, number][] {
  const d = detectFortressDetailed(xuePoint, dem, radius);
  return d.coverageDeg >= 270 ? d.points : [];   // 旧语义不变：未达 270° 不判罗城
}

/**
 * B4693 —— 罗城检测的**带覆盖度**版本。
 *
 * 现场（2026-11-18）：`fortress` 在武夷山/黄山/秦始皇陵**全部为空**。实测覆盖度
 * 武夷山 **225°** / 黄山 **255°** / 秦始皇陵 150° —— 而判据要求 **≥270°**
 * ⇒ 这条判据在真实山地里**实际上永不触发**（"永不触发"与"恒触发"同属失效，B4164/B4171 口径）。
 *
 * 本函数只**多返回一个数**（不改进判据）：调用方可以把"覆盖不足"如实告诉用户/审计，
 * 而不是让「罗城」图层静默为空（阈值是否放宽需领域裁定，不在本批擅自改）。
 */
export function detectFortressDetailed(
  xuePoint: [number, number],
  dem: DEMGrid,
  radius: number = 1000,
): { points: [number, number][]; coverageDeg: number } {
  const [clat, clng] = xuePoint;
  const centerElev = (() => {
    const [c, r] = coordToGrid(dem, clat, clng);
    return getElevation(dem, c, r);
  })();
  if (isNaN(centerElev)) return { points: [], coverageDeg: 0 };

  const fortressPoints: [number, number][] = [];
  const stepDeg = 15;
  const steps = 360 / stepDeg;
  const latOffset = radius / 110540;
  const lngOffset = radius / (111320 * Math.cos(clat * Math.PI / 180));

  for (let s = 0; s < steps; s++) {
    const angle = s * stepDeg * (Math.PI / 180);
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);

    let found = false;
    for (let dist = 0.2; dist <= 1.0; dist += 0.1) {
      const lat = clat + cosA * latOffset * dist;
      const lng = clng + sinA * lngOffset * dist;
      const [c, r] = coordToGrid(dem, lat, lng);
      const elev = getElevation(dem, c, r);
      if (isNaN(elev)) continue;

      if (elev - centerElev > 20) {
        fortressPoints.push([lat, lng]);
        found = true;
        break;
      }
    }

    if (!found) {
      // 该方向无屏障
    }
  }

  const coverageDeg = fortressPoints.length * stepDeg;
  // B4693b：**候选屏障点一律回传**（是否"成罗城"由调用方按 270° 判），
  // 否则 180–270° 的"未合轮廓"永远拿不到点（首版就是这么落空的）。
  return { points: fortressPoints, coverageDeg };
}

// ═══════════════════════════════════════════
// 平原龙脉增强算法
// ═══════════════════════════════════════════

/**
 * "两水夹一脊" 检测
 * 识别两条水系之间的微隆土脊，标记为龙脉
 * 原理：两水夹处是真龙（《撼龙经》）
  * B4020：已接线（`yin/index.ts` 的 `details.twoWatersEmbrace`，仅注记不计分）。
 */
export function detectTwoWatersEmbrace(
  dem: DEMGrid,
  waterFeatures: WaterFeature[],
): {
  ridgePath: [number, number][]; confidence: number; waterNames: [string, string];
  /** B4031：中间还夹着第三水的"假夹脊"（跨两水的脊线，中点常压在中间河道上） */
  thirdWaterRejected?: boolean;
}[] {
  const results: {
    ridgePath: [number, number][]; confidence: number; waterNames: [string, string];
    thirdWaterRejected?: boolean;
  }[] = [];
  const { width, height, resolution } = dem;

  /**
   * B4031 — **"两水夹一脊"要排除"中间还有第三水"的跨对**。
   *
   * 《撼龙经》讲"两水夹处是真龙"，前提是两条水之间**没有第三水**。但本函数是**两两配对**，
   * 所以 A、B、C 三条平行水系会产生 (A,B)、(B,C) 两条真间隙 **以及 (A,C) 一条假脊线** ——
   * (A,C) 的中点正好压在 **B 河道上**，却被当成"脊线"计入候选。
   *
   * 实测（2026-11-08，合成 3/4 条平行水系）：`n=3 ⇒ 3 条候选`、`n=4 ⇒ 5 条候选`
   * （真实间隙只有 n-1 = 2 / 3 条）⇒ 每多一条水系就多一条假脊线，用户看到的是虚高数字。
   *
   * 判据：脊线上**过半的点**落在"除本对水系之外"的任一条水系 50m 以内 ⇒ 判为跨对假脊线。
   */
  const THIRD_WATER_DEG = 0.0005; // ≈50m，与交汇判据同口径
  const isNearThirdWater = (lat: number, lng: number, selfA: number, selfB: number): boolean => {
    for (let k = 0; k < waterFeatures.length; k += 1) {
      if (k === selfA || k === selfB) continue;
      const path = waterFeatures[k]?.path;
      if (!Array.isArray(path)) continue;
      for (const q of path) {
        if (Math.abs(lat - q[0]) > THIRD_WATER_DEG || Math.abs(lng - q[1]) > THIRD_WATER_DEG) continue;
        if (Math.hypot(lat - q[0], lng - q[1]) <= THIRD_WATER_DEG) return true;
      }
    }
    return false;
  };

  // 对所有水系两两配对
  for (let i = 0; i < waterFeatures.length - 1; i++) {
    for (let j = i + 1; j < waterFeatures.length; j++) {
      const w1 = waterFeatures[i];
      const w2 = waterFeatures[j];
      if (!w1.path || !w2.path || w1.path.length < 3 || w2.path.length < 3) continue;

      // 计算两条水系之间距离，筛选平行且间距适中的段
      const maxDist = 0.01; // ~1km
      const minDist = 0.001; // ~100m
      const ridgePoints: [number, number][] = [];

      for (let k = 0; k < w1.path.length; k += Math.max(1, Math.floor(w1.path.length / 30))) {
        const p1 = w1.path[k];
        // 找 w2 上最近的点
        let nearestDist = Infinity;
        let nearestPt: [number, number] | null = null;
        for (const p2 of w2.path) {
          const dist = Math.sqrt((p1[0] - p2[0]) ** 2 + (p1[1] - p2[1]) ** 2);
          if (dist < nearestDist) {
            nearestDist = dist;
            nearestPt = p2;
          }
        }

        if (nearestPt && nearestDist >= minDist && nearestDist <= maxDist) {
          // 中点即为脊线候选
          const midLat = (p1[0] + nearestPt[0]) / 2;
          const midLng = (p1[1] + nearestPt[1]) / 2;

          // 验证中点高程高于两侧水体
          const [c, r] = coordToGrid(dem, midLat, midLng);
          if (c >= 0 && c < width && r >= 0 && r < height) {
            const midElev = dem.data[r * width + c];
            const [c1, r1] = coordToGrid(dem, p1[0], p1[1]);
            const [c2, r2] = coordToGrid(dem, nearestPt[0], nearestPt[1]);
            const elev1 = (c1 >= 0 && c1 < width && r1 >= 0 && r1 < height) ? dem.data[r1 * width + c1] : midElev;
            const elev2 = (c2 >= 0 && c2 < width && r2 >= 0 && r2 < height) ? dem.data[r2 * width + c2] : midElev;

            if (!isNaN(midElev) && midElev >= Math.min(elev1, elev2)) {
              ridgePoints.push([midLat, midLng]);
            }
          }
        }
      }

      if (ridgePoints.length >= 3) {
        // B4031：过半点贴着第三条水系 ⇒ 这是跨对假夹脊（中间还有水，不构成"两水夹"）
        const nearThird = ridgePoints.filter((q) => isNearThirdWater(q[0], q[1], i, j)).length;
        if (nearThird * 2 > ridgePoints.length) continue;
        const confidence = Math.min(1, ridgePoints.length / 15);
        results.push({
          ridgePath: smoothPath(ridgePoints, 0.3),
          confidence,
          waterNames: [`水系${i}(${w1.flowType || '未知'})`, `水系${j}(${w2.flowType || '未知'})`],
        });
      }
    }
  }

  /**
   * B4031b — **同一间隙的脊线去重**。
   *
   * 实测（2026-11-08，真实地块）：8 条水系 ⇒ **14 条**脊线候选，而两条水系能构成的
   * 真实间隙数上限是 `n-1 = 7` ⇒ 说明**同一个间隙被多个水系对重复表达**
   * （例如 A–C 与 A–B 产出的脊线覆盖同一片区域，只是端点不同）。
   *
   * 判据：按脊线**中点**做 150m 网格聚类（与 B4029 同口径），每簇保留 `confidence` 最高、
   * 点数最多的一条；被合并的数量记在 `mergedRidges`（只有第一条带该字段）。
   */
  const RIDGE_MERGE_DEG = 0.0015; // ≈150m
  const kept: typeof results = [];
  const ridgeCells = new Map<string, number>();
  let mergedRidges = 0;
  const midOf = (r: { ridgePath: [number, number][] }): [number, number] => {
    const p = r.ridgePath[Math.floor(r.ridgePath.length / 2)];
    return [p?.[0] ?? 0, p?.[1] ?? 0];
  };
  // 先按 confidence 降序，保证每簇保留"最强"的那条
  const ordered = [...results].sort((a, b) => b.confidence - a.confidence || b.ridgePath.length - a.ridgePath.length);
  for (const r of ordered) {
    const [lat, lng] = midOf(r);
    const key = `${Math.round(lat / RIDGE_MERGE_DEG)}|${Math.round(lng / RIDGE_MERGE_DEG)}`;
    let dup = false;
    for (let dr = -1; dr <= 1 && !dup; dr += 1) {
      for (let dc = -1; dc <= 1 && !dup; dc += 1) {
        const k = `${Math.round(lat / RIDGE_MERGE_DEG) + dr}|${Math.round(lng / RIDGE_MERGE_DEG) + dc}`;
        const idx = ridgeCells.get(k);
        if (idx === undefined) continue;
        const [klat, klng] = midOf(kept[idx]);
        if (Math.hypot(klat - lat, klng - lng) <= RIDGE_MERGE_DEG * 1.5) dup = true;
      }
    }
    if (dup) { mergedRidges += 1; continue; }
    ridgeCells.set(key, kept.length);
    kept.push(r);
  }
  if (mergedRidges > 0 && kept.length > 0) {
    (kept[0] as { mergedRidges?: number }).mergedRidges = mergedRidges;
  }
  return kept;
}

/**
 * "水交则龙止" 验证
 * 水系交汇点后方微隆起处为结穴点
 * 原理：分枝劈脉纵横去，气血钩连逢水住（《撼龙经》）
  * B4019：已接线（`yin/index.ts` 的 `details.waterConfluenceXue`，仅注记不计分）。
 */
export function detectWaterConfluenceXue(
  dem: DEMGrid,
  waterFeatures: WaterFeature[],
): {
  position: [number, number]; elevation: number; confluence: [number, number]; score: number;
  /** B4029：该点代表多少个**原始命中**（聚类合并数）。> 1 说明同一交汇处被多点重复计入 */
  mergedCount?: number;
}[] {
  const results: {
    position: [number, number]; elevation: number; confluence: [number, number]; score: number;
    mergedCount?: number;
  }[] = [];
  const { width, height } = dem;

  // 找所有水系交汇点
  const confluences: [number, number][] = [];
  for (let i = 0; i < waterFeatures.length; i++) {
    for (let j = i + 1; j < waterFeatures.length; j++) {
      const w1 = waterFeatures[i];
      const w2 = waterFeatures[j];
      if (!w1.path || !w2.path) continue;

      // 检测路径交叉点
      for (const p1 of w1.path) {
        for (const p2 of w2.path) {
          const dist = Math.sqrt((p1[0] - p2[0]) ** 2 + (p1[1] - p2[1]) ** 2);
          if (dist < 0.0005) { // ~50m以内视为交汇
            confluences.push([(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2]);
          }
        }
      }
    }
  }

  /**
   * B4029 — **交汇点聚类去重**（此前"22 处交汇"极可能虚高）。
   *
   * 现场：路径点两两比较（`< 0.0005°`≈50m 即记一次），所以**同一交汇处**只要两条路径各有
   * 3 个点落在 50m 内，就会被 push **9 次**；随后每个重复点还要各跑一遍 11×11 隆起搜索（白算）。
   * 实测（2026-11-08，真实地块）：`waterConfluenceXue.count = 22`，而 3D 只画 8 个就够看 ⇒
   * 「22 处」这个数字本身在误导（看起来像有很多处交汇）。
   *
   * 处置：按 **≈150m 网格 + 3×3 邻域**聚类（合并半径略大于 50m 判据，覆盖"相邻网格"的情况），
   * 每簇取质心；`mergedCount` 记该簇的原始命中数，便于诊断。
   * 口径：**"有多少处交汇"应回答簇数，不是命中次数**。
   */
  const MERGE_DEG = 0.0015; // ≈150m
  const clusters: { lat: number; lng: number; n: number }[] = [];
  const cellIndex = new Map<string, number>();
  const cellKey = (lat: number, lng: number) => `${Math.round(lat / MERGE_DEG)}|${Math.round(lng / MERGE_DEG)}`;
  for (const [lat, lng] of confluences) {
    const baseR = Math.round(lat / MERGE_DEG);
    const baseC = Math.round(lng / MERGE_DEG);
    let hit = -1;
    // 3×3 邻域：避免簇中心刚好落在网格边界时被拆成两簇
    for (let dr = -1; dr <= 1 && hit < 0; dr += 1) {
      for (let dc = -1; dc <= 1 && hit < 0; dc += 1) {
        const k = `${baseR + dr}|${baseC + dc}`;
        const idx = cellIndex.get(k);
        if (idx === undefined) continue;
        const c = clusters[idx];
        const d = Math.hypot(c.lat / c.n - lat, c.lng / c.n - lng);
        if (d <= MERGE_DEG * 1.5) hit = idx;
      }
    }
    if (hit >= 0) {
      const c = clusters[hit];
      c.lat += lat; c.lng += lng; c.n += 1;
    } else {
      const idx = clusters.length;
      clusters.push({ lat, lng, n: 1 });
      cellIndex.set(cellKey(lat, lng), idx);
    }
  }
  const mergedConfluences: { conf: [number, number]; n: number }[] = clusters.map((c) => ({
    conf: [c.lat / c.n, c.lng / c.n] as [number, number],
    n: c.n,
  }));

  // 在每个交汇点后方（上游方向）搜索微隆起
  for (const { conf, n: mergedCount } of mergedConfluences) {
    const searchRadius = 0.003; // ~300m
    let maxElev = -Infinity;
    let maxPos: [number, number] = conf;

    // 在交汇点周围搜索最高点
    for (let dlat = -searchRadius; dlat <= searchRadius; dlat += searchRadius / 5) {
      for (let dlng = -searchRadius; dlng <= searchRadius; dlng += searchRadius / 5) {
        const lat = conf[0] + dlat;
        const lng = conf[1] + dlng;
        const [c, r] = coordToGrid(dem, lat, lng);
        if (c < 0 || c >= width || r < 0 || r >= height) continue;
        const elev = dem.data[r * width + c];
        if (!isNaN(elev) && elev > maxElev) {
          maxElev = elev;
          maxPos = [lat, lng];
        }
      }
    }

    // 验证：高点须高于交汇点
    const [cc, cr] = coordToGrid(dem, conf[0], conf[1]);
    const confElev = (cc >= 0 && cc < width && cr >= 0 && cr < height) ? dem.data[cr * width + cc] : 0;

    if (maxElev > confElev + 0.3) { // 高出0.3米即可（平原标准）
      const heightDiff = maxElev - confElev;
      /**
       * B4056 — **分数标定**（工程标定，非古籍；古籍只讲「水交则龙止」的形，不给分）。
       *
       * 原式 `min(100, 40 + heightDiff * 20)` 在 **heightDiff ≥ 3m 就饱和到 100** ——
       * 实测（2026-11-08，真实地块）3 处交汇结穴候选**全是 100 分**，导出写「前 3：100分 · 100分 · 100分」，
       * 读者无法据此挑最优（分数失去了排序意义）。
       *
       * 新式：`40 + 60 × min(1, heightDiff/10)` ⇒ 3m→58、6m→76、10m+→100，**保留区分度**。
       * 0.3m 门槛不变（平原微隆的判据下限）。
       */
      const score = Math.round(Math.min(100, 40 + 60 * Math.min(1, heightDiff / 10)));
      results.push({
        position: maxPos,
        elevation: maxElev,
        confluence: conf,
        score,
        ...(mergedCount > 1 ? { mergedCount } : {}),
      });
    }
  }

  return results;
}

/**
 * "平中一突为穴星" 检测
 * 检测在平原DEM中明显高于四周的台地/土墩
 * 原理：高一寸为山（《葬书》）
  * B4022：已接线（`yin/index.ts` 的 `details.flatlandMound`，仅注记不计分；`demResolved` 标注 DEM 精度是否够）。
 */
export function detectFlatlandMound(
  dem: DEMGrid,
  threshold: number = 1.0, // 高出周围1米即标记
): { position: [number, number]; elevation: number; prominence: number }[] {
  const results: { position: [number, number]; elevation: number; prominence: number }[] = [];
  const { width, height, data, resolution } = dem;
  const searchStep = Math.max(3, Math.floor(200 / resolution)); // ~200m间隔扫描

  for (let r = searchStep; r < height - searchStep; r += searchStep) {
    for (let c = searchStep; c < width - searchStep; c += searchStep) {
      const centerElev = data[r * width + c];
      if (isNaN(centerElev)) continue;

      // 计算周围平均高程
      let sum = 0, count = 0;
      for (let dr = -searchStep; dr <= searchStep; dr += Math.max(1, Math.floor(searchStep / 3))) {
        for (let dc = -searchStep; dc <= searchStep; dc += Math.max(1, Math.floor(searchStep / 3))) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < height && nc >= 0 && nc < width) {
            const e = data[nr * width + nc];
            if (!isNaN(e)) { sum += e; count++; }
          }
        }
      }

      if (count === 0) continue;
      const avgElev = sum / count;
      const prominence = centerElev - avgElev;

      if (prominence >= threshold) {
        const [lat, lng] = gridToCoord(dem, c, r);
        results.push({ position: [lat, lng], elevation: centerElev, prominence });
      }
    }
  }

  // 按突出度排序
  return results.sort((a, b) => b.prominence - a.prominence).slice(0, 20);
}

/**
 * 逐点测量龙脉横向过峡宽度（米）：沿路径点垂直方向搜索高程下降 >0.5m 边界，
 * 返回每个有效采样点（两侧均寻到边界且全宽 >10m）的 { position, widthRatio }。
 * 供 detectNarrowPass（宽度比 <0.4 蜂腰过滤）与 measureGorgeWidthRatio（最窄比）共用。
 */
export function measureCrossWidths(
  dem: DEMGrid,
  dragonPath: [number, number][],
  normalWidth: number = 500, // 正常宽度(米)
): { position: [number, number]; widthRatio: number; index: number }[] {
  const results: { position: [number, number]; widthRatio: number; index: number }[] = [];
  const { width, height } = dem;

  for (let i = 2; i < dragonPath.length - 2; i++) {
    const curr = dragonPath[i];
    const prev = dragonPath[i - 1];
    const next = dragonPath[i + 1];

    // 计算此点处龙脉的横向宽度
    // P2-3：经度分量按 cos(lat) 缩放到米空间求垂直方向——原实现直接在度数空间取
    // perpLat=-dx/len、perpLng=dy/len，且宽度统一按纬度米换算，经度方向偏差 ~1/cos(lat)
    // （纬度 30° 时 ~15%），影响过峡宽度比与蜂腰检测
    const cosLat = Math.cos((curr[0] * Math.PI) / 180);
    const dxM = (next[1] - prev[1]) * 110540 * cosLat; // 经度差 → 米
    const dyM = (next[0] - prev[0]) * 110540;          // 纬度差 → 米
    const lenM = Math.sqrt(dxM * dxM + dyM * dyM);
    if (lenM < 1e-8) continue;

    // 垂直方向（米空间归一化）
    const perpLatM = -dxM / lenM; // 纬度方向的米分量
    const perpLngM = dyM / lenM;  // 经度方向的米分量

    // 沿垂直方向搜索，找到高程下降的边界（米空间步进 1m）
    let leftWidth = 0, rightWidth = 0;
    let leftHit = false, rightHit = false;

    for (let dM = 1; dM < normalWidth; dM += 1) {
      const lat = curr[0] + perpLatM * dM / 110540;
      const lng = curr[1] + perpLngM * dM / (110540 * cosLat);
      const [c, r] = coordToGrid(dem, lat, lng);
      if (c < 0 || c >= width || r < 0 || r >= height) break;
      const elev = dem.data[r * width + c];
      const [cc, cr] = coordToGrid(dem, curr[0], curr[1]);
      const centerElev = dem.data[cr * width + cc];
      if (isNaN(elev) || isNaN(centerElev)) break;
      if (centerElev - elev > 0.5) { leftHit = true; break; } // 下降0.5m视为边界
      leftWidth = dM;
    }

    for (let dM = 1; dM < normalWidth; dM += 1) {
      const lat = curr[0] - perpLatM * dM / 110540;
      const lng = curr[1] - perpLngM * dM / (110540 * cosLat);
      const [c, r] = coordToGrid(dem, lat, lng);
      if (c < 0 || c >= width || r < 0 || r >= height) break;
      const elev = dem.data[r * width + c];
      const [cc, cr] = coordToGrid(dem, curr[0], curr[1]);
      const centerElev = dem.data[cr * width + cc];
      if (isNaN(elev) || isNaN(centerElev)) break;
      if (centerElev - elev > 0.5) { rightHit = true; break; } // 下降0.5m视为边界
      rightWidth = dM;
    }

    const totalWidth = leftWidth + rightWidth;
    const widthRatio = totalWidth / normalWidth;

    // 两侧均寻到边界且全宽 >10m 才计为有效过峡测量（无边界方向视为无过峡）
    if (leftHit && rightHit && totalWidth > 10) {
      results.push({ position: curr, widthRatio, index: i });
    }
  }

  return results;
}

/**
 * "过峡束气" 检测
 * 检测龙脉行进中突然收窄的蜂腰地形
 * 原理：龙之过峡如蜂腰鹤膝（《雪心赋》）
 * 宽度比低于 0.4 认为是蜂腰束气（在 measureCrossWidths 全量测量上过滤）
 */
export function detectNarrowPass(
  dem: DEMGrid,
  dragonPath: [number, number][],
  normalWidth: number = 500, // 正常宽度(米)
): { position: [number, number]; widthRatio: number; index: number }[] {
  return measureCrossWidths(dem, dragonPath, normalWidth).filter(r => r.widthRatio < 0.4);
}

/**
 * M1-T1.2 F4：过峡束气宽度比 —— 全程最窄横宽 / 正常宽度。
 * <0.6 蜂腰、0.6-0.8 束气、>0.8 散漫（≈1 与正常段等宽）。
 * 无可测点（路径 <5 点或两侧均无下降边界）返回 null。
 */
export function measureGorgeWidthRatio(
  dem: DEMGrid,
  dragonPath: [number, number][],
  normalWidth: number = 500,
): number | null {
  const widths = measureCrossWidths(dem, dragonPath, normalWidth);
  if (widths.length === 0) return null;
  return Math.min(...widths.map(w => w.widthRatio));
}

/**
 * 平原风水避坑规则检测
 * 1. 水流直冲/反弓/直泄
 * 2. 孤突无护（四周无水环绕）
 * 3. 低洼积水死局
  * B4022：已接线（`yin/index.ts` 的 `details.flatlandPitfalls`，对 topPoint 计算，仅注记不计分）。
 */
export function detectFlatlandPitfalls(
  dem: DEMGrid,
  waterFeatures: WaterFeature[],
  xuePoint: [number, number],
): { type: string; severity: 'high' | 'medium' | 'low'; description: string; direction?: number }[] {
  const pitfalls: { type: string; severity: 'high' | 'medium' | 'low'; description: string; direction?: number }[] = [];
  const { width, height } = dem;
  const [xueLat, xueLng] = xuePoint;

  // 1. 水流直冲检测
  for (const wf of waterFeatures) {
    if (!wf.path || wf.path.length < 3) continue;

    // 检查水系末端是否直指穴位
    const lastPts = wf.path.slice(-5);
    if (lastPts.length >= 2) {
      const endPt = lastPts[lastPts.length - 1];
      const prevPt = lastPts[0];
      const dx = endPt[1] - prevPt[1];
      const dy = endPt[0] - prevPt[0];
      const toXueDx = xueLng - endPt[1];
      const toXueDy = xueLat - endPt[0];
      const distToXue = Math.sqrt(toXueDx ** 2 + toXueDy ** 2);

      if (distToXue < 0.005) { // 500m内
        // 检查水流方向是否对准穴位
        const dot = dx * toXueDx + dy * toXueDy;
        const flowLen = Math.sqrt(dx ** 2 + dy ** 2);
        const toXueLen = Math.sqrt(toXueDx ** 2 + toXueDy ** 2);
        if (flowLen > 0 && toXueLen > 0) {
          const cosAngle = dot / (flowLen * toXueLen);
          if (cosAngle > 0.8) {
            const dir = Math.atan2(dx, dy) * 180 / Math.PI;
            pitfalls.push({
              type: '水流直冲',
              severity: 'high',
              description: '水流直射穴场如箭，主伤人败财，为大凶之局',
              direction: dir,
            });
          }
        }
      }
    }

    // 2. 反弓水检测
    for (let i = 1; i < wf.path.length - 1; i++) {
      const p = wf.path[i];
      const distToXue = Math.sqrt((p[0] - xueLat) ** 2 + (p[1] - xueLng) ** 2);
      if (distToXue > 0.003) continue; // 只检查300m内

      const prev = wf.path[i - 1];
      const next = wf.path[i + 1];
      // 计算弯曲方向
      const cross = (next[1] - prev[1]) * (p[0] - prev[0]) - (next[0] - prev[0]) * (p[1] - prev[1]);
      // 穴位在弯曲外侧=反弓
      const xueVec = [(xueLat - p[0]), (xueLng - p[1])];
      const perpVec = [-(next[0] - prev[0]), (next[1] - prev[1])];
      const sign = xueVec[0] * perpVec[0] + xueVec[1] * perpVec[1];

      if ((cross > 0 && sign > 0) || (cross < 0 && sign < 0)) {
        pitfalls.push({
          type: '反弓水',
          severity: 'high',
          description: '水如弓背向穴场弯曲，主破财损丁，为大凶之水',
        });
        break; // 一条水系只报一次
      }
    }
  }

  // 3. 孤突无护检测（四周无水环绕）
  let waterSurroundCount = 0;
  const checkDirs = 8;
  const checkDist = 0.005; // 500m
  for (let d = 0; d < checkDirs; d++) {
    const angle = (d / checkDirs) * 2 * Math.PI;
    const checkLat = xueLat + checkDist * Math.cos(angle);
    const checkLng = xueLng + checkDist * Math.sin(angle);

    for (const wf of waterFeatures) {
      if (!wf.path) continue;
      for (const wp of wf.path) {
        if (Math.abs(wp[0] - checkLat) < 0.001 && Math.abs(wp[1] - checkLng) < 0.001) {
          waterSurroundCount++;
          break;
        }
      }
    }
  }
  if (waterSurroundCount < 2) {
    pitfalls.push({
      type: '孤突无护',
      severity: 'medium',
      description: '四周缺少水系环绕护卫，龙气无收束，不利聚气',
    });
  }

  // 4. 低洼积水检测
  const [xc, xr] = coordToGrid(dem, xueLat, xueLng);
  if (xc >= 0 && xc < width && xr >= 0 && xr < height) {
    const xueElev = dem.data[xr * width + xc];
    if (!isNaN(xueElev)) {
      let lowerCount = 0, totalNeighbors = 0;
      const scanR = 5;
      for (let dr = -scanR; dr <= scanR; dr++) {
        for (let dc = -scanR; dc <= scanR; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = xr + dr, nc = xc + dc;
          if (nr >= 0 && nr < height && nc >= 0 && nc < width) {
            const e = dem.data[nr * width + nc];
            if (!isNaN(e)) {
              totalNeighbors++;
              if (e > xueElev) lowerCount++;
            }
          }
        }
      }
      if (totalNeighbors > 0 && (lowerCount / totalNeighbors) > 0.7) {
        pitfalls.push({
          type: '低洼积水',
          severity: 'medium',
          description: '穴位处于低洼地带，四周高于中心，易积水成涝，为死局',
        });
      }
    }
  }

  return pitfalls;
}

// ═══════════════════════════════════════════
// 龙法七要（R15-T1.5）
// ═══════════════════════════════════════════

/** 归一化到 [0,1] */
function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * 剥换次数：沿龙脉高程序列统计显著波峰（谷→峰→谷，峰幅 ≥ 20m）数。
 * 龙身每经一次降而复起即为一剥换（脱胎换骨之象，山形层次变换）。
 */
function countPeels(vein: DragonVein | undefined, dem: DEMGrid): number {
  if (!vein || vein.path.length < 3) return 0;
  const elevs: number[] = [];
  for (const [la, ln] of vein.path) {
    const [c, r] = coordToGrid(dem, la, ln);
    elevs.push(getElevation(dem, c, r));
  }
  const PEAK_AMP = 20; // 米：峰幅阈值（低于此不视为真剥换）
  let peels = 0;
  for (let i = 1; i < elevs.length - 1; i++) {
    const a = elevs[i - 1], b = elevs[i], c = elevs[i + 1];
    if (isFinite(a) && isFinite(b) && isFinite(c) && b > a && b > c && b - Math.min(a, c) >= PEAK_AMP) {
      peels++;
    }
  }
  return peels;
}

/**
 * 龙法七要（R15-T1.5，《地理人子须知》龙法提纲）：
 * 得脉（脉气强度）/ 乘气（过峡束气综合）/ 识意（开帐剥换）/ 审变（龙身转折）/ 知势（祖少父高差链）/ 看星（九星峰形）/ 察咽（束气喉咽）。
 * 每项映射既有引擎能力输出，逐条 { ok, score, evidence, desc }；≥5/7 得脉。
 * 纯函数：只读 features/vein/dem，无副作用。
 * @param features 穴位龙脉特征（curtainSpread/gorgeMorphs/tuoxie/constriction/三级山等，由 index.ts 先行装配）
 * @param vein     主龙脉（strength/turnPoints）
 * @param xuePoint 穴位坐标 [lat, lng]（知势高差链终点）
 * @param dem      DEM 网格（高程/九星采样）
 */
export function evaluateSevenEssentials(
  features: DragonVeinFeatures,
  vein: DragonVein | undefined,
  xuePoint: [number, number] | undefined,
  dem: DEMGrid,
): SevenEssentialsResult | null {
  const items: SevenEssentialsItem[] = [];

  // 1. 得脉：脉气强度（vein.strength 0-100 归一化；边界截断已降权）
  const strength = vein?.strength ?? 0;
  items.push({
    key: '得脉',
    ok: strength >= 60,
    score: Math.round(clamp01(strength / 100) * 100) / 100,
    evidence: vein ? `脉气强度 ${strength}/100${vein.truncated ? '（边界截断已降权）' : ''}` : '无龙脉数据',
    desc: strength >= 60 ? '脉气充沛，龙力贯注，堪为结穴之干。' : '脉气不足，龙力弱散，结穴之力有限。',
  });

  // 2. 乘气：过峡束气综合（过峡形态优 + 束气脱卸有效）
  const bestGorge = features.gorgeMorphs && features.gorgeMorphs.length > 0 ? features.gorgeMorphs[0] : undefined;
  const GORGE_SCORE: Record<string, number> = { 蜂腰: 1, 鹤膝: 0.95, 串珠: 0.8, 崩洪: 0.4, 一般: 0.3 };
  const gorgeScore = bestGorge ? (GORGE_SCORE[bestGorge.morph] ?? 0.5) : features.gorge ? 0.4 : 0;
  const tuoxieValid = features.tuoxie?.valid === true;
  const chengQi = Math.round(clamp01(gorgeScore * 0.75 + (tuoxieValid ? 0.25 : 0)) * 100) / 100;
  items.push({
    key: '乘气',
    ok: chengQi >= 0.5,
    score: chengQi,
    evidence: [
      bestGorge ? `过峡形态「${bestGorge.morph}」（${bestGorge.desc}）` : '未检出过峡',
      features.tuoxie ? `束气脱卸${tuoxieValid ? '有效' : '无效'}` : '无束气脱卸评估',
    ].join('；'),
    desc: '过峡束气为龙气蓄积之机，峡形紧束、脱卸得法方能束气成穴。',
  });

  // 3. 识意：开帐剥换（有开帐 + 龙身剥换次数）
  const curtain = features.curtainSpread && !Array.isArray(features.curtainSpread) ? features.curtainSpread : undefined;
  const peelCount = countPeels(vein, dem);
  const shiYi = Math.round(clamp01((curtain ? 0.5 : 0) + Math.min(0.5, peelCount * 0.15)) * 100) / 100;
  items.push({
    key: '识意',
    ok: shiYi >= 0.5,
    score: shiYi,
    evidence: `${curtain ? `有开帐（出脉${curtain.aspect}，两翼宽 ${Math.round(curtain.width)}m）` : '未检出开帐'}；剥换 ${peelCount} 次`,
    desc: '开帐剥换为龙身脱胎换骨之象，帐开层次足则龙意分明。',
  });

  // 4. 审变：龙身转折（3-12 处为曲折有致，过少僵直、过多破碎）
  const turns = vein?.turnPoints?.length ?? 0;
  const shenBian = Math.round(clamp01(
    turns >= 3 && turns <= 12 ? 0.5 + turns / 24 : turns > 12 ? 0.4 : turns >= 1 ? 0.3 : 0.1,
  ) * 100) / 100;
  items.push({
    key: '审变',
    ok: shenBian >= 0.5,
    score: shenBian,
    evidence: `龙身显著转折 ${turns} 处${turns > 12 ? '（过碎）' : turns < 3 ? '（偏直）' : '（曲折有致）'}`,
    desc: '行龙贵曲忌直忌碎：转折有致则变化无穷，僵直或过碎皆非善势。',
  });

  // 5. 知势：祖少父高差链（三级山依序递降且总势雄 → 龙势健）
  const chainPeaks = [features.ancestorMountain, features.lesserAncestorMountain, features.parentMountain]
    .filter((p): p is [number, number] => !!p);
  let zhiShi = 0.2;
  let zhiShiEv = `祖少父链 ${chainPeaks.length} 级`;
  if (chainPeaks.length > 0) {
    const evs = chainPeaks.map(([la, ln]) => getElevation(dem, ...coordToGrid(dem, la, ln))).filter(isFinite);
    const xueElev = xuePoint ? getElevation(dem, ...coordToGrid(dem, xuePoint[0], xuePoint[1])) : NaN;
    if (evs.length > 0) {
      const totalDrop = isFinite(xueElev) ? Math.max(0, Math.max(...evs) - xueElev) : 0;
      // 依序递降（允许 1m 容差）：祖山最高 → 少祖 → 父山 → 穴位
      const descending = evs.every((e, i) => i === 0 || e <= evs[i - 1] + 1);
      zhiShi = Math.round(clamp01(0.3 + (descending ? 0.3 : 0) + Math.min(0.4, totalDrop / 500)) * 100) / 100;
      zhiShiEv = `祖少父链 ${evs.length} 级${descending ? '依序递降' : '高差未依序'}，总降 ${Math.round(totalDrop)}m`;
    }
  }
  items.push({
    key: '知势',
    ok: zhiShi >= 0.5,
    score: zhiShi,
    evidence: zhiShiEv,
    desc: '祖山发脉、少祖中峙、父山近结，高差递降则龙势雄健有力。',
  });

  // 6. 看星：九星峰形（父山/少祖山优先；吉星为得，廉贞作祖为权星）
  const starTarget = features.parentMountain ?? features.lesserAncestorMountain
    ?? (vein && vein.path.length > 0 ? vein.path[0] : undefined);
  let kanXing = 0.3;
  let kanXingEv = '无可用星峰目标';
  if (starTarget) {
    const [sc, sr] = coordToGrid(dem, starTarget[0], starTarget[1]);
    const pk = classifyNineStarPeak(dem, [sc, sr]);
    // 峰体量校验：相对高差 < 3m 视为“隐曜/几乎无峰”（如平坦 DEM 的右弼），不作风水星峰论吉凶
    if (pk && (pk.relHeight ?? 0) >= 3) {
      const good = pk.auspicious || (pk.star === '廉贞' && !!features.ancestorMountain);
      kanXing = Math.round(clamp01(good ? 0.5 + pk.confidence * 0.5 : 0.5 - pk.confidence * 0.5) * 100) / 100;
      kanXingEv = `${pk.star}星（${pk.wuxing}）置信 ${Math.round(pk.confidence * 100)}%：${pk.description}`;
    } else {
      kanXingEv = '星峰体量不足（相对高差 < 3m），无星峰可察';
    }
  }
  items.push({
    key: '看星',
    ok: kanXing >= 0.5,
    score: kanXing,
    evidence: kanXingEv,
    desc: '察星峰之吉凶贵贱：贪巨武辅弼为吉星，廉贞作祖反为权星。',
  });

  // 7. 察咽：束气喉咽（过峡谷宽比越小越紧束 = 咽细气聚；束气脱卸有效加分）
  const narrowGorge = bestGorge && bestGorge.waistRatio != null && bestGorge.waistRatio < 0.6;
  const chaYan = Math.round(clamp01(
    (features.constriction ? 0.45 : 0) + (narrowGorge ? 0.3 : 0) + (tuoxieValid ? 0.25 : 0),
  ) * 100) / 100;
  items.push({
    key: '察咽',
    ok: chaYan >= 0.5,
    score: chaYan,
    evidence: [
      features.constriction ? '有束气点' : '无束气点',
      narrowGorge ? `谷宽比 ${bestGorge.waistRatio!.toFixed(2)}（蜂腰紧束）` : '峡形未收紧',
      tuoxieValid ? '脱卸有效' : '',
    ].filter(Boolean).join('；'),
    desc: '束气如喉咽，咽细则气聚而不泄，束后有脱卸方能养气结穴。',
  });

  const passedCount = items.filter(it => it.ok).length;
  return {
    items,
    passedCount,
    total: items.length,
    passed: passedCount >= 5,
  };
}


// ═══════════════════════════════════════════
// 寻龙主线：主脉选择 / 防折返整形 / 抽稀 / 龙势十二型 / 沿线要素序列
// ═══════════════════════════════════════════

/** 两点间近似距离（米） */
function metersBetween(a: [number, number], b: [number, number]): number {
  const dlat = (a[0] - b[0]) * 110540;
  const dlng = (a[1] - b[1]) * 111320 * Math.cos(a[0] * Math.PI / 180);
  return Math.sqrt(dlat * dlat + dlng * dlng);
}

/** 路径长度（米）。B1586：导出供 details 透出米制脉长（原仅评分内部使用） */
export function pathLengthMeters(path: readonly [number, number][]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += metersBetween(path[i - 1], path[i]);
  return total;
}

/** 路径上离给定点最近的索引（欧氏平方） */
function nearestIndexOnPath(path: readonly [number, number][], pos: [number, number]): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < path.length; i++) {
    const d = (path[i][0] - pos[0]) ** 2 + (path[i][1] - pos[1]) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

/** 路径折返次数：相邻三点转向角 >135° 计一次回头（来回反复） */
function countBacktracks(path: readonly [number, number][]): number {
  let count = 0;
  for (let i = 1; i < path.length - 1; i++) {
    const a1 = Math.atan2(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]) * 180 / Math.PI;
    const a2 = Math.atan2(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]) * 180 / Math.PI;
    let diff = Math.abs(a2 - a1);
    if (diff > 180) diff = 360 - diff;
    if (diff > 135) count++;
  }
  return count;
}

/**
 * 寻龙主脉选择：从全部龙脉中选出唯一「寻龙主线」。
 * 综合评分 = 穴位连接性 + 强度 + 山脊连续性 + 蜿蜒指数（1.05-1.3 区间最佳）+ 长度 + 折返惩罚。
 * 无穴位时忽略连接性；合成兜底脉（synthetic）不参与。全部不达标时按强度兜底选最强真脉。
 * 依据：《撼龙经》"龙行脊上"「寻龙须识真主脉」——主脉为沿山脊一路通穴之正龙。
 */
export function selectMainDragonRoute(
  veins: DragonVein[],
  dem: DEMGrid,
  xuePoint?: [number, number],
): { vein: DragonVein; reason: string; score: number } {
  let best: DragonVein | null = null;
  let bestScore = -Infinity;
  let bestReason = '';
  let bestNearM: number | null = null;
  /**
   * B4456 —— **选脉必须先看"离穴多远"**。
   *
   * 现场（2026-11-13，秦始皇陵，页面实报）：选中的主脉**终点距穴 11,237m**
   * （`reason` 里写着"距穴417m"是另一条指标），于是 B4452 的"收尾到穴"因 11km > 3km 上界而不执行，
   * 2D/3D 上表现为"龙脉与穴完全无关"。
   *
   * 评分表里"穴位连接性"最多只给 **+20**，压不过"强度 40 + 山脊 20 + 蜿蜒 15 + 长度 15" 的组合
   * ⇒ 一条又强又长但离穴 10km 的脉会赢过"其实连着穴"的脉。
   *
   * 处置：**两轮选择** —— 第一轮只在"最近点距穴 ≤ 3000m"的脉里选；没有这样的脉时才退回全量。
   */
  const NEAR_XUE_MAX_M = 3000;

  const runSelection = (preferNear: boolean): void => {
  for (const v of veins) {
    if (v.synthetic || !v.path || v.path.length < 2) continue;
    const parts: string[] = [];
    let score = 0;
    // 强度 0-100 → 0-40
    const s = Math.max(0, Math.min(100, v.strength ?? 0));
    score += s * 0.4;
    parts.push(`强度${Math.round(s)}`);
    // 山脊连续性 0-1 → 0-20
    const rc = v.ridgeContinuity ?? 0.5;
    score += Math.max(0, Math.min(1, rc)) * 20;
    parts.push(`山脊${Math.round(rc * 100)}%`);
    // 蜿蜒指数：1.05-1.3 区间最佳（曲折有致），过直降权，过曲减分
    const sinu = v.sinuosity ?? 1;
    if (sinu >= 1.05 && sinu <= 1.3) score += 15;
    else if (sinu > 1.3) score += 8;
    else score += 3;
    // 长度 0-15（800-15000m 线性，A3：封顶 5km→15km——searchRadius 10km 窗主脉 7-11km，
    // 原 5km 封顶使长主脉与支脉同分、路由 4 场景全选支脉，诊断实测）
    // 主/支长度分统一口径：pathFull ?? path（main 重建后密骨架测长≈真实、
    // 支脉稀疏骨架测长被低估，口径不对称会放大主脉优势，复评 P2）
    const len = pathLengthMeters(v.pathFull && v.pathFull.length > 2 ? v.pathFull : v.path);
    score += Math.min(15, Math.max(0, (len - 800) / (15000 - 800) * 15));
    // 折返惩罚：每处 -6（来回反复之龙不可为主脉）。
    // A3 口径纠偏：作用于未骨架化完整路径（pathFull，100m 级）——骨架化路径长段直连
    // 跨蜿蜒弯会在骨架点上产生虚假 >135° 反折角，长蜿蜒主脉被过度惩罚
    const bt = countBacktracks(v.pathFull && v.pathFull.length > 2 ? v.pathFull : v.path);
    score -= bt * 6;
    if (bt > 0) parts.push(`折返${bt}处`);
    // 穴位连接性：路径最近点距穴 ≤2km 加权
    let nearM: number | null = null;
    if (xuePoint) {
      const d = metersBetween(v.path[nearestIndexOnPath(v.path, xuePoint)], xuePoint);
      nearM = d;
      // 第一轮（preferNear）：距离过远的脉不参与优选（第二轮由调用处放开）
      if (preferNear && d > NEAR_XUE_MAX_M) continue;
      if (d <= 2000) score += 20;
      else if (d <= 4000) score += 10;
      else if (d <= 8000) score += 3;
      // 注：`距穴` 由返回处统一追加（B4456），这里不再 push，避免出现两次
    }
    if (score > bestScore) {
      bestScore = score;
      best = v;
      bestReason = parts.join('，');
      bestNearM = nearM;
    }
  }

  };
  runSelection(true);
  const preferNearHit = best !== null;
  if (!best) runSelection(false);

  // 兜底：无达标真脉时按强度选最强合成/弱脉
  if (!best) {
    const fallback = veins
      .filter(v => !v.synthetic && v.path && v.path.length > 1)
      .sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0))[0] ?? veins[0];
    best = fallback ?? null;
    bestScore = fallback?.strength ?? 0;
    bestReason = '无达标真脉，按强度兜底';
  }

  return {
    vein: best as DragonVein,
    reason: `${bestReason}${bestNearM != null ? `，距穴${Math.round(bestNearM)}m${preferNearHit ? '' : '（近穴候选中无达标，已放开）'}` : ''}`,
    score: Math.round(Math.max(0, bestScore)),
  };
}

/**
 * 龙脉路径防折返整形（消除「来回反复绘制」）：
 * 1) 定向：太祖端（远离穴位端）为起点，穴端为终点（单向 太祖→穴）；
 * 2) 折返环消除：路径在 j>i+2 处回到 i 邻近（≤250m）即视为之字形折返环，
 *    移除 i+1..j-1 往返段并直接连接 i→j（端到端不回头）；
 * 3) 尖刺点消除：单点 >150° 大幅转向且其前后两点彼此接近（≤200m）视为尖刺回勾，删除该点。
 * 允许真实蜿蜒（《撼龙经》"龙行曲折方为真"），仅消除回头折返。
 * 纯函数，独立导出。
 */
export function straightenDragonRoute(
  path: readonly [number, number][],
  dem: DEMGrid,
  xuePoint?: [number, number],
): [number, number][] {
  void dem; // 保留签名（供后续高程约束），当前算法仅用几何
  if (path.length < 3) return [...path] as [number, number][];
  let pts: [number, number][] = [...path] as [number, number][];

  // 1) 定向
  if (xuePoint && pts.length > 1) {
    const d0 = metersBetween(pts[0], xuePoint);
    const dN = metersBetween(pts[pts.length - 1], xuePoint);
    if (d0 < dN) pts = pts.slice().reverse();
  }

  // 2) 折返环消除（多次迭代，防嵌套环残留）
  const LOOP_TOL_M = 250;
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 8) {
    changed = false;
    for (let i = 0; i < pts.length - 3 && !changed; i++) {
      for (let j = i + 3; j < pts.length && j - i <= 40; j++) {
        if (metersBetween(pts[i], pts[j]) < LOOP_TOL_M) {
          pts = [...pts.slice(0, i + 1), ...pts.slice(j)];
          changed = true;
          break;
        }
      }
    }
  }

  // 3) 尖刺点消除
  if (pts.length > 2) {
    const isSpike = (i: number): boolean => {
      if (i === 0 || i === pts.length - 1) return false;
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      if (metersBetween(a, c) > LOOP_TOL_M * 0.8) return false;
      const a1 = Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI;
      const a2 = Math.atan2(c[0] - b[0], c[1] - b[1]) * 180 / Math.PI;
      let diff = Math.abs(a2 - a1);
      if (diff > 180) diff = 360 - diff;
      return diff > 150;
    };
    pts = pts.filter((_, i) => i === 0 || i === pts.length - 1 || !isSpike(i));
  }

  return pts.length >= 2 ? pts : ([...path] as [number, number][]);
}

/**
 * P1-2 保形删点：在 DP 抽稀容差已达上限仍超转折数时，迭代移除“最小角转折”点
 * （>25° 有效转折中转角最小者），直到有效转折 ≤ maxTurns 或无法再删。
 * 优先删小角转折而非继续放大容差 → 保留 >200m 级真实弯、避免主线偏离真实山脊数百米。
 */
function thinTurnsToMax(
  p: readonly [number, number][],
  maxTurns: number,
): [number, number][] {
  const pts = [...p] as [number, number][];
  let guard = 0;
  while (pts.length > 3 && guard++ < 200) {
    let count = 0;
    let minIdx = -1;
    let minAng = Infinity;
    for (let i = 1; i < pts.length - 1; i++) {
      const a = turnAngleAt(pts, i);
      if (a > 25) {
        count++;
        if (a < minAng) { minAng = a; minIdx = i; }
      }
    }
    if (count <= maxTurns) break;
    if (minIdx < 0) break; // 有效转折≤25° 判定无点可删（正常不会到达）
    pts.splice(minIdx, 1);
  }
  return pts;
}

/**
 * 主脉路径抽稀（保留显著转折，目标 3-12 个有效转折 >25°）：
 * DP 抽稀逐步加大容差直至有效转折 ≤ maxTurns，再收集转折明细。
 * 输出索引基于返回路径（渲染端可直接消费）。
 */
export function simplifyMainRoute(
  path: readonly [number, number][],
  dem: DEMGrid,
  maxTurns = 12,
): { path: [number, number][]; turnPoints: { index: number; angleDeg: number }[] } {
  void dem;
  if (path.length < 4) {
    return { path: [...path] as [number, number][], turnPoints: [] };
  }
  // 基准容差 ≈ 120m（纬度 1°≈110540m）；P1-2 上限钳制 ≤250m（保留 >200m 级真实弯）
  const BASE_TOL = 120 / 110540;
  const MAX_TOL = 250 / 110540;
  let tolerance = BASE_TOL;
  let simplified = simplifyPathDP(path, tolerance);
  // 有效转折收集
  const collectTurns = (p: [number, number][]): { index: number; angleDeg: number }[] => {
    const turns: { index: number; angleDeg: number }[] = [];
    for (let i = 1; i < p.length - 1; i++) {
      const angle = turnAngleAt(p, i);
      if (angle > 25) turns.push({ index: i, angleDeg: Math.round(angle) });
    }
    return turns;
  };
  let turns = collectTurns(simplified);
  // 转折过多则加大容差重抽（≤6 轮，容差 ≤250m 上限），过少则适当减小（保形）
  for (let round = 0; round < 6; round++) {
    if (turns.length > maxTurns) {
      if (tolerance < MAX_TOL) {
        tolerance = Math.min(tolerance * 1.6, MAX_TOL);
        simplified = simplifyPathDP(path, tolerance);
        turns = collectTurns(simplified);
      } else {
        // P1-2 容差已达上限仍超限：保形优先——删最小角转折而非继续放大容差
        simplified = thinTurnsToMax(simplified, maxTurns);
        turns = collectTurns(simplified);
        break;
      }
    } else if (turns.length === 0 && simplified.length > 4 && tolerance > BASE_TOL / 2) {
      tolerance /= 1.6;
      simplified = simplifyPathDP(path, tolerance);
      turns = collectTurns(simplified);
    } else {
      break;
    }
  }
  return { path: simplified, turnPoints: turns };
}

/**
 * 剥换点检测：路径上局部峰（峰幅 ≥20m，峰>前后相邻）位置列表。
 * 与 countPeels 同口径（countPeels 仅计数，本函数输出位置供沿线标注）。
 * 依据：《撼龙经·剥换篇》"龙身由粗老渐变细嫩"——剥换点为龙身起伏脱壳之节点。
 */
export function detectPeelPoints(
  path: readonly [number, number][],
  dem: DEMGrid,
): [number, number][] {
  if (path.length < 4) return [];
  const elevs = path.map(([la, ln]) => getElevation(dem, ...coordToGrid(dem, la, ln)));
  const PEAK_AMP = 20; // 米：峰幅阈值（与 countPeels 一致）
  const pts: [number, number][] = [];
  for (let i = 1; i < elevs.length - 1; i++) {
    const a = elevs[i - 1], b = elevs[i], c = elevs[i + 1];
    if (isFinite(a) && isFinite(b) && isFinite(c) && b > a && b > c && b - Math.min(a, c) >= PEAK_AMP) {
      pts.push(path[i]);
    }
  }
  return pts;
}

/**
 * 龙势十二型分类（《撼龙经》义理 paraphrase）：
 * 吉：生（起伏活动且剥换≥2）/强（体势雄壮）/顺（行度顺势无折返）/旺（气旺枝脚多）/
 *    平（行度平正而连续）/伏（伏而再起，有起伏节律）；
 * 凶：死（僵直无变化）/弱（低矮力弱）/退（行度倒退折返）/衰（剥换后未再起，末段持续下降）/
 *    逸（行度离散，山脊连续性差）/懒（平缓无力）/惧（断续，过峡过多或保真差）。
 * 判定依据映射既有形态指标（strength/sinuosity/ridgeContinuity/剥换数/过峡数/折返数/起伏度），
 * 注释引用经典义理并标注 paraphrase（不臆造原文）。
 */
export function classifyDragonShi(
  vein: DragonVein,
  dem: DEMGrid,
  aux: { branchCount?: number; xuePoint?: [number, number] } = {},
): DragonShiInfo {
  void aux.xuePoint;
  const path = vein.path;
  const strength = vein.strength ?? 0;
  const sinu = vein.sinuosity ?? calculateSinuosity(path);
  const rc = vein.ridgeContinuity ?? 0;
  const elevs = path.map(([la, ln]) => getElevation(dem, ...coordToGrid(dem, la, ln)));
  const undulation = calculateUndulation(elevs); // 0-100
  const peels = countPeels(vein, dem);
  const gorges = vein.gorges?.length ?? 0;
  const backtracks = countBacktracks(path);
  const lowFidelity = (vein.pathFidelity ?? 0) > 1;
  const branchCount = aux.branchCount ?? 0;

  // 吉组判定（先吉后凶，最贴合者胜）
  if (undulation >= 40 && peels >= 2) {
    return { shi: '生', group: '吉', confidence: 0.8, evidence: [`起伏度 ${Math.round(undulation)}（活动）`, `剥换 ${peels} 次（脱壳渐变）`, '《撼龙经》：生龙起伏活动、变化有致（paraphrase）'] };
  }
  if (strength >= 70 && rc >= 0.5) {
    return { shi: '强', group: '吉', confidence: 0.75, evidence: [`强度 ${Math.round(strength)}（雄壮）`, `山脊连续 ${Math.round(rc * 100)}%`, '《撼龙经》：强龙体势雄壮、峰峦高耸（paraphrase）'] };
  }
  // 旺：枝脚桡棹多（支脉数为主；过峡多不判旺，避免与"惧·断续"混淆）
  if (branchCount >= 2 && strength >= 45) {
    return { shi: '旺', group: '吉', confidence: 0.7, evidence: [`支脉/枝脚 ${branchCount} 支`, '《撼龙经》：旺龙气旺、枝脚桡棹多（paraphrase）'] };
  }
  // 惧：过峡过多或保真差（龙气断续、畏缩不前）
  if (gorges >= 3 || lowFidelity) {
    return { shi: '惧', group: '凶', confidence: 0.6, evidence: [`过峡 ${gorges} 处${lowFidelity ? '，保真差' : ''}（断续不安）`, '《撼龙经》：惧龙畏缩不前、龙气断续（paraphrase）'] };
  }
  if (backtracks >= 2) {
    return { shi: '退', group: '凶', confidence: 0.75, evidence: [`折返 ${backtracks} 处（行度倒退）`, '《撼龙经》：退龙行度倒退、势不前进（paraphrase）'] };
  }
  if (sinu < 1.05 && peels === 0 && undulation < 20) {
    return { shi: '死', group: '凶', confidence: 0.8, evidence: [`蜿蜒 ${sinu.toFixed(2)}（僵直）`, '无剥换、无起伏', '《撼龙经》：死龙僵直无变化、不结地（paraphrase）'] };
  }
  if (strength < 40) {
    return { shi: '弱', group: '凶', confidence: 0.7, evidence: [`强度 ${Math.round(strength)}（低弱）`, '《撼龙经》：弱龙低矮破碎、力弱（paraphrase）'] };
  }
  // 顺：行度无折返且强度中上（后置于凶组，避免掩盖凶格信号）
  if (backtracks === 0 && strength >= 50) {
    return { shi: '顺', group: '吉', confidence: 0.7, evidence: ['行度无折返（顺势而下）', `强度 ${Math.round(strength)}`, '《撼龙经》：顺龙行度顺势、无回头（paraphrase）'] };
  }
  if (sinu < 1.15 && rc >= 0.6 && strength >= 45) {
    return { shi: '平', group: '吉', confidence: 0.65, evidence: [`蜿蜒 ${sinu.toFixed(2)}（平正）`, `山脊连续 ${Math.round(rc * 100)}%`, '《撼龙经》：平龙行度平正而脉不散（paraphrase）'] };
  }
  if (undulation >= 30 && peels >= 1 && strength >= 40) {
    return { shi: '伏', group: '吉', confidence: 0.6, evidence: [`起伏度 ${Math.round(undulation)}（伏而再起）`, `剥换 ${peels} 次`, '《撼龙经》：伏龙低伏而后再起，脉气内蓄（paraphrase）'] };
  }
  // 衰：剥换后末段持续下降（末 30% 相邻高差全为负且总降显著）
  if (peels >= 1 && elevs.length >= 5) {
    const tailStart = Math.floor(elevs.length * 0.7);
    let allDesc = true;
    let tailDrop = 0;
    for (let i = tailStart + 1; i < elevs.length; i++) {
      const d = (elevs[i] ?? 0) - (elevs[i - 1] ?? 0);
      if (!isFinite(d)) continue;
      if (d > 0) { allDesc = false; break; }
      tailDrop += d;
    }
    if (allDesc && tailDrop < -40) {
      return { shi: '衰', group: '凶', confidence: 0.65, evidence: [`剥换 ${peels} 次后末段持续下降 ${Math.round(-tailDrop)}m`, '《撼龙经》：衰龙剥换后气衰力弱、无再起（paraphrase）'] };
    }
  }
  if (rc < 0.4 && strength >= 40) {
    return { shi: '逸', group: '凶', confidence: 0.6, evidence: [`山脊连续 ${Math.round(rc * 100)}%（离散散漫）`, '《撼龙经》：逸龙行度逃逸散漫、不聚气（paraphrase）'] };
  }
  if (undulation < 20 && peels === 0 && strength >= 40) {
    return { shi: '懒', group: '凶', confidence: 0.6, evidence: [`起伏度 ${Math.round(undulation)}（平缓无力）`, '无剥换', '《撼龙经》：懒龙懒散无势、不能束气（paraphrase）'] };
  }

  // 兜底：按强度中庸归类
  if (strength >= 60) return { shi: '平', group: '吉', confidence: 0.5, evidence: [`强度 ${Math.round(strength)}，中庸平正（兜底判定）`] };
  return { shi: '懒', group: '凶', confidence: 0.45, evidence: ['形态中庸偏弱（兜底判定）'] };
}

/**
 * 沿线要素序列：采集 太祖/少祖/父母山/剥换/过峡/开帐/束气/入首/三落/结穴，
 * 按整形+抽稀后主脉路径的最近索引升序（= 太祖→结穴 沿线顺序）排列。
 * 要素位置可位于主脉上或旁侧，但以主脉沿线顺序为准。
 */
export function buildDragonRouteChain(
  routePath: readonly [number, number][],
  features: DragonVeinFeatures,
  xuePoint?: [number, number],
  peelPoints?: [number, number][],
): DragonRouteFeature[] {
  const chain: DragonRouteFeature[] = [];
  const push = (key: DragonRouteFeature['key'], label: string, pos: [number, number] | undefined, detail?: string) => {
    if (!pos || !isFinite(pos[0]) || !isFinite(pos[1])) return;
    chain.push({ key, label, pos, pathIndex: nearestIndexOnPath(routePath, pos), detail });
  };

  // 太祖（星峰优先，回退旧字段）
  const taizu = features.starPeaks?.find(p => p.peakType === '祖山')?.pos ?? features.ancestorMountain;
  push('taizu', '太祖', taizu, features.starPeaks?.find(p => p.peakType === '祖山')?.desc);
  // 少祖
  const shaozu = features.starPeaks?.find(p => p.peakType === '少祖山')?.pos ?? features.lesserAncestorMountain;
  push('shaozu', '少祖', shaozu, features.starPeaks?.find(p => p.peakType === '少祖山')?.desc);
  // 父母山
  const fumu = features.starPeaks?.find(p => p.peakType === '父山')?.pos ?? features.parentMountain;
  push('fumu', '父母山', fumu, features.starPeaks?.find(p => p.peakType === '父山')?.desc);
  // 剥换（检测点，snap 到主脉）
  (peelPoints ?? []).forEach((p, i) => push('bohuan', `剥换${i + 1}`, p));
  // 过峡（形态细分优先）
  const gorges: [number, number][] = features.gorgeMorphs
    ? features.gorgeMorphs.map(g => g.pos)
    : features.gorge ? [features.gorge] : [];
  gorges.forEach((g, i) => push('guoxia', `过峡${i + 1}`, g));
  // 开帐
  const curtainPos = features.curtainSpread
    ? (Array.isArray(features.curtainSpread) ? features.curtainSpread : features.curtainSpread.pos)
    : undefined;
  push('kaizhang', '开帐', curtainPos,
    !Array.isArray(features.curtainSpread) && features.curtainSpread
      ? `${features.curtainSpread.aspect}，两翼宽 ${Math.round(features.curtainSpread.width)}m`
      : undefined);
  // 束气
  push('suqi', '束气', features.constriction,
    features.tuoxie ? `${features.tuoxie.valid ? '脱卸有效' : '脱卸无效'}·距穴${Math.round(features.tuoxie.distM)}m` : undefined);
  // 入首（approach 末端）
  const ap = features.approach;
  if (ap && ap.length > 0) {
    push('rushou', '入首', ap[ap.length - 1],
      features.approachPattern ? `${features.approachPattern.pattern}·${features.approachPattern.desc}` : undefined);
  }
  // 三落（关联穴端，渲染端与专用三落箭头层共存时跳过重复标）
  if (features.sanShiSanLuo && xuePoint) {
    push('sanluo', features.sanShiSanLuo.sanLuo, xuePoint, features.sanShiSanLuo.desc);
  }
  // 结穴
  if (xuePoint) push('xue', '结穴', xuePoint);

  // 按路径索引升序（太祖→结穴）
  chain.sort((a, b) => a.pathIndex - b.pathIndex);
  return chain;
}
