/**
 * 阴宅 · 水文与风场分析（B1024 起）
 *
 * 定位：为「寻龙」3D 可视化提供**物理可解释**的水/风要素来源，全部由 DEM 推导，
 * 不依赖人工标注。所有结论均为**地形推算**（非实测水文/气象），调用方须如实标注。
 *
 * 本模块提供的分析：
 *   ① `computeFlowDirectionField` —— 逐格 **D8 最陡下降**流向场（含确定性平局打破）；
 *   ② `detectDepressions`        —— **洼地/汇水盆地**：局部低点 + 盆地范围 + 淤积深度（Planchon-Darboux 口径）；
 *   ③ `traceFlowPath(s)`         —— 由种子格沿流向追踪的**径流路径**（供动画/汇流展示）；
 *   ④ `simulateRainfallRunoff`   —— **降雨汇流**简化模拟（等雨强 + 汇水面积 → 相对流量与汇流时间）；
 *   ⑤ `computeWindExposure`      —— **地形风场**简化模型（迎风坡加速 / 背风坡风影，非 CFD）。
 *
 * 口径声明（诚实标注，红线 5）：
 *   · 均为 **DEM 地形推算**，不代表实测水文/气象；
 *   · 降雨模型为**等雨强稳态**简化（无下渗/蒸发/管网），仅供相对比较；
 *   · 风场为**地形暴露度**经验模型（坡度·坡向·相对高差），非流体力学求解。
 */

import { getElevation, coordToGridUnclamped } from './terrain.ts';
import type { DEMGrid } from './terrain.ts';

// ═══════════════════════════════════════
// D8 方向常量（与 terrain.computeFlowAccumulation 同源，B1024 起为唯一来源）
// ═══════════════════════════════════════

/** D8 列增量（E, SE, S, SW, W, NW, N, NE） */
export const D8_DC = [1, 1, 0, -1, -1, -1, 0, 1] as const;
/** D8 行增量（行号向下为正，即向南） */
export const D8_DR = [0, 1, 1, 1, 0, -1, -1, -1] as const;
/** D8 方向的地理方位角（度，0=北，顺时针） */
export const D8_BEARING = [90, 135, 180, 225, 270, 315, 0, 45] as const;
/** D8 方向中文名 */
export const D8_NAMES = ['东', '东南', '南', '西南', '西', '西北', '北', '东北'] as const;

export interface FlowDirectionField {
  /** 每格流向下标（0-7）；-1 = 无出流（局部最低点/边界外/数据无效） */
  dir: Int8Array;
  /** 每格最大单位距离落差（米/米），无出流为 0 */
  drop: Float32Array;
  width: number;
  height: number;
  /** 网格分辨率（米） */
  resolution: number;
}

/**
 * 逐格 D8 流向场（最陡下降）。
 *
 * 平局处理与 `terrain.computeFlowAccumulation` **完全一致**（确定性伪随机哈希，
 * 避免系统性偏向东/东南）——该函数自 B1024 起由本模块提供，terrain 侧改为引用。
 */
export function computeFlowDirectionField(dem: DEMGrid): FlowDirectionField {
  const { width, height, resolution } = dem;
  const dir = new Int8Array(width * height).fill(-1);
  const drop = new Float32Array(width * height);

  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      const elev = getElevation(dem, c, r);
      if (!Number.isFinite(elev)) continue;
      let maxDrop = 0;
      let best = -1;
      let tieCount = 0;
      for (let d = 0; d < 8; d++) {
        const nc = c + D8_DC[d];
        const nr = r + D8_DR[d];
        if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue;
        const ne = getElevation(dem, nc, nr);
        if (!Number.isFinite(ne)) continue;
        const dist = d % 2 === 0 ? resolution : resolution * Math.SQRT2;
        const dropRate = (elev - ne) / dist;
        if (dropRate > maxDrop) {
          maxDrop = dropRate;
          best = d;
          tieCount = 1;
        } else if (dropRate === maxDrop && dropRate > 0) {
          // 梯度相同时使用确定性伪随机打破平局（与旧实现逐字一致）
          tieCount++;
          const hash = ((c * 2654435761 + r * 40503) & 0xffff) / 0xffff;
          if (hash < 1 / tieCount) best = d;
        }
      }
      dir[idx] = best;
      drop[idx] = maxDrop;
    }
  }
  return { dir, drop, width, height, resolution };
}

// ═══════════════════════════════════════
// 洼地 / 汇水盆地
// ═══════════════════════════════════════

export interface DepressionBasin {
  /** 盆地编号（0 起） */
  id: number;
  /** 洼心（最低点）网格坐标 */
  sink: { col: number; row: number; elev: number };
  /** 盆地内格数 */
  cellCount: number;
  /** 盆地内最低/最高高程（米） */
  minElev: number;
  maxElev: number;
  /**
   * 溢流高程（米）：盆地边界外相邻格的最低高程；
   * 与洼心高程之差即**最大淤积深度**（Planchon-Darboux 口径）。
   */
  spillElev: number;
  /** 最大淤积深度（米）= spillElev − sinkElev */
  maxDepth: number;
  /** 盆地全部格下标（row*width+col） */
  cells: number[];
  /** 面积（平方公里，按分辨率折算） */
  areaKm2: number;
}

export interface DepressionResult {
  /** 按最大淤积深度降序 */
  basins: DepressionBasin[];
  /** 每格所属盆地 id（-1 = 不在任何洼地内） */
  basinIdOf: Int32Array;
  /** 每格淤积深度（米，0 = 非洼地或无需淤积） */
  fillDepth: Float32Array;
  /** 洼地总面积（平方公里） */
  totalAreaKm2: number;
}

export interface DepressionOptions {
  /** 视为平坦的最小落差（米）；|Δh| ≤ 该值的相邻格视为同高（默认 0，即严格比较） */
  flatEpsilon?: number;
  /** 最小洼地深度（米）：maxDepth 小于该值的盆地被忽略（滤除 DEM 噪声，默认 0.5） */
  minDepth?: number;
  /** 最大盆地格数上限（防超大盆地导致内存/耗时，默认 200000） */
  maxCells?: number;
}

/**
 * 洼地检测（汇水盆地 + 淤积深度）。
 *
 * 步骤：① D8 流向场 → ② 无出流格 = 洼心候选 → ③ 沿**反向邻接**BFS 收集盆地 →
 * ④ 溢流高程 = 盆地外邻格最低高程 → ⑤ 深度 = 溢流 − 格高程。
 *
 * 注意：真实 DEM 噪声会产生大量微洼地；默认 `minDepth = 0.5m` 过滤。
 */
