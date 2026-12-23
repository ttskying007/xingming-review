/**
 * 阴宅形势引擎 — DEM 数据处理核心
 *
 * 提供高程网格（DEMGrid）上的坡度、坡向、汇水面积、
 * 高程剖面等基础地形分析能力。
 */

import { computeFlowDirectionField, D8_DC, D8_DR } from './hydrology_flow.ts';



// ═══════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════

/** DEM 数据质量等级 */
export type DEMQualityLevel = 'high' | 'medium' | 'low';

/** DEM 质量指示器 */
export interface DEMQualityInfo {
  source: string;           // 数据源名称
  resolution: number;       // 实际分辨率(米)
  validRate: number;        // 有效数据比例(0-1)
  estimatedAccuracy: number; // 估计垂直精度(米)
  level: DEMQualityLevel;   // 综合质量等级
}

/** DEM 数据源标识 */
export type DEMSourceName =
  | 'terrarium'
  | 'copernicus-gl30'
  | 'open-meteo'
  | 'opentopo-srtm30'
  | 'open-topo-data-mapzen'
  | 'synthetic'
  /** 双源融合结果（fuseDEMGrids 产出，fused:<a>+<b> 动态名）与自定义注入源（custom:<dataset>） */
  | (string & {});

/** DEM 数据质量元数据 */
export interface DEMMetadata {
  source: DEMSourceName;
  actualResolution: number; // 实际分辨率（米）
  validRate: number;        // 有效数据比例 0-1
  degraded: boolean;        // 是否经过降级
  warning?: string;         // 警告信息
  synthetic?: boolean;      // 是否为合成数据
  degradationFactor?: number; // 分辨率降级因子（如 1.5）
  degradationReason?: string; // 降级原因
  quality?: DEMQualityInfo; // 质量指示器（新增）
  gridSize?: 'standard' | 'hd'; // 网格精度
  /**
   * B3777：**上游瓦片缺块**（服务端 `coverage.complete=false`）。
   *
   * 由来：服务端 B3604 起如实回报覆盖率（实测 2° bbox / 并发 3 时 5 块里有 2–3 块失败），
   * 客户端却只写一行日志就照单全收，UI 上 `warning` 还会把它说成
   * 「N% 区域为无数据（海洋/极区）」——**原因说错了**：这不是源里没有数据，是我们没取到。
   */
  /**
   * B3788：缺块状态。`failedRects` 是缺块区域（归一化 [u0,v0,u1,v1]，v 从南算），
   * 由服务端随 `coverage` 一起给出（缓存命中时也带，避免"第二次分析变乐观"）。
   */
  partialCoverage?: {
    tilesOk: number; tilesTotal: number; failed: number;
    timedOut?: number; failedRects?: number[][];
  };
}

/** 数字高程模型网格 */
export interface DEMGrid {
  width: number;
  height: number;
  data: Float32Array;       // 高程数据（米）
  bbox: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
  resolution: number;       // 像素间距（米）
  metadata?: DEMMetadata;   // 数据质量元数据（可选，保持向后兼容）
}

// ═══════════════════════════════════════════
// 坐标转换
// ═══════════════════════════════════════════

/** 经纬度坐标 → 网格行列索引 [col, row]
 * @param lat 纬度
 * @param lng 经度
 */
export function coordToGrid(dem: DEMGrid, lat: number, lng: number): [number, number] {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  const col = Math.round(((lng - minLng) / (maxLng - minLng)) * (dem.width - 1));
  const row = Math.round(((maxLat - lat) / (maxLat - minLat)) * (dem.height - 1));
  return [
    Math.max(0, Math.min(dem.width - 1, col)),
    Math.max(0, Math.min(dem.height - 1, row)),
  ];
}

/** W8：coordToGrid 的不钳制变体——越界坐标返回真实索引（可负/可超界），
 * 供调用方自行判断越界（配合 getElevation 的 NaN 守卫）。原 coordToGrid 钳制语义不变。 */
