/**
 * P1-B1：分析 DEM（GLO-30）→ MapLibre 地形瓦片源
 *
 * 背景：MapLibre 3D 地形（Terrain3DView）原用 AWS Terrarium 全球瓦片（SRTM 类，
 * z≤15），与寻龙分析用的 Copernicus GLO-30（经应用服务端代理）是两套 DEM——
 * 同一块地山形不一致（"位置不准确/忽高忽低"观感）。
 *
 * 方案：当分析 DEM（demData）可用时注册 `dem://` 自定义协议，MapLibre 地形源
 * 从分析 DEM 双线性采样 + terrarium 编码生成瓦片——3D 地形与寻龙分析同源。
 * 零新依赖（canvas 原生 PNG 编码）；瓦片按 z/x/y 缓存。
 *
 * nodata 语义：瓦片与分析 DEM bbox 无交集 → 返回 null（MapLibre 视为无瓦片，
 * 该区域无地形起伏，显示平面——不影响分析范围外的浏览）。
 */

import type { DEMGrid } from '../../../engine/fengshui/yin/terrain';
import { sampleElevationAt } from '../../../engine/fengshui/yin/terrain';

/** 旧版 DEMGrid 格式（Terrain3DView 本地使用）：
 *   data: number[][]（row-major，lat 方向），bounds: [[minLat, minLng], [maxLat, maxLng]] */
interface DemGridOld { data: number[][]; bounds: [[number, number], [number, number]]; }

/** 统一 DEM 输入：引擎标准 DEMGrid（Float32Array + bbox）或旧版 DemGridOld（number[][] + bounds） */
export type DemInput = DEMGrid | DemGridOld;

/** 转换为标准 DEMGrid */
export function toDemGrid(dem: DemInput): DEMGrid {
  if ('bbox' in dem) {
    // 引擎 Float32Array 格式：校验 data 有效（OpenMeteo 失败可能 NaN 填充/空数组）
    const d = dem as DEMGrid;
    if (!d.data || d.data.length === 0 || d.width <= 0 || d.height <= 0) {
      throw new Error('DEM 数据不可用（data 为空）');
    }
    return d;
  }
  const old = dem as DemGridOld;
  const h = old.data?.length ?? 0;
  if (h === 0) throw new Error('DEM 数据不可用（data 为空）');
  const w = old.data[0]?.length ?? 0;
  if (w === 0) throw new Error('DEM 数据不可用（行宽为 0）');
  const flat = new Float32Array(h * w);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) flat[r * w + c] = old.data[r][c] ?? 0;
  const [minLat, minLng] = old.bounds[0];
  const [maxLat, maxLng] = old.bounds[1];
  const res = 111000 * (maxLat - minLat) / Math.max(h - 1, 1);
  return { data: flat, width: w, height: h, bbox: [minLng, minLat, maxLng, maxLat], resolution: res };
}

/** Web Mercator 瓦片 → bbox [west, south, east, north]（度） */
export function tileToBBox(x: number, y: number, z: number): [number, number, number, number] {
  const n = Math.pow(2, z);
  const lonW = (x / n) * 360 - 180;
  const lonE = ((x + 1) / n) * 360 - 180;
  const latN = (Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180) / Math.PI;
  const latS = (Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 1) / n))) * 180) / Math.PI;
  return [lonW, latS, lonE, latN];
}

/** terrarium 编码（MapLibre encoding:'terrarium'，解码 h = R*256 + G + B/256 - 32768） */
export function terrariumEncode(elev: number): [number, number, number] {
  const e = Math.max(-32768, Math.min(32767, elev)) + 32768;
  const r = Math.floor(e / 256);
  const g = Math.floor(e) % 256;
  const b = Math.floor((e - Math.floor(e)) * 256);
  return [Math.max(0, Math.min(255, r)), Math.max(0, Math.min(255, g)), Math.max(0, Math.min(255, b))];
}

/** 瓦片缓存（z|x|y → ArrayBuffer） */
const tileCache = new Map<string, ArrayBuffer>();
const TILE_CACHE_MAX = 96;
const DEM_TILE_SIZE = 256;

/** 同步生成的空白 terrarium 瓦片 buffer（1×1 PNG，全 0 高程；handler 失败兜底，防 MapLibre null.data） */
const emptyDemTileBuffer: ArrayBuffer = (() => {
  // 最小合法 1×1 PNG（terrarium 0m = [128,0,0]）——不可用 canvas 同步场景
  const PNG_1x1_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  try {
    if (typeof atob === 'function') {
      const bin = atob(PNG_1x1_BASE64);
      const buf = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      return buf.buffer as ArrayBuffer;
    }
  } catch { /* 回退空缓冲 */ }
  return new ArrayBuffer(0);
})();