export function detectDepressions(dem: DEMGrid, opts: DepressionOptions = {}): DepressionResult {
  const flatEpsilon = opts.flatEpsilon ?? 0;
  const minDepth = opts.minDepth ?? 0.5;
  const maxCells = opts.maxCells ?? 200000;
  const { width, height, resolution } = dem;
  const n = width * height;

  const field = computeFlowDirectionField(dem);
  const fillDepth = new Float32Array(n);
  const basinIdOf = new Int32Array(n).fill(-1);

  // 反向邻接：每个「流向」记录 → 其上游格列表
  const upstream: number[][] = Array.from({ length: n }, () => []);
  const sinks: number[] = [];
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      const elev = getElevation(dem, c, r);
      if (!Number.isFinite(elev)) continue;
      const d = field.dir[idx];
      if (d < 0) {
        // 无出流（含边界外流）：仅内部格视作洼心候选
        const isBorder = c === 0 || r === 0 || c === width - 1 || r === height - 1;
        if (!isBorder) sinks.push(idx);
        continue;
      }
      const nc = c + D8_DC[d];
      const nr = r + D8_DR[d];
      if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue; // 边界出流
      upstream[nr * width + nc].push(idx);
    }
  }

  const basins: DepressionBasin[] = [];
  const visited = new Uint8Array(n);
  for (const sinkIdx of sinks) {
    if (visited[sinkIdx]) continue;
    // BFS 收集盆地（沿反向邻接向上游扩散）
    const cells: number[] = [];
    const queue = [sinkIdx];
    visited[sinkIdx] = 1;
    const inBasin = new Set<number>([sinkIdx]);
    while (queue.length) {
      const cur = queue.pop()!;
      cells.push(cur);
      if (cells.length > maxCells) break;
      for (const up of upstream[cur]) {
        if (!visited[up]) {
          visited[up] = 1;
          inBasin.add(up);
          queue.push(up);
        }
      }
    }

    // 溢流高程 = 盆地**外**相邻格的最低高程
    let spill = Number.POSITIVE_INFINITY;
    let minElev = Number.POSITIVE_INFINITY;
    let maxElev = Number.NEGATIVE_INFINITY;
    for (const idx of cells) {
      const c = idx % width;
      const r = Math.floor(idx / width);
      const e = getElevation(dem, c, r);
      if (Number.isFinite(e)) {
        minElev = Math.min(minElev, e);
        maxElev = Math.max(maxElev, e);
      }
      for (let d = 0; d < 8; d++) {
        const nc = c + D8_DC[d];
        const nr = r + D8_DR[d];
        if (nc < 0 || nc >= width || nr < 0 || nr >= height) {
          // 网格边缘：视作可外流，溢流高程取边缘高程
          const ee = Number.isFinite(e) ? e : Number.POSITIVE_INFINITY;
          spill = Math.min(spill, ee);
          continue;
        }
        const nIdx = nr * width + nc;
        if (inBasin.has(nIdx)) continue;
        const ne = getElevation(dem, nc, nr);
        if (Number.isFinite(ne)) spill = Math.min(spill, ne);
      }
    }
    if (!Number.isFinite(minElev) || !Number.isFinite(spill)) continue;

    const sinkElev = minElev;
    const maxDepth = spill - sinkElev;
    // 平坦/微洼地过滤
    if (maxDepth <= Math.max(minDepth, flatEpsilon)) {
      for (const idx of cells) visited[idx] = 1;
      continue;
    }

    const id = basins.length;
    for (const idx of cells) {
      basinIdOf[idx] = id;
      const c = idx % width;
      const r = Math.floor(idx / width);
      const e = getElevation(dem, c, r);
      if (Number.isFinite(e)) fillDepth[idx] = Math.max(0, spill - e);
    }

    const cellAreaM2 = resolution * resolution;
    basins.push({
      id,
      sink: { col: sinkIdx % width, row: Math.floor(sinkIdx / width), elev: Number(sinkElev.toFixed(2)) },
      cellCount: cells.length,
      minElev: Number(minElev.toFixed(2)),
      maxElev: Number(maxElev.toFixed(2)),
      spillElev: Number(spill.toFixed(2)),
      maxDepth: Number(maxDepth.toFixed(2)),
      cells,
      areaKm2: Number(((cells.length * cellAreaM2) / 1e6).toFixed(6)),
    });
  }

  basins.sort((a, b) => b.maxDepth - a.maxDepth);
  // 重编号（排序后）
  const reId = new Map<number, number>();
  basins.forEach((b, i) => reId.set(b.id, i));
  for (let i = 0; i < n; i++) {
    const old = basinIdOf[i];
    if (old >= 0) basinIdOf[i] = reId.get(old) ?? -1;
  }
  basins.forEach((b, i) => {
    b.id = i;
  });

  const totalCells = basins.reduce((s, b) => s + b.cellCount, 0);
  return {
    basins,
    basinIdOf,
    fillDepth,
    totalAreaKm2: Number(((totalCells * resolution * resolution) / 1e6).toFixed(6)),
  };
}

// ═══════════════════════════════════════
// 径流路径追踪
// ═══════════════════════════════════════

export interface FlowPathTrace {
  /** 途径格下标（含起点） */
  cells: number[];
  /** 途径经纬度（供 3D 折线） */
  coords: Array<[number, number]>;
  /** 起止高程（米） */
  startElev: number;
  endElev: number;
  /** 水平长度（米，按分辨率的 D8 步长累计） */
  lengthM: number;
  /** 是否抵达网格边缘（出流成功） */
  reachedEdge: boolean;
  /** 是否因步数上限/停滞而截断 */
  truncated: boolean;
  /** 落差（米） */
  dropM: number;
}

/**
 * 由起点沿 D8 流向追踪径流路径（用于 3D 水流动画/汇流展示）。
 *
 * @param startCell 起点格下标；亦接受 `[col,row]`
 * @param maxSteps 最大步数（默认 2000，防长路径卡顿）
 */
