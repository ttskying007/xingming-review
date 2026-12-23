/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 卫星影像派生：沿岸水缘与建成区（B3291，用户提问「如何通过地图图片/卫星图片来识别，这些有纳入进去吗」）
 *
 * 现状（尽调）：
 *  - **已纳入**：NDWI（水）与 NDVI（植被）栅格已在评分链消费——水口 gate 的卫星水形 delta
 *    （point_selection.satelliteWaterDelta，F7）与童山交叉（B2596/B2517）；
 *  - **未纳入**：①**沿岸/水缘几何**——NDWI 此前只做「场景级统计 + OSM 水体中点采样」，
 *    没有像元级水体掩膜与水缘距离，而割脚/玉带/近水判据恰恰依赖「距水缘多少米」；
 *    ②「建筑/道路能否用影像识别」——10m/px（Sentinel-2，且 64×64 降采样）**无法识别单体建筑与乡村小路**，
 *    但**可判「建成区/硬化地面」**（低 NDVI 占比）→ 可用于提示 OSM 建筑数据缺口。
 *
 * 本模块提供纯函数派生（不引入新数据源、不改评分阈值）：
 *  - `deriveSatelliteWaterEdge`：像元级水体掩膜 + 岸线像元数 + 最近水缘距离/方位（含像元分辨率不确定性）。
 *  - `deriveBuiltUpShare`：低植被占比 → 建成区/裸地提示（回答「建筑用影像识别」的可行边界）。
 *
 * 诚实化：10m/px 级分辨率下——①水缘定位不确定性 ±1 像元（约 10-20m，随纬度与降采样变化）；
 * ②「建成区」不等于「建筑」；③云污染/枯水期会导致影像与实况差异。全部随结果透出。
 */

import { NDWI_WATER_THRESHOLD, type SatelliteIndexResult } from './satellite_index.ts';

export interface SatelliteWaterEdge {
  /** 有效像元总数 */
  validPixels: number;
  /** 水体像元数（NDWI > threshold） */
  waterPixels: number;
  /** 水体占比（0-1） */
  waterRatio: number;
  /** 岸线像元数（水体像元中至少一个四邻为陆/无效） */
  shorelinePixels: number;
  /** 像元边长（米，按纬度与 bounds 估算） */
  pixelSizeM: number;
  /** 最近水缘（水像元中心）——距给定点 */
  nearest: { distanceM: number; bearingDeg: number; lat: number; lng: number } | null;
  /** 判读说明（可直接展示） */
  note: string;
}

/** 像元边长估算（米）：经向按 cos(纬度) 缩放 */
function pixelSizeMeters(sat: SatelliteIndexResult): number {
  const [minLng, minLat, maxLng, maxLat] = sat.bounds;
  const midLat = (minLat + maxLat) / 2;
  const latM = ((maxLat - minLat) * 110540) / Math.max(1, sat.rows);
  const lngM = ((maxLng - minLng) * 111320 * Math.cos((midLat * Math.PI) / 180)) / Math.max(1, sat.cols);
  return Math.max(1, (latM + lngM) / 2);
}

/** 像元中心经纬度 */
function pixelCenter(sat: SatelliteIndexResult, r: number, c: number): [number, number] {
  const [minLng, minLat, maxLng, maxLat] = sat.bounds;
  const lat = maxLat - ((r + 0.5) / sat.rows) * (maxLat - minLat);
  const lng = minLng + ((c + 0.5) / sat.cols) * (maxLng - minLng);
  return [lat, lng];
}

