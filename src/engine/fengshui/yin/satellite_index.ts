/**
 * 卫星指数栅格（NDWI/NDVI）—— M3-T3.1
 *
 * 设计约束（spec §4.2 / §5.1 F7）：
 * - 免 key 源优先（社区 WMS/WMTS），可用性无保证：4xx/网络异常静默返回 null，
 *   不重试（防拖慢），调用方降级为纯 DEM 水网 / 不渲染
 * - 瓦片获取在 yin_analysis_worker 内执行（不阻塞主线程）
 * - 栅格结构与 computeXueHeatmap 同模式（ImageOverlay/raster 叠加）：
 *   { grid: Float32Array, cols, rows, bounds, min, max, validCount }
 *
 * 指数公式（归一化差，分母 0 → NaN 无效像元）：
 *   NDWI = (G - NIR) / (G + NIR)    水体：>0（green 反射高于近红外）
 *   NDVI = (NIR - R) / (NIR + R)    植被：>0（近红外反射高于红光）
 */

/**
 * B4310 —— geotiff 改为**函数内动态 import**。
 *
 * 原因：`geotiff` 依赖 `web-worker`，而 `web-worker` 在 **worker_threads 线程里加载即崩**
 * （`Cannot destructure property 'mod' of workerData`）⇒ 阴宅一旦搬进 Node worker，
 * 静态 import 会让 worker 启动就 exit 1（实测 `[engine_pool] worker 异常 … worker exit 1`）。
 * 这里只有 TIFF 解码用到它，动态化后 worker 加载期不再触碰该包。
 */

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

/** 卫星指数类型 */
export type SatelliteIndexType = 'ndwi' | 'ndvi';

/** 卫星指数栅格结果（对齐 xue_heatmap 栅格模式） */
export interface SatelliteIndexResult {
  /** 指数栅格（rows*cols 行主序，值域 ~[-1,1]，NaN=无效像元） */
  grid: Float32Array;
  /** 栅格列数 */
  cols: number;
  /** 栅格行数 */
  rows: number;
  /** 地理范围 [minLng, minLat, maxLng, maxLat]（透传请求 bbox） */
  bounds: [number, number, number, number];
  /** 有效像元最小值（全无效时为 NaN） */
  min: number;
  /** 有效像元最大值（全无效时为 NaN） */
  max: number;
  /** 有效像元数 */
  validCount: number;
}

/** 卫星指数获取选项 */
export interface SatelliteIndexOptions {
  /** WMS 服务基址（默认 io.biodiversity.ro 社区源，免 key） */
  baseUrl?: string;
  /** WMS 图层名（按部署源配置；源可用性无保证，失败静默降级） */
  layers?: string;
  /** GetMap 输出边长（像素，默认 64；64×64 单波段 ≈16KB） */
  size?: number;
  /** 中止信号（超时控制） */
  signal?: AbortSignal;
}

// ═══════════════════════════════════════
// 常量与内部辅助
// ═══════════════════════════════════════

/** 各指数所需波段（请求与汇总顺序固定） */
const BAND_PLAN: Record<SatelliteIndexType, Array<'green' | 'nir' | 'red'>> = {
  ndwi: ['green', 'nir'],
  ndvi: ['green', 'nir', 'red'],
};

const DEFAULT_BASE_URL = 'https://io.biodiversity.ro/geoserver/wms';
const DEFAULT_LAYERS = 'sentinel2_ndwi';
const DEFAULT_SIZE = 64;

/** F7 水体判定阈值：NDWI > 0.1 视为水体（栅格有效像元值域 ~[-1,1]） */
export const NDWI_WATER_THRESHOLD = 0.1;

// B1412：成功结果进程内 TTL 缓存（24h；Sentinel-2 5 天重访，24h 陈旧窗口合理）
const SAT_INDEX_CACHE = new Map<string, { result: SatelliteIndexResult; ts: number }>();
const SAT_INDEX_CACHE_TTL = 24 * 60 * 60 * 1000;
const SAT_INDEX_CACHE_MAX = 50;