export function coordToGridUnclamped(dem: DEMGrid, lat: number, lng: number): [number, number] {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  const w = dem.width;
  const h = dem.height;
  /**
   * B5681（复审 GEO-01）—— **越界必须在舍入之前判定**。
   *
   * 旧实现先 `Math.round` 再返回：东界外 **0.25 格**（cf = w-0.75）会 round 回 `w-1`（合法索引），
   * 于是"界外点"取到了边界格高程；零宽 bbox 还会产生 `NaN` 行/列。
   * 现口径：连续索引不在 [0, w-1] / [0, h-1] 就返回**越界哨兵**（-1 / w / h），
   * 由调用方（`elevAt` 等）按 NaN 处理；边界上的合法值（0 与 w-1）不变。
   */
  if (!(w > 1) || !(h > 1)) return [Number.NaN, Number.NaN];
  const spanLng = maxLng - minLng;
  const spanLat = maxLat - minLat;
  if (!(spanLng > 0) || !(spanLat > 0)) return [Number.NaN, Number.NaN];
  const cf = ((lng - minLng) / spanLng) * (w - 1);
  const rf = ((maxLat - lat) / spanLat) * (h - 1);
  if (!Number.isFinite(cf) || !Number.isFinite(rf)) return [Number.NaN, Number.NaN];
  /**
   * 边界容差：格点正好落在 maxLng/maxLat 时浮点会算出 `w-1 + 3e-14`，
   * 若不夹紧会被判成"界外"（B5681 首跑实测：整块分析退化成 30 个要素）。
   * 只在 ~1e-9 格以内夹紧；0.25 格之类真正越界仍返回哨兵。
   */
  const eps = 1e-9;
  const col = cf < -eps ? -1 : cf > w - 1 + eps ? w : Math.max(0, Math.min(w - 1, Math.round(cf)));
  const row = rf < -eps ? -1 : rf > h - 1 + eps ? h : Math.max(0, Math.min(h - 1, Math.round(rf)));
  return [col, row];
}

// ═══════════════════════════════════════════
// R2-3: 圆形搜索范围掩码
// ═══════════════════════════════════════════

/**
 * Haversine 大圆距离（公里）
 * 用于圆形搜索范围判定，避免方形 bbox 四角等距导致的边缘走线问题。
 */
export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371; // 地球平均半径（km）
  const toRad = (deg: number) => deg * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * 圆形搜索范围掩码：判断坐标是否在以 center 为圆心、radiusKm 为半径的圆内。
 *
 * R2-3 核心函数：DEM 抓取仍取圆的外接正方 bbox（瓦片必须矩形），
 * 但在分析阶段用此掩码判定每个像素是否在圆形搜索范围内。
 * 圆外像素视为「无数据」跳过，不 clamp 到边缘，避免龙脉沿方形边缘走线。
 */
export function withinRadius(
  lat: number,
  lng: number,
  centerLat: number,
  centerLng: number,
  radiusKm: number,
): boolean {
  return haversineDistanceKm(lat, lng, centerLat, centerLng) <= radiusKm;
}

/**
 * 计算坐标距圆边界的距离（正值=在圆内，负值=在圆外）。
 * 供 point_selection 边界惩罚使用：按「距圆边界」而非「距方形边界」计算。
 */
export function distanceToCircleEdgeKm(
  lat: number,
  lng: number,
  centerLat: number,
  centerLng: number,
  radiusKm: number,
): number {
  const dist = haversineDistanceKm(lat, lng, centerLat, centerLng);
  return radiusKm - dist; // 正值=圆内距边缘，负值=圆外
}

/** 网格行列索引 → 经纬度坐标 [lat, lng] */
export function gridToCoord(dem: DEMGrid, col: number, row: number): [number, number] {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  const lng = minLng + (col / (dem.width - 1)) * (maxLng - minLng);
  const lat = maxLat - (row / (dem.height - 1)) * (maxLat - minLat);
  return [lat, lng];
}

/** gridToCoord 的语义别名 */
export function gridToLatLng(dem: DEMGrid, col: number, row: number): [number, number] {
  return gridToCoord(dem, col, row);
}

/** 安全读取高程值（越界返回 NaN） */
export function getElevation(dem: DEMGrid, col: number, row: number): number {
  if (col < 0 || col >= dem.width || row < 0 || row >= dem.height) return NaN;
  return dem.data[row * dem.width + col];
}

