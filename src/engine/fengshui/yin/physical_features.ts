/**
 * 物理环境要素识别引擎 v1.0（D15）
 *
 * 基于 DEM（Horn 坡度 + D8 汇水）派生物理环境要素：
 *   崖（坡度>60°）/ 峰 / 鞍部 / 山脊线 / 山谷线 / 冲沟 / 台地 / 高低点
 * 道路 / 水系 / 桥梁 来自外部矢量数据（OSM），有几何时直接映射。
 *
 * 识别结果统一输出为 R6 MapAnnotation 结构（annotation_schema.ts），
 * 由 Leaflet / MapLibre 渲染适配器统一消费。
 */

import type { DEMGrid } from './terrain';
import { computeSlope, computeFlowAccumulation, getElevation, gridToCoord } from './terrain';
import type { MapAnnotation, LatLng, PhysicalFeatureType } from '../annotation_schema';
import { PHYSICAL_FEATURE_META } from '../annotation_schema';

// ═══════════════════════════════════════════
// 类型
// ═══════════════════════════════════════════

/** 外部矢量要素（OSM 等来源，可选） */
export interface VectorFeatureInput {
  type: 'road' | 'river' | 'bridge';
  name?: string;
  /** 折线几何（道路/河流） */
  path?: LatLng[];
  /** 点几何（桥梁） */
  position?: LatLng;
}

export interface PhysicalFeatureOptions {
  /** 崖坡度阈值（度），默认 60 */
  cliffSlopeDeg?: number;
  /** 峰最小突出度（米），默认 10 */
  peakProminence?: number;
  /** 各类要素最大输出数量（防拥挤） */
  maxPerType?: Partial<Record<PhysicalFeatureType, number>>;
  /** 外部矢量要素（道路/水系/桥） */
  vectorFeatures?: VectorFeatureInput[];
}

const DEFAULT_MAX: Record<PhysicalFeatureType, number> = {
  cliff: 6, peak: 8, saddle: 4, ridge: 5, valley: 5, gully: 4,
  terrace: 3, road: 10, river: 10, bridge: 6, highpoint: 3, lowpoint: 3,
};

// D8 方向偏移（E, SE, S, SW, W, NW, N, NE）
const D8_DC = [1, 1, 0, -1, -1, -1, 0, 1];
const D8_DR = [0, 1, 1, 1, 0, -1, -1, -1];

// ═══════════════════════════════════════════
// 内部工具
// ═══════════════════════════════════════════

/** 计算 D8 最陡下降流向（-1=洼地/平地） */
function computeD8Direction(dem: DEMGrid): Int8Array {
  const { width, height, resolution } = dem;
  const dir = new Int8Array(width * height).fill(-1);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const elev = getElevation(dem, c, r);
      let maxDrop = 0;
      let best = -1;
      for (let d = 0; d < 8; d++) {
        const ne = getElevation(dem, c + D8_DC[d], r + D8_DR[d]);
        if (isNaN(ne)) continue;
        const dist = (d % 2 === 0) ? resolution : resolution * Math.SQRT2;
        const drop = (elev - ne) / dist;
        if (drop > maxDrop) { maxDrop = drop; best = d; }
      }
      dir[r * width + c] = best;
    }
  }
  return dir;
}

/** 反转 DEM（用于山脊提取：反转后的"汇水通道"即山脊线） */
function invertDem(dem: DEMGrid): DEMGrid {
  let max = -Infinity;
  for (let i = 0; i < dem.data.length; i++) if (dem.data[i] > max) max = dem.data[i];
  const inverted = new Float32Array(dem.data.length);
  for (let i = 0; i < dem.data.length; i++) inverted[i] = max - dem.data[i];
  return { ...dem, data: inverted };
}

/** 简单空间去重：候选点间保持最小格距 */
function spatialFilter<T extends { c: number; r: number }>(
  candidates: T[], minGridDist: number, limit: number
): T[] {
  const kept: T[] = [];
  for (const cand of candidates) {
    if (kept.length >= limit) break;
    const tooClose = kept.some(k =>
      Math.hypot(k.c - cand.c, k.r - cand.r) < minGridDist
    );
    if (!tooClose) kept.push(cand);
  }
  return kept;
}

