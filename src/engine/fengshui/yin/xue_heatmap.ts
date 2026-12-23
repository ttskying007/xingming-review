/**
 * 阴宅形势引擎 — 穴位吉凶热区（E1.4）
 *
 * 网格化采样（默认 24×24，范围=DEM 分析区域），逐点计算
 * evaluateXuePoint 的轻量版评分：跳过重型子分析（罗盘三盘/
 * 五行验证/评分明细），只算龙/砂/水/明堂四个快速因子。
 *
 * 设计约束：
 * - 单点评分 O(探针数+要素抽样点数)，24×24 全网格 < 50ms 量级，
 *   在 yin_analysis_worker 的 analyzeYinHouse 主流程内执行（沿用
 *   其 progress 协议与主线程降级），结果缓存于分析结果对象
 * - 输出 { grid: Float32Array, bounds, min, max } 供渲染层生成
 *   半透明色带热区（Leaflet ImageOverlay / MapLibre raster）
 */

import type { DragonVein, WaterFeature } from '../types.ts';
import type { DEMGrid } from './terrain.ts';
import {
  getElevation,
  coordToGrid,
  coordToGridUnclamped,
  computeSlope,
} from './terrain.ts';

// ═══════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════

/** 穴位吉凶热区结果 */
export interface XueHeatmapResult {
  /** 评分网格（rows*cols 行主序，0~100，NaN=无效点：越界/水体/陡崖） */
  grid: Float32Array;
  /** 网格列数 */
  cols: number;
  /** 网格行数 */
  rows: number;
  /** 地理范围 [minLng, minLat, maxLng, maxLat]（与 DEMGrid.bbox 同构） */
  bounds: [number, number, number, number];
  /** 有效点最低分 */
  min: number;
  /** 有效点最高分 */
  max: number;
  /** 有效采样点数 */
  validCount: number;
}

/** 热区计算选项 */
export interface XueHeatmapOptions {
  /** 网格边采样数（默认 24，即 24×24） */
  resolution?: number;
  /** 穴位朝向（度，0=北顺时针；缺省按局部坡向自动推定） */
  facing?: number;
  /** 预计算坡度网格（缺省内部计算） */
  slope?: Float32Array;
  /** 预计算汇水网格（用于跳过水体高汇水点） */
  flowAcc?: Float32Array;
  /** 进度回调（0~100） */
  onProgress?: (percent: number) => void;
}

// ═══════════════════════════════════════════
// 几何辅助
// ═══════════════════════════════════════════

/** 从 (lat,lng) 沿方位角（度，0=北顺时针）偏移 dist 米后的坐标 */
function offsetCoord(lat: number, lng: number, bearingDeg: number, dist: number): [number, number] {
  const rad = bearingDeg * Math.PI / 180;
  const dlat = dist * Math.cos(rad) / 110540;
  const dlng = dist * Math.sin(rad) / (111320 * Math.cos(lat * Math.PI / 180));
  return [lat + dlat, lng + dlng];
}

/** 取某坐标处高程（越界返回 NaN）。W8：用 unclamped 索引使越界守卫真正生效 */
function elevAt(dem: DEMGrid, lat: number, lng: number): number {
  const [c, r] = coordToGridUnclamped(dem, lat, lng);
  if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) return NaN;
  return getElevation(dem, c, r);
}

/**
 * 将线状要素路径抽样为扁平坐标数组（每条限 maxPts 点），
 * 供逐网格点快速求最近距离
 */
function samplePaths(
  paths: [number, number][][],
  maxPts: number,
): Float64Array {
  const pts: number[] = [];
  for (const path of paths) {
    if (!path || path.length === 0) continue;
    const step = Math.max(1, Math.ceil(path.length / maxPts));
    for (let i = 0; i < path.length; i += step) {
      pts.push(path[i][0], path[i][1]);
    }
  }
  return new Float64Array(pts);
}

/** 点到抽样点集的最近距离（米，空集返回 Infinity） */
function nearestDist(lat: number, lng: number, pts: Float64Array): number {
  let best = Infinity;
  const cosLat = Math.cos(lat * Math.PI / 180);
  for (let i = 0; i < pts.length; i += 2) {
    const dlat = (pts[i] - lat) * 110540;
    const dlng = (pts[i + 1] - lng) * 111320 * cosLat;
    const d = dlat * dlat + dlng * dlng;
    if (d < best) best = d;
  }
  return best === Infinity ? Infinity : Math.sqrt(best);
}

// ═══════════════════════════════════════════
// 轻量四因子评分
// ═══════════════════════════════════════════

/**
 * 龙因子（0~1）：靠近龙脉脊线且脉强则高分
 * 理想：距主脉 30~250m（贴脉不骑脊、又不脱脉）
 */