/**
 * B3769 — **上游死掉之后，每次分析还在为它付 3–8 秒**。
 *
 * 实测（2026-10-26，`details.osmTimings`）：`ndwi 3,243ms / ndvi 7,662ms` ——
 * 而 NDWI/NDVI 的上游 `io.biodiversity.ro` **DNS 根本解析不了**（curl exit 6），
 * 也就是说这几秒钟买到的永远是 null，`satelliteWaterCross` 恒 `unavailable`。
 *
 * 判据：**「这个源现在不通」是源的属性**（与 B3766 的 OSM 通道同款），失败**两次**后进入冷却
 * （默认 30 分钟），冷却期内直接返回 null 不再出站；到点自动恢复重试。
 * 冷却期内的"跳过"要能看见：`getSatelliteSourceHealth()` 暴露给 `/api/health.satelliteIndex`。
 */
const SAT_SOURCE_FAIL_COOLDOWN_MS = (() => {
  const n = Number(process.env.SAT_INDEX_FAIL_COOLDOWN_MS ?? 30 * 60 * 1000);
  return Number.isFinite(n) && n >= 0 && n <= 24 * 3600 * 1000 ? n : 30 * 60 * 1000;
})();
const SAT_SOURCE_FAIL_THRESHOLD = 2;
let satConsecutiveFailures = 0;
let satCooldownUntil = 0;
let satCooldownSkips = 0;
let satLastReason = '';
/**
 * B4779 —— **「刚抖动」与「已死很久」要能分开**（B4212 口径：常显提示等于没信息量）。
 * 首次失败时记时刻，成功一次即清空；巡检据此说「已持续 N 分钟」而不是每次都说同一句。
 */
let satFirstFailureAt = 0;

/** 卫星指数源健康快照（只读、不判失败；供 `/api/health.satelliteIndex`） */
export function getSatelliteSourceHealth(): {
  available: boolean; cooldownUntil: number; resumeInSec: number;
  consecutiveFailures: number; threshold: number; skipped: number; lastReason: string; cooldownMs: number;
  /** 本次连续失败已持续多久（毫秒；`0` = 当前可用）。B4779 */
  downSinceMs: number;
} {
  const now = Date.now();
  return {
    available: satCooldownUntil <= now,
    cooldownUntil: satCooldownUntil > now ? satCooldownUntil : 0,
    resumeInSec: satCooldownUntil > now ? Math.ceil((satCooldownUntil - now) / 1000) : 0,
    consecutiveFailures: satConsecutiveFailures,
    threshold: SAT_SOURCE_FAIL_THRESHOLD,
    skipped: satCooldownSkips,
    lastReason: satLastReason,
    cooldownMs: SAT_SOURCE_FAIL_COOLDOWN_MS,
    downSinceMs: satCooldownUntil > now && satFirstFailureAt > 0 ? Math.max(0, now - satFirstFailureAt) : 0,
  };
}

/** 仅测试用：清空失败计数与冷却 */
export function resetSatelliteSourceHealthForTest(): void {
  satConsecutiveFailures = 0;
  satCooldownUntil = 0;
  satCooldownSkips = 0;
  satLastReason = '';
  satFirstFailureAt = 0;
}

/** 单波段栅格（数据 + 尺寸） */
interface BandRaster {
  data: Float32Array;
  width: number;
  height: number;
}

/** 拉取单波段并解析为 Float32 栅格；非 2xx/解析异常 → null（静默，不重试） */
async function fetchBand(
  bbox: [number, number, number, number],
  band: string,
  opts: Required<Omit<SatelliteIndexOptions, 'signal'>>,
  signal?: AbortSignal,
): Promise<BandRaster | null> {
  try {
    // B2526：优先走服务端 NDWI 代理（红线 6：地理出站收编服务端唯一通道）。
    // B2848：移除 404/502 时回退直连 WMS 的旧兑底——直连破坏红线 6（外部 WMS
    // 不应出现在浏览器网络栈），且服务端代理失败（上游不可用/参数拒绝）时直连同样
    // 无保证，兑底无收益；非 2xx 直接 return null（设计内静默降级路径，调用方 null 不缓存可重试）。
    const [w, s, e, n] = bbox;
    // B3755：**相对路径在 Node 里直接抛错**（`Failed to parse URL`），而这里 catch 后 return null，
    // 表现为"1ms 就返回无数据"——NDWI/NDVI 因此在服务端**恒空**，"卫星水体交叉校验"一直空转
    // （与 B3750 的 OSM 代理同一个坑，第二次遇到）。服务端必须用绝对回环 URL。
    const proxied = selfUrl(`/api/dem/ndwi?bbox=${w},${s},${e},${n}&width=${opts.size}&height=${opts.size}&bands=${band}`);
    const res = await fetch(proxied, { signal });
    if (!res.ok) return null;
    const { fromArrayBuffer } = await import('geotiff');   // B4310：见文件头说明
    const tiff = await fromArrayBuffer(await res.arrayBuffer());
    const image = await tiff.getImage();
    const raster = await image.readRasters();
    // readRasters 未指定 samples 时返回 { [sample]: TypedArray, ... }
    const sample = (raster as unknown as Record<number, ArrayLike<number>>)[0];
    return {
      data: Float32Array.from(sample ?? []),
      width: image.getWidth(),
      height: image.getHeight(),
    };
  } catch {
    return null;
  }
}