/** 沿流向追踪通道折线（valley/ridge 提取共用） */
function traceChannel(
  dem: DEMGrid, flowDir: Int8Array, startIdx: number, maxSteps: number
): { path: LatLng[]; indices: number[] } {
  const { width } = dem;
  const path: LatLng[] = [];
  const indices: number[] = [];
  const visited = new Set<number>();
  let idx = startIdx;
  for (let step = 0; step < maxSteps; step++) {
    if (visited.has(idx)) break;
    visited.add(idx);
    const c = idx % width;
    const r = Math.floor(idx / width);
    path.push(gridToCoord(dem, c, r));
    indices.push(idx);
    const d = flowDir[idx];
    if (d < 0) break;
    const nc = c + D8_DC[d];
    const nr = r + D8_DR[d];
    if (nc < 0 || nc >= width || nr < 0 || nr >= dem.height) break;
    idx = nr * width + nc;
  }
  return { path, indices };
}

function makeAnnotation(
  type: PhysicalFeatureType,
  geometry: MapAnnotation['geometry'],
  detail: string,
  seq: number,
  priority = 4
): MapAnnotation {
  const meta = PHYSICAL_FEATURE_META[type];
  return {
    id: `phys-${type}-${seq}`,
    category: 'physical',
    tone: (type === 'cliff' || type === 'gully') ? 'inauspicious' : 'neutral',
    geometry,
    label: `${meta.symbol}${meta.name}`,
    detail,
    priority,
    style: { color: meta.color, symbol: meta.symbol },
    minZoom: (type === 'highpoint' || type === 'lowpoint' || type === 'saddle') ? 14 : undefined,
  };
}

// ═══════════════════════════════════════════
// 主识别函数
// ═══════════════════════════════════════════

/**
 * 从 DEM 识别物理环境要素，输出统一 MapAnnotation 数组
 */