/**
 * 经纬度双线性高程采样（M7 统一采样源）：
 * 消除最近邻台阶感；越界坐标钳制到边缘格点；NaN/Infinity 格点回退 nanFallback。
 * 与 3D 引擎旧私有 bilinearElevation 同逻辑（公共化后 2D/3D/引擎同源一致，
 * 根因 R4：3D 高程采样不一致）。
 * @param dem         DEM 网格
 * @param lat         纬度
 * @param lng         经度
 * @param nanFallback NaN 格点回退值（默认 0；3D 引擎传 elevMin 保持旧行为）
 */
export function sampleElevationAt(
  dem: DEMGrid,
  lat: number,
  lng: number,
  nanFallback = 0,
): number {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  const fc = ((lng - minLng) / Math.max(1e-12, maxLng - minLng)) * (dem.width - 1);
  const fr = ((maxLat - lat) / Math.max(1e-12, maxLat - minLat)) * (dem.height - 1);
  const c0 = Math.max(0, Math.min(dem.width - 1, Math.floor(fc)));
  const r0 = Math.max(0, Math.min(dem.height - 1, Math.floor(fr)));
  const c1 = Math.min(dem.width - 1, c0 + 1);
  const r1 = Math.min(dem.height - 1, r0 + 1);
  const tx = Math.max(0, Math.min(1, fc - c0));
  const tz = Math.max(0, Math.min(1, fr - r0));
  const at = (r: number, c: number): number => {
    const v = dem.data[r * dem.width + c];
    return (!isNaN(v) && isFinite(v)) ? v : nanFallback;
  };
  const top = at(r0, c0) * (1 - tx) + at(r0, c1) * tx;
  const bot = at(r1, c0) * (1 - tx) + at(r1, c1) * tx;
  return top * (1 - tz) + bot * tz;
}

// ═══════════════════════════════════════════
// 坡度计算（Horn 法）
// ═══════════════════════════════════════════

/**
 * 计算每个像素的坡度（0-90 度）
 * 使用 Horn 方法（3×3 邻域加权差分）
 */
export function computeSlope(dem: DEMGrid): Float32Array {
  const { width, height, resolution } = dem;
  const slope = new Float32Array(width * height);

  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      if (r === 0 || r === height - 1 || c === 0 || c === width - 1) {
        slope[r * width + c] = 0;
        continue;
      }
      // Horn 方法 dz/dx, dz/dy
      const z_tl = getElevation(dem, c - 1, r - 1);
      const z_tc = getElevation(dem, c, r - 1);
      const z_tr = getElevation(dem, c + 1, r - 1);
      const z_ml = getElevation(dem, c - 1, r);
      const z_mr = getElevation(dem, c + 1, r);
      const z_bl = getElevation(dem, c - 1, r + 1);
      const z_bc = getElevation(dem, c, r + 1);
      const z_br = getElevation(dem, c + 1, r + 1);

      const dzdx = ((z_tr + 2 * z_mr + z_br) - (z_tl + 2 * z_ml + z_bl)) / (8 * resolution);
      const dzdy = ((z_tl + 2 * z_tc + z_tr) - (z_bl + 2 * z_bc + z_br)) / (8 * resolution);

      slope[r * width + c] = Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy)) * (180 / Math.PI);
    }
  }
  return slope;
}

// ═══════════════════════════════════════════
// 坡向计算
// ═══════════════════════════════════════════

/**
 * 计算每个像素的坡向（0-360 度，0=北，顺时针）
 * 使用 Horn 方法
 */