// ═══════════════════════════════════════
// 纯函数指数计算
// ═══════════════════════════════════════

/**
 * 单像元指数计算。
 * NDWI：red 参忽略；NDVI：green 参忽略（签名统一便于栅格逐点调用）。
 * 分母 0 或输入 NaN → NaN（无效像元）。
 */
export function computeIndexValue(
  green: number,
  nir: number,
  red: number | null,
  type: SatelliteIndexType,
): number {
  if (type === 'ndwi') {
    const denom = green + nir;
    return denom === 0 ? NaN : (green - nir) / denom;
  }
  const r = red ?? 0;
  const denom = nir + r;
  return denom === 0 ? NaN : (nir - r) / denom;
}

/**
 * 逐像元栅格指数计算（输出长度 = 输入共同长度，输入 NaN 保持）。
 * @param green 绿波段（NDWI 必需；NDVI 忽略取值但长度对齐）
 * @param nir 近红外波段（两者必需）
 * @param red 红波段（仅 NDVI 使用；NDWI 传 null）
 */
export function computeSatelliteIndex(
  green: Float32Array,
  nir: Float32Array,
  red: Float32Array | null,
  type: SatelliteIndexType,
): Float32Array {
  const n = Math.min(green.length, nir.length);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = computeIndexValue(green[i], nir[i], red?.[i] ?? null, type);
  }
  return out;
}

/**
 * 坐标 → 栅格像元采样（行主序，row 0 = 北侧 maxLat，与 xue_heatmap 同向）。
 * 越界（含恰好落在最东/最南边界外）→ NaN；无效像元（NaN）保持透传。
 */
export function sampleSatelliteIndex(
  result: SatelliteIndexResult,
  lat: number,
  lng: number,
): number {
  const [minLng, minLat, maxLng, maxLat] = result.bounds;
  const col = Math.floor(((lng - minLng) / (maxLng - minLng)) * result.cols);
  const row = Math.floor(((maxLat - lat) / (maxLat - minLat)) * result.rows);
  if (col < 0 || col >= result.cols || row < 0 || row >= result.rows) return NaN;
  return result.grid[row * result.cols + col];
}

// ═══════════════════════════════════════
// 真实源获取（worker 内调用）
// ═══════════════════════════════════════

/**
 * 获取卫星指数栅格。
 * - 各波段并行请求，任一波段 4xx/网络/解析失败 → 整体 null（不返回半成品，不重试）
 * - 成功 → SatelliteIndexResult（bounds 透传请求 bbox）
 */
import { selfUrl } from '../../../utils/self_url.ts';

import { recordAndFlush } from '../../audit/fallback_log.ts';