export function traceFlowPath(
  dem: DEMGrid,
  startCell: number | [number, number],
  maxSteps = 2000,
  /** B1163：共享流向场（同批多种子复用一次 computeFlowDirectionField——逐种子重算在大网格下主线程冻结） */
  opts: { field?: ReturnType<typeof computeFlowDirectionField> } = {},
): FlowPathTrace {
  const { width, height, resolution } = dem;
  const field = opts.field ?? computeFlowDirectionField(dem);
  const start = Array.isArray(startCell) ? startCell[1] * width + startCell[0] : startCell;

  const cells: number[] = [];
  const coords: Array<[number, number]> = [];
  let cur = start;
  let lengthM = 0;
  let reachedEdge = false;
  let truncated = false;

  const seen = new Set<number>();
  const startElev = (() => {
    const c = start % width;
    const r = Math.floor(start / width);
    return getElevation(dem, c, r);
  })();

  for (let step = 0; step < maxSteps; step++) {
    if (cur < 0 || cur >= width * height || seen.has(cur)) {
      truncated = true;
      break;
    }
    seen.add(cur);
    cells.push(cur);
    const c = cur % width;
    const r = Math.floor(cur / width);
    coords.push(gridToLngLatSimple(dem, c, r));

    if (c === 0 || r === 0 || c === width - 1 || r === height - 1) {
      reachedEdge = true;
      break;
    }
    const d = field.dir[cur];
    if (d < 0) break; // 局部最低点（洼心）
    const nc = c + D8_DC[d];
    const nr = r + D8_DR[d];
    if (nc < 0 || nc >= width || nr < 0 || nr >= height) {
      reachedEdge = true;
      break;
    }
    lengthM += d % 2 === 0 ? resolution : resolution * Math.SQRT2;
    cur = nr * width + nc;
    if (step === maxSteps - 1) truncated = true;
  }

  const last = cells[cells.length - 1] ?? start;
  const endElev = (() => {
    const c = last % width;
    const r = Math.floor(last / width);
    return getElevation(dem, c, r);
  })();

  return {
    cells,
    coords,
    startElev: Number((Number.isFinite(startElev) ? startElev : 0).toFixed(2)),
    endElev: Number((Number.isFinite(endElev) ? endElev : 0).toFixed(2)),
    lengthM: Number(lengthM.toFixed(1)),
    reachedEdge,
    truncated,
    dropM: Number(((Number.isFinite(startElev) ? startElev : 0) - (Number.isFinite(endElev) ? endElev : 0)).toFixed(2)),
  };
}

/** 网格行列 → 经纬度（与 terrain.coordToGrid 互逆的简化实现，避免循环依赖） */
export function gridToLngLatSimple(dem: DEMGrid, col: number, row: number): [number, number] {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  const lng = minLng + ((col + 0.5) / dem.width) * (maxLng - minLng);
  const lat = maxLat - ((row + 0.5) / dem.height) * (maxLat - minLat);
  return [Number(lng.toFixed(6)), Number(lat.toFixed(6))];
}

// ═══════════════════════════════════════
// 降雨汇流模拟（B1025）
// ═══════════════════════════════════════

export interface RainfallRunoffOptions {
  /** 雨强（mm/h）。默认 30mm/h（中雨偏强） */
  intensityMmPerHour?: number;
  /** 降雨历时（分钟）。默认 60 */
  durationMinutes?: number;
  /** 径流系数（0-1，地表入渗/植被截留的综合折减）。默认 0.6 */
  runoffCoefficient?: number;
  /** 流速系数 k（m/s），v ≈ k·√S（S 为无量纲坡度）。默认 2.0（山地溪流经验量级） */
  velocityCoefficient?: number;
  /** 最小流速（m/s），避免平地产出 v=0。默认 0.05 */
  minVelocity?: number;
  /** 最大流速（m/s）。默认 6 */
  maxVelocity?: number;
  /** 是否附带逐格汇流时间/流量场（大网格可关，仅取分级）。默认 true */
  withFields?: boolean;
}

export interface RainfallRunoffResult {
  /** 雨强（mm/h）与历时（分钟） */
  intensityMmPerHour: number;
  durationMinutes: number;
  runoffCoefficient: number;
  /** 单格降雨总量（mm）= 雨强 × 历时 / 60 */
  cellRainfallMm: number;
  /** 每格汇水面积（m²，含自身） */
  cellAreaM2: Float32Array;
  /** 每格峰值流量（m³/s，理性公式 Q = C·i·A / 3.6e6；i 以 mm/h、A 以 m² 计） */
  peakFlowM3s: Float32Array;
  /** 每格汇流时间（分钟，沿流向自上游累加） */
  timeOfConcentrationMin: Float32Array;
  /** 逐格流速（m/s，v = clamp(k·√S)；B1131 新增，供 3D 水滴速度物理联动） */
  cellVelocityMs: Float32Array;
  /** 相对流量分级（0-5：0 无显著汇流；5 主河道级） */
  flowClass: Uint8Array;
  /** 峰值流量最大值（m³/s）与所在格 */
  maxFlowM3s: number;
  maxFlowCell: number;
  /** 汇流时间最大值（分钟） */
  maxTravelMin: number;
  /** 集水区总面积（km²） */
  contributingAreaKm2: number;
}

/**
 * 降雨汇流简化模拟（等雨强稳态 + 理性公式 + 坡度流速模型）。
 *
 * 模型（诚实标注：简化模型，非水文实测）：
 *   ① 汇水面积 A = D8 流向场自上游累加的格数 × 分辨率²；
 *   ② 峰值流量 Q = C · i · A / 3.6e6（C 径流系数、i 雨强 mm/h、A 以 m² 计 → m³/s）；
 *   ③ 流速 v = clamp(k·√S, vmin, vmax)，S 为该格单位距离落差；
 *   ④ 汇流时间沿流向累加：下游格到达时刻 = max(自身, 上游到达 + 本格行程)；
 *   ⑤ 分级按峰值流量分位数（相对比较，不作物量结论）。
 *
 * 未建模：下渗、蒸发、管网、蓄满产流、河道演进 —— 均会显著影响真实洪水过程。
 */
