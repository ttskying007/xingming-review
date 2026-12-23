/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 影像分析客户端（B3299）——调用服务端 `/api/imagery/analyze`（B3294/B3296 端点）
 *
 * 红线 6：影像出站全部在服务端（天地图瓦片由服务端取、解码、分类），本模块只发一次
 *   JSON 请求并接收结构化结果，浏览器零直连天地图。
 * 设计：失败静默返回 null（与 satellite_index 同款 F7 降级惯例），不阻塞阴宅主分析；
 *   带 60s 超时（服务端需取 1-9 张瓦片 + 解码，冷启动较慢）。
 */

export interface ImageryAnalysisResult {
  ok: boolean;
  method: 'rgb_heuristic';
  note: string;
  zoom: number;
  grid: number;
  pixelSizeM: number;
  mosaic: { width: number; height: number };
  /** B3302：拼贴覆盖经纬度 [west, south, east, north]——像素坐标→地图坐标换算 */
  coverageBbox?: [number, number, number, number];
  counts: { water: number; vegetation: number; builtUp: number; other: number };
  ratios: { water: number; vegetation: number; builtUp: number; other: number };
  shorelinePixels: number;
  nearestWaterEdge: { distanceM: number; bearingDeg: number; px: number; py: number } | null;
  ringWaterRatios: number[];
  ringRadiusM?: number;
  coverageRadiusM?: number;
  buildings?: {
    totalBlobs: number;
    sourceRatio: number;
    method: string;
    note: string;
    blobs: Array<{
      areaPx: number;
      bbox: { x0: number; y0: number; x1: number; y1: number };
      centroid: { x: number; y: number };
      sizeM: number;
      aspect: number;
    }>;
  };
  greenPatches?: {
    totalBlobs: number;
    blobs: Array<{ areaPx: number; sizeM: number; centroid: { x: number; y: number } }>;
  };
}

/** B3325：影像取数失败原因（供数据完整性卡区分「范围无数据」与「服务/网络失败」） */
export type ImageryFailureReason =
  | 'http_401'
  /**
   * B4197 — **402 = AI 视觉模型「额度用尽 / 未签到」**（用户反馈）。
   *
   * 由来：用户反馈"AI 视觉辅助失败：视觉请求失败（HTTP 402）：Daily check-in required to use free models"，
   * 而数据完整性卡显示的是「影像分析请求异常——稍后重试」—— **原因说错了**：
   * 402 不是"稍后会好"，而是**需要去 apinex.bond 签到**（运维动作）。
   * 原来 402 落进 `http_other`，用户只能反复重试。
   */
  | 'http_402'
  | 'http_5xx'
  | 'http_other'
  | 'not_ok'
  | 'timeout'
  | 'network';

let LAST_FAILURE: ImageryFailureReason | null = null;

/** 最近一次影像取数失败原因（成功/缓存命中时清空） */
export function getLastImageryFailure(): ImageryFailureReason | null {
  return LAST_FAILURE;
}

/** 清空失败原因（每次新分析开始时调用） */
export function clearLastImageryFailure(): void {
  LAST_FAILURE = null;
}

/** 进程内短期缓存（同点位 30 分钟内复用；影像时相以天计，30min 足够） */
const CACHE = new Map<string, { at: number; data: ImageryAnalysisResult }>();
const CACHE_TTL_MS = 30 * 60 * 1000;

function cacheKey(lat: number, lng: number, zoom: number, grid: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}@${zoom}/${grid}`;
}

/** 清空缓存（测试/切点用） */
export function clearImageryCacheForTests(): void {
  CACHE.clear();
}

/**
 * 获取影像分析结果。
 * @returns 失败/未启用 → null（调用方静默降级）
 */
export async function fetchImageryAnalysis(
  lat: number,
  lng: number,
  opts: { zoom?: number; grid?: number; token?: string | null; signal?: AbortSignal } = {},
): Promise<ImageryAnalysisResult | null> {
  const zoom = opts.zoom ?? 18;
  const grid = opts.grid ?? 2;
  const key = cacheKey(lat, lng, zoom, grid);
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    LAST_FAILURE = null;
    return hit.data;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(
      `/api/imagery/analyze?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}&zoom=${zoom}&grid=${grid}`,
      {
        signal: controller.signal,
        headers: opts.token ? { Authorization: `Bearer ${opts.token}` } : undefined,
      },
    );
    if (!res.ok) {
      LAST_FAILURE = res.status === 401 ? 'http_401'
        : res.status === 402 ? 'http_402'   // B4197：免费模型未签到/额度用尽，必须单独说
        : res.status >= 500 ? 'http_5xx' : 'http_other';
      return null;
    }
    const data = (await res.json()) as ImageryAnalysisResult;
    if (!data || data.ok !== true) {
      LAST_FAILURE = 'not_ok';
      return null;
    }
    LAST_FAILURE = null;
    CACHE.set(key, { at: Date.now(), data });
    return data;
  } catch (err) {
    // 网络/超时/中止 → 静默降级（F7 惯例），但记录原因供诚实标注
    LAST_FAILURE = (err as { name?: string })?.name === 'AbortError' ? 'timeout' : 'network';
    return null;
  } finally {
    clearTimeout(timeout);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}
