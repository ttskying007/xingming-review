/**
 * 穴位吉凶热区叠加渲染（V1.3）
 *
 * 消费 E1.4 XueHeatmapResult 网格：离屏 canvas 生成半透明色带 PNG，
 * Leaflet 经 ImageOverlay 叠加（MapLibre 侧可用同一 dataURL 建 image source）。
 * 无第三方热力库依赖。
 */

import type { XueHeatmapResult } from '../../engine/fengshui/yin/xue_heatmap';
import type { SatelliteIndexResult } from '../../engine/fengshui/yin/satellite_index';

/** 色带停靠点：低分冷色 → 高分暖色（r,g,b） */
const COLOR_STOPS: Array<[number, [number, number, number]]> = [
  [0.0, [59, 76, 192]],   // 蓝（凶/低分）
  [0.25, [80, 180, 200]], // 青
  [0.5, [110, 200, 110]], // 绿（中平）
  [0.75, [235, 200, 70]], // 黄
  [1.0, [220, 60, 50]],   // 红（吉/高分）
];

/** 归一化值 0..1 → 色带 RGB */
function rampColor(t: number): [number, number, number] {
  const x = Math.max(0, Math.min(1, t));
  for (let i = 1; i < COLOR_STOPS.length; i++) {
    const [t1, c1] = COLOR_STOPS[i];
    const [t0, c0] = COLOR_STOPS[i - 1];
    if (x <= t1) {
      const f = t1 === t0 ? 0 : (x - t0) / (t1 - t0);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * f),
        Math.round(c0[1] + (c1[1] - c0[1]) * f),
        Math.round(c0[2] + (c1[2] - c0[2]) * f),
      ];
    }
  }
  return COLOR_STOPS[COLOR_STOPS.length - 1][1];
}

export interface HeatmapImageOptions {
  /** 每格放大像素数（默认 8，提升 ImageOverlay 拉伸后的平滑度） */
  scale?: number;
  /** 色带透明度 0..1（默认 0.55，遵守叠加不遮挡地图的规范） */
  alpha?: number;
}

/**
 * 热区网格 → PNG dataURL（NaN 格完全透明）
 * grid 行主序 row0=北侧，与 canvas 图像坐标一致，直绘无需翻转。
 */
export function heatmapToDataURL(heatmap: XueHeatmapResult, options: HeatmapImageOptions = {}): string | null {
  const { grid, cols, rows, min, max, validCount } = heatmap;
  if (validCount <= 0 || typeof document === 'undefined') return null;
  const scale = Math.max(1, options.scale ?? 8);
  const alpha = Math.max(0, Math.min(1, options.alpha ?? 0.55));
  // 分数跨度过小时以 0..100 兜底，避免全图同色
  const span = max - min >= 5 ? max - min : 100;
  const base = max - min >= 5 ? min : 0;

  // 先按 1 格 1 像素绘制，再平滑放大
  const small = document.createElement('canvas');
  small.width = cols;
  small.height = rows;
  const sctx = small.getContext('2d');
  if (!sctx) return null;
  const img = sctx.createImageData(cols, rows);
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    const o = i * 4;
    if (Number.isNaN(v)) {
      img.data[o + 3] = 0;
      continue;
    }
    const [r, g, b] = rampColor((v - base) / span);
    img.data[o] = r;
    img.data[o + 1] = g;
    img.data[o + 2] = b;
    img.data[o + 3] = Math.round(alpha * 255);
  }
  sctx.putImageData(img, 0, 0);

  if (scale === 1) return small.toDataURL('image/png');
  const big = document.createElement('canvas');
  big.width = cols * scale;
  big.height = rows * scale;
  const bctx = big.getContext('2d');
  if (!bctx) return small.toDataURL('image/png');
  bctx.imageSmoothingEnabled = true;
  bctx.imageSmoothingQuality = 'high';
  bctx.drawImage(small, 0, 0, big.width, big.height);
  return big.toDataURL('image/png');
}

/** 热区地理范围 → Leaflet bounds [[南,西],[北,东]] */
export function heatmapLeafletBounds(heatmap: XueHeatmapResult): [[number, number], [number, number]] {
  const [minLng, minLat, maxLng, maxLat] = heatmap.bounds;
  return [[minLat, minLng], [maxLat, maxLng]];
}