export function computeAspect(dem: DEMGrid): Float32Array {
  const { width, height, resolution } = dem;
  const aspect = new Float32Array(width * height);

  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      if (r === 0 || r === height - 1 || c === 0 || c === width - 1) {
        aspect[r * width + c] = -1; // 平坦/无方向
        continue;
      }
      const z_tl = getElevation(dem, c - 1, r - 1);
      const z_tc = getElevation(dem, c, r - 1);
      const z_tr = getElevation(dem, c + 1, r - 1);
      const z_ml = getElevation(dem, c - 1, r);
      const z_mr = getElevation(dem, c + 1, r);
      const z_bl = getElevation(dem, c - 1, r + 1);
      const z_bc = getElevation(dem, c, r + 1);
      const z_br = getElevation(dem, c + 1, r + 1);

      const dzdx = ((z_tr + 2 * z_mr + z_br) - (z_tl + 2 * z_ml + z_bl)) / (8 * resolution);
      const dzdy = ((z_tl + 2 * z_tc + z_tr) - (z_bl + 2 * z_bc + z_br)) / (8 * resolution);

      if (dzdx === 0 && dzdy === 0) {
        aspect[r * width + c] = -1;
      } else {
        // 坡向 = 面坡而立的下山方向（向方口径，北=0顺时针）：北高南低时 dzdy>0，
        // 坡向应为南 180°。原公式 atan2(-dzdx, dzdy) 实际算出上坡向（北 0°），
        // 导致 computePointFacing 兑底源及阳宅面板自动坐向系统性颠倒 180°
        // （B1226 实证：明长陵实测坐 6°/向 186°，引擎朝北差 171°）。
        let deg = Math.atan2(-dzdx, -dzdy) * (180 / Math.PI);
        if (deg < 0) deg += 360;
        aspect[r * width + c] = deg;
      }
    }
  }
  return aspect;
}

// ═══════════════════════════════════════════
// 曲率与坡形（M1 形家量化——凸坡/凹坡/直坡）
// ═══════════════════════════════════════════

/**
 * 计算每个像素的剖面曲率（1/m）与平面曲率（1/m）
 *
 * 基于 3×3 邻域局部差分（与 computeSlope 同模式）：
 *   p/q = 一阶梯度（dz/dx, dz/dy，米制）、r/s/t = 二阶差分（d²z/dx², d²z/dxdy, d²z/dy²）
 *   剖面曲率 prof = -(p²r + 2pqs + q²t) / (p²+q²)（沿坡向方向的二阶方向导）
 *   平面曲率 plan = -(q²r - 2pqs + p²t) / (p²+q²)（垂直坡向方向的二阶方向导）
 *
 * 约定：prof > 0 = 上凸（凸坡/丘顶）、prof < 0 = 下凹（凹坡/谷底）、≈0 = 直坡/平坦；
 *       plan > 0 = 发散（山脊）、plan < 0 = 汇聚（谷地）。
 * 梯度为零（平坦/顶点）时返回 0（避免除零放大噪声）；边缘一圈置 0（3×3 邻域不完整）。
 */
function computeCurvaturePair(dem: DEMGrid): { profile: Float32Array; plan: Float32Array } {
  const { width, height, resolution: L } = dem;
  const profile = new Float32Array(width * height);
  const plan = new Float32Array(width * height);

  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      if (r === 0 || r === height - 1 || c === 0 || c === width - 1) {
        profile[idx] = 0;
        plan[idx] = 0;
        continue;
      }
      const z_tl = getElevation(dem, c - 1, r - 1);
      const z_tc = getElevation(dem, c, r - 1);
      const z_tr = getElevation(dem, c + 1, r - 1);
      const z_ml = getElevation(dem, c - 1, r);
      const z_c = getElevation(dem, c, r);
      const z_mr = getElevation(dem, c + 1, r);
      const z_bl = getElevation(dem, c - 1, r + 1);
      const z_bc = getElevation(dem, c, r + 1);
      const z_br = getElevation(dem, c + 1, r + 1);

      // 一阶梯度（米）
      const p = (z_mr - z_ml) / (2 * L);
      const q = (z_tc - z_bc) / (2 * L);
      const grad2 = p * p + q * q;
      if (grad2 < 1e-12) {
        profile[idx] = 0;
        plan[idx] = 0;
        continue;
      }

      // 二阶差分（米⁻¹）
      const r2 = (z_ml + z_mr - 2 * z_c) / (L * L);
      const s2 = (z_tl - z_tr - z_bl + z_br) / (4 * L * L);
      const t2 = (z_tc + z_bc - 2 * z_c) / (L * L);

      // 剖面曲率：沿坡向方向的二阶方向导（上凸 > 0）
      profile[idx] = -(p * p * r2 + 2 * p * q * s2 + q * q * t2) / grad2;
      // 平面曲率：垂直坡向方向的二阶方向导（发散 > 0 / 汇聚 < 0）
      plan[idx] = -(q * q * r2 - 2 * p * q * s2 + p * p * t2) / grad2;
    }
  }
  return { profile, plan };
}