function fastDragonFactor(
  lat: number, lng: number,
  veinPts: Float64Array,
  avgStrength: number,
): number {
  if (veinPts.length === 0) return 0.4; // 无龙脉数据：中性偏低
  const d = nearestDist(lat, lng, veinPts);
  let proximity: number;
  if (d < 30) proximity = 0.7;              // 骑脊过近
  else if (d <= 250) proximity = 1.0;       // 理想脉侧带
  else if (d <= 600) proximity = 1.0 - (d - 250) / 350 * 0.6;
  else proximity = Math.max(0.1, 0.4 - (d - 600) / 2000);
  return proximity * (0.5 + 0.5 * Math.min(1, avgStrength / 100));
}

/**
 * 砂因子（0~1）：后有靠（坐山方高）、前有照（朝向方低）、左右有护
 * 四方位 150m 探针高差快速判定
 */
function fastSandFactor(
  dem: DEMGrid,
  lat: number, lng: number, elev: number,
  facingDeg: number,
): number {
  const PROBE = 150;
  const back = elevAt(dem, ...offsetCoord(lat, lng, (facingDeg + 180) % 360, PROBE));
  const front = elevAt(dem, ...offsetCoord(lat, lng, facingDeg, PROBE));
  const left = elevAt(dem, ...offsetCoord(lat, lng, (facingDeg + 270) % 360, PROBE * 0.8));
  const right = elevAt(dem, ...offsetCoord(lat, lng, (facingDeg + 90) % 360, PROBE * 0.8));

  let score = 0;
  // 玄武垂头：后方高 5~80m 为佳
  if (!isNaN(back)) {
    const dh = back - elev;
    if (dh >= 5 && dh <= 80) score += 0.35;
    else if (dh > 0) score += 0.2;
    else score += 0.05;
  }
  // 朱雀翔舞：前方低 2m 以上为佳
  if (!isNaN(front)) {
    const dh = elev - front;
    if (dh >= 2 && dh <= 60) score += 0.3;
    else if (dh > 0) score += 0.15;
    else score += 0.05;
  }
  // 龙虎护卫：左右略高（0~40m）各得分
  for (const side of [left, right]) {
    if (isNaN(side)) continue;
    const dh = side - elev;
    if (dh >= 1 && dh <= 40) score += 0.175;
    else if (dh > -5) score += 0.08;
  }
  return Math.min(1, score);
}

/**
 * 水因子（0~1）：理想带 60~400m 有水（界水则止），
 * <20m 割脚水扣分，过远无水中性偏低
 */
function fastWaterFactor(lat: number, lng: number, waterPts: Float64Array): number {
  if (waterPts.length === 0) return 0.4;
  const d = nearestDist(lat, lng, waterPts);
  if (d < 20) return 0.15;                         // 割脚
  if (d < 60) return 0.6;
  if (d <= 400) return 1.0;                        // 理想聚水带
  if (d <= 1000) return 1.0 - (d - 400) / 600 * 0.5;
  return 0.35;
}

/**
 * 明堂因子（0~1）：前方 100~300m 开阔平坦且略低
 */
function fastMingtangFactor(
  dem: DEMGrid,
  slope: Float32Array,
  lat: number, lng: number, elev: number,
  facingDeg: number,
): number {
  let openness = 0;
  let count = 0;
  // 前方扇区 ±25°，100/200/300m 三档探针
  for (const bear of [facingDeg - 25, facingDeg, facingDeg + 25]) {
    for (const dist of [100, 200, 300]) {
      const [plat, plng] = offsetCoord(lat, lng, (bear + 360) % 360, dist);
      const [pc, pr] = coordToGrid(dem, plat, plng);
      if (pc < 0 || pc >= dem.width || pr < 0 || pr >= dem.height) continue;
      const pElev = getElevation(dem, pc, pr);
      if (isNaN(pElev)) continue;
      count++;
      const dh = elev - pElev;
      const pSlope = slope[pr * dem.width + pc];
      // 前低（0~50m）且平坦（<8°）= 明堂开阔
      const dhScore = dh >= 0 && dh <= 50 ? 1 : dh > -10 ? 0.4 : 0;
      const flatScore = pSlope < 8 ? 1 : pSlope < 15 ? 0.5 : 0.1;
      openness += dhScore * 0.5 + flatScore * 0.5;
    }
  }
  return count > 0 ? Math.min(1, openness / count) : 0.3;
}

/** 局部坡向推定朝向（下坡方向为前，8 邻域最陡下降） */
function inferFacing(dem: DEMGrid, c: number, r: number): number {
  const elev = getElevation(dem, c, r);
  let bestDrop = 0;
  let bestBearing = 180; // 默认朝南
  const bearings = [0, 45, 90, 135, 180, 225, 270, 315];
  const offsets = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  for (let i = 0; i < 8; i++) {
    const nc = c + offsets[i][0];
    const nr = r + offsets[i][1];
    if (nc < 0 || nc >= dem.width || nr < 0 || nr >= dem.height) continue;
    const drop = elev - getElevation(dem, nc, nr);
    if (drop > bestDrop) {
      bestDrop = drop;
      bestBearing = bearings[i];
    }
  }
  return bestBearing;
}