/** 生成合法空白 terrarium 瓦片（全 0 高程 = 海平面；避免 MapLibre 解码 null 崩 `null.data`） */
async function emptyDemTile(size: number): Promise<ArrayBuffer> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new ArrayBuffer(0);
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    img.data[i * 4] = 128; // terrarium 0m = [128,0,0]
    img.data[i * 4 + 1] = 0;
    img.data[i * 4 + 2] = 0;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return new ArrayBuffer(0);
  return blob.arrayBuffer();
}

/** 从分析 DEM 生成 256×256 terrarium PNG（bbox 无交集返回空白瓦片，不返回 null 防 MapLibre 崩） */
export async function encodeDemTile(
  dem: DEMGrid,
  x: number,
  y: number,
  z: number,
): Promise<ArrayBuffer | null> {
  const key = `${z}|${x}|${y}`;
  const hit = tileCache.get(key);
  if (hit) return hit;
  const [w, s, e2, n2] = tileToBBox(x, y, z);
  const [dW, dS, dE, dN] = dem.bbox;
  // 瓦片完全在 DEM bbox 外：返回合法空白瓦片（避免 MapLibre 解码 null 崩 `null.data`）
  if (w >= dE || e2 <= dW || s >= dN || n2 <= dS) {
    try {
      return await emptyDemTile(DEM_TILE_SIZE);
    } catch {
      return emptyDemTileBuffer;
    }
  }

  const SIZE = DEM_TILE_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return emptyDemTileBuffer;
  const img = ctx.createImageData(SIZE, SIZE);
  const clat = (py: number) => n2 - ((n2 - s) * py) / (SIZE - 1);
  const clng = (px: number) => w + ((e2 - w) * px) / (SIZE - 1);
  for (let py = 0; py < SIZE; py++) {
    const lat = clat(py);
    for (let px = 0; px < SIZE; px++) {
      const lng = clng(px);
      const elev = sampleElevationAt(dem, lat, lng, NaN);
      const idx = (py * SIZE + px) * 4;
      if (Number.isFinite(elev)) {
        const [r, g, b] = terrariumEncode(elev);
        img.data[idx] = r;
        img.data[idx + 1] = g;
        img.data[idx + 2] = b;
      } else {
        // DEM bbox 边缘之外的像素：用 0 编码（-32768m）会被渲染成深坑——改为邻近有效值
        // 简化：钳到 DEM 边界格点（sampleElevationAt 内部已钳制，不会 NaN）；
        // 这里 NaN 仅出现在 DEM 数据本身含 NaN 格点（罕见），按 0 处理。
        img.data[idx] = 0;
        img.data[idx + 1] = 0;
        img.data[idx + 2] = 0;
      }
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return emptyDemTileBuffer;
  const buf = await blob.arrayBuffer();
  if (tileCache.size >= TILE_CACHE_MAX) {
    const first = tileCache.keys().next().value;
    if (first) tileCache.delete(first);
  }
  tileCache.set(key, buf);
  return buf;
}

/** 清空瓦片缓存（DEM 更新时调用） */
export function clearDemTileCache(): void {
  tileCache.clear();
}

/**
 * 注册 dem:// 协议到 MapLibre（分析 DEM 可用时调用）。
 * 返回清理函数（组件卸载时调用）。
 */
export function registerDemProtocol(
  maplibregl: any,
  dem: DEMGrid,
): () => void {
  const protocol = 'dem';
  const handler = (params: { url: string; type: string }): Promise<{ data: ArrayBuffer } | null> | null => {
    try {
      // url 形如 dem://{z}/{x}/{y}.png
      const m = /dem:\/\/(\d+)\/(\d+)\/(\d+)\.png/.exec(params.url);
      if (!m) return null;
      const z = Number(m[1]);
      const x = Number(m[2]);
      const y = Number(m[3]);
      // 永不返回 null：失败/bbox 外均回退空白 terrarium 瓦片（MapLibre 解码 null 会报 `null.data`）
      return encodeDemTile(dem, x, y, z).then((data) => ({ data: data ?? emptyDemTileBuffer }));    } catch {
      return null;
    }
  };
  maplibregl.addProtocol(protocol, handler);
  return () => {
    try {
      maplibregl.removeProtocol(protocol);
    } catch {
      // 忽略移除失败
    }
  };
}

/** 分析 DEM 存在时的地形源 tiles（dem:// 优先，回退 Terrarium 全球瓦片） */
export function demTerrainTiles(demAvailable: boolean, fallback: string[]): string[] {
  return demAvailable ? ['dem://{z}/{x}/{y}.png'] : fallback;
}