export function simulateRainfallRunoff(
  dem: DEMGrid,
  opts: RainfallRunoffOptions = {},
): RainfallRunoffResult {
  const intensity = opts.intensityMmPerHour ?? 30;
  const duration = opts.durationMinutes ?? 60;
  const C = Math.min(1, Math.max(0, opts.runoffCoefficient ?? 0.6));
  const k = opts.velocityCoefficient ?? 2.0;
  const vmin = opts.minVelocity ?? 0.05;
  const vmax = opts.maxVelocity ?? 6;
  const withFields = opts.withFields ?? true;

  const { width, height, resolution } = dem;
  const n = width * height;
  const cellArea = resolution * resolution;
  const field = computeFlowDirectionField(dem);

  // ① 汇水面积（格数 → m²）：按高程降序向下游累加
  const flowAcc = new Float32Array(n).fill(1);
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => dem.data[b] - dem.data[a]);
  for (const idx of order) {
    const d = field.dir[idx];
    if (d < 0) continue;
    const c = idx % width;
    const r = Math.floor(idx / width);
    const nc = c + D8_DC[d];
    const nr = r + D8_DR[d];
    if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue;
    flowAcc[nr * width + nc] += flowAcc[idx];
  }
  const cellAreaM2 = new Float32Array(n);
  for (let i = 0; i < n; i++) cellAreaM2[i] = flowAcc[i] * cellArea;

  // ② 峰值流量（理性公式）
  const peakFlow = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    peakFlow[i] = (C * intensity * cellAreaM2[i]) / 3.6e6;
  }

  // ③④ 汇流时间：按高程降序（上游先算）向下游累加（取最迟到达）
  const travel = new Float32Array(n);
  // B1131：逐格流速场（v = clamp(k·√S)，与汇流时间同律；S=单位距离落差 m/m）
  const cellVelocity = new Float32Array(n);
  for (const idx of order) {
    const c = idx % width;
    const r = Math.floor(idx / width);
    const elev = getElevation(dem, c, r);
    if (!Number.isFinite(elev)) continue;
    const S = Math.max(0, field.drop[idx]);
    const v = Math.min(vmax, Math.max(vmin, k * Math.sqrt(S)));
    cellVelocity[idx] = v;
    const own = resolution / v / 60; // 分钟
    const d = field.dir[idx];
    if (d < 0) continue;
    const nc = c + D8_DC[d];
    const nr = r + D8_DR[d];
    if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue;
    const t = travel[idx] + own;
    const downIdx = nr * width + nc;
    if (t > travel[downIdx]) travel[downIdx] = t;
  }

  // ⑤ 分级（按峰值流量分位数）
  const flowClass = new Uint8Array(n);
  const positives = Array.from(peakFlow).filter((q) => q > 0).sort((a, b) => a - b);
  const qAt = (p: number) =>
    positives.length ? positives[Math.min(positives.length - 1, Math.floor(p * positives.length))] : 0;
  const q20 = qAt(0.2), q40 = qAt(0.4), q60 = qAt(0.6), q80 = qAt(0.8), q95 = qAt(0.95);
  for (let i = 0; i < n; i++) {
    const v = peakFlow[i];
    flowClass[i] = v >= q95 ? 5 : v >= q80 ? 4 : v >= q60 ? 3 : v >= q40 ? 2 : v >= q20 ? 1 : 0;
  }

  let maxFlow = 0;
  let maxCell = 0;
  for (let i = 0; i < n; i++) {
    if (peakFlow[i] > maxFlow) {
      maxFlow = peakFlow[i];
      maxCell = i;
    }
  }
  let maxTravel = 0;
  for (let i = 0; i < n; i++) if (travel[i] > maxTravel) maxTravel = travel[i];
  // 集水区面积 = **出口格**（边界出流或洼心）汇水之和 —— 每格恰归属一个出口 ⇒ 恒等于 N
  // （若对全部格求和会重复计数，属错误口径）
  let outletAcc = 0;
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      const d = field.dir[idx];
      const isSink = d < 0;
      const leavesGrid =
        d >= 0 &&
        (c + D8_DC[d] < 0 || c + D8_DC[d] >= width || r + D8_DR[d] < 0 || r + D8_DR[d] >= height);
      if (isSink || leavesGrid) outletAcc += flowAcc[idx];
    }
  }

  return {
    intensityMmPerHour: intensity,
    durationMinutes: duration,
    runoffCoefficient: C,
    cellRainfallMm: Number(((intensity * duration) / 60).toFixed(3)),
    cellAreaM2: withFields ? cellAreaM2 : new Float32Array(0),
    peakFlowM3s: withFields ? peakFlow : new Float32Array(0),
    timeOfConcentrationMin: withFields ? travel : new Float32Array(0),
    cellVelocityMs: withFields ? cellVelocity : new Float32Array(0),
    flowClass,
    maxFlowM3s: Number(maxFlow.toFixed(4)),
    maxFlowCell: maxCell,
    maxTravelMin: Number(maxTravel.toFixed(2)),
    contributingAreaKm2: Number(((outletAcc * cellArea) / 1e6).toFixed(6)),
  };
}

// ═══════════════════════════════════════
// 地形风场（B1025）
// ═══════════════════════════════════════

export interface WindFieldOptions {
  /** 风向（度，气象约定：风吹来的方向，0=北风） */
  windDirDeg?: number;
  /** 参考风速（m/s，开阔平地基准） */
  windSpeedMs?: number;
  /** 迎风加速上限（倍率）。默认 1.8 */
  maxSpeedup?: number;
  /** 背风风影下限（倍率）。默认 0.4 */
  minShelter?: number;
  /** 是否计算逐格风速场。默认 true */
  withSpeedField?: boolean;
  /**
   * B1213：风障要素（植被/水体/道路/建筑/山体）——用户需求「风的阻挡变向」。
   * 诚实化：strength 为经验遮蔽强度（植被/建筑高度用类型缺省值非实测），模型为
   * 上游遮蔽步进衰减（非 CFD 湍流/绕流）；缺省不启用（向后兼容，纯地形风场）。
   */
  obstacles?: WindObstacle[];
}

/** B1213：风障要素（线状/点状障碍，坐标 [lat, lng]） */
export interface WindObstacle {
  kind: 'vegetation' | 'water' | 'road' | 'building' | 'mountain';
  coords: Array<[number, number]>;
  /** 遮蔽强度 0-1（1=完全遮挡） */
  strength: number;
  /** 名义高度 m（类型缺省值非实测，仅作诚实化标注） */
  nominalHeightM?: number;
}

export interface WindFieldResult {
  /** 风向（度，风吹来的方向）与参考风速 */
  windDirDeg: number;
  windSpeedMs: number;
  /** 每格相对风速倍率（1 = 与参考风等同） */
  speedRatio: Float32Array;
  /** 每格实际风速（m/s） */
  speedMs: Float32Array;
  /** 迎风加速格数 / 背风风影格数 / 中性格数 */
  speedupCells: number;
  shelterCells: number;
  neutralCells: number;
  /** 网格内最大/最小倍率 */
  maxRatio: number;
  minRatio: number;
  /** 风**吹向**单位向量（场景坐标：x 东、y 北） */
  windVector: { x: number; y: number };
  /** B1213：是否启用了风障要素 */
  hasObstacles: boolean;
  /** B1213：风障下游风影强度场（0-1，未启用时空数组） */
  obstacleShadow: Float32Array;
  /** B1213：风影显著（>0.15）格数 */
  obstacleShelterCells: number;
  /** B1213：参与的风障类型清单（诚实化溯源） */
  obstacleKinds: string[];
}

/** 角度差归一化到 [-180, 180] */
function angleDelta(a: number, b: number): number {
  let d = (((a - b) % 360) + 360) % 360;
  if (d > 180) d -= 360;
  return d;
}

/**
 * 地形风场简化模型（诚实标注：地形暴露度经验模型，非 CFD）。
 *
 *   ① 坡向与风向关系：坡面朝向来风方向（迎风坡）加速，背风坡衰减；
 *   ② 相对高差因子：格点相对网格最低点的归一化高差（越高越暴露 → 加速）；
 *   ③ 合成倍率 clamp(1 + 0.35·cosΔ + 0.3·hRel, minShelter, maxSpeedup)；
 *   ④ `traceWindProfile` 沿风向剖线（供 3D 流线/粒子速度驱动）。
 *
 * 未建模：湍流、涡旋、热力环流、粗糙度、边界层廓线。结果仅供相对比较与可视化。
 */