export async function fetchSatelliteIndex(
  bbox: [number, number, number, number],
  index: SatelliteIndexType,
  opts: SatelliteIndexOptions = {},
): Promise<SatelliteIndexResult | null> {
  // B1412：成功结果进程内 TTL 缓存（24h，键=bbox 5 位小数+index+layers+size）——
  // 卫星影像波段（Sentinel-2 5 天重访）属低频变化栅格，原实现无缓存，每次 uncached
  // 阴宅请求都重拉 3 波段 GeoTIFF（3 次网络往返），是 /api/fengshui/yin avg 14s/max 154s
  // 的服务端可优化项之一（20260919-22 user_activity 实录）。null 失败不缓存（不重试口径不变，
  // 下次请求仍可重试）；缓存命中返回浅拷贝前结果（grid 为 Float32Array 引用共享，消费方只读）。
  const cacheKey = `satidx:${index}:${bbox.map((v) => v.toFixed(5)).join(',')}:${opts.layers ?? 'DEF'}:${opts.size ?? 'DEF'}`;
  const cachedHit = SAT_INDEX_CACHE.get(cacheKey);
  if (cachedHit && Date.now() - cachedHit.ts < SAT_INDEX_CACHE_TTL) return cachedHit.result;
  if (cachedHit) SAT_INDEX_CACHE.delete(cacheKey);
  // B2893：bbox 有效性守卫——与 B2826（调用侧有限性）互补的最后一道防线：
  // 乱序/退化/出界 bbox（如缓存回放损坏、自定义边界计算溢出）此前会发出注定 400
  // 的无效出站（服务端 west>=east/south>=north/经纬度范围校验），10-11 实录 ×22。
  // 守卫后静默返回 null（设计内降级，调用方 null 不缓存可重试）。
  const [w0, s0, e0, n0] = bbox;
  if (![w0, s0, e0, n0].every(Number.isFinite) || w0 >= e0 || s0 >= n0 ||
    w0 < -180 || e0 > 180 || s0 < -85 || n0 > 85) {
    return null;
  }
  // B3769：源级冷却——上游整体不通时，别再让每次分析为它付 3–8 秒
  if (satCooldownUntil > Date.now()) {
    satCooldownSkips += 1;
    return null;
  }
  const o: Required<Omit<SatelliteIndexOptions, 'signal'>> = {
    baseUrl: opts.baseUrl ?? DEFAULT_BASE_URL,
    layers: opts.layers ?? DEFAULT_LAYERS,
    size: opts.size ?? DEFAULT_SIZE,
  };
  const plan = BAND_PLAN[index];
  const bands = await Promise.all(plan.map((b) => fetchBand(bbox, b, o, opts.signal)));
  if (bands.some((b) => b === null)) {
    // B3769：连续失败达到阈值 → 源级冷却（默认 30 分钟），冷却期内不再出站。
    satConsecutiveFailures += 1;
    if (satFirstFailureAt === 0) satFirstFailureAt = Date.now();   // B4779：记录「已死多久」的起点
    satLastReason = `${index.toUpperCase()} 栅格获取失败（连续 ${satConsecutiveFailures} 次）`;
    if (SAT_SOURCE_FAIL_COOLDOWN_MS > 0 && satConsecutiveFailures >= SAT_SOURCE_FAIL_THRESHOLD && satCooldownUntil <= Date.now()) {
      satCooldownUntil = Date.now() + SAT_SOURCE_FAIL_COOLDOWN_MS;
      // 冷却是"降级动作"，用 warn 记录（不许进 console.error → 不许污染 verify:prod 判据）
      console.warn(`[satidx] 卫星指数源连续失败 ${satConsecutiveFailures} 次 → 冷却 ${Math.round(SAT_SOURCE_FAIL_COOLDOWN_MS / 1000)}s 不再出站（B3769）`);
    }
    // B3755：**"没数据"和"根本拿不到"必须分得清**——原实现两者都返回 null，
    // 于是上游长期不可用也看不出来（实测上游 io.biodiversity.ro 已无法解析）。
    // 这里只打点一次（band 级不重复），供 /api/admin/audit/fallbacks 统计。
    recordAndFlush('yin-satidx', `卫星 ${index.toUpperCase()} 栅格不可用`, '跳过卫星交叉校验', bbox.map((v) => v.toFixed(4)).join(','));
    return null;
  }
  satConsecutiveFailures = 0;   // 成功一次即清零（冷却到点后能自然恢复）
  satFirstFailureAt = 0;        // B4779：恢复即重置「已死多久」
  const [green, nir, red] = bands as BandRaster[];

  const grid = computeSatelliteIndex(green.data, nir.data, red?.data ?? null, index);

  let min = NaN;
  let max = NaN;
  let validCount = 0;
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    if (Number.isNaN(v)) continue;
    if (validCount === 0) {
      min = v;
      max = v;
    } else {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    validCount++;
  }

  const result: SatelliteIndexResult = {
    grid,
    cols: green.width,
    rows: green.height,
    bounds: [bbox[0], bbox[1], bbox[2], bbox[3]],
    min,
    max,
    validCount,
  };
  SAT_INDEX_CACHE.set(cacheKey, { result, ts: Date.now() });
  if (SAT_INDEX_CACHE.size > SAT_INDEX_CACHE_MAX) {
    const oldest = SAT_INDEX_CACHE.keys().next().value;
    if (oldest) SAT_INDEX_CACHE.delete(oldest);
  }
  return result;
}

/** B1450：测试隔离钩子——清空进程级卫星指数缓存（yin_m3_satellite 失败路径测试需真实取数） */
export function clearSatelliteIndexCacheForTests(): void {
  SAT_INDEX_CACHE.clear();
}