// ═══════════════════════════════════════
// 卫星指数（NDWI/NDVI）叠加（M3-T3.2，spec §6.1）
// ═══════════════════════════════════════

/** NDWI 水/陆专用色带停靠点：干地棕 → 植被绿 → 水体蓝（ndwi 值域 [-1,1]） */
const NDWI_STOPS: Array<[number, [number, number, number]]> = [
  [-1.0, [139, 90, 43]],    // 沙土/干地
  [-0.2, [160, 140, 70]],   // 干草地
  [0.0, [110, 170, 100]],   // 湿润植被（水陆分界）
  [0.1, [80, 140, 210]],    // 薄水/水体边缘（与 NDWI_WATER_THRESHOLD 语义一致）
  [0.4, [30, 90, 190]],     // 水
  [1.0, [15, 50, 140]],     // 深水
];

/**
 * NDWI 值 → RGB（固定值域 [-1,1] 归一化，保证 0/0.1 水陆分界语义稳定；
 * 与热区色带不同——后者用动态 min/max，卫星指数用固定值域）。
 * 输入越界钳制。导出供测试与复用。
 */
export function ndwiRampColor(ndwi: number): [number, number, number] {
  const x = Math.max(-1, Math.min(1, ndwi));
  for (let i = 1; i < NDWI_STOPS.length; i++) {
    const [t1, c1] = NDWI_STOPS[i];
    const [t0, c0] = NDWI_STOPS[i - 1];
    if (x <= t1) {
      const f = t1 === t0 ? 0 : (x - t0) / (t1 - t0);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * f),
        Math.round(c0[1] + (c1[1] - c0[1]) * f),
        Math.round(c0[2] + (c1[2] - c0[2]) * f),
      ];
    }
  }
  return NDWI_STOPS[NDWI_STOPS.length - 1][1];
}

/**
 * 卫星指数栅格 → PNG dataURL（NaN 像元完全透明）。
 * 固定 [-1,1] 值域经 ndwiRampColor 着色；有效像元数 0 或非浏览器环境 → null。
 */
export function satelliteToDataURL(sat: SatelliteIndexResult, options: HeatmapImageOptions = {}): string | null {
  const { grid, cols, rows, validCount } = sat;
  if (validCount <= 0 || typeof document === 'undefined') return null;
  const scale = Math.max(1, options.scale ?? 8);
  const alpha = Math.max(0, Math.min(1, options.alpha ?? 0.55));

  // P0 性能：同一卫星栅格（bbox+尺寸+alpha+scale+数据指纹）重复生成 dataURL 是纯函数重活（64×64×8 缩放），
  // 缓存 20 份最近结果（地图重绘/切穴/开关时直接复用，不再重复 canvas 绘制）。
  // 数据指纹：validCount + 首尾有效值 + 中点值（评审 OPTIONAL——纯几何 key 无法区分同 bbox 不同 NDWI 值）
  let dataFp = `v${validCount}`;
  if (grid.length > 0) {
    const mid = Math.floor(grid.length / 2);
    const first = grid[0], last = grid[grid.length - 1], midV = grid[mid];
    dataFp += `|${Number.isNaN(first) ? 'n' : first.toFixed(2)}|${Number.isNaN(midV) ? 'n' : midV.toFixed(2)}|${Number.isNaN(last) ? 'n' : last.toFixed(2)}`;
  }
  const fp = `${sat.bounds?.join(',')}|${cols}x${rows}|a${alpha}|s${scale}|${dataFp}`;
  const hit = SATELLITE_DATAURL_CACHE.get(fp);
  if (hit) return hit;

  const small = document.createElement('canvas');
  small.width = cols;
  small.height = rows;
  const sctx = small.getContext('2d');
  if (!sctx) return null;
  const img = sctx.createImageData(cols, rows);
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    const o = i * 4;
    if (Number.isNaN(v)) {
      img.data[o + 3] = 0;
      continue;
    }
    const [r, g, b] = ndwiRampColor(v);
    img.data[o] = r;
    img.data[o + 1] = g;
    img.data[o + 2] = b;
    img.data[o + 3] = Math.round(alpha * 255);
  }
  sctx.putImageData(img, 0, 0);

  let result: string | null;
  if (scale === 1) {
    result = small.toDataURL('image/png');
  } else {
    const big = document.createElement('canvas');
    big.width = cols * scale;
    big.height = rows * scale;
    const bctx = big.getContext('2d');
    if (!bctx) {
      result = small.toDataURL('image/png');
    } else {
      bctx.imageSmoothingEnabled = true;
      bctx.imageSmoothingQuality = 'high';
      bctx.drawImage(small, 0, 0, big.width, big.height);
      result = big.toDataURL('image/png');
    }
  }
  if (result) {
    SATELLITE_DATAURL_CACHE.set(fp, result);
    if (SATELLITE_DATAURL_CACHE.size > 20) {
      const oldest = SATELLITE_DATAURL_CACHE.keys().next().value;
      if (oldest) SATELLITE_DATAURL_CACHE.delete(oldest);
    }
  }
  return result;
}