export function computeWindExposure(dem: DEMGrid, opts: WindFieldOptions = {}): WindFieldResult {
  const windDirDeg = (((opts.windDirDeg ?? 0) % 360) + 360) % 360;
  const windSpeed = opts.windSpeedMs ?? 3;
  const maxSpeedup = opts.maxSpeedup ?? 1.8;
  const minShelter = opts.minShelter ?? 0.4;
  const withSpeedField = opts.withSpeedField ?? true;

  const { width, height, resolution } = dem;
  const n = width * height;
  const speedRatio = new Float32Array(n).fill(1);
  const aspect = new Float32Array(n).fill(NaN);
  let zMin = Number.POSITIVE_INFINITY;
  let zMax = Number.NEGATIVE_INFINITY;

  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const e = getElevation(dem, c, r);
      if (Number.isFinite(e)) {
        zMin = Math.min(zMin, e);
        zMax = Math.max(zMax, e);
      }
      const eL = getElevation(dem, c - 1, r);
      const eR = getElevation(dem, c + 1, r);
      const eU = getElevation(dem, c, r - 1);
      const eD = getElevation(dem, c, r + 1);
      if (![eL, eR, eU, eD].every(Number.isFinite)) continue;
      const dzdx = (eR - eL) / (2 * resolution);
      const dzdy = (eU - eD) / (2 * resolution);
      if (dzdx === 0 && dzdy === 0) continue;
      const bearing = (Math.atan2(-dzdx, -dzdy) * 180) / Math.PI;
      aspect[r * width + c] = (bearing + 360) % 360;
    }
  }
  const relief = Number.isFinite(zMin) && zMax > zMin ? zMax - zMin : 0;

  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      const e = getElevation(dem, c, r);
      if (!Number.isFinite(e)) {
        speedRatio[idx] = 1;
        continue;
      }
      const hRel = relief > 0 ? (e - zMin) / relief : 0;
      let aTerm = 0;
      const a = aspect[idx];
      if (Number.isFinite(a)) {
        const d = angleDelta(a, windDirDeg);
        aTerm = Math.cos((d * Math.PI) / 180);
      }
      const ratio = 1 + 0.35 * aTerm + 0.3 * hRel;
      speedRatio[idx] = Math.min(maxSpeedup, Math.max(minShelter, ratio));
    }
  }

  let speedup = 0, shelter = 0, neutral = 0;
  let maxRatio = 0;
  let minRatio = Number.POSITIVE_INFINITY;
  const speedMs = withSpeedField ? new Float32Array(n) : new Float32Array(0);
  for (let i = 0; i < n; i++) {
    const rt = speedRatio[i];
    if (rt > 1.02) speedup++;
    else if (rt < 0.98) shelter++;
    else neutral++;
    maxRatio = Math.max(maxRatio, rt);
    minRatio = Math.min(minRatio, rt);
    if (withSpeedField) speedMs[i] = rt * windSpeed;
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const blowTo = (windDirDeg + 180) % 360;
  const windVector = { x: Math.sin(toRad(blowTo)), y: Math.cos(toRad(blowTo)) };

  // ── B1213：风障要素下游风影（上游遮蔽步进衰减模型，非 CFD）──
  const obstacles = opts.obstacles?.filter((o) => o.coords.length >= 1 && o.strength > 0) ?? [];
  const emptyShadow = new Float32Array(0);
  const obstacleKinds = obstacles.map((o) => o.kind);
  if (obstacles.length > 0) {
    // ① 栅格化障碍线（沿段按半分辨率采样，取各障碍最大强度）
    const shield = new Float32Array(n);
    const half = Math.max(1, Math.round(dem.resolution / 2));
    for (const o of obstacles) {
      for (let i = 0; i < o.coords.length; i++) {
        const [lat, lng] = o.coords[i];
        const [c0, r0] = coordToGridUnclamped(dem, lat, lng);
        if (i === 0) {
          if (c0 >= 0 && c0 < width && r0 >= 0 && r0 < height) shield[r0 * width + c0] = Math.max(shield[r0 * width + c0], o.strength);
          continue;
        }
        const [plat, plng] = o.coords[i - 1];
        const [c1, r1] = coordToGridUnclamped(dem, plat, plng);
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0)) / half));
        for (let s = 0; s <= steps; s++) {
          const cc = Math.round(c0 + ((c1 - c0) * s) / steps);
          const rr = Math.round(r0 + ((r1 - r0) * s) / steps);
          if (cc >= 0 && cc < width && rr >= 0 && rr < height) shield[rr * width + cc] = Math.max(shield[rr * width + cc], o.strength);
        }
      }
    }
    // ② 上游步进衰减：沿来风反方向回溯 K 格，遮蔽随距离线性衰减（绕流/湍流未建模）
    const shadow = new Float32Array(n);
    const upBearing = (blowTo + 180) % 360;
    const ux = Math.sin(toRad(upBearing));
    const uy = Math.cos(toRad(upBearing));
    // 世界坐标 x=东=sin，y=北=cos → 网格 col+=x，row-=y
    const K = 10;
    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) {
        const idx = r * width + c;
        let s = shield[idx];
        for (let j = 1; j <= K; j++) {
          const cc = c + Math.round(ux * j);
          const rr = r - Math.round(uy * j);
          if (cc < 0 || cc >= width || rr < 0 || rr >= height) break;
          const sv = shield[rr * width + cc];
          if (sv > 0) s = Math.max(s, sv * (1 - j / (K + 1)));
        }
        if (s > 0) shadow[idx] = Math.min(1, s);
      }
    }
    // ③ 应用：下游风影倍率衰减（保持既有 clamp 语义，不穿透下限）
    for (let i = 0; i < n; i++) {
      const sh = shadow[i];
      if (sh <= 0) continue;
      speedRatio[i] = Math.max(minShelter, speedRatio[i] * (1 - 0.55 * sh));
      if (withSpeedField) speedMs[i] = speedRatio[i] * windSpeed;
    }
    // 统计重算（风影改变了倍率分布）
    let sp = 0, sh2 = 0, ne = 0;
    let mx = 0, mn = Number.POSITIVE_INFINITY;
    let shelterCellsCount = 0;
    for (let i = 0; i < n; i++) {
      const rt = speedRatio[i];
      if (rt > 1.02) sp++; else if (rt < 0.98) sh2++; else ne++;
      if (shadow[i] > 0.15) shelterCellsCount++;
      mx = Math.max(mx, rt);
      mn = Math.min(mn, rt);
    }
    return {
      windDirDeg,
      windSpeedMs: windSpeed,
      speedRatio,
      speedMs,
      speedupCells: sp,
      shelterCells: sh2,
      neutralCells: ne,
      maxRatio: Number(mx.toFixed(4)),
      minRatio: Number(mn.toFixed(4)),
      windVector,
      hasObstacles: true,
      obstacleShadow: shadow,
      obstacleShelterCells: shelterCellsCount,
      obstacleKinds,
    };
  }

  return {
    windDirDeg,
    windSpeedMs: windSpeed,
    speedRatio,
    speedMs,
    speedupCells: speedup,
    shelterCells: shelter,
    neutralCells: neutral,
    maxRatio: Number(maxRatio.toFixed(4)),
    minRatio: Number((Number.isFinite(minRatio) ? minRatio : 0).toFixed(4)),
    windVector,
    hasObstacles: false,
    obstacleShadow: emptyShadow,
    obstacleShelterCells: 0,
    obstacleKinds,
  };
}