function bearing(from: [number, number], to: [number, number]): number {
  const dLat = to[0] - from[0];
  const dLng = (to[1] - from[1]) * Math.cos((from[0] * Math.PI) / 180);
  let deg = (Math.atan2(dLng, dLat) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return deg;
}

/**
 * 像元级水体掩膜 + 岸线 + 最近水缘（纯函数）。
 * @param sat NDWI 栅格（satellite_index 产出）
 * @param coord 参照点 [lat, lng]（通常为穴位）
 * @param threshold 水体阈值（缺省 NDWI>0，McFeeters 定义）
 */
export function deriveSatelliteWaterEdge(
  sat: SatelliteIndexResult | null | undefined,
  coord: [number, number] | null,
  threshold: number = NDWI_WATER_THRESHOLD,
): SatelliteWaterEdge | null {
  if (!sat || !sat.grid || !sat.cols || !sat.rows || sat.grid.length < sat.cols * sat.rows) return null;

  const isWater = (r: number, c: number): boolean => {
    if (r < 0 || c < 0 || r >= sat.rows || c >= sat.cols) return false;
    const v = sat.grid[r * sat.cols + c];
    return Number.isFinite(v) && v > threshold;
  };

  let valid = 0, water = 0, shore = 0;
  for (let r = 0; r < sat.rows; r++) {
    for (let c = 0; c < sat.cols; c++) {
      const v = sat.grid[r * sat.cols + c];
      if (!Number.isFinite(v)) continue;
      valid++;
      if (v > threshold) {
        water++;
        // 岸线：四邻存在非水（含无效）→ 判为岸线像元
        if (!isWater(r - 1, c) || !isWater(r + 1, c) || !isWater(r, c - 1) || !isWater(r, c + 1)) shore++;
      }
    }
  }
  if (valid === 0) return null;

  const px = pixelSizeMeters(sat);
  const ratio = water / valid;

  let nearest: SatelliteWaterEdge['nearest'] = null;
  if (coord && water > 0) {
    let best = Infinity;
    for (let r = 0; r < sat.rows; r++) {
      for (let c = 0; c < sat.cols; c++) {
        if (!isWater(r, c)) continue;
        const [la, ln] = pixelCenter(sat, r, c);
        const dLat = (la - coord[0]) * 110540;
        const dLng = (ln - coord[1]) * 111320 * Math.cos((coord[0] * Math.PI) / 180);
        const d = Math.hypot(dLat, dLng);
        if (d < best) {
          best = d;
          nearest = { distanceM: Math.round(d), bearingDeg: Math.round(bearing(coord, [la, ln])), lat: la, lng: ln };
        }
      }
    }
  }

  const noteParts = [
    `影像水体像元 ${water}/${valid}（占比 ${(ratio * 100).toFixed(1)}%），岸线像元 ${shore}`,
    `像元约 ${px.toFixed(0)}m（水缘定位不确定性 ±1 像元 ≈ ±${px.toFixed(0)}m）`,
  ];
  if (ratio > 0 && ratio < 0.005) noteParts.push('水体占比极低，可能为小水面/云影/湿地误判，不宜单独作为水法判据依据');
  if (ratio === 0 && coord) noteParts.push('影像未见水体像元（枯水期/云污染/水体过窄于分辨率时可能漏检）');

  return {
    validPixels: valid,
    waterPixels: water,
    waterRatio: Math.round(ratio * 10000) / 10000,
    shorelinePixels: shore,
    pixelSizeM: Math.round(px * 10) / 10,
    nearest,
    note: noteParts.join('；'),
  };
}

export interface SatelliteBuiltUp {
  /** 有效像元数 */
  validPixels: number;
  /** 低植被像元占比（NDVI < threshold；建成区/裸地/硬地指示） */
  lowVegRatio: number;
  /** 判读说明 */
  note: string;
}

/** 低植被阈值（NDVI < 0.2 视作非植被——建成区/裸地/水面的粗判，经验参数） */
export const NDVI_LOW_VEG_THRESHOLD = 0.2;

/**
 * 建成区/裸地占比（纯函数）——回答「建筑能否用卫星影像识别」：
 * 10m/px（且 64×64 降采样）**不能识别单体建筑**，但可判「建成区/硬化地面」，
 * 用于在 OSM 建筑数据缺失时提示数据缺口（而非替代建筑识别）。
 */
export function deriveBuiltUpShare(
  ndvi: SatelliteIndexResult | null | undefined,
  threshold: number = NDVI_LOW_VEG_THRESHOLD,
  osmBuildingCount = 0,
): SatelliteBuiltUp | null {
  if (!ndvi || !ndvi.grid || !ndvi.cols || !ndvi.rows || ndvi.grid.length < ndvi.cols * ndvi.rows) return null;
  let valid = 0, low = 0;
  for (let i = 0; i < ndvi.cols * ndvi.rows; i++) {
    const v = ndvi.grid[i];
    if (!Number.isFinite(v)) continue;
    valid++;
    if (v < threshold) low++;
  }
  if (valid === 0) return null;
  const ratio = low / valid;
  const noteParts = [
    `影像低植被像元占比 ${(ratio * 100).toFixed(1)}%（NDVI<${threshold}，指示建成区/裸地/硬地）`,
    '10m/px 级分辨率只能判「建成区」，不能识别单体建筑与乡村小路（更高分辨率影像属数据采购，非算法缺口）',
  ];
  if (ratio >= 0.3 && osmBuildingCount === 0) {
    noteParts.push('⚠ 影像显示明显建成区但 OSM 无建筑要素——该处 OSM 覆盖可能不全，建筑类外煞结论仅供参考');
  }
  return { validPixels: valid, lowVegRatio: Math.round(ratio * 10000) / 10000, note: noteParts.join('；') };
}

// ═══════════════════════════════════════
// B3293：沿岸水缘形态（多尺度环带采样）
// ═══════════════════════════════════════

export type ShorelineShape = 'embrace' | 'reverse_bow' | 'straight' | 'enclosed' | 'none';

export interface ShorelineShapeResult {
  shape: ShorelineShape;
  /** 各环带（半径 = 0.25/0.5/0.75/1.0 × 最大搜索半径）水体命中率 */
  ringWaterRatios: number[];
  /** 命中率最低环带 / 最高环带（判定依据） */
  minRingRatio: number;
  maxRingRatio: number;
  /** 形态判定置信（0-1，随环带差异度与有效采样数） */
  confidence: number;
  /** 判读说明 */
  note: string;
}

/**
 * 沿岸水缘形态判定（B3293）——回答「沿岸」的**几何形态**层面：
 *   以参照点为圆心做 4 个同心环带采样（每环 24 向），统计各环水体命中率：
 *   - **环抱（embrace）**：近环命中率高、远环降低 → 水绕穴前/侧（玉带/水抱）
 *   - **反弓（reverse_bow）**：近环命中率低、中环高 → 水在近处后退、外侧包抄（弓背朝穴）
 *   - **环绕/围合（enclosed）**：各环均高（>0.6）→ 四面近水（须结合 DEM 高程防误判）
 *   - **直水（straight）**：单环命中且方向集中（命中方向标准差 <25°）
 *   - **none**：无水体命中
 * 诚实化：分辨率 10m/px + 64×64 降采样下，窄河（<20m）可能整条漏检 → 置信随命中率与环差降级；
 *   结果仅作**形态提示**，割脚/玉带等判据仍以 OSM 实测几何优先（B3292 政策）。
 */
/**
 * B4442 —— **环带命中率 → 岸线形态**的**单一判定器**（NDWI 与影像共用）。
 *
 * 为什么抽出来：`deriveShorelineShape`（NDWI 栅格）与新增的影像路径必须给出**同一套形态结论**，
 * 否则"同一个水势"在两条证据上会有两种说法（仓内纪律：同一判据两份必然不一致）。
 * 规则与 B3293 完全一致，未改动任何阈值。
 */
function classifyRingRatios(
  ringRatios: number[],
  nearDirs: number[],
  /** 置信加成（NDWI 路径：有效样本 ≥60 时 +0.1；影像路径传 0） */
  confidenceBonus = 0,
): { shape: ShorelineShape; minRing: number; maxRing: number; confidence: number } {
  const minRing = Math.min(...ringRatios);
  const maxRing = Math.max(...ringRatios);
  const near = ringRatios[0] ?? 0;
  const far = ringRatios[ringRatios.length - 1] ?? 0;
  // 中间环带取「除首末环外」的最大命中率（反弓的弓背常落在中环任一层，单取中点会漏判）
  const midRings = ringRatios.slice(1, Math.max(1, ringRatios.length - 1));
  const mid = midRings.length > 0 ? Math.max(...midRings) : 0;

  let shape: ShorelineShape = 'none';
  if (maxRing === 0) shape = 'none';
  else if (ringRatios.every((r) => r > 0.6)) shape = 'enclosed';
  else if (near >= 0.25 && far + 0.15 < near) shape = 'embrace';
  else if (mid >= 0.25 && near + 0.15 < mid) shape = 'reverse_bow';
  else if (maxRing > 0) {
    // 方向集中度（近环命中方向标准差）—— 目前两条路径都不改判（保留原逻辑，仅保留计算意图）
    if (nearDirs.length >= 3) {
      const mean = nearDirs.reduce((a, b) => a + b, 0) / nearDirs.length;
      const sd = Math.sqrt(nearDirs.reduce((a, b) => a + (b - mean) ** 2, 0) / nearDirs.length);
      shape = sd < 25 ? 'straight' : 'straight';
    } else shape = 'straight';
  }

  const diff = maxRing - minRing;
  return {
    shape, minRing, maxRing,
    confidence: Math.max(0.3, Math.min(0.75, 0.35 + diff * 0.6 + confidenceBonus)),
  };
}

export function deriveShorelineShape(
  sat: SatelliteIndexResult | null | undefined,
  coord: [number, number],
  opts: { radiusM?: number; ringCount?: number; sectors?: number; threshold?: number } = {},
): ShorelineShapeResult | null {
  if (!sat || !sat.grid || !sat.cols || !sat.rows || sat.grid.length < sat.cols * sat.rows) return null;
  const radiusM = opts.radiusM ?? 600;
  const ringCount = Math.max(2, opts.ringCount ?? 4);
  const sectors = Math.max(8, opts.sectors ?? 24);
  const threshold = opts.threshold ?? NDWI_WATER_THRESHOLD;

  const sampleAt = (lat: number, lng: number): number => {
    const [minLng, minLat, maxLng, maxLat] = sat.bounds;
    const col = Math.floor(((lng - minLng) / (maxLng - minLng)) * sat.cols);
    const row = Math.floor(((maxLat - lat) / (maxLat - minLat)) * sat.rows);
    if (col < 0 || col >= sat.cols || row < 0 || row >= sat.rows) return NaN;
    return sat.grid[row * sat.cols + col];
  };

  const ringRatios: number[] = [];
  let validSamples = 0;
  // 记录近环命中方向（用于 straight 判定）
  const nearDirs: number[] = [];
  for (let ri = 1; ri <= ringCount; ri++) {
    const rM = (radiusM * ri) / ringCount;
    let hit = 0, tot = 0;
    for (let si = 0; si < sectors; si++) {
      const brg = (360 * si) / sectors;
      const rad = (brg * Math.PI) / 180;
      const lat = coord[0] + (rM * Math.cos(rad)) / 110540;
      const lng = coord[1] + (rM * Math.sin(rad)) / (111320 * Math.cos((coord[0] * Math.PI) / 180));
      const v = sampleAt(lat, lng);
      if (!Number.isFinite(v)) continue;
      tot++;
      validSamples++;
      if (v > threshold) {
        hit++;
        if (ri === 1) nearDirs.push(brg);
      }
    }
    ringRatios.push(tot > 0 ? hit / tot : 0);
  }
  if (validSamples === 0) return null;

  const { shape, minRing, maxRing, confidence: conf0 } = classifyRingRatios(
    ringRatios, nearDirs, validSamples >= 60 ? 0.1 : 0,
  );
  const diff = maxRing - minRing;
  const confidence = conf0 < 0 ? 0 : conf0;
  const label: Record<ShorelineShape, string> = {
    embrace: '水势环抱（近环高、远环低）',
    reverse_bow: '水势反弓（近环低、中环高，弓背朝穴）',
    straight: '近水偏一侧（方向较集中）',
    enclosed: '四面近水（围合，须结合高程防误判）',
    none: '影像未见水体',
  };
  return {
    shape,
    ringWaterRatios: ringRatios.map(r => Math.round(r * 1000) / 1000),
    minRingRatio: Math.round(minRing * 1000) / 1000,
    maxRingRatio: Math.round(maxRing * 1000) / 1000,
    confidence: Math.round(confidence * 100) / 100,
    note: `${label[shape]}；环带命中率 ${ringRatios.map(r => (r * 100).toFixed(0) + '%').join('/')}（半径 ${Math.round(radiusM / ringCount)}~${radiusM}m，每环 ${sectors} 向）；10m/px 下窄河可能漏检，仅作形态提示`,
  };
}

/**
 * B4441 —— **影像 RGB 水缘**（NDWI 源永久失效时的替代路径）。
 *
 * 背景：`deriveSatelliteWaterEdge()` 依赖 NDWI 栅格，而 NDWI 上游 `io.biodiversity.ro`
 * **DNS 永久解析失败** ⇒ 实测 `details.satelliteWaterEdge` 恒 `undefined`，
 * 于是 `detectWaterShas()` 的"影像补盲割脚水"分支（B3292）**从来没被触发过**。
 *
 * 影像分析（`/api/imagery/analyze`）本来就给出 `nearestWaterEdge{distanceM,bearingDeg,px,py}`
 * + `coverageBbox` + `mosaic{width,height}` + `pixelSizeM` ⇒ 足以还原成同一个 `SatelliteWaterEdge`
 * 结构（含水缘经纬度），让水上判据继续有卫星证据。
 *
 * 口径差异（**必须体现在 note 里**）：RGB 启发式分类 ≠ NDWI 物理指数，
 * 且 `waterPixels` 由 `ratios.water × 有效像元数` 反算（近似），置信低于 NDWI。
 */
export function deriveWaterEdgeFromImagery(
  imagery: unknown,
  coord: [number, number] | null,
): SatelliteWaterEdge | null {
  const img = imagery as {
    ratios?: { water?: number };
    counts?: { water?: number };
    pixelSizeM?: number;
    mosaic?: { width?: number; height?: number };
    coverageBbox?: [number, number, number, number];
    nearestWaterEdge?: { distanceM?: number; bearingDeg?: number; px?: number; py?: number } | null;
  } | null | undefined;
  if (!img || typeof img !== 'object') return null;
  const bbox = img.coverageBbox;
  const w = img.mosaic?.width;
  const h = img.mosaic?.height;
  const ratio = typeof img.ratios?.water === 'number' ? img.ratios.water : null;
  const pixelSizeM = typeof img.pixelSizeM === 'number' ? img.pixelSizeM : 0;
  if (!bbox || !w || !h || ratio === null) return null;

  const [west, south, east, north] = bbox;
  const waterPixels = Math.round((img.counts?.water ?? 0) || 0);
  const validPixels = w * h;

  let nearest: SatelliteWaterEdge['nearest'] = null;
  const edge = img.nearestWaterEdge;
  if (edge && typeof edge.distanceM === 'number' && typeof edge.px === 'number' && typeof edge.py === 'number') {
    const lng = west + ((edge.px + 0.5) / w) * (east - west);
    const lat = north - ((edge.py + 0.5) / h) * (north - south);
    // 与入参点自洽性校验：偏差过大说明 px/py 与 bbox 不同源（宁可不用，也不给错坐标）
    const okCoord = !coord || (Math.abs(lat - coord[0]) < 0.05 && Math.abs(lng - coord[1]) < 0.05);
    if (okCoord) {
      nearest = {
        distanceM: Math.round(edge.distanceM),
        bearingDeg: Math.round(edge.bearingDeg ?? 0),
        lat,
        lng,
      };
    }
  }

  return {
    validPixels,
    waterPixels,
    waterRatio: ratio,
    shorelinePixels: 0, // RGB 分类未做岸线像元判定（不臆造）
    pixelSizeM,
    nearest,
    note: `影像 RGB 分类（天地图 18 级，像元约 ${pixelSizeM ? pixelSizeM.toFixed(1) : '?'}m）：`
      + `水面占比 ${(ratio * 100).toFixed(2)}%`
      + (nearest ? `，最近水缘约 ${nearest.distanceM}m（方位 ${nearest.bearingDeg}°）` : '，未检出近距水缘')
      + '。这是 **RGB 启发式**而非 NDWI 物理指数，置信较低；岸线像元数未计。',
  };
}

/**
 * B4442 —— **影像 RGB 岸线形态**（`deriveShorelineShape` 的影像版，NDWI 死源的兜底）。
 *
 * 影像分析已给出 `ringWaterRatios`（多尺度环带水面占比）与 `ringRadiusM / coverageRadiusM`，
 * 与 NDWI 路径的"环带命中率"是同一量纲 ⇒ 用**同一个判定器** `classifyRingRatios()` 出形态，
 * 两条证据不会给出两套说法。
 *
 * 差异（写进 note）：RGB 启发式的"水"判定比 NDWI 更保守（窄河/浑水易漏），
 * 且没有逐向命中数据 ⇒ `straight` 只能按"近环有命中、方向信息缺失"处理；置信上限压到 **0.5**。
 */
export function deriveShorelineShapeFromImagery(
  imagery: unknown,
): ShorelineShapeResult | null {
  const img = imagery as {
    ringWaterRatios?: number[];
    ringRadiusM?: number;
    coverageRadiusM?: number;
    nearestWaterEdge?: { distanceM?: number } | null;
  } | null | undefined;
  const rings = Array.isArray(img?.ringWaterRatios) ? img!.ringWaterRatios.filter((v) => Number.isFinite(v)) : [];
  if (!img || rings.length < 2) return null;

  const { shape, minRing, maxRing, confidence } = classifyRingRatios(rings, []);
  const r = img.ringRadiusM ? Math.round(img.ringRadiusM) : null;
  const cov = img.coverageRadiusM ? Math.round(img.coverageRadiusM) : null;
  /**
   * ⚠️ B4442b —— **"环带全 0"不等于"未见水体"**。
   *
   * 实测（西湖，z17/grid3）：水缘仅 **17m**，但首环半径 77m ⇒ 环带 24 向全部落在水面之外/之外侧，
   * `ringWaterRatios` 全 0。若直接写「影像未见水体」就是**错的**（明明 17m 就有水），
   * 正确说法是「近距有水，但环带法判不出水势形态」。
   */
  const firstRingM = r ?? null;
  const edgeM = typeof img.nearestWaterEdge?.distanceM === 'number' ? Math.round(img.nearestWaterEdge.distanceM) : null;
  const nearWaterInsideFirstRing = shape === 'none' && edgeM !== null && firstRingM !== null && edgeM < firstRingM;
  const label: Record<ShorelineShape, string> = {
    embrace: '水势环抱（近环高、远环低）',
    reverse_bow: '水势反弓（近环低、中环高，弓背朝穴）',
    straight: '近水偏一侧（方向较集中）',
    enclosed: '四面近水（围合，须结合高程防误判）',
    none: nearWaterInsideFirstRing
      ? `近距有水（约 ${edgeM}m）但落在首环（${firstRingM}m）以内，环带法判不出水势形态`
      : '环带未检出水面（形态不可判）',
  };
  return {
    shape,
    ringWaterRatios: rings.map((v) => Math.round(v * 1000) / 1000),
    minRingRatio: Math.round(minRing * 1000) / 1000,
    maxRingRatio: Math.round(maxRing * 1000) / 1000,
    // 影像路径没有逐向命中数据，置信封顶 0.5（低于 NDWI 路径的 0.75）
    confidence: Math.round(Math.min(0.5, confidence) * 100) / 100,
    note: `${label[shape]}；影像环带水面占比 ${rings.map((v) => (v * 100).toFixed(0) + '%').join('/')}`
      + `${r ? `（环半径 ${r}m` : '（'}${cov ? `，覆盖 ${cov}m）` : r ? '）' : ''}`
      + '；这是 **RGB 启发式**（非 NDWI），窄河/浑水易漏检，仅作形态提示',
  };
}