export function detectPhysicalFeatures(
  dem: DEMGrid,
  options?: PhysicalFeatureOptions
): MapAnnotation[] {
  const { width, height, resolution } = dem;
  const annotations: MapAnnotation[] = [];
  if (width < 5 || height < 5) return annotations;

  const cliffThreshold = options?.cliffSlopeDeg ?? 60;
  const prominence = options?.peakProminence ?? 10;
  const maxOf = (t: PhysicalFeatureType) => options?.maxPerType?.[t] ?? DEFAULT_MAX[t];

  const slope = computeSlope(dem);
  const flowAcc = computeFlowAccumulation(dem);
  const flowDir = computeD8Direction(dem);

  // ── 1. 崖：坡度 > 阈值的像素，按坡度排序 + 空间去重 ──
  const cliffCands: Array<{ c: number; r: number; v: number }> = [];
  for (let r = 2; r < height - 2; r++) {
    for (let c = 2; c < width - 2; c++) {
      const s = slope[r * width + c];
      if (s > cliffThreshold) cliffCands.push({ c, r, v: s });
    }
  }
  cliffCands.sort((a, b) => b.v - a.v);
  spatialFilter(cliffCands, Math.max(4, width / 12), maxOf('cliff')).forEach((p, i) => {
    annotations.push(makeAnnotation(
      'cliff',
      { kind: 'circle', center: gridToCoord(dem, p.c, p.r), radiusMeters: resolution * 2 },
      `坡度 ${p.v.toFixed(0)}°（>${cliffThreshold}° 为崖），葬经忌"气以势止"之绝壁`,
      i, 6
    ));
  });

  // ── 2. 峰 & 高低点：5×5 邻域局部极值 + 突出度 ──
  const peakCands: Array<{ c: number; r: number; v: number }> = [];
  const lowCands: Array<{ c: number; r: number; v: number }> = [];
  for (let r = 2; r < height - 2; r += 2) {
    for (let c = 2; c < width - 2; c += 2) {
      const elev = getElevation(dem, c, r);
      let isMax = true, isMin = true;
      let minNb = Infinity, maxNb = -Infinity;
      for (let dr = -2; dr <= 2 && (isMax || isMin); dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          if (dr === 0 && dc === 0) continue;
          const ne = getElevation(dem, c + dc, r + dr);
          if (isNaN(ne)) continue;
          if (ne >= elev) isMax = false;
          if (ne <= elev) isMin = false;
          if (ne < minNb) minNb = ne;
          if (ne > maxNb) maxNb = ne;
        }
      }
      if (isMax && elev - minNb >= prominence) peakCands.push({ c, r, v: elev });
      if (isMin && maxNb - elev >= prominence) lowCands.push({ c, r, v: elev });
    }
  }
  peakCands.sort((a, b) => b.v - a.v);
  lowCands.sort((a, b) => a.v - b.v);
  const peaks = spatialFilter(peakCands, Math.max(4, width / 10), maxOf('peak'));
  peaks.forEach((p, i) => {
    annotations.push(makeAnnotation(
      'peak',
      { kind: 'point', position: gridToCoord(dem, p.c, p.r) },
      `峰顶海拔 ${p.v.toFixed(0)}m`,
      i, 7
    ));
  });
  spatialFilter(lowCands, Math.max(4, width / 10), maxOf('lowpoint')).forEach((p, i) => {
    annotations.push(makeAnnotation(
      'lowpoint',
      { kind: 'point', position: gridToCoord(dem, p.c, p.r) },
      `局部最低点 ${p.v.toFixed(0)}m（聚水候选）`,
      i, 3
    ));
  });
  // 高点取前几名峰以外的次高点
  spatialFilter(peakCands.slice(peaks.length), Math.max(4, width / 10), maxOf('highpoint')).forEach((p, i) => {
    annotations.push(makeAnnotation(
      'highpoint',
      { kind: 'point', position: gridToCoord(dem, p.c, p.r) },
      `局部高点 ${p.v.toFixed(0)}m`,
      i, 3
    ));
  });

  // ── 3. 鞍部：一轴两侧高、另一轴两侧低 ──
  const saddleCands: Array<{ c: number; r: number; v: number }> = [];
  const saddleDelta = Math.max(3, prominence * 0.4);
  for (let r = 3; r < height - 3; r += 2) {
    for (let c = 3; c < width - 3; c += 2) {
      const elev = getElevation(dem, c, r);
      const n = getElevation(dem, c, r - 3), s = getElevation(dem, c, r + 3);
      const e = getElevation(dem, c + 3, r), w = getElevation(dem, c - 3, r);
      if ([n, s, e, w].some(isNaN)) continue;
      const nsHigh = n - elev > saddleDelta && s - elev > saddleDelta;
      const ewLow = elev - e > saddleDelta && elev - w > saddleDelta;
      const ewHigh = e - elev > saddleDelta && w - elev > saddleDelta;
      const nsLow = elev - n > saddleDelta && elev - s > saddleDelta;
      if ((nsHigh && ewLow) || (ewHigh && nsLow)) {
        const strength = Math.min(
          nsHigh ? Math.min(n, s) - elev : Math.min(e, w) - elev,
          nsHigh ? elev - Math.max(e, w) : elev - Math.max(n, s)
        );
        saddleCands.push({ c, r, v: strength });
      }
    }
  }
  saddleCands.sort((a, b) => b.v - a.v);
  spatialFilter(saddleCands, Math.max(5, width / 8), maxOf('saddle')).forEach((p, i) => {
    annotations.push(makeAnnotation(
      'saddle',
      { kind: 'point', position: gridToCoord(dem, p.c, p.r) },
      `鞍部（过峡候选），两侧起伏 ${p.v.toFixed(0)}m`,
      i, 5
    ));
  });

  // ── 4. 山谷线 & 冲沟：高汇水通道，自上游种子沿流向追踪 ──
  const accThreshold = Math.max(20, width * height * 0.01);
  const valleySeeds: Array<{ c: number; r: number; v: number }> = [];
  for (let r = 1; r < height - 1; r++) {
    for (let c = 1; c < width - 1; c++) {
      const idx = r * width + c;
      if (flowAcc[idx] >= accThreshold) {
        // 种子 = 通道起点（上游无同级通道汇入）
        let hasUpstream = false;
        for (let d = 0; d < 8 && !hasUpstream; d++) {
          const nc = c + D8_DC[d], nr = r + D8_DR[d];
          if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue;
          const nIdx = nr * width + nc;
          const nd = flowDir[nIdx];
          if (nd >= 0 && nc + D8_DC[nd] === c && nr + D8_DR[nd] === r && flowAcc[nIdx] >= accThreshold) {
            hasUpstream = true;
          }
        }
        if (!hasUpstream) valleySeeds.push({ c, r, v: flowAcc[idx] });
      }
    }
  }
  valleySeeds.sort((a, b) => b.v - a.v);
  let valleyCount = 0, gullyCount = 0;
  for (const seed of spatialFilter(valleySeeds, Math.max(5, width / 8), maxOf('valley') + maxOf('gully'))) {
    const { path, indices } = traceChannel(dem, flowDir, seed.r * width + seed.c, Math.max(width, height));
    if (path.length < 4) continue;
    // 通道平均坡度 > 15° 判定为冲沟
    let avgSlope = 0;
    for (const idx of indices) avgSlope += slope[idx];
    avgSlope = indices.length > 0 ? avgSlope / indices.length : 0;
    const isGully = avgSlope > 15;
    if (isGully && gullyCount < maxOf('gully')) {
      annotations.push(makeAnnotation(
        'gully',
        { kind: 'polyline', path },
        `冲沟（陡坡水道，平均坡度 ${avgSlope.toFixed(0)}°），主割脚水急，不宜近穴`,
        gullyCount++, 5
      ));
    } else if (!isGully && valleyCount < maxOf('valley')) {
      annotations.push(makeAnnotation(
        'valley',
        { kind: 'polyline', path },
        `山谷线（汇水通道），水随谷行`,
        valleyCount++, 4
      ));
    }
    if (valleyCount >= maxOf('valley') && gullyCount >= maxOf('gully')) break;
  }

  // ── 5. 山脊线：反转 DEM 后的汇水通道即山脊 ──
  const invDem = invertDem(dem);
  const invAcc = computeFlowAccumulation(invDem);
  const invDir = computeD8Direction(invDem);
  const ridgeSeeds: Array<{ c: number; r: number; v: number }> = [];
  for (let r = 1; r < height - 1; r++) {
    for (let c = 1; c < width - 1; c++) {
      const idx = r * width + c;
      if (invAcc[idx] >= accThreshold) ridgeSeeds.push({ c, r, v: invAcc[idx] });
    }
  }
  ridgeSeeds.sort((a, b) => b.v - a.v);
  let ridgeCount = 0;
  for (const seed of spatialFilter(ridgeSeeds, Math.max(6, width / 6), maxOf('ridge') * 2)) {
    const { path } = traceChannel(invDem, invDir, seed.r * width + seed.c, Math.max(width, height));
    if (path.length < 4) continue;
    annotations.push(makeAnnotation(
      'ridge',
      { kind: 'polyline', path },
      `山脊线（分水岭），龙脉行度所循`,
      ridgeCount++, 5
    ));
    if (ridgeCount >= maxOf('ridge')) break;
  }

  // ── 6. 台地：大片平缓（坡度<3°）且边缘落差>10m ──
  const terraceCands: Array<{ c: number; r: number; v: number }> = [];
  const win = Math.max(3, Math.floor(width / 20));
  for (let r = win + 1; r < height - win - 1; r += win) {
    for (let c = win + 1; c < width - win - 1; c += win) {
      let flatCount = 0, total = 0;
      for (let dr = -win; dr <= win; dr += 1) {
        for (let dc = -win; dc <= win; dc += 1) {
          total++;
          if (slope[(r + dr) * width + (c + dc)] < 3) flatCount++;
        }
      }
      if (flatCount / total < 0.8) continue;
      // 边缘落差检查
      const elev = getElevation(dem, c, r);
      const edge = Math.min(
        getElevation(dem, c - win * 2, r), getElevation(dem, c + win * 2, r),
        getElevation(dem, c, r - win * 2), getElevation(dem, c, r + win * 2)
      );
      if (!isNaN(edge) && elev - edge > 10) {
        terraceCands.push({ c, r, v: elev - edge });
      }
    }
  }
  terraceCands.sort((a, b) => b.v - a.v);
  spatialFilter(terraceCands, Math.max(6, width / 6), maxOf('terrace')).forEach((p, i) => {
    const half = win * resolution;
    const center = gridToCoord(dem, p.c, p.r);
    annotations.push(makeAnnotation(
      'terrace',
      { kind: 'circle', center, radiusMeters: half },
      `台地（平坦高台，边缘落差 ${p.v.toFixed(0)}m），可作明堂/建宅候选`,
      i, 4
    ));
  });

  // ── 7. 道路/水系/桥梁：外部矢量直接映射 ──
  const counters: Record<string, number> = { road: 0, river: 0, bridge: 0 };
  for (const vf of options?.vectorFeatures || []) {
    if (counters[vf.type] >= maxOf(vf.type)) continue;
    const seq = counters[vf.type]++;
    if ((vf.type === 'road' || vf.type === 'river') && vf.path && vf.path.length >= 2) {
      annotations.push(makeAnnotation(
        vf.type,
        { kind: 'polyline', path: vf.path },
        vf.name || (vf.type === 'road' ? '道路（气随路转）' : '水系（界水则止）'),
        seq, vf.type === 'river' ? 6 : 4
      ));
    } else if (vf.position) {
      annotations.push(makeAnnotation(
        vf.type,
        { kind: 'point', position: vf.position },
        vf.name || PHYSICAL_FEATURE_META[vf.type].name,
        seq, 4
      ));
    }
  }

  return annotations;
}