/** 沿风向自起点追踪风廓线（供 3D 流线/粒子速度驱动） */
export function traceWindProfile(
  dem: DEMGrid,
  start: [number, number],
  windDirDeg: number,
  steps = 60,
): { coords: Array<[number, number]>; elevM: number[]; speedMs: number[]; ratio: number[] } {
  const field = computeWindExposure(dem, { windDirDeg, withSpeedField: true });
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const blowTo = (((windDirDeg + 180) % 360) + 360) % 360;
  const dx = Math.sin(toRad(blowTo));
  const dy = Math.cos(toRad(blowTo));
  let col = start[0];
  let row = start[1];
  const coords: Array<[number, number]> = [];
  const elevM: number[] = [];
  const speedMs: number[] = [];
  const ratio: number[] = [];
  for (let i = 0; i < steps; i++) {
    const c = Math.round(col);
    const r = Math.round(row);
    if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) break;
    const idx = r * dem.width + c;
    coords.push(gridToLngLatSimple(dem, c, r));
    elevM.push(Number(getElevation(dem, c, r).toFixed(2)));
    speedMs.push(Number((field.speedMs[idx] ?? 0).toFixed(3)));
    ratio.push(Number(field.speedRatio[idx].toFixed(3)));
    col += dx;
    row -= dy;
  }
  return { coords, elevM, speedMs, ratio };
}

/** B1159 绕流/隔挡风廊线结果 */
export interface DeflectedWindProfileResult {
  coords: Array<[number, number]>;
  elevM: number[];
  speedMs: number[];
  ratio: number[];
  /** 发生绕流偏折的次数（风的「转向」可视化量化） */
  deflections: number;
  /** true=流线在深风影处被山体隔挡截断（《葬书》「气乘风则散，界水则止」的风止点）；false=走出网格自然结束 */
  windStopped: boolean;
  /** 风止点经纬度（windStopped 时存在） */
  windStopCoord?: [number, number];
}

/**
 * B1159：带绕流偏折的风廊线追踪（3D 风场「转向/隔挡」专用）。
 *
 * 物理口径（developer_note 简化绕流，非 CFD）：
 *  - 基础步进仍沿固定风向（与 traceWindProfile 同律）；
 *  - 转向：前方格比当前格高出 `deflectSlopeM`（迎面陡坎）时，按 [±45°, ±90°] 顺序
 *    试探候选航向，取首个「下一格高程 < 当前格高程 + 1m」的航向绕行（确定性：顺序即优先级，
 *    先左后右，小角优先）；无候选可绕则保持原航向（随后 ratio 骤降 → 风止）；
 *  - 隔挡（风止）：路径高程较途中最高点跌落 ≥ `ridgeDropM`（越过脊线进入背风坡）
 *    且当地倍率 ≤ `shadowRatio`（风影浅区）⇒ 判定气乘风而止，截断并返回 windStopCoord。
 *    （经验暴露度模型的背风影仅 1-2 格深，连续深影判据不可行；翻脊+浅倍率更稳健。）
 */
export function traceWindProfileDeflected(
  dem: DEMGrid,
  start: [number, number],
  windDirDeg: number,
  steps = 80,
  opts: {
    ridgeDropM?: number; shadowRatio?: number; deflectSlopeM?: number;
    /**
     * B3849c：**复用的风暴露场**。不传时本函数会 `computeWindExposure(dem, …)` ——
     * 那是**整幅网格**的扫描（暴露度/风影/绕流），而调用方（`buildWindField`）对每条流线各调一次
     * ⇒ 13 条流线 = 13 遍全网格扫描，实测 `windField` 段内 `streamlines` 占 **126ms**。
     * 与 B3848 的 `traceFlowPath({field})` 完全同一类问题：入口早就该被复用，只是调用点没用上。
     */
    field?: ReturnType<typeof computeWindExposure>;
  } = {},
): DeflectedWindProfileResult {
  const ridgeDropM = opts.ridgeDropM ?? 8; // 跌落 8m 视为越过脊线（60m 级陡坎背风坡即触发）
  const shadowRatio = opts.shadowRatio ?? 0.85; // 与冷色带 ≤0.75 相邻的浅风影带
  const deflectSlopeM = opts.deflectSlopeM ?? 3;
  const field = opts.field ?? computeWindExposure(dem, { windDirDeg, withSpeedField: true });
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const blowTo = (((windDirDeg + 180) % 360) + 360) % 360;
  let heading = blowTo; // 当前航向（可被绕流偏折改变）
  let col = start[0];
  let row = start[1];
  const coords: Array<[number, number]> = [];
  const elevM: number[] = [];
  const speedMs: number[] = [];
  const ratio: number[] = [];
  let deflections = 0;
  let maxElevSoFar = -Number.POSITIVE_INFINITY;
  let windStopped = false;
  let windStopCoord: [number, number] | undefined;
  for (let i = 0; i < steps; i++) {
    const c = Math.round(col);
    const r = Math.round(row);
    if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) break;
    const idx = r * dem.width + c;
    coords.push(gridToLngLatSimple(dem, c, r));
    const curElev = getElevation(dem, c, r);
    elevM.push(Number(curElev.toFixed(2)));
    speedMs.push(Number((field.speedMs[idx] ?? 0).toFixed(3)));
    ratio.push(Number(field.speedRatio[idx].toFixed(3)));
    // 翻脊跌落 + 浅风影 → 隔挡截断（风止）
    maxElevSoFar = Math.max(maxElevSoFar, curElev);
    if (maxElevSoFar - curElev >= ridgeDropM && (field.speedRatio[idx] ?? 1) <= shadowRatio) {
      windStopped = true;
      windStopCoord = coords[coords.length - 1];
      break;
    }
    // 迎面陡坎 → 绕流偏折试探
    const aheadC = Math.round(col + Math.sin(toRad(heading)));
    const aheadR = Math.round(row - Math.cos(toRad(heading)));
    let aheadElev = Number.NaN;
    if (aheadC >= 0 && aheadC < dem.width && aheadR >= 0 && aheadR < dem.height) {
      aheadElev = getElevation(dem, aheadC, aheadR);
    }
    if (Number.isFinite(aheadElev) && aheadElev - curElev > deflectSlopeM) {
      let done = false;
      for (const dTheta of [45, -45, 90, -90]) {
        const cand = heading + dTheta;
        const cc = Math.round(col + Math.sin(toRad(cand)));
        const rr = Math.round(row - Math.cos(toRad(cand)));
        if (cc < 0 || cc >= dem.width || rr < 0 || rr >= dem.height) continue;
        const ce = getElevation(dem, cc, rr);
        if (ce < curElev + 1) {
          heading = cand;
          deflections++;
          done = true;
          break;
        }
      }
      if (!done) {
        heading = blowTo; // 无路可绕：回到原航向，交给风止判据
      }
    }
    col += Math.sin(toRad(heading));
    row -= Math.cos(toRad(heading));
  }
  return { coords, elevM, speedMs, ratio, deflections, windStopped, windStopCoord };
}