/** satelliteToDataURL 结果缓存（LRU 近似：超 20 份淘汰最旧一份） */
const SATELLITE_DATAURL_CACHE = new Map<string, string>();

/** 卫星指数地理范围 → Leaflet bounds [[南,西],[北,东]]（栅格结构同热区） */
export function satelliteLeafletBounds(sat: SatelliteIndexResult): [[number, number], [number, number]] {
  const [minLng, minLat, maxLng, maxLat] = sat.bounds;
  return [[minLat, minLng], [maxLat, maxLng]];
}

/** 渲染卫星指数叠加到 Leaflet（调用方负责移除）；数据无效返回 null */
export function renderSatelliteLeaflet(L: any, sat: SatelliteIndexResult, options: HeatmapImageOptions = {}): any {
  const url = satelliteToDataURL(sat, options);
  if (!url) return null;
  return L.imageOverlay(url, satelliteLeafletBounds(sat) as any, {
    opacity: 1,
    interactive: false,
    zIndex: 370, // 低于热区（380）与标注（400）
  });
}

/**
 * 渲染热区到 Leaflet 地图，返回 ImageOverlay（调用方负责移除）。
 * 数据无效时返回 null。
 */
export function renderHeatmapLeaflet(L: any, heatmap: XueHeatmapResult, options: HeatmapImageOptions = {}): any {
  const url = heatmapToDataURL(heatmap, options);
  if (!url) return null;
  return L.imageOverlay(url, heatmapLeafletBounds(heatmap) as any, {
    opacity: 1, // 透明度已烘焙进像素 alpha
    interactive: false,
    zIndex: 380, // 低于标注 pane（400），不遮挡矢量标注
  });
}

const ML_HEATMAP_SOURCE = 'fs-xue-heatmap';
const ML_HEATMAP_LAYER = 'fs-xue-heatmap-layer';

/**
 * 渲染热区到 MapLibre 地图（V2.1）：image source + raster layer。
 * 重复调用时先移除旧层；数据无效时仅清理。返回是否已添加。
 */
export function renderHeatmapMapLibre(map: any, heatmap: XueHeatmapResult | undefined, options: HeatmapImageOptions = {}): boolean {
  try {
    if (map.getLayer(ML_HEATMAP_LAYER)) map.removeLayer(ML_HEATMAP_LAYER);
    if (map.getSource(ML_HEATMAP_SOURCE)) map.removeSource(ML_HEATMAP_SOURCE);
  } catch {
    // 样式未就绪时忽略
  }
  if (!heatmap) return false;
  const url = heatmapToDataURL(heatmap, options);
  if (!url) return false;
  const [minLng, minLat, maxLng, maxLat] = heatmap.bounds;
  try {
    map.addSource(ML_HEATMAP_SOURCE, {
      type: 'image',
      url,
      coordinates: [
        [minLng, maxLat], // 左上（北西，与 grid row0=北侧对齐）
        [maxLng, maxLat], // 右上
        [maxLng, minLat], // 右下
        [minLng, minLat], // 左下
      ],
    });
    // 插在首个 symbol 层之下，避免遮挡文字标注
    const layers = map.getStyle()?.layers || [];
    const firstSymbol = layers.find((l: any) => l.type === 'symbol')?.id;
    map.addLayer({
      id: ML_HEATMAP_LAYER,
      type: 'raster',
      source: ML_HEATMAP_SOURCE,
      paint: { 'raster-opacity': 1, 'raster-resampling': 'linear' },
    }, firstSymbol);
    return true;
  } catch {
    return false;
  }
}