/** 剖面曲率（1/m）：沿坡向方向的弯曲程度，上凸 > 0、下凹 < 0、直坡/平坦 ≈ 0 */
export function computeCurvature(dem: DEMGrid): Float32Array {
  return computeCurvaturePair(dem).profile;
}

/** 平面曲率（1/m）：垂直坡向方向的弯曲程度，发散（山脊）> 0、汇聚（谷地）< 0 */
export function computePlanCurvature(dem: DEMGrid): Float32Array {
  return computeCurvaturePair(dem).plan;
}

/** 坡形分类结果 */
export type SlopeForm = 'convex' | 'concave' | 'straight';

/**
 * 坡形分类：凸坡 / 凹坡 / 直坡。
 * |curvature| < threshold 视为直坡；NaN/Infinity 安全（返回 straight，不抛异常）。
 * 默认阈值 0.01（1/m）：HD DEM（20m 格）山丘二阶差分典型量级 ~0.01-0.1/m。
 */
export function classifySlopeForm(curvature: number, threshold = 0.01): SlopeForm {
  if (!isFinite(curvature)) return 'straight';
  if (curvature > threshold) return 'convex';
  if (curvature < -threshold) return 'concave';
  return 'straight';
}

/** M1-T1.3：主导坡形占比 → 特征 token（占比最大者胜出；无曲率统计时 undefined） */
export function dominantSlopeForm(stats: { convexRatio: number; concaveRatio: number; straightRatio: number } | null): 'slope_convex' | 'slope_concave' | 'slope_straight' | undefined {
  if (!stats) return undefined;
  const max = Math.max(stats.convexRatio, stats.concaveRatio, stats.straightRatio);
  if (stats.convexRatio === max) return 'slope_convex';
  if (stats.concaveRatio === max) return 'slope_concave';
  return 'slope_straight';
}

// ═══════════════════════════════════════════
// D8 汇水面积
// ═══════════════════════════════════════════

/** D8 流向偏移（8 个方向：E, SE, S, SW, W, NW, N, NE） */
// B1024：D8_DC/D8_DR 原在此重复定义，现统一由 hydrology_flow.ts 提供（见顶部 import）

/**
 * 基于 D8 算法计算汇水面积（简化版）
 * 每个像素的汇水面积 = 自身面积 + 所有流入该像素的上游像素面积
 */
export function computeFlowAccumulation(dem: DEMGrid): Float32Array {
  const { width, height } = dem;
  const acc = new Float32Array(width * height);
  // B1024：D8 流向场抽为 hydrology_flow.computeFlowDirectionField 单一来源
  //（逻辑逐字一致，含确定性平局哈希），此处仅做「按高程降序累加」。
  const { dir: flowDir } = computeFlowDirectionField(dem);

  for (let i = 0; i < acc.length; i++) acc[i] = 1;

  // 按高程从高到低排序，依次向下累积
  const indices = Array.from({ length: width * height }, (_, i) => i);
  indices.sort((a, b) => dem.data[b] - dem.data[a]);

  for (const idx of indices) {
    const dir = flowDir[idx];
    if (dir < 0) continue;
    const c = idx % width;
    const r = Math.floor(idx / width);
    const nc = c + D8_DC[dir];
    const nr = r + D8_DR[dir];
    if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue;
    acc[nr * width + nc] += acc[idx];
  }

  return acc;
}

// ═══════════════════════════════════════════
// 高程剖面
// ═══════════════════════════════════════════

/**
 * 提取两点之间的高程剖面（Bresenham 线段采样）
 * @returns 沿剖面线的等间距高程数组
 */
export function getElevationProfile(
  dem: DEMGrid,
  start: [number, number],
  end: [number, number],
): number[] {
  const [sc, sr] = coordToGrid(dem, start[0], start[1]);
  const [ec, er] = coordToGrid(dem, end[0], end[1]);

  const dc = ec - sc;
  const dr = er - sr;
  const steps = Math.max(Math.abs(dc), Math.abs(dr), 1);
  const profile: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = Math.round(sc + dc * t);
    const r = Math.round(sr + dr * t);
    const elev = getElevation(dem, c, r);
    profile.push(isNaN(elev) ? 0 : elev);
  }
  return profile;
}