// ═══════════════════════════════════════
// 汇流出口 / 水口（B1031）
// ═══════════════════════════════════════

export interface RunoffOutlet {
  /** 出口格下标 */
  cell: number;
  /** 列/行 */
  col: number;
  row: number;
  /** 经纬度 */
  coord: [number, number];
  /** 该出口的累计汇水面积（m²） */
  areaM2: number;
  /** 单位换算后的汇水面积（km²） */
  areaKm2: number;
  /** 出口格高程（米） */
  elevM: number;
  /** 出口类型：'sink' 内流洼地（水不出境）/ 'edge' 边界出流 */
  kind: 'sink' | 'edge';
}

/**
 * 提取 DEM 汇流**出口**（水口候选）。
 *
 * 口径：出口 = ①边界出流格（水离开网格）；②内流洼地（`dir<0` 且非边界，水停于该处）。
 * 汇水面积由 D8 流向累加得到（与 `simulateRainfallRunoff` 同源）。按面积降序返回。
 *
 * 说明（诚实标注）：此为**地形汇流**口径的水口候选，可能与实测河道/水口不同；
 * 判读时宜与 OSM 水系、罗城/水口砂等形法结论**互相参证**。
 */
export function findRunoffOutlets(dem: DEMGrid, opts: { maxOutlets?: number } = {}): RunoffOutlet[] {
  const { width, height, resolution } = dem;
  const n = width * height;
  const cellArea = resolution * resolution;
  const field = computeFlowDirectionField(dem);

  // D8 汇水面积（格数）
  const acc = new Float32Array(n).fill(1);
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => dem.data[b] - dem.data[a]);
  for (const idx of order) {
    const d = field.dir[idx];
    if (d < 0) continue;
    const c = idx % width;
    const r = Math.floor(idx / width);
    const nc = c + D8_DC[d];
    const nr = r + D8_DR[d];
    if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue;
    acc[nr * width + nc] += acc[idx];
  }

  const out: RunoffOutlet[] = [];
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      const d = field.dir[idx];
      const isBorder = c === 0 || r === 0 || c === width - 1 || r === height - 1;
      const leavesGrid = d >= 0 && (
        c + D8_DC[d] < 0 || c + D8_DC[d] >= width || r + D8_DR[d] < 0 || r + D8_DR[d] >= height
      );
      // 边界格若因邻域越界而无出流（dir<0）也应视作**边界出口**（水实际离境）；
      // 只有**内部**无出流格才是「内流洼地」。
      const isSink = d < 0 && !isBorder;
      const edgeNoOutflow = d < 0 && isBorder;
      if (!leavesGrid && !isSink && !edgeNoOutflow) continue;
      if (isSink && acc[idx] <= 1) continue; // 孤立低点（无上游汇聚）不视作水口
      out.push({
        cell: idx,
        col: c,
        row: r,
        coord: gridToLngLatSimple(dem, c, r),
        areaM2: acc[idx] * cellArea,
        areaKm2: Number(((acc[idx] * cellArea) / 1e6).toFixed(6)),
        elevM: Number(getElevation(dem, c, r).toFixed(2)),
        kind: isSink ? 'sink' : 'edge', // edgeNoOutflow 亦归 edge（水离境）
      });
    }
  }
  out.sort((a, b) => b.areaM2 - a.areaM2);
  return opts.maxOutlets ? out.slice(0, opts.maxOutlets) : out;
}

export interface WaterGateEstimate {
  /** 出口格 */
  outlet: RunoffOutlet;
  /** 自参照点（如穴位）到出口的方位角（度，0=北）与 8 方位词 */
  bearingDeg: number;
  /** 出口到参照点的距离（米，等距圆柱近似） */
  distanceM: number;
  /** 该出口汇水面积（km²） */
  areaKm2: number;
}

/**
 * 由 DEM 汇流出口估算**水口**（最近且汇水面较大的出口）。
 *
 * @param refCell 参照格（通常为穴场）；缺省取网格中心
 */
export function estimateWaterGateFromRunoff(
  dem: DEMGrid,
  outlets: RunoffOutlet[],
  refCell?: number,
): WaterGateEstimate | null {
  if (!outlets.length) return null;
  const ref = refCell ?? Math.floor(dem.height / 2) * dem.width + Math.floor(dem.width / 2);
  const rc = ref % dem.width;
  const rr = Math.floor(ref / dem.width);
  const [refLng, refLat] = gridToLngLatSimple(dem, rc, rr);
  const cosLat = Math.cos((refLat * Math.PI) / 180);
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * cosLat;

  // 综合评分：汇水面积越大越重要，距离越近越相关（水口以「近穴收水」为要）
  let best: { o: RunoffOutlet; score: number } | null = null;
  for (const o of outlets) {
    const dx = (o.coord[0] - refLng) * mPerDegLng;
    const dy = (o.coord[1] - refLat) * mPerDegLat;
    const dist = Math.hypot(dx, dy);
    const score = o.areaM2 / (1 + dist / 1000); // 面积(m²) / (1 + km 距离)
    if (!best || score > best.score) best = { o, score };
  }
  if (!best) return null;
  const o = best.o;
  const dx = (o.coord[0] - refLng) * mPerDegLng;
  const dy = (o.coord[1] - refLat) * mPerDegLat;
  const bearing = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
  return {
    outlet: o,
    bearingDeg: Number(bearing.toFixed(1)),
    distanceM: Number(Math.hypot(dx, dy).toFixed(0)),
    areaKm2: o.areaKm2,
  };
}

// ═══════════════════════════════════════
// 风场情景与降雨情景（B1130）
// ═══════════════════════════════════════

/** 降雨情景档位（B1130：等雨强稳态模型参数化——供 3D 水文图层情景切换）。
 *  模型仍是 `simulateRainfallRunoff` 同一简化口径（理性公式，无下渗/蒸发/演进），
 *  情景仅改变强度参数（developer_note 建模口径，非气象预报）。 */
export const RAIN_SCENARIOS = [
  { id: 'drizzle', label: '小雨', intensityMmPerHour: 10, durationMinutes: 60 },
  { id: 'steady', label: '中雨', intensityMmPerHour: 30, durationMinutes: 60 },
  { id: 'storm', label: '暴雨', intensityMmPerHour: 80, durationMinutes: 60 },
  { id: 'rainstorm', label: '大暴雨', intensityMmPerHour: 150, durationMinutes: 120 },
] as const;

export type RainScenarioId = (typeof RAIN_SCENARIOS)[number]['id'];