// ═══════════════════════════════════════════
// 热区主计算
// ═══════════════════════════════════════════

/**
 * 计算穴位吉凶热区网格
 *
 * 轻量评分 = 龙(30%) + 砂(25%) + 水(25%) + 明堂(20%)，映射 0~100。
 * 与 evaluateXuePoint 完整五维评分同趋势但不同标度，仅供
 * 热区色带相对比较，不替代逐点精评。
 */
export function computeXueHeatmap(
  dem: DEMGrid,
  dragonVeins: DragonVein[],
  waterFeatures: WaterFeature[],
  options: XueHeatmapOptions = {},
): XueHeatmapResult {
  const res = Math.max(8, Math.min(64, options.resolution ?? 24));
  const slope = options.slope || computeSlope(dem);
  const flowAcc = options.flowAcc;
  const onProgress = options.onProgress;

  // 水体判定阈值（与点穴过滤同源：高汇水=水体）
  const waterThreshold = Math.max(50, Math.round(dem.width * dem.height * 0.015));

  // 要素路径抽样（每条 ≤60 点，控制单点评分成本）
  const veinPts = samplePaths(
    dragonVeins.filter(v => v.level !== 'sand').map(v => v.path),
    60,
  );
  const avgStrength = dragonVeins.length > 0
    ? dragonVeins.reduce((s, v) => s + (v.strength || 0), 0) / dragonVeins.length
    : 0;
  const waterPts = samplePaths(
    waterFeatures.filter(w => w.path && w.path.length >= 2).map(w => w.path!),
    60,
  );

  const grid = new Float32Array(res * res).fill(NaN);
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  let min = Infinity;
  let max = -Infinity;
  let validCount = 0;

  for (let row = 0; row < res; row++) {
    // 行主序：row 0 = 北侧（maxLat），与图像坐标一致，便于 canvas 直绘
    const lat = maxLat - (row + 0.5) / res * (maxLat - minLat);
    for (let col = 0; col < res; col++) {
      const lng = minLng + (col + 0.5) / res * (maxLng - minLng);
      const [c, r] = coordToGrid(dem, lat, lng);
      if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) continue;

      const idx = r * dem.width + c;
      const elev = getElevation(dem, c, r);
      if (isNaN(elev)) continue;
      // 水体点跳过（高汇水）
      if (flowAcc && flowAcc[idx] >= waterThreshold) continue;
      // 陡崖点跳过（坡度 > 40°）
      if (slope[idx] > 40) continue;

      const facing = options.facing ?? inferFacing(dem, c, r);
      const dragonF = fastDragonFactor(lat, lng, veinPts, avgStrength);
      const sandF = fastSandFactor(dem, lat, lng, elev, facing);
      const waterF = fastWaterFactor(lat, lng, waterPts);
      const mingtangF = fastMingtangFactor(dem, slope, lat, lng, elev, facing);

      const score = Math.round(
        (dragonF * 0.30 + sandF * 0.25 + waterF * 0.25 + mingtangF * 0.20) * 100,
      );
      grid[row * res + col] = score;
      if (score < min) min = score;
      if (score > max) max = score;
      validCount++;
    }
    if (onProgress) onProgress(Math.round((row + 1) / res * 100));
  }

  return {
    grid,
    cols: res,
    rows: res,
    bounds: [minLng, minLat, maxLng, maxLat],
    min: validCount > 0 ? min : 0,
    max: validCount > 0 ? max : 0,
    validCount,
  };
}

/**
 * 从热区网格中提取最佳点（供标注/联动使用）
 */
export function findHeatmapPeak(
  heatmap: XueHeatmapResult,
): { coord: [number, number]; score: number } | null {
  if (heatmap.validCount === 0) return null;
  let bestIdx = -1;
  let bestScore = -Infinity;
  for (let i = 0; i < heatmap.grid.length; i++) {
    const v = heatmap.grid[i];
    if (!isNaN(v) && v > bestScore) {
      bestScore = v;
      bestIdx = i;
    }
  }
  if (bestIdx < 0) return null;
  const row = Math.floor(bestIdx / heatmap.cols);
  const col = bestIdx % heatmap.cols;
  const [minLng, minLat, maxLng, maxLat] = heatmap.bounds;
  const lat = maxLat - (row + 0.5) / heatmap.rows * (maxLat - minLat);
  const lng = minLng + (col + 0.5) / heatmap.cols * (maxLng - minLng);
  return { coord: [lat, lng], score: bestScore };
}