// ═══════════════════════════════════════════
// 辅助工具
// ═══════════════════════════════════════════

/** 计算两点间距离（米），基于网格分辨率 */
export function gridDistance(dem: DEMGrid, c1: number, r1: number, c2: number, r2: number): number {
  const dc = (c2 - c1) * dem.resolution;
  const dr = (r2 - r1) * dem.resolution;
  return Math.sqrt(dc * dc + dr * dr);
}

/** 角度 → 二十四山方位名（子山中线=0°，区间[352.5°,7.5°)，每山15°） */
export function degreeToMountain(degree: number): string {
  const TWENTY_FOUR = [
    '壬', '子', '癸', '丑', '艮', '寅',
    '甲', '卯', '乙', '辰', '巽', '巳',
    '丙', '午', '丁', '未', '坤', '申',
    '庚', '酉', '辛', '戌', '乾', '亥',
  ];
  const d = ((degree % 360) + 360) % 360;
  // 壬山起点337.5°：+22.5 使壬区间[337.5,352.5)映射到 idx 0，子[352.5,7.5)→idx 1
  const idx = Math.floor(((d + 22.5) % 360) / 15);
  return TWENTY_FOUR[idx];
}

/** 计算两点之间的方位角（0=北，顺时针度数） */
export function bearingBetween(
  dem: DEMGrid,
  fromC: number, fromR: number,
  toC: number, toR: number,
): number {
  const dx = (toC - fromC) * dem.resolution;
  const dy = (toR - fromR) * dem.resolution; // 注意 row 增大 = 南
  let deg = Math.atan2(dx, -dy) * (180 / Math.PI);
  if (deg < 0) deg += 360;
  return deg;
}

/** 在指定方向上搜索局部最高点，返回 [col, row, elevation] */
export function searchPeakInDirection(
  dem: DEMGrid,
  startCol: number, startRow: number,
  directionDeg: number,
  rangeMeters: number,
): [number, number, number] {
  const stepSize = Math.max(1, Math.round(rangeMeters / dem.resolution / 20));
  const radDir = directionDeg * (Math.PI / 180);
  const sinD = Math.sin(radDir);
  const cosD = Math.cos(radDir);

  let bestCol = startCol;
  let bestRow = startRow;
  let bestElev = getElevation(dem, startCol, startRow);

  const maxSteps = Math.round(rangeMeters / dem.resolution);
  for (let s = 1; s <= maxSteps; s += stepSize) {
    const c = Math.round(startCol + sinD * s);
    const r = Math.round(startRow - cosD * s); // row 增大=南，所以减去 cos
    if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) break;
    const elev = getElevation(dem, c, r);
    if (!isNaN(elev) && elev > bestElev) {
      bestElev = elev;
      bestCol = c;
      bestRow = r;
    }
  }
  return [bestCol, bestRow, isNaN(bestElev) ? 0 : bestElev];
}

/** 计算指定方向上的开阔度（前方一定范围内高程下降的程度） */
export function computeOpenness(
  dem: DEMGrid,
  centerCol: number, centerRow: number,
  directionDeg: number,
  rangeMeters: number,
): number {
  const centerElev = getElevation(dem, centerCol, centerRow);
  if (isNaN(centerElev)) return 0;

  const radDir = directionDeg * (Math.PI / 180);
  const sinD = Math.sin(radDir);
  const cosD = Math.cos(radDir);
  const maxSteps = Math.round(rangeMeters / dem.resolution);
  const stepSize = Math.max(1, Math.round(maxSteps / 10));

  let totalDrop = 0;
  let count = 0;
  for (let s = stepSize; s <= maxSteps; s += stepSize) {
    const c = Math.round(centerCol + sinD * s);
    const r = Math.round(centerRow - cosD * s);
    if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) break;
    const elev = getElevation(dem, c, r);
    if (!isNaN(elev)) {
      totalDrop += centerElev - elev;
      count++;
    }
  }
  if (count === 0) return 0;
  // 开阔度：平均落差归一化到 0-100
  const avgDrop = totalDrop / count;
  return Math.min(100, Math.max(0, avgDrop * 2));
}