/** 风场情景（B1130）：
 *  - facing：迎面来风（B1027 现状口径，取朝向对向）；
 *  - winterMonsoon / summerMonsoon：中国东部季风主导风向（冬西北 ~315°/夏东南 ~135°，
 *    developer_note 地理常识口径——穴场藏风须分季判读，《葬书》「气乘风则散」）；
 *  - valleyDay / mountainNight：山谷风昼夜热力环流（developer_note 气象学常识建模——
 *    白天谷风沿坡而上（风从低处来，来向 = 下坡方位），夜间山风沿坡而下（来向 = 上坡方位）；
 *    非流体力学求解，强度取热力环流的弱风量级）。 */
export const WIND_SCENARIOS = [
  { id: 'facing', label: '迎面风' },
  { id: 'winterMonsoon', label: '冬季风(西北)' },
  { id: 'summerMonsoon', label: '夏季风(东南)' },
  { id: 'valleyDay', label: '谷风(昼)' },
  { id: 'mountainNight', label: '山风(夜)' },
] as const;

export type WindScenarioId = (typeof WIND_SCENARIOS)[number]['id'];

export interface WindScenarioResult {
  scenario: WindScenarioId;
  label: string;
  /** 风吹来的方位角（度，气象约定 0=北） */
  windDirDeg: number;
  /** 参考风速（m/s） */
  windSpeedMs: number;
  /** 口径说明（诚实标注：情景来源） */
  basis: string;
}

/** 参照格下坡方位角（中央差分，与 computeWindExposure 同律）。
 *  返回下坡方向的罗盘方位（0=北，顺时针）；梯度为零/不可用时返回 null。 */
export function downslopeBearingAt(dem: DEMGrid, col: number, row: number): number | null {
  const { resolution } = dem;
  const eL = getElevation(dem, col - 1, row);
  const eR = getElevation(dem, col + 1, row);
  const eU = getElevation(dem, col, row - 1);
  const eD = getElevation(dem, col, row + 1);
  if (![eL, eR, eU, eD].every(Number.isFinite)) return null;
  const dzdx = (eR - eL) / (2 * resolution);
  const dzdy = (eU - eD) / (2 * resolution);
  if (dzdx === 0 && dzdy === 0) return null;
  return ((Math.atan2(-dzdx, -dzdy) * 180) / Math.PI + 360) % 360;
}

/** 风场情景解析（B1130）：把情景 id 解析为 computeWindExposure 可用的风向/风速。
 *  山谷风以参照格（默认 DEM 中心）的下坡方位为基准翻转；advisory/相对比较用途。 */
export function resolveWindScenario(
  dem: DEMGrid,
  facing: number | undefined,
  scenario: WindScenarioId,
  refGrid?: { col: number; row: number },
): WindScenarioResult {
  const norm = (d: number) => ((d % 360) + 360) % 360;
  const facingDir = typeof facing === 'number' ? norm(facing) : 0;
  switch (scenario) {
    case 'facing':
      return {
        scenario, label: '迎面风',
        windDirDeg: norm(facingDir + 180), windSpeedMs: 3,
        basis: 'B1027 现状口径：朝向对向（迎面来风，藏风判读基准）',
      };
    case 'winterMonsoon':
      return {
        scenario, label: '冬季风(西北)',
        windDirDeg: 315, windSpeedMs: 4.5,
        basis: 'developer_note 地理口径：中国东部冬季蒙古高压西北风（分季藏风判读）',
      };
    case 'summerMonsoon':
      return {
        scenario, label: '夏季风(东南)',
        windDirDeg: 135, windSpeedMs: 3.5,
        basis: 'developer_note 地理口径：中国东部夏季东南季风（分季藏风判读）',
      };
    case 'valleyDay':
    case 'mountainNight': {
      const col = refGrid?.col ?? Math.floor(dem.width / 2);
      const row = refGrid?.row ?? Math.floor(dem.height / 2);
      const downslope = downslopeBearingAt(dem, col, row);
      const dir = downslope === null ? 0 : scenario === 'valleyDay' ? downslope : norm(downslope + 180);
      return scenario === 'valleyDay'
        ? {
            scenario, label: '谷风(昼)',
            windDirDeg: norm(dir), windSpeedMs: 2.0,
            basis: 'developer_note 气象口径：白天谷风沿坡而上（风从低处来，来向=参照格下坡方位）；热力环流弱风，非 CFD',
          }
        : {
            scenario, label: '山风(夜)',
            windDirDeg: norm(dir), windSpeedMs: 1.5,
            basis: 'developer_note 气象口径：夜间山风沿坡而下（风从高处来，来向=参照格上坡方位）；热力环流弱风，非 CFD',
          };
    }
  }
}

// ═══════════════════════════════════════
// 洼地积满时间估算（B1132：洼地×降雨情景物理联动）
// ═══════════════════════════════════════

export interface BasinFillEstimate {
  basinId: number;
  /** 盆地容量（m³，Σ淤积深度×格面积——到溢流水位的几何体积） */
  capacityM3: number;
  /** 洼心汇入流量（m³/s，取洼心格理性公式峰值流量 = C·i·A洼心汇水/3.6e6） */
  inflowM3s: number;
  /** 积满时间（分钟）；inflow ≤ 0 时为 Infinity（无雨不积） */
  fillTimeMin: number;
}

/**
 * 盆地积满时间估算（诚实标注：**稳态近似**）。
 *
 * 模型：t = V / Q——
 *   · 容量 V = Σ(fillDepth × 格面积)（detectDepressions 的淤积口径，到溢流水位）；
 *   · 汇入 Q 取洼心格峰值流量（理性公式，洼心为盆地汇水终点，其汇水面积已含全盆+上游）；
 *   · 雨强情景（B1130 RAIN_SCENARIOS）改变 i ⇒ Q 线性缩放 ⇒ t 反比变化。
 *
 * 未建模：下渗/蒸发/洼地出流/非稳态过程线——结果为相对比较与可视化提示，非洪水预报。
 */
export function estimateBasinFillTimes(
  dep: DepressionResult,
  runoff: RainfallRunoffResult,
  dem: DEMGrid,
): BasinFillEstimate[] {
  const cellArea = dem.resolution * dem.resolution;
  const out: BasinFillEstimate[] = [];
  for (const b of dep.basins) {
    let v = 0;
    for (const idx of b.cells) {
      const d = dep.fillDepth[idx];
      if (Number.isFinite(d) && d > 0) v += d * cellArea;
    }
    const sinkIdx = b.sink.row * dem.width + b.sink.col;
    const q = runoff.peakFlowM3s[sinkIdx] ?? 0;
    out.push({
      basinId: b.id,
      capacityM3: Number(v.toFixed(1)),
      inflowM3s: Number(q.toFixed(4)),
      fillTimeMin: q > 0 ? Number(((v / q) / 60).toFixed(1)) : Number.POSITIVE_INFINITY,
    });
  }
  return out;
}
