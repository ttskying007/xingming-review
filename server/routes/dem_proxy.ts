/**
 * DEM 代理路由 — Copernicus GLO-30 高程数据服务端通道
 *
 * 背景：Copernicus DEM (GLO-30) 以 Cloud-Optimized GeoTIFF 公开于 AWS
 * （https://copernicus-dem-30m.s3.amazonaws.com，官方 Open Data 注册），
 * 30m 全球覆盖、垂直精度 ±4m、支持 HTTP Range 读取；
 * 但桶未配置 CORS 头，浏览器直连被拦截 —— 本路由在服务端解析 COG
 * （Node 端无 CORS 限制），按 bbox 读取窗口并双线性重采样后以 JSON 返回，
 * 客户端 dem_client 将其作为高精度数据源接入现有缓存/降级链。
 *
 * 数据瓦片：1°×1° 一张 COG（3600×3600 像素 @ 30m），命名
 *   Copernicus_DSM_COG_10_{LATBAND}_{LONBAND}_DEM/Copernicus_DSM_COG_10_{LATBAND}_{LONBAND}_DEM.tif
 *   LATBAND: N39_00 / S05_00；LONBAND: E116_00 / W072_00（band = floor(坐标)）
 *
 * 落盘缓存（阶段四，决策记录）：
 * - key = sha1(量化bbox | 分辨率bucket | width | height)：bbox 各边量化为 0.002°（≈220m）
 *   网格（west/south 向下、east/north 向上取整，量化区域 ⊇ 请求区域），分辨率 bucket = 就近 10m；
 *   阴宅两段式扩框（useYinAnalysis）重叠 bbox 量化后同 key → 命中零出站复用；
 * - 落盘内容恒为「量化 bbox 网格」（server/data/dem_cache/{key}.json，TTL 30 天）：
 *   命中时对请求 bbox 二次双线性重采样再返回 —— 客户端 dem_client 按自身请求 bbox 定位
 *   elevations 网格（非响应 bbox），量化内容直接透传会导致网格错位，二次重采样保证响应语义不变；
 * - 写失败仅降级不阻断；COG 解析失败 30min 冷却保留；
 * - 定时清扫 1h（TTL 过期删除），unref() 不阻塞退出。
 *
 * 端点：GET /api/dem/copernicus?west=&south=&east=&north=&width=&height=
 * 响应：{ ok, width, height, bbox, resolution, validRate, elevations, cache: 'hit'|'miss' }
 * 说明：无鉴权依赖（数据为公开地理信息，非 PII；与客户资料路由不同）。
 */

import { Router, type Request, type Response } from 'express';
import { getTile } from './tile_proxy.ts';
import {
  classifyTilePixels, buildMosaic, waterEdgeFromMask, ringWaterRatiosFromMask,
  detectBlobs, builtUpMask, vegetationMask, extractRoadSegments,
} from '../imagery_analysis.ts';
import { fromUrl, fromCustomClient, BaseClient, BaseResponse, type GeoTIFFImage } from 'geotiff';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { withDeadlineFactory } from '../lib/deadline_race.ts';

/** undici 原生 fetch（不读 HTTPS_PROXY/HTTP_PROXY 环境变量）——部署机全局代理不稳定时，
 *  Copernicus COG（AWS S3 公开桶）出站直连，避免代理抖动导致 502/524。
 *  B2455 修复：server.ts 启动时 `setGlobalDispatcher(new ProxyAgent(HTTPS_PROXY))` 会覆盖
 *  undici 全局 dispatcher，裸 undiciFetch 同样被劫持到不稳定代理，直连意图被架空（用户
 *  2026-10-07 17:23-17:30 实录 /api/dem/copernicus 502×7，同窗口 clash 抖动）。此处改用
 *  per-request `dispatcher: new Agent()` 显式直连，绕过全局 ProxyAgent；配合 L148 临时
 *  替换 globalThis.fetch 供 geotiff 内部 FetchClient 使用，链路全程真直连。部署机若需
 *  经代理出站，DEM 路由不受 OUTBOUND_PROXY_URL 影响（AWS S3 公开桶全国可直连）。 */
let directAgent: unknown;
async function directFetch(url: string, init?: RequestInit): Promise<Response> {
  const undici = await import('undici');
  if (!directAgent) directAgent = new undici.Agent({ connect: { timeout: 10_000 } });
  return (undici.fetch as unknown as (u: string, i?: RequestInit & { dispatcher?: unknown }) => Promise<Response>)(
    url, { ...init, dispatcher: directAgent },
  );
}

/**
 * B3775 — **COG 冷开是"多次串行 range 请求"，每次 2–4 秒**。
 *
 * 实测（2026-10-27）：`/api/dem/copernicus` 冷启动 **43.6s → 502**
 * （`overview 读取超时` + `readRasters 超时`），同一 bbox 第二次 7.9s → 200；
 * 单个 256KB range 直连 3.8s / 走代理 2.2s。也就是说一次冷开要叠 5–10 次 range 往返。
 *
 * 两件事：
 * 1. **同一 URL 的 range 结果缓存**（≤2MB/条，10 分钟，总上限 96MB）——冷开至少要跑两遍
 *    （`getImage()` 判元数据 + `readOverview()` 再开一次），第二遍不该再出站；
 * 2. **同一瓦片的 GeoTIFF 对象复用**（原来 `readOverview` 里又 `tiffLoader(url)` 开一次）。
 */
const RANGE_CACHE_MAX_BYTES = 96 * 1024 * 1024;
/**
 * B3790：单条上限 **2MB → 4MB**（可用 `DEM_RANGE_ENTRY_MAX_MB` 覆盖）。
 *
 * 起因：B3789 把缓存接到了全部读之后，`DEM_RANGE_DEBUG=1` 的实测日志显示
 * 「第二遍请求同样 6 条 range，却只有 2 条 HIT」——
 * 命中的是 `bytes=35370702-36618136`（1.25MB）与 `36618145-37874310`（1.26MB），
 * 而 4 条未命中的都是 **2.2–2.4MB 的 COG 块读**，正好卡在旧上限 2MB 之外 ⇒ 根本没入缓存。
 * 也就是说："单条上限"这个常量把**最常见的那类请求**排除掉了 —— 上限要按真实请求体量标定，
 * 不是按"看数字觉得安全"拍。
 */
const RANGE_ENTRY_MAX_BYTES = (() => {
  const mb = Number(process.env.DEM_RANGE_ENTRY_MAX_MB ?? 4);
  return Number.isFinite(mb) && mb > 0 && mb <= 64 ? Math.floor(mb * 1024 * 1024) : 4 * 1024 * 1024;
})();
const RANGE_CACHE_TTL_MS = 10 * 60 * 1000;
const rangeCache = new Map<string, { buf: ArrayBuffer; t: number }>();
let rangeCacheBytes = 0;
let rangeCacheHits = 0;
let rangeCacheLookups = 0;
/**
 * B3991 — 端点级熔断状态（供 `/api/health.demProxy` 透出）。
 * 为什么必须可见：B3990 的收益是「失败时从 25s 降到 7ms」，但如果运维看不到
 * `breakRemainSec`，就分不清「上游好了」与「熔断还没到期」——观测不到就等于没有（B3791 口径）。
 */
export function getDemEndpointBreakerState(): {
  failStreak: number;
  breakRemainSec: number;
  threshold: number;
  windowSec: number;
} {
  const remain = Math.max(0, endpointBreakUntil - Date.now());
  return {
    failStreak: endpointFailStreak,
    breakRemainSec: Math.ceil(remain / 1000),
    threshold: ENDPOINT_BREAK_THRESHOLD,
    windowSec: Math.round(ENDPOINT_BREAK_MS / 1000),
  };
}

/**
 * B4721 —— **瓦片级失败冷却**：某些 COG range 读取在本机到 S3 的链路上必然超时
 * （实测 bbox 110.05–110.25E / 23.16–23.35N → tile `N23E110` 的 `readRasters` 25s 超时，
 * 45s 预算同样失败）。此前每次请求都要**重新等满预算**（25s）才 502，用户白等。
 * 现记 10 分钟冷却：冷却期内该瓦片直接判失败（毫秒级），让客户端尽早走 terrarium 兜底。
 */
const tileFailUntil = new Map<string, number>();
const tileFailReason = new Map<string, string>();

export function demTileFailCooldownMs(): number {
  const v = Number(process.env.DEM_TILE_FAIL_COOLDOWN_MS ?? 600_000);
  return Number.isFinite(v) && v > 0 ? v : 600_000;
}

export function demTileFailCooldownState(): { entries: number; nextResumeSec: number | null } {
  const now = Date.now();
  let next: number | null = null;
  for (const until of tileFailUntil.values()) {
    if (until > now) next = next == null ? until : Math.min(next, until);
  }
  return {
    entries: [...tileFailUntil.values()].filter((u) => u > now).length,
    nextResumeSec: next == null ? null : Math.ceil((next - now) / 1000),
  };
}

/** B4725：测试钩子——模拟"该瓦片刚失败"，并查询冷却状态（行为锁用；生产代码不调用） */
export function markDemTileFailedForTest(tileKey: string, reason = 'test'): void {
  markDemTileFailed(tileKey, reason);
}

export function isDemTileCoolingForTest(tileKey: string): boolean {
  return (tileFailUntil.get(tileKey) ?? 0) > Date.now();
}

export function resetDemTileFailCooldownForTest(): void {
  tileFailUntil.clear();
  tileFailReason.clear();
}

function markDemTileFailed(tileKey: string, reason: string): void {
  tileFailUntil.set(tileKey, Date.now() + demTileFailCooldownMs());
  tileFailReason.set(tileKey, reason);
}

export function getRangeCacheStats(): { entries: number; bytes: number; hits: number; lookups: number } {
  return { entries: rangeCache.size, bytes: rangeCacheBytes, hits: rangeCacheHits, lookups: rangeCacheLookups };
}
/** 仅测试用：清空 range 缓存 */
export function clearRangeCacheForTest(): void { rangeCache.clear(); rangeCacheBytes = 0; rangeCacheHits = 0; rangeCacheLookups = 0; }

/**
 * B3776 — **缓存键必须能读到 geotiff 真实发的 Range 头**。
 *
 * B3775 首版只按普通对象取 `headers['Range']`，而 geotiff 内部可能用 `Headers` 实例/小写键
 * → 键恒为 null → 缓存从来没生效过（部署后冷启动仍是 43.9s、暖 17.9s，与修复前无差别）。
 * 统一走大小写无关的取值函数。
 */
function headerValue(headers: unknown, name: string): string | null {
  if (!headers) return null;
  const h = headers as { get?: (n: string) => string | null };
  if (typeof h.get === 'function') {
    const v = h.get(name);
    if (v) return v;
  }
  const lower = name.toLowerCase();
  for (const k of Object.keys(headers as Record<string, unknown>)) {
    if (k.toLowerCase() === lower) {
      const v = (headers as Record<string, unknown>)[k];
      return v == null ? null : String(v);
    }
  }
  return null;
}

function rangeKey(url: string, range?: string | null): string | null {
  if (!range) return null;
  return `${url}|${range}`;
}

function rangeCachePut(key: string, buf: ArrayBuffer): void {
  if (buf.byteLength > RANGE_ENTRY_MAX_BYTES) return;
  const prev = rangeCache.get(key);
  if (prev) rangeCacheBytes -= prev.buf.byteLength;
  rangeCache.set(key, { buf, t: Date.now() });
  rangeCacheBytes += buf.byteLength;
  // 超限按插入顺序淘汰（Map 保序）
  while (rangeCacheBytes > RANGE_CACHE_MAX_BYTES) {
    const first = rangeCache.keys().next().value;
    if (!first) break;
    const e = rangeCache.get(first);
    if (e) rangeCacheBytes -= e.buf.byteLength;
    rangeCache.delete(first);
  }
}

/** 测试注入：替换底层直连 fetch（行为锁用；生产恒为 null） */
let directFetchOverride: ((url: string, init?: RequestInit) => Promise<globalThis.Response>) | null = null;
export function setDirectFetchForTest(fn: ((url: string, init?: RequestInit) => Promise<globalThis.Response>) | null): void {
  directFetchOverride = fn;
}
/** 测试注入：直接调用带缓存的 geotiff fetch */
export function cachingGeoTiffFetchForTest(): typeof fetch { return cachingGeoTiffFetch; }

/** geotiff 内部用的 fetch：直连 + range 结果缓存（仅 Copernicus COG 生效） */
const cachingGeoTiffFetch = (async (input: string | URL | globalThis.Request, init?: RequestInit): Promise<globalThis.Response> => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const range = headerValue(init?.headers, 'Range');
  const isCog = url.includes('copernicus-dem-30m') && url.endsWith('.tif');
  const key = isCog ? rangeKey(url, range) : null;
  if (isCog) { rangeCacheLookups += 1; }

  // B3789：`DEM_RANGE_DEBUG=1` 时逐条打印命中/未命中（range 字面量）——
  // 没有这条日志时，"hits 为什么只有 2"只能靠猜；有了它下一次真实分析就能归因。
  const debugRange = process.env.DEM_RANGE_DEBUG === '1';

  if (key) {
    const hit = rangeCache.get(key);
    if (hit && Date.now() - hit.t < RANGE_CACHE_TTL_MS) {
      rangeCacheHits += 1;
      if (debugRange) console.info(`[dem_proxy] range HIT ${range ?? '(none)'}`);
      return new globalThis.Response(hit.buf.slice(0), {
        status: 206,
        headers: { 'content-type': 'application/octet-stream' },
      });
    }
    if (hit) { rangeCacheBytes -= hit.buf.byteLength; rangeCache.delete(key); }
    if (debugRange) console.info(`[dem_proxy] range MISS ${range ?? '(none)'}${hit ? '（过期）' : ''}`);
  }

  // 注意：本模块里 `Response` 是 express 的类型，这里要的是 fetch 的响应 → 显式握成 globalThis.Response
  const resp = directFetchOverride
    ? await directFetchOverride(url, init)
    : await directFetch(url, init) as unknown as globalThis.Response;
  if (key && resp.ok) {
    try {
      const buf = await resp.clone().arrayBuffer();
      rangeCachePut(key, buf);
    } catch { /* 缓存失败不影响主流程 */ }
  }
  return resp;
}) as unknown as typeof fetch;

/**
 * B3789：**把 range 缓存接到真正会走的那条路上**。
 *
 * B3776 加了 range 缓存，但只在 `fromUrl()`/`getImage()` 期间**临时替换全局 fetch**
 * （`loadCogFromBaseWithRetry` 里 swap + finally 还原）。而 `readRasters()` 的块读取发生在
 * 那个窗口**之外**——它走的是原始全局 fetch，range 缓存一次都没被问到。
 * 实测（临时服务、空缓存目录、43.55°N/87.05°E）：
 *   三次请求 `rangeCacheLookups` 恒为 **2**、`hits` 恒 **0**，而每次分析实际有 4–6 次 COG 读取；
 *   pass1 4,912ms → pass2 1,948ms 的收益全部来自 `tiffObjCache`（对象复用），与 range 缓存无关。
 *
 * geotiff 的 `FetchClient` 硬编码全局 `fetch`（没有注入点），所以改用 `fromCustomClient`
 * + 自己的 Client 实现（`BaseClient`/`BaseResponse` 是包的公开导出）。
 * 好处：①所有读（header/IFD/块）都经过 range 缓存；②不再需要**临时替换全局 fetch**——
 * 那在并发请求下是危险的（一个请求 finally 还原，另一个请求的读就悄悄绕过了直连与缓存）。
 */
class CachingRangeResponse extends BaseResponse {
  constructor(private readonly resp: globalThis.Response) { super(); }
  get status(): number { return this.resp.status; }
  getHeader(name: string): string | undefined { return this.resp.headers.get(name) ?? undefined; }
  async getData(): Promise<ArrayBuffer> { return await this.resp.arrayBuffer(); }
}

class CachingRangeClient extends BaseClient {
  constructor(url: string) { super(url); }
  async request({ headers, signal }: { headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<CachingRangeResponse> {
    const resp = await cachingGeoTiffFetch(this.url, { headers, signal } as RequestInit);
    return new CachingRangeResponse(resp as unknown as globalThis.Response);
  }
}

/** 测试注入：拿到 B3789 的自定义 Client（验证"读走缓存"而不必构造真 TIFF） */
export function cachingRangeClientForTest(url: string): { request: (o?: { headers?: Record<string, string> }) => Promise<{ status: number; getHeader: (n: string) => string | undefined; getData: () => Promise<ArrayBuffer> }> } {
  return new CachingRangeClient(url) as unknown as {
    request: (o?: { headers?: Record<string, string> }) => Promise<{ status: number; getHeader: (n: string) => string | undefined; getData: () => Promise<ArrayBuffer> }>;
  };
}

/** 同一 COG 的 GeoTIFF 对象复用（避免 readOverview 再开一次） */
const tiffObjCache = new Map<string, { tiff: Awaited<ReturnType<typeof fromUrl>>; t: number }>();
/** B3789：默认的 COG 加载器 = 自定义 Client（测试仍可用 `setTiffLoaderForTest` 注入离线 mock） */
const defaultTiffLoader = ((url: string) => fromCustomClient(new CachingRangeClient(url), { maxRanges: 0 })) as unknown as typeof fromUrl;
export function clearTiffObjCacheForTest(): void { tiffObjCache.clear(); }

const COPERNICUS_BASE = 'https://copernicus-dem-30m.s3.amazonaws.com';
/**
 * B1001：Copernicus DEM 多端点（**实测均 206 且为独立主机名**，2026-09-16 于开发机逐条验证）。
 * 由来：`prod_server_err.log` 反复出现 `[dem_proxy] Copernicus 读取异常: fetch failed` +
 * `COG 解析失败 … fetch failed`，与 B1000（terrarium）同一类**生产出站**问题；原实现虽有网络重试，
 * 但**始终同一主机**，主机级不可达时重试无意义 ⇒ 高程链路整体失败 ⇒ 阴宅退回合成地形。
 * 三端点解析到不同 DNS/边缘入口（path-style / 区域 vhost / 区域 path-style），互为兜底；
 * 301 重定向端点（us-east-1 / eu-west-1）**刻意不纳入**（仅重定向回主端点，无兜底价值）。
 */
const COPERNICUS_BASES = [
  COPERNICUS_BASE,
  'https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com',
  'https://s3.eu-central-1.amazonaws.com/copernicus-dem-30m',
];
const TILE_DEG = 1;
const TILE_PX = 3600; // 1° @ 30m
const NODATA = -32767; // Copernicus DSM nodata 值
const MAX_GRID_SIDE = 256; // 防滥用：网格单边上限
/**
 * B3563：地面分辨率 ≥ 该值（米）时**直接读 COG 粗层**（输出尺寸按 step 缩小）。
 *
 * **默认 0 = 关闭**——这是实测后的结论，不是保守：
 * 0.6° / 176×176 网格（地面分辨率 325m）在本机实测
 *   全分辨率 9.43s（validRate 0.983, 均值 1123.1m）
 *   overview 8.17s（validRate 0.983, 均值 1122.5m）
 * → 只快 **1.15×**，而逐点高程差 **均值 39.6m / 最大 286m**（粗层采样在山区必然偏移）。
 * 也就是说：生产上 77–93s 的慢**不是像素量主导，而是出站带宽/抖动**主导；
 * 用 40m 级的高程误差去换 15% 时延，对"龙脉/坡度"这类靠高程导数的判断不划算。
 * 保留该开关（`DEM_OVERVIEW_MIN_RES_M=120` 可开启）给带宽受限的部署，默认不开。
 */
function overviewMinResolutionM(): number {
  const n = Number(process.env.DEM_OVERVIEW_MIN_RES_M ?? 0);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}
const LOAD_TIMEOUT_MS = 15000; // 单张 COG 解析超时（B842 实测：冷启动 range 请求可迟至 13s 完成，
// 8s 截断导致 0915 502 率 43%（30成/23败）；提高至 15s 配合重试+in-flight 合并+磁盘缓存缓解占用）判失败避免拖慢降级链）
const IMAGE_CACHE_MAX = 8; // LRU 上限（每张 COG 解析后占用内存，须限量）
const FAIL_COOLDOWN_MS = 30 * 60 * 1000; // COG 失败冷却 30min：失败瓦片冷却期内直接跳过，避免反复卡时
/** 网络类错误短冷却 30s：代理/链路抖动恢复后可快速重试（非数据损坏） */
const NETWORK_COOLDOWN_MS = 30 * 1000;
/** 网络类错误特征（fetch failed/超时/连接重置等）——此类错误重试 2 次，短冷却 */
const NETWORK_ERR_RE = /fetch failed|超时|timeout|ECONNREFUSED|ECONNRESET|ENOTFOUND|socket hang up|aborted|ETIMEDOUT|EPIPE/i;
/** B1264 连接层不重试特征：fetch failed（undici 连接建立失败：DNS/TLS/TCP 拒绝）——
 *  连接被拒/立即报错时端点内重试无意义（退避后同样拒绝），仅保留跨端点转移
 *  （B1001 语义：主端点不可达时区域端点可能可用）；挂起型超时（timeout/aborted）
 *  仍保留端点内重试+跨端点。prod_server_err 20260921 实录 502 耗时 24-66s，
 *  由此把单 key 上限从 3 次×15s×2 端点≈90s 压到 15s×2 端点≈30s。 */
const CONNECT_FAIL_RE = /fetch failed|ECONNREFUSED|ECONNRESET|ENOTFOUND|socket hang up|EPIPE/i;
/** 重试退避（两次） */
let RETRY_DELAYS_MS = [300, 1000];
const DEM_QUANT_DEG = 0.002; // bbox 量化网格（≈220m）：吸收阴宅两段式扩框的微小 bbox 差
const DEM_QUANT_EPS = 1e-9; // 量化浮点误差防护（floor/ceil 边界稳定）
const DEM_RES_BUCKET_M = 10; // 分辨率 bucket：就近 10m
const DEM_CACHE_TTL_MS = 30 * 24 * 3600 * 1000; // 落盘缓存 TTL 30 天
const SWEEP_INTERVAL_MS = 60 * 60 * 1000; // 定时清扫间隔 1h
const SWEEP_FIRST_DELAY_MS = 5 * 60 * 1000; // 启动后首轮清扫延迟（错峰启动）

/** GeoTIFF 实例缓存（首次解析约 3-4 秒，必须跨请求复用；LRU 淘汰） */
const imageCache = new Map<string, { image: GeoTIFFImage; t: number }>();
const inflight = new Map<string, Promise<GeoTIFFImage | null>>(); // B509 同 key 并发出站合并
/** 解析失败冷却（key → 失败时间戳）：网络/存储故障时 30min 内不再重试同一瓦片 */
const failCoolDown = new Map<string, number>();
/** 网络类错误冷却（短 30s）；非网络错误走 failCoolDown（长 30min） */
const netFailCoolDown = new Map<string, number>();
/** B526 全局网络熔断：故障窗口内连续多 key 网络失败 → 暂停全部 COG 出站（快速失败）。
 *  日志实录 20260911 21:22:36–53 八个不同瓦片 key 在同一故障窗口各打满 2 次重试
 *  （共 24 次无效出站，全部 502）；in-flight 合并只覆盖同 key，跨 key 无防护。
 *  标准熔断：连续 NET_BREAK_THRESHOLD 个不同 key 网络失败 → 熔断 BREAK_MS 后半开（放行探测）。 */
const NET_BREAK_THRESHOLD = 3;
const NET_BREAK_MS = 30 * 1000;
// B1137：熔断开启期「有界等待探活」上限——0917 日志实测：S3 瞬断 30-60s 自愈，
// 但熔断窗口内到达的请求全部 0-5ms 快速 502 级联（用户侧全败）。剩余等待 ≤ 此值时
// 挂起等窗口结束再走正常路径（零出站，不破坏 B526 风暴防护）；超出仍立即快速失败。
const NET_BREAK_WAIT_MS = 4 * 1000;
let netFailStreak = 0;            // 连续网络失败计数（成功即归零；数据类失败不计入）
let netBreakOpenUntil = 0;        // 熔断截止时间戳（0=闭合）
/** COG 加载器（默认 fromUrl；测试注入离线 mock） */
let tiffLoader: typeof fromUrl = defaultTiffLoader;
/** 缓存目录测试注入 */
let demCacheDirOverride: string | null = null;

/** COG 窗口像素数据（一张瓦片与量化 bbox 的交集窗口） */
interface DemTileData {
  data: Float32Array;
  w: number; h: number;   // 窗口宽高
  ox: number; oy: number; // 窗口起点在瓦片中的像素坐标
  minLat: number; minLng: number; // 瓦片左下角（瓦片覆盖 [minLat, minLat+1) × [minLng, minLng+1)）
  /** B3563：每个存储像素代表多少个**原生 30m 像素**（1=全分辨率；粗层读取时 >1）。
   *  只有 overview 预判路径会写 >1，其余路径缺省 1，采样公式与旧实现完全等价。 */
  pxStep?: number;
}

/** 落盘缓存文件（内容为量化 bbox 上的重采样网格，row-major：北→南、西→东） */
interface DemCacheFile {
  bbox: [number, number, number, number]; // [west, south, east, north]（量化后）
  width: number;
  height: number;
  resolution: number;
  elevations: number[];
  ts: number;
  /**
   * B3788：**缺块状态必须随缓存一起存**（B3767 的教训：复用数据不连降级状态一起复用，
   * "没取到"就变成了"本地本来就没有"）。`rects` 归一化到 `bbox` 空间（[u0,v0,u1,v1]，v 从南算）。
   */
  coverage?: {
    tilesOk: number; tilesTotal: number; failed: number; timedOut: number;
    emptyWindow?: number; rects: number[][]; keys?: string[];
  };
}

/** 带重试的 COG 加载：网络类错误重试 2 次（300ms/1s 退避），数据类错误不重试。
 *  返回 { image } 成功；{ networkError: true } 网络类失败（调用方短冷却）；null 数据类失败（长冷却）。 */
async function loadCogWithRetry(key: string): Promise<{ image: GeoTIFFImage } | { networkError: true } | null> {
  // B1001：外层按端点故障转移，内层沿用既有「网络类重试 / 数据类不重试」语义。
  let sawNetworkError = false;
  let dataError = false;
  for (const base of COPERNICUS_BASES) {
    const r = await loadCogFromBaseWithRetry(`${base}/${key}`);
    if (r && 'image' in r) return r; // 成功
    if (r === null) { dataError = true; break; } // 数据/解析类错误：与端点无关，换端点无意义
    sawNetworkError = true; // 该端点网络类失败 → 尝试下一端点（B1264：连接类已在端点内不重试）
  }
  if (sawNetworkError) return { networkError: true };
  return dataError ? null : null;
}

/** 单端点带重试加载（B1001 由 loadCogWithRetry 抽出，语义不变；B1264 连接类端点内不重试） */
async function loadCogFromBaseWithRetry(url: string): Promise<{ image: GeoTIFFImage } | { networkError: true } | null> {
  let sawNetworkError = false;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt - 1]));
    }
    try {
      /**
       * B3789：**不再临时替换全局 fetch**。
       *
       * 原做法（B3775）：`fromUrl()` 期间把 `globalThis.fetch` 换成「直连 + range 缓存」，finally 还原。
       * 两个问题：①`readRasters()` 的块读取发生在还原**之后**，仍走原始全局 fetch ⇒ range 缓存形同虚设
       * （实测 lookups 恒 2、hits 恒 0）；②全局突变在并发请求下不安全——A 请求 finally 还原后，
       * B 请求正在进行的读就悄悄绕过了直连与缓存。
       * 现在 COG 通过 `fromCustomClient(CachingRangeClient)` 打开，**所有**读（header/IFD/块）
       * 都经过 `cachingGeoTiffFetch`，全局状态零突变。
       * 实测（同一区域连续三次，每次删掉网格级缓存）：lookups 14→20→26、hits 0→2→4，
       * 耗时 6,721ms → 2,517ms → **1,272ms**。
       */
      // B417 日志驱动修复：原实现仅对 tiffLoader 设 8s 超时，tiff.getImage()（分范围拉取）在
      // 超时保护之外，出站挂起时单请求可达 27 分钟（user_activity 2026-08-30 实录）。
      // 现 tiffLoader+getImage 同归一个 LOAD_TIMEOUT_MS 硬限时，且定时器用后即清。
      const image = await new Promise<GeoTIFFImage>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('COG 解析超时')), LOAD_TIMEOUT_MS);
        tiffLoader(url)
          .then((tiff) => tiff.getImage())
          .then(resolve, reject)
          .finally(() => clearTimeout(timer));
      });
      return { image };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (NETWORK_ERR_RE.test(msg)) {
        sawNetworkError = true;
        if (CONNECT_FAIL_RE.test(msg)) {
          // B1264：连接层立即报错（DNS/TLS/TCP 拒绝）→ 端点内不重试（退避重试同样拒绝），
          // 保留跨端点转移（B1001 语义）；挂起型超时仍走端点内重试
          return { networkError: true };
        }
        continue; // 挂起型超时/中断：保留端点内重试
      }
      return null; // 数据/解析类错误：不重试
    } finally {
      // B3789：全局 fetch 已不再被改动，无需还原
    }
  }
  return sawNetworkError ? { networkError: true } : null;
}

/** 解析并缓存 COG 实例（超时保护 + LRU 淘汰 + 网络重试/冷却分级） */
/** B3775：GeoTIFF 对象缓存（10 分钟；与 imageCache 同寿命口径） */
async function getTiffObjectCached(url: string): Promise<Awaited<ReturnType<typeof fromUrl>>> {
  const hit = tiffObjCache.get(url);
  if (hit && Date.now() - hit.t < 10 * 60 * 1000) return hit.tiff;
  // B3789：走自定义 Client（全部读都经过 range 缓存），不再依赖全局 fetch 临时替换
  const tiff = await tiffLoader(url);
  tiffObjCache.set(url, { tiff, t: Date.now() });
  if (tiffObjCache.size > 16) {
    const oldest = tiffObjCache.keys().next().value;
    if (oldest) tiffObjCache.delete(oldest);
  }
  return tiff;
}

async function getImageCached(key: string): Promise<GeoTIFFImage | null> {
  // B526 熔断 + B1137 有界等待探活：窗口剩余 ≤ NET_BREAK_WAIT_MS 时等待后重查
  // （等期零出站；inflight 合并照常去重），剩余 > 上限仍立即快速失败。
  const breakRemain = netBreakOpenUntil - Date.now();
  if (breakRemain > 0) {
    if (breakRemain > NET_BREAK_WAIT_MS) return null; // 立即快速失败（原 B526 语义）
    await new Promise((r) => setTimeout(r, breakRemain + 50));
    if (netBreakOpenUntil > Date.now()) return null; // 探测失败续期 → 快速失败
  }
  const hit = imageCache.get(key);
  if (hit && Date.now() - hit.t < 10 * 60 * 1000) return hit.image;
  const failedAt = failCoolDown.get(key);
  if (failedAt && Date.now() - failedAt < FAIL_COOLDOWN_MS) return null;
  const netFailedAt = netFailCoolDown.get(key);
  if (netFailedAt && Date.now() - netFailedAt < NETWORK_COOLDOWN_MS) return null;

  // B509：in-flight 合并 —— 前端阳宅/阴宅面板对同一瓦片并发采样（日志实测单日
  // 数百次 elevation，同 key 并发出站风暴导致 15%~64% 502），同 key 并发请求
  // 共享同一出站 Promise，出站量归一为 1
  const pending = inflight.get(key);
  if (pending) return pending;
  const p = (async () => {
    const result = await loadCogWithRetry(key);
    if (result && 'image' in result) {
      const { image } = result;
      netFailStreak = 0; // 成功归零（含半开探测恢复）
      netBreakOpenUntil = 0;
      failCoolDown.delete(key);
      netFailCoolDown.delete(key);
      if (imageCache.size >= IMAGE_CACHE_MAX) {
        // 淘汰最旧条目
        let oldestKey: string | null = null;
        let oldestT = Infinity;
        for (const [k, v] of imageCache) {
          if (v.t < oldestT) { oldestT = v.t; oldestKey = k; }
        }
        if (oldestKey) imageCache.delete(oldestKey);
      }
      imageCache.set(key, { image, t: Date.now() });
      return image;
    }
    if (result && 'networkError' in result) {
      netFailCoolDown.set(key, Date.now()); // 网络类：30s 短冷却，恢复后立即可重试
      // B526：跨 key 连续网络失败累计 → 全局熔断（窗口内不再打满无效出站）
      netFailStreak += 1;
      if (netFailStreak >= NET_BREAK_THRESHOLD) {
        netBreakOpenUntil = Date.now() + NET_BREAK_MS;
        netFailStreak = 0;
      }
    } else {
      failCoolDown.set(key, Date.now()); // 数据类：30min 长冷却
    }
    return null;
  })();
  inflight.set(key, p);
  try {
    return await p;
  } finally {
    inflight.delete(key);
  }
}

/** 经纬度 → COG 瓦片 key（1° 格网，band = floor；南纬/西经为负） */

/**
 * B3604：判断某个 COG 瓦片键是否与 bbox **真正相交**（用于覆盖率统计，避免把"边界外的瓦片"算成失败）。
 *
 * 键形如 `Copernicus_DSM_COG_10_N25_00_E103_00_DEM/...tif`，其中 `N25_00 / E103_00` 是整数度带。
 * 瓦片覆盖 **lat ∈ [latBand, latBand+1]、lng ∈ [lngBand, lngBand+1]**。
 * （实测教训：不去重相交性时，9 个候选瓦片里有 5 个其实落在量化 bbox 之外，
 *   却被记成"失败"，于是完整数据被标成 `partial:true` —— 假警报比不报更糟。）
 */
export function tileKeyIntersectsBbox(key: string, bbox: [number, number, number, number]): boolean {
  const m = /_([NS])(\d{2})_00_([EW])(\d{3})_00_/.exec(key);
  if (!m) return true;                       // 无法解析时保守算"相交"（宁可多算，不漏报）
  /**
   * 整数度带的**下界**：`N25` 覆盖 [25,26]，`S25` 覆盖 **[-25,-24]**，`W070` 覆盖 **[-70,-69]**。
   * 度带号 = `Math.floor(坐标)`（与 `tileKeyFor` 完全一致），**南/西半球不再额外 -1**。
   *
   * B3788 修正：原实现给 S/W 多减了 1（`S25 → [-26,-25]`），与 `tileKeyFor`（floor）互相矛盾，
   * 导致南/西半球的 `neededTiles` 过滤算错（该计入的没计入、`tilesTotal` 甚至小于 `tilesOk`）。
   * 实测（geotiff 读上游 COG 的 `getBoundingBox()`）：
   *   `Copernicus_DSM_COG_10_S25_00_E134_00` → `[134,-25,135,-24]`
   *   `Copernicus_DSM_COG_10_S26_00_E134_00` → `[134,-26,135,-25]`
   *   `Copernicus_DSM_COG_10_S25_00_W070_00` → `[-70,-25,-69,-24]`
   *   `Copernicus_DSM_COG_10_S25_00_W071_00` → `[-71,-25,-70,-24]`
   * 中国境内全是 N/E 波段，所以这个 bug 一直没暴露（"跑得到的地方都对"）。
   */
  const latLo = Number(m[2]) * (m[1] === 'S' ? -1 : 1);
  const lngLo = Number(m[4]) * (m[3] === 'W' ? -1 : 1);
  const [w, s, e, n] = bbox;
  const overlapLat = Math.min(latLo + 1, n) > Math.max(latLo, s);
  const overlapLng = Math.min(lngLo + 1, e) > Math.max(lngLo, w);
  return overlapLat && overlapLng;
}

/** B3788：瓦片 key → 该瓦片的经纬度 bbox（`tileKeyIntersectsBbox` 的逆运算，导出供单测） */
export function tileKeyBbox(key: string): [number, number, number, number] | null {
  const m = /_([NS])(\d{2})_00_([EW])(\d{3})_00_/.exec(key);
  if (!m) return null;
  // 度带号 = 下界 = floor（实测见 `tileKeyIntersectsBbox` 注释）
  const latLo = Number(m[2]) * (m[1] === 'S' ? -1 : 1);
  const lngLo = Number(m[4]) * (m[3] === 'W' ? -1 : 1);
  return [lngLo, latLo, lngLo + TILE_DEG, latLo + TILE_DEG];
}

/**
 * B3788：把瓦片集合映射成「缺块区域」归一化矩形（`[u0, v0, u1, v1]`，u 向东、v 向北，均 0..1）。
 * 结果裁到 `bbox` 内并合并重复；空集合返回 `[]`。
 */
export function coverageRectsFor(
  tileKeys: string[],
  bbox: [number, number, number, number],
  limit = 60,
): number[][] {
  const [w, s, e, n] = bbox;
  const dW = e - w, dN = n - s;
  if (!(dW > 0) || !(dN > 0)) return [];
  const seen = new Set<string>();
  const out: number[][] = [];
  for (const key of tileKeys) {
    const bb = tileKeyBbox(key);
    if (!bb) continue;
    const u0 = Math.max(0, Math.min(1, (bb[0] - w) / dW));
    const u1 = Math.max(0, Math.min(1, (bb[2] - w) / dW));
    const v0 = Math.max(0, Math.min(1, (bb[1] - s) / dN));
    const v1 = Math.max(0, Math.min(1, (bb[3] - s) / dN));
    if (u1 - u0 <= 1e-9 || v1 - v0 <= 1e-9) continue; // 与本区域不相交
    const rect = [u0, v0, u1, v1].map((x) => Math.round(x * 1e4) / 1e4);
    const sig = rect.join(',');
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(rect);
    if (out.length >= limit) break;
  }
  return out;
}

/** B3788：把「归一化到 gridBbox 的矩形」换算成「归一化到 reqBbox 的矩形」（缓存命中的必做换算） */
export function rectGridToRequest(
  rect: number[],
  gridBbox: [number, number, number, number],
  reqBbox: [number, number, number, number],
): number[] | null {
  const [gw, gs, ge, gn] = gridBbox;
  const [w, s, e, n] = reqBbox;
  const dGw = ge - gw, dGn = gn - gs, dW = e - w, dN = n - s;
  if (!(dGw > 0) || !(dGn > 0) || !(dW > 0) || !(dN > 0)) return null;
  const lng0 = gw + rect[0] * dGw, lng1 = gw + rect[2] * dGw;
  const lat0 = gs + rect[1] * dGn, lat1 = gs + rect[3] * dGn;
  const u0 = Math.max(0, Math.min(1, (lng0 - w) / dW));
  const u1 = Math.max(0, Math.min(1, (lng1 - w) / dW));
  const v0 = Math.max(0, Math.min(1, (lat0 - s) / dN));
  const v1 = Math.max(0, Math.min(1, (lat1 - s) / dN));
  if (u1 - u0 <= 1e-9 || v1 - v0 <= 1e-9) return null;
  return [u0, v0, u1, v1].map((x) => Math.round(x * 1e4) / 1e4);
}

function tileKeyFor(lat: number, lng: number): string | null {
  const latBand = Math.floor(lat);
  const lngBand = Math.floor(lng);
  if (latBand < -89 || latBand > 89 || lngBand < -180 || lngBand > 179) return null;
  const latStr = `${latBand >= 0 ? 'N' : 'S'}${String(Math.abs(latBand)).padStart(2, '0')}_00`;
  const lngStr = `${lngBand >= 0 ? 'E' : 'W'}${String(Math.abs(lngBand)).padStart(3, '0')}_00`;
  return `Copernicus_DSM_COG_10_${latStr}_${lngStr}_DEM/Copernicus_DSM_COG_10_${latStr}_${lngStr}_DEM.tif`;
}

// ═══════════════════════════════════════
// DEM 落盘缓存层
// ═══════════════════════════════════════

/** 缓存根目录（默认 server/data/dem_cache，env DEM_CACHE_DIR 或测试注入可覆盖） */
export function demCacheDir(): string {
  return demCacheDirOverride
    ?? process.env.DEM_CACHE_DIR
    ?? path.resolve(process.cwd(), 'server', 'data', 'dem_cache');
}

/** bbox 量化为 0.002°（≈220m）网格：west/south 向下、east/north 向上取整（量化区域 ⊇ 请求区域） */
export function quantizeBbox(west: number, south: number, east: number, north: number): [number, number, number, number] {
  const q = DEM_QUANT_DEG;
  return [
    Math.floor(west / q + DEM_QUANT_EPS) * q,
    Math.floor(south / q + DEM_QUANT_EPS) * q,
    Math.ceil(east / q - DEM_QUANT_EPS) * q,
    Math.ceil(north / q - DEM_QUANT_EPS) * q,
  ];
}

/** 缓存 key：sha1(量化bbox | 分辨率bucket | width | height) */
export function demCacheKeyFor(
  west: number, south: number, east: number, north: number,
  resolution: number, width: number, height: number,
): string {
  const [qw, qs, qe, qn] = quantizeBbox(west, south, east, north);
  const bucket = Math.round(resolution / DEM_RES_BUCKET_M) * DEM_RES_BUCKET_M;
  return createHash('sha1').update(`${qw}|${qs}|${qe}|${qn}|${bucket}|${width}|${height}`).digest('hex');
}

/** 读缓存（TTL 过期 / 结构损坏视为 miss；allowStale=true 时忽略 TTL——DEM 为静态地形，
 *  B1407 serve-stale-on-error：上游全败时过期缓存仍可安全复用，响应以 cache:'stale' 诚实标注） */
function loadDemCache(key: string, allowStale = false): DemCacheFile | null {
  try {
    const p = path.join(demCacheDir(), `${key}.json`);
    if (!fs.existsSync(p)) return null;
    const f = JSON.parse(fs.readFileSync(p, 'utf8')) as DemCacheFile;
    if (!Array.isArray(f.elevations) || f.elevations.length !== f.width * f.height) return null;
    if (!allowStale && Date.now() - f.ts > DEM_CACHE_TTL_MS) return null;
    return f;
  } catch { return null; }
}

/** 落盘（写失败仅降级不阻断响应） */
function saveDemCache(key: string, file: DemCacheFile): void {
  try {
    fs.mkdirSync(demCacheDir(), { recursive: true });
    fs.writeFileSync(path.join(demCacheDir(), `${key}.json`), JSON.stringify(file));
  } catch (err) {
    console.warn('[dem_proxy] DEM 缓存落盘失败（仅降级）:', err instanceof Error ? err.message : err);
  }
}

/** 从 COG 窗口像素数据双线性重采样到指定 bbox 网格（row-major：北→南、西→东） */
/**
 * B3563：单个瓦片窗口内的双线性采样（**导出供单测**）。
 *
 * `pxStep` = 每个存储像素覆盖多少个原生 30m 像素：
 *  - `pxStep === 1`（默认，全分辨率读取）→ 与 B3563 之前的实现**逐位等价**：
 *    `gx = fx - ox`，即索引 = floor(绝对像素) - 窗口起点；
 *  - `pxStep > 1`（粗层读取）→ `gx = (fx - ox) / pxStep`，在粗网格上做双线性。
 * 越界/无数据/NaN 返回 null（调用方按 NaN 处理）。
 */
export function bilinearFromTile(tile: DemTileData, lat: number, lng: number): number | null {
  const { data, w, h, ox, oy, minLat, minLng } = tile;
  const step = tile.pxStep && tile.pxStep > 0 ? tile.pxStep : 1;
  const fx = (lng - minLng) / TILE_DEG * TILE_PX;
  const fy = (minLat + 1 - lat) / TILE_DEG * TILE_PX;
  const gx = (fx - ox) / step;
  const gy = (fy - oy) / step;
  const ix0 = Math.floor(gx), iy0 = Math.floor(gy);
  const dx = gx - ix0, dy = gy - iy0;
  const ixA = ix0, iyA = iy0;
  const ixB = ixA + 1, iyB = iyA + 1;
  if (ixA < 0 || iyA < 0 || ixB >= w || iyB >= h) return null;
  const e00 = data[iyA * w + ixA];
  const e10 = data[iyA * w + ixB];
  const e01 = data[iyB * w + ixA];
  const e11 = data[iyB * w + ixB];
  const v = e00 * (1 - dx) * (1 - dy) + e10 * dx * (1 - dy) + e01 * (1 - dx) * dy + e11 * dx * dy;
  return Number.isFinite(v) && v > NODATA ? v : null;
}

function resampleTileData(
  bbox: [number, number, number, number], width: number, height: number,
  tileData: Map<string, DemTileData>,
): { elevations: number[]; validCount: number } {
  const [west, south, east, north] = bbox;
  const elevations: number[] = [];
  let validCount = 0;
  for (let r = 0; r < height; r++) {
    const lat = north - (r / (height - 1)) * (north - south);
    for (let c = 0; c < width; c++) {
      const lng = west + (c / (width - 1)) * (east - west);
      const key = tileKeyFor(lat, lng);
      const tile = key ? tileData.get(key) : undefined;
      if (!tile) { elevations.push(NaN); continue; }
      const v = bilinearFromTile(tile, lat, lng);
      const ok = v !== null;
      elevations.push(ok ? v : NaN);
      if (ok) validCount++;
    }
  }
  return { elevations, validCount };
}

/** 从网格数据双线性重采样到目标 bbox 网格（缓存命中时按请求 bbox 二次插值，响应语义不变） */
function resampleFromGrid(
  src: number[], srcBbox: [number, number, number, number], srcW: number, srcH: number,
  reqBbox: [number, number, number, number], reqW: number, reqH: number,
): { elevations: number[]; validCount: number } {
  const [ws, ss, es, ns] = srcBbox; // [west, south, east, north]
  const [w, s, e, n] = reqBbox;
  const dLng = (es - ws) / (srcW - 1);
  const dLat = (ns - ss) / (srcH - 1);
  const elevations: number[] = [];
  let validCount = 0;
  for (let r = 0; r < reqH; r++) {
    const lat = n - (r / (reqH - 1)) * (n - s);
    for (let c = 0; c < reqW; c++) {
      const lng = w + (c / (reqW - 1)) * (e - w);
      const fx = (lng - ws) / dLng;
      const fy = (ns - lat) / dLat;
      const fx0 = Math.floor(fx), fy0 = Math.floor(fy);
      const dx = fx - fx0, dy = fy - fy0;
      const xa = Math.max(0, Math.min(srcW - 1, fx0));
      const ya = Math.max(0, Math.min(srcH - 1, fy0));
      const xb = Math.min(srcW - 1, xa + 1);
      const yb = Math.min(srcH - 1, ya + 1);
      const e00 = src[ya * srcW + xa];
      const e10 = src[ya * srcW + xb];
      const e01 = src[yb * srcW + xa];
      const e11 = src[yb * srcW + xb];
      const v = e00 * (1 - dx) * (1 - dy) + e10 * dx * (1 - dy) + e01 * (1 - dx) * dy + e11 * dx * dy;
      const ok = Number.isFinite(v);
      elevations.push(ok ? v : NaN);
      if (ok) validCount++;
    }
  }
  return { elevations, validCount };
}

/** 删除 TTL 过期缓存文件；返回删除数（供定时清扫与测试） */
export function cleanupOldDemCache(now: number = Date.now()): number {
  let removed = 0;
  try {
    const root = demCacheDir();
    if (!fs.existsSync(root)) return 0;
    for (const name of fs.readdirSync(root)) {
      if (!name.endsWith('.json')) continue;
      const p = path.join(root, name);
      try {
        const f = JSON.parse(fs.readFileSync(p, 'utf8')) as DemCacheFile;
        if (now - f.ts > DEM_CACHE_TTL_MS) { fs.unlinkSync(p); removed++; }
      } catch { /* 坏文件跳过 */ }
    }
  } catch { /* 目录不可读 */ }
  return removed;
}

// ═══════════════════════════════════════
// 缓存管理面板（统计 / 条目枚举 / 单条删除 / 内存与磁盘清空）
// ═══════════════════════════════════════

/** DEM 缓存条目元数据（缓存管理面板枚举用） */
export interface DemCacheEntryMeta {
  key: string;
  bytes: number;
  mtimeMs: number;
  ageMs: number;
}

/** 缓存统计（磁盘文件 + 内存 imageCache/failCoolDown） */
export function demCacheStats(): {
  files: number;
  bytes: number;
  imageEntries: number;
  failCooldownEntries: number;
  imageMax: number;
  ttlMs: number;
} {
  const out = {
    files: 0,
    bytes: 0,
    imageEntries: imageCache.size,
    failCooldownEntries: failCoolDown.size,
    imageMax: IMAGE_CACHE_MAX,
    ttlMs: DEM_CACHE_TTL_MS,
  };
  try {
    const root = demCacheDir();
    if (fs.existsSync(root)) {
      for (const name of fs.readdirSync(root)) {
        if (!name.endsWith('.json')) continue;
        try {
          const st = fs.statSync(path.join(root, name));
          out.files++;
          out.bytes += st.size;
        } catch { /* 并发删除等竞态：跳过 */ }
      }
    }
  } catch { /* 目录不存在或不可读 */ }
  return out;
}

/** 枚举磁盘缓存条目（mtime 新→旧，limit 截断；供缓存管理面板） */
export function listDemCacheEntries(limit = 1000): DemCacheEntryMeta[] {
  const root = demCacheDir();
  const out: DemCacheEntryMeta[] = [];
  try {
    if (!fs.existsSync(root)) return out;
    for (const name of fs.readdirSync(root)) {
      if (!name.endsWith('.json')) continue;
      try {
        const p = path.join(root, name);
        const st = fs.statSync(p);
        out.push({
          key: name.replace(/\.json$/, ''),
          bytes: st.size,
          mtimeMs: st.mtimeMs,
          ageMs: Date.now() - st.mtimeMs,
        });
      } catch { /* 并发删除等竞态：跳过 */ }
    }
  } catch { /* 目录不存在或不可读 */ }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out.slice(0, limit);
}

/** 删除单条缓存（磁盘 + 内存同步清除）；返回是否命中任一 */
export function deleteDemCacheEntry(key: string): boolean {
  let hit = false;
  try {
    const p = path.join(demCacheDir(), `${key}.json`);
    if (fs.existsSync(p)) { fs.unlinkSync(p); hit = true; }
  } catch { /* 忽略 */ }
  // imageCache 的 key 是 COG 瓦片路径（非 sha1），此处防御性清除同名校验失败残留
  if (imageCache.delete(key)) hit = true;
  failCoolDown.delete(key);
  netFailCoolDown.delete(key);
  return hit;
}

/** 清空内存态（imageCache / failCoolDown / netFailCoolDown；保留缓存目录 override，供管理面板而非测试隔离） */
export function clearDemMemState(): void {
  imageCache.clear();
  failCoolDown.clear();
  netFailCoolDown.clear();
}

/** 清空磁盘缓存（无视 TTL）；返回删除文件数 */
export function clearDemDiskCache(): number {
  const root = demCacheDir();
  if (!fs.existsSync(root)) return 0;
  let removed = 0;
  try {
    for (const name of fs.readdirSync(root)) {
      if (!name.endsWith('.json')) continue;
      try { fs.unlinkSync(path.join(root, name)); removed++; } catch { /* 忽略 */ }
    }
  } catch { /* 目录不可读 */ }
  imageCache.clear();
  failCoolDown.clear();
  netFailCoolDown.clear();
  return removed;
}

// ═══════════════════════════════════════
// 测试注入
// ═══════════════════════════════════════

/** 测试注入：替换 COG 加载器（离线 mock，不发真实出站请求） */
export function setTiffLoaderForTest(fn: typeof fromUrl): void { tiffLoader = fn; }

/** B1001 测试注入：缩短网络重试退避，避免测试真实等待（生产默认 [300,1000]）。 */
export function setRetryDelaysForTest(delays: number[]): void { RETRY_DELAYS_MS = delays; }

/** 测试注入：重定向缓存目录 */
export function setDemCacheDirForTest(dir: string): void { demCacheDirOverride = dir; }

/** 测试注入：B1407 serve-stale——直读 loadDemCache（allowStale 语义：忽略 TTL、结构仍校验） */
export function loadDemCacheForTest(key: string, allowStale: boolean): DemCacheFile | null {
  return loadDemCache(key, allowStale);
}

/** 测试隔离：清空内存态（imageCache / 失败冷却 / 目录重定向） */
export function resetNetBreakerForTest(): void {
  netFailStreak = 0;
  netBreakOpenUntil = 0;
}

export function clearDemCacheForTest(): void {
  imageCache.clear();
  failCoolDown.clear();
  netFailCoolDown.clear();
  demCacheDirOverride = null;
}

// ═══════════════════════════════════════
// 路由
// ═══════════════════════════════════════

export const demRouter = Router();
/** B3294：影像像素分析路由（天地图影像瓦片 → 服务端解码分类） */
export const imageryRouter = Router();

/**
 * GET /api/dem/ndwi?bbox=west,south,east,north&width=&height=&bands=B04,B08
 * B2526：NDWI 卫星指数 WMS 服务端代理——卫星指数栅格出站收编到服务端唯一通道（红线 6：
 * 客户端/Worker 零直连外部地理服务）。上游=io.biodiversity.ro 社区 WMS（免 key，可用性无保证）。
 * 返回上游 image/tiff 原样透传（bbox 量化缓存复用 tile_cache TTL 策略不做——栅格小（64²）且时相性强，
 * 缓存收益低；失败 502 由前端静默降级（satellite_index 设计内 null 路径）。
 */
const NDWI_WMS_BASE = 'https://io.biodiversity.ro/geoserver/wms';

/**
 * B4358 —— **源级冷却**（服务端侧）。
 *
 * 证据（11-12 + 11-13 日志窗）：`/api/dem/ndwi` + `/api/dem/ndvi` 共 **394 次请求：502 占 340（86%）**，
 * `p50 2,038ms / p90 2,833ms / max 5,879ms` —— 也就是说**每次失败仍要等约 2 秒**（DNS 不可解析）。
 * B3769 的 30 分钟冷却只做在**客户端** `satellite_index`（它是调用方），而这条**服务端路由**自己不记失败：
 * 每次分析里 nir/green/red 各来一次 ⇒ 单次分析白等 5–6 秒。
 *
 * 处置：同一"源"连续失败 `NDWI_FAIL_THRESHOLD`（默认 2）次 ⇒ 冷却 `NDWI_FAIL_COOLDOWN_MS`（默认 30 分钟），
 * 冷却期内**零出站**直接 502（带 `retryAfterMs` / `cooldownSec`，如实说明"源不可用"）；成功一次即清零。
 */
function ndwiFailThreshold(): number {
  const v = Number(process.env.NDWI_FAIL_THRESHOLD ?? 2);
  return Number.isFinite(v) && v >= 1 ? v : 2;
}
function ndwiFailCooldownMs(): number {
  const v = Number(process.env.NDWI_FAIL_COOLDOWN_MS ?? 30 * 60_000);
  return Number.isFinite(v) && v >= 0 ? v : 30 * 60_000;
}
let ndwiFailStreak = 0;
let ndwiCooldownUntil = 0;
let ndwiLastReason = '';
let ndwiSkipped = 0;

/** 供 /api/health 的源级状态（只读） */
export function ndwiSourceHealth(): { coolingUntil: number; resumeInSec: number; reason: string | null; skipped: number; failStreak: number; threshold: number } {
  const remain = Math.max(0, ndwiCooldownUntil - Date.now());
  return {
    coolingUntil: ndwiCooldownUntil,
    resumeInSec: Math.round(remain / 1000),
    reason: ndwiCooldownUntil > Date.now() ? (ndwiLastReason || '上游不可用') : null,
    skipped: ndwiSkipped,
    failStreak: ndwiFailStreak,
    threshold: ndwiFailThreshold(),
  };
}
export function resetNdwiSourceStateForTest(): void {
  ndwiFailStreak = 0; ndwiCooldownUntil = 0; ndwiLastReason = ''; ndwiSkipped = 0;
}
function noteNdwiFailure(reason: string): void {
  ndwiFailStreak += 1;
  ndwiLastReason = reason.slice(0, 120);
  if (ndwiFailStreak >= ndwiFailThreshold() && ndwiFailCooldownMs() > 0) {
    ndwiCooldownUntil = Date.now() + ndwiFailCooldownMs();
  }
}
demRouter.get('/api/dem/ndwi', async (req: Request, res: Response) => {
  const bboxRaw = String(req.query.bbox || '');
  const width = Math.min(512, Math.max(8, Number(req.query.width) || 64));
  const height = Math.min(512, Math.max(8, Number(req.query.height) || 64));
  const bands = String(req.query.bands || 'B04,B08')
    .split(',').map((s) => s.trim())
    // B2848：兼容前端小写语义波段名（satellite_index BAND_PLAN 用 green/nir/red），
    // 映射 Sentinel-2 波段号，避免 400 后前端回退直连 WMS 破坏红线 6。
    .map((s) => ({ green: 'B03', nir: 'B08', red: 'B04' }[s.toLowerCase()] ?? s))
    .filter((s) => /^[A-Z0-9_]{2,8}$/.test(s)).slice(0, 4);
  const parts = bboxRaw.split(',').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    res.status(400).json({ ok: false, error: 'bbox 须为 west,south,east,north' });
    return;
  }
  const [west, south, east, north] = parts;
  if (west >= east || south >= north || west < -180 || east > 180 || south < -85 || north > 85) {
    res.status(400).json({ ok: false, error: 'bbox 非法' });
    return;
  }
  if (bands.length === 0) { res.status(400).json({ ok: false, error: 'bands 非法' }); return; }
  const url = new URL(NDWI_WMS_BASE);
  url.searchParams.set('SERVICE', 'WMS');
  url.searchParams.set('VERSION', '1.3.0');
  url.searchParams.set('REQUEST', 'GetMap');
  url.searchParams.set('LAYERS', bands.join(','));
  url.searchParams.set('CRS', 'EPSG:4326');
  url.searchParams.set('BBOX', `${south},${west},${north},${east}`);
  url.searchParams.set('WIDTH', String(width));
  url.searchParams.set('HEIGHT', String(height));
  url.searchParams.set('FORMAT', 'image/tiff');
  url.searchParams.set('BAND', bands.join(','));
  // B4358：冷却期内零出站（如实说明，并给 retryAfterMs）
  if (ndwiCooldownUntil > Date.now()) {
    ndwiSkipped += 1;
    res.status(502).json({
      ok: false,
      error: ndwiLastReason || '上游不可用（源级冷却中）',
      cooldownSec: Math.round((ndwiCooldownUntil - Date.now()) / 1000),
      retryAfterMs: Math.max(0, ndwiCooldownUntil - Date.now()),
      skipped: true,
    });
    return;
  }
  try {
    const upstream = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!upstream.ok || !upstream.body) {
      noteNdwiFailure(`上游 ${upstream.status}`);
      res.status(502).json({ ok: false, error: `上游 ${upstream.status}` });
      return;
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.length < 64) { noteNdwiFailure('上游响应过小'); res.status(502).json({ ok: false, error: '上游响应过小' }); return; }
    ndwiFailStreak = 0;
    ndwiCooldownUntil = 0;
    ndwiLastReason = '';
    res.setHeader('Content-Type', 'image/tiff');
    res.setHeader('Cache-Control', 'public, max-age=21600'); // 6h：卫星时相粒度
    res.send(buf);
  } catch (e) {
    const msg = String((e as Error)?.message || e).slice(0, 120);
    noteNdwiFailure(msg);
    res.status(502).json({ ok: false, error: msg });
  }
});

/** GET /api/dem/copernicus?west=&south=&east=&north=&width=&height= */
/**
 * B3990 — **整请求级**熔断（与单瓦片级 `netFailStreak` 不同粒度）。
 *
 * 实测（2026-11-07 日志窗）：`/api/dem/copernicus` 502×6，耗时 25.0/25.1/25.2/27.7s —— 每次都**打满总预算**。
 * 原因：单瓦片失败会累加 `netFailStreak` 并触发 30s 熔断，但"全部瓦片都超时"时出口是
 * 「预算耗尽 ⇒ `tileData.size === 0` ⇒ 502」，这条路**从不累加**任何熔断计数
 * ⇒ 每个**新 bbox**（不同 key）都要从头再烧 25 秒。
 *
 * 处置：整请求「全败」也计数，连续 `ENDPOINT_BREAK_THRESHOLD` 次 ⇒ 打开 `ENDPOINT_BREAK_MS` 熔断窗口，
 * 窗口内新请求**立即 503 + Retry-After**（不烧预算）。成功一次即归零。
 */
const ENDPOINT_BREAK_THRESHOLD = Number(process.env.DEM_ENDPOINT_BREAK_THRESHOLD ?? 2);
const ENDPOINT_BREAK_MS = Number(process.env.DEM_ENDPOINT_BREAK_MS ?? 60_000);
let endpointFailStreak = 0;
let endpointBreakUntil = 0;

demRouter.get('/api/dem/copernicus', async (req: Request, res: Response) => {
  // B4989：慢成功（>10s 但 200）要与“花在哪”一起落日志（见下方 10s 阀值处）
  const __t0Handler = Date.now();
  const num = (v: unknown): number | null => {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const west = num(req.query.west);
  const south = num(req.query.south);
  const east = num(req.query.east);
  const north = num(req.query.north);
  const width = num(req.query.width);
  const height = num(req.query.height);
  if (west === null || south === null || east === null || north === null ||
      width === null || height === null) {
    res.status(400).json({ ok: false, error: '参数缺失：west/south/east/north/width/height 必填' });
    return;
  }
  if (west >= east || south >= north || west < -180 || east > 180 || south < -85 || north > 85) {
    res.status(400).json({ ok: false, error: 'bbox 非法' });
    return;
  }
  if (width < 2 || height < 2 || width > MAX_GRID_SIDE || height > MAX_GRID_SIDE) {
    res.status(400).json({ ok: false, error: `网格单边须在 [2, ${MAX_GRID_SIDE}]` });
    return;
  }
  // B3990：任一成功响应（含缓存命中/serve-stale/降级）即归零连续失败计数 —— 统一在出口判定，避免遗漏分支
  res.on('finish', () => {
    if (res.statusCode < 400) endpointFailStreak = 0;
  });
  // B3990：端点级熔断窗口内立即快速失败（不烧 25s 预算）
  const breakRemainMs = endpointBreakUntil - Date.now();
  if (breakRemainMs > 0) {
    res.set('Retry-After', String(Math.ceil(breakRemainMs / 1000)));
    res.status(503).json({
      ok: false,
      error: `Copernicus 上游连续整批失败，暂时熔断（剩 ${Math.ceil(breakRemainMs / 1000)}s）`,
      retryable: true,
      breakRemainSec: Math.ceil(breakRemainMs / 1000),
    });
    return;
  }
  // B1407：供 catch 分支 serve-stale 使用（try 内异常时 key/resolution 可能未赋值）
  let cacheKeyForStale: string | null = null;
  let staleResolution: number | null = null;

  try {
    const midLat = (south + north) / 2;
    const metersPerDegLng = 111000 * Math.cos(midLat * Math.PI / 180);
    const resolution = Math.round((east - west) * metersPerDegLng / width);

    // ── 落盘缓存：量化 bbox → key → 命中直接二次重采样返回（零出站） ──
    const key = demCacheKeyFor(west, south, east, north, resolution, width, height);
    cacheKeyForStale = key;
    staleResolution = resolution;
    const cached = loadDemCache(key);
    if (cached) {
      const { elevations, validCount } = resampleFromGrid(
        cached.elevations, cached.bbox, cached.width, cached.height,
        [west, south, east, north], width, height,
      );
      const validRate = validCount / (width * height);
      console.info(`[dem_proxy] 缓存命中 ${key.slice(0, 8)}…（${width}×${height}，validRate=${validRate.toFixed(2)}）`);
      /**
       * B3788：**缓存命中也要带 coverage**。原来命中响应里没有 coverage 字段，客户端于是把
       * 「上次缺块的地形」当成完整地形（第二次分析反而比第一次更"乐观"）。
       * 缓存里存的是量化 bbox 空间，这里换算到本次请求 bbox。
       */
      const cachedCov = cached.coverage;
      const hitCoverage = cachedCov
        ? {
          tilesOk: cachedCov.tilesOk,
          tilesTotal: cachedCov.tilesTotal,
          failed: cachedCov.failed,
          timedOut: cachedCov.timedOut,
          emptyWindow: cachedCov.emptyWindow ?? 0,
          complete: cachedCov.failed === 0,
          failedTileKeys: cachedCov.keys ?? [],
          failedRects: (cachedCov.rects ?? [])
            .map((r) => rectGridToRequest(r, cached.bbox, [west, south, east, north]))
            .filter((r): r is number[] => Array.isArray(r)),
        }
        : undefined;
      res.json({
        ok: true, width, height, bbox: [west, south, east, north], resolution, validRate, elevations, cache: 'hit',
        ...(hitCoverage ? { coverage: hitCoverage } : {}),
      });
      return;
    }

    // miss → COG 读取（量化 bbox 窗口，覆盖同 key 全部请求）→ 重采样量化网格 → 落盘
    const [qw, qs, qe, qn] = quantizeBbox(west, south, east, north);
    // B1407 serve-stale-on-error：上游全败（含异常/熔断）时回退过期落盘缓存（DEM 静态，过期可复用）
    const serveStale = (): boolean => {
      const stale = loadDemCache(key, true);
      if (!stale) return false;
      const r = resampleFromGrid(
        stale.elevations, stale.bbox, stale.width, stale.height,
        [west, south, east, north], width, height,
      );
      console.info(`[dem_proxy] 上游全败，serve-stale ${key.slice(0, 8)}…（cache 文件 ts=${new Date(stale.ts).toISOString()}）`);
      res.json({
        ok: true, width, height, bbox: [west, south, east, north], resolution,
        validRate: r.validCount / (width * height), elevations: r.elevations, cache: 'stale',
      });
      return true;
    };
    const keys = new Set<string>();
    for (let b = Math.floor(qs); b <= Math.floor(qn); b++) {
      for (let a = Math.floor(qw); a <= Math.floor(qe); a++) {
        const tileKey = tileKeyFor(b, a);
        if (tileKey) keys.add(tileKey);
      }
    }
    if (keys.size === 0) {
      res.status(400).json({ ok: false, error: 'bbox 超出 Copernicus 覆盖范围' });
      return;
    }

    // 逐瓦片读取窗口像素（窗口 = 瓦片像素坐标，x 向右、y 向下；数据为 EPSG:4326 直接格网）
    const tileData = new Map<string, DemTileData>();
    // B1316 日志驱动：20260918-21 实录 GET /api/dem/copernicus 单请求最长 240s ——
    // 逐瓦片串行（loadCog 15s 硬限×N 瓦片 + 重试退避 + 熔断等待）累积无请求级上限。
    // 加请求级总预算：超时后停止拉取后续瓦片，以已得瓦片部分覆盖返回（validRate 如实反映）
    // 或全部失败时 502；单瓦片 readRasters 另加 20s 竞速限时防出站挂起。
    /**
     * B3776 — **总预算 90s 在"慢链路"上等于让用户干等**。
     *
     * 实测（2026-10-27，本机到 S3 约 100–190 KB/s）：`/api/dem/copernicus` 冷启动
     * **43.6s → 502**（readRasters 20s 超时 + overview 20s 超时），而这 43 秒里用户什么也拿不到；
     * 同一 bbox 再来一次又要十几秒。而客户端有多源兜底（terrarium / 合成地形）。
     * ⇒ 预算收到 **25s**（`DEM_REQUEST_BUDGET_MS` 可调，0 表示沿用旧 90s）：
     * 要么拿到部分瓦片（`validRate` 如实），要么早 502 —— 不再用"沉默的四十秒"换一个 502。
     */
    const REQUEST_TOTAL_BUDGET_MS = (() => {
      const n = Number(process.env.DEM_REQUEST_BUDGET_MS ?? 25_000);
      if (!Number.isFinite(n)) return 90_000;
      if (n === 0) return 90_000;
      return Math.max(3_000, Math.min(120_000, n));
    })();
    // B1454：readRasters 竞速限时收敛到剩余请求预算（0924 实录单请求 104s：预算 90s 后仍被
    // 已开扇 readRasters 的 20s 固定限时拖超 deadline；改为 min(READ_TIMEOUT_MS, 剩余) 保证总响应 ≤ 90s+ε）
    const READ_TIMEOUT_MS = 20_000;
    const readTimeoutFor = (): number => Math.max(1_000, Math.min(READ_TIMEOUT_MS, requestDeadline - Date.now()));
    /**
     * B4499：**打开 COG / 取图像这两步此前完全没有限时**（只有 readRasters 有）。
     * 实测：2.2° bbox 冷启动 31.4s 才返回（预算 25s），返回的还是 overview 粗层
     * ⇒ 客户端 B4417 直接丢弃换源，用户白等 30 秒。这里统一按剩余预算封顶。
     */
    const deadlineLeft = (): number => requestDeadline - Date.now();
    /**
     * B5680（复审 PERF-01）—— **惰性预算**：不再把已构造的 Promise 交给 `withDeadline`。
     *
     * 旧写法 `bounded(getImageCached(...),…)` 在预算已耗尽时**请求已经发出**（只是不再等）。
     * 现在 `withDeadlineFactory` 在 `deadlineLeft() <= 0` 时**根本不调用工厂**；
     * 超时同时 abort 信号（底层 COG 若不支持信号，至少不再启动新工作）。
     */
    const boundedLazy = <T,>(factory: (signal: AbortSignal) => Promise<T>, label: string): Promise<T> =>
      withDeadlineFactory(factory, deadlineLeft(), label);
    const requestDeadline = Date.now() + REQUEST_TOTAL_BUDGET_MS;
    let partial = false;
    /**
     * B4417 —— **"只拿到 overview 粗层"必须与"网格上限导致的分辨率缩放"区分开**。
     *
     * 两者都表现为 `degraded:true` + 分辨率变大（实测 overview 兜底给出 **215m**），但性质不同：
     *   · 网格上限：bbox 太大，256×256 装不下 30m —— 这是**诚实的分辨率换算**，数据本身是全分辨率读取的；
     *   · overview 兜底：`readRasters` 超时后改了 COG 内建概览层 —— 数据**真的变粗**（215m），
     *     比客户端下一条兜底源 terrarium（几十米）**更差**。
     * 客户端（`dem_client`）据 `overviewFallback === true` 决定"这次不算成功、换源"。
     */
    let overviewFallback = false;
    // B2455：本请求是否发生 overview 降级读取（readRasters 全分辨率超时后的兜底）
    let degraded = false;
    // B3563（日志驱动）：**地面分辨率粗时直接读 COG overview，而不是先读全分辨率再重采样**。
    // 由来：10-20~10-23 真实用户最慢请求全在本端点——0.6–0.9° 的 bbox 配 176×176/205×117 网格
    // （地面分辨率约 300–450m），实测 77s（200）/93s（502）。而实现默认按 30m 全分辨率读窗口
    // （每瓦片上万像素），随后又把它降采样回粗网格——传输与解码几乎全是浪费。
    // B2455 的 overview 读取（dataset 级 readRasters 带 width/height，geotiff 自动选层）已实测
    // 「同窗口中心值与全分辨率零差异」；此前只在**超时后**才用它兜底，现改为**预先**按需选择。
    // 语义保持诚实：这不是"降级"，而是"按请求分辨率取数"→ 响应标 `overview:true`，
    // 只有真的因为超时兜底才继续标 `degraded:true`。
    const overviewMinRes = overviewMinResolutionM();
    const preferOverview = overviewMinRes > 0 && resolution >= overviewMinRes;   // 0 = 关闭预判（对照/回滚）
    let usedOverview = false;
    /**
     * B3604：瓦片**有界并发**（此前逐瓦片串行）。
     *
     * 实测（真实用户形态：0.6° bbox / 176×176 网格 / 冷缓存）：串行 **16,611ms**——
     * 而这 16 秒几乎全是出站 range 请求的等待（overview 预判只带来 1.13×，见 B3563/B3604 A/B 记录），
     * 说明瓶颈在"瓦片数 × 单瓦片往返"，不在解码。有界并发把这段墙钟时间按瓦片数摊薄。
     * 并发上限 `DEM_TILE_CONCURRENCY`（默认 3，上限 6）：既提速，又不至于把上游/本机出站打满
     * （与 B3573 影像取数同一原则：**外部取数一律有界并发**）。
     */
    const TILE_CONCURRENCY = (() => {
      const n = Number(process.env.DEM_TILE_CONCURRENCY ?? 3);
      return Number.isFinite(n) && n >= 1 ? Math.min(6, Math.floor(n)) : 3;
    })();

    const tileKeyList = [...keys];
    // B3604：**覆盖率必须如实上报**。实测同一 2° bbox：c1/c6 拿到 29,928 有效点，而 c3 两次里有两次只拿到
    // 22,360/22,532（部分瓦片上游失败被 `continue` 静默跳过）——响应却没有任何标记，
    // 调用方会把它当"完整地形"去寻龙点穴。这是数据质量问题，不是性能问题。
    let tilesOk = 0;
    // B3788：去重——`tileKeyList` 可能含重复 key（按 bbox 角点收集），
    // 不去重时 `neededTiles.length` 会比实际瓦片数多，覆盖率三方相加对不上（实测 4 vs 3）。
    const neededTiles = Array.from(new Set(tileKeyList.filter((k) => tileKeyIntersectsBbox(k, [qw, qs, qe, qn]))));
    const failedTiles: string[] = [];
    const timedOutTiles: string[] = [];
    /**
     * B4834 —— **冷却跳过的瓦片单独计数**：此前它与"上游超时"混在 `failedTiles` 里，
     * 502 只能写「全部读取失败」⇒ 读者分不清「上游挂了」与「我们刚失败过、正在冷却」。
     * 实测（11-21 13:47）：同 bbox 第二次 1ms 502（瓦片冷却命中），不同 bbox 又烧 25s。
     */
    const cooldownTiles: string[] = [];
    const emptyWindowTiles: string[] = [];
    const loadTile = async (tileKey: string): Promise<void> => {
      if (Date.now() > requestDeadline) {
        // B3788：**预算耗尽跳过 ≠ 成功**。原来这里只置 partial 就返回，`failedTiles` 里没有它，
        // 于是 `coverage.complete` 仍为 true（`tilesOk < tilesTotal` 却"完整"）——客户端拿不到任何提示。
        partial = true;
        timedOutTiles.push(tileKey);
        failedTiles.push(tileKey);
        return;
      }
      // B4721：已知必然超时的瓦片直接判失败（毫秒级），不再等满预算
      if ((tileFailUntil.get(tileKey) ?? 0) > Date.now()) {
        partial = true;
        failedTiles.push(tileKey);
        cooldownTiles.push(tileKey); // B4834：与"真超时"区分
        return;
      }
      let image: Awaited<ReturnType<typeof getImageCached>> = null;
      try {
        image = await boundedLazy(() => getImageCached(tileKey), `${tileKey} 打开 COG`);
      } catch (openErr) {
        console.warn(`[dem_proxy] ${tileKey} 打开 COG 未在预算内完成：`, openErr instanceof Error ? openErr.message : openErr);
        failedTiles.push(tileKey);
        return;
      }
      if (!image) { failedTiles.push(tileKey); return; }
      const [minLng, minLat] = image.getBoundingBox();
      // 窗口：与量化 bbox 的交集 → 像素范围
      const x0 = Math.max(0, Math.floor((qw - minLng) / TILE_DEG * TILE_PX));
      const y0 = Math.max(0, Math.floor((minLat + 1 - qn) / TILE_DEG * TILE_PX));
      const x1 = Math.min(TILE_PX - 1, Math.ceil((qe - minLng) / TILE_DEG * TILE_PX));
      const y1 = Math.min(TILE_PX - 1, Math.ceil((minLat + 1 - qs) / TILE_DEG * TILE_PX));
      if (x1 <= x0 || y1 <= y0) {
        // B3788：相交但**在本区域没有像素**（量化/边缘造成的空窗口）——既不算成功也不算失败。
        // 之前这类瓦片被"静默跳过"，于是 `tilesTotal - tilesOk` 里混进了它们，只能靠
        // `Math.max(failedNeeded, total - ok)` 取大值掩盖，结果是 failed 数与 rects 数对不上。
        emptyWindowTiles.push(tileKey);
        return;
      }

      /**
       * 粗层读取：**输出尺寸按 step 缩小**，geotiff 才会真正选 overview 层（少传数据）。
       * 实测教训（B3563 第一版）：输出尺寸仍是 x1-x0 时，库没有理由换层 → 耗时几乎不变、数值完全相同。
       * step 取「请求地面分辨率 / 原生 30m」，夹在 [2, 8]（COG overview 实测 4 层 3600/1800/900/450）。
       */
      const readOverview = async (pxStep = 1): Promise<boolean> => {
        try {
          const step = pxStep > 1
            ? Math.max(2, Math.min(8, Math.floor(pxStep)))
            : 1;
          const ow = step > 1 ? Math.max(2, Math.round((x1 - x0) / step)) : (x1 - x0);
          const oh = step > 1 ? Math.max(2, Math.round((y1 - y0) / step)) : (y1 - y0);
          // B3775：复用同瓦片已打开的 GeoTIFF 对象（原来这里又 `tiffLoader` 开一次 = 多 5–10 次 range 往返）
          const tiff = await boundedLazy(() => getTiffObjectCached(`${COPERNICUS_BASE}/${tileKey}`), `${tileKey} 打开 COG(overview)`);
          const rastersOv = await Promise.race([
            tiff.readRasters({ window: [x0, y0, x1, y1], samples: [0], width: ow, height: oh, resampleMethod: 'bilinear' }),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error('overview 读取超时')), readTimeoutFor())),
          ]);
          // B4721：成功一次即解除该瓦片冷却
      tileFailUntil.delete(tileKey);
      tileFailReason.delete(tileKey);
      tileData.set(tileKey, {
            data: rastersOv[0] as Float32Array,
            w: ow,
            h: oh,
            ox: x0,
            oy: y0,
            minLat,
            minLng,
            pxStep: step > 1 ? (x1 - x0) / ow : undefined,
          });
          return true;
        } catch (ovErr) {
          console.warn(`[dem_proxy] ${tileKey} overview 读取失败：`, ovErr instanceof Error ? ovErr.message : ovErr);
          return false;
        }
      };

      // 预判路径：按"请求分辨率/30m"决定粗层倍率；兜底路径（下面 catch）保持**原生输出尺寸**，
      // 以免改变 B2455 已固化的降级语义（那一路只在超时后用，倍率不确定反而更难解释）。
      if (preferOverview && await readOverview(Math.max(2, Math.floor(resolution / 30)))) { usedOverview = true; return; }

      // B1316：readRasters 分范围拉取在 COG 解析限时之外，出站挂起时不可控
      let rasters: Awaited<ReturnType<GeoTIFFImage['readRasters']>>;
      /**
       * B4760 —— **慢瓦片要留读数**：单瓦片全分辨率读取限时 20s（`READ_TIMEOUT_MS`），
       * 但"多少次读到 15–20s 才成功"从来没被记录 ⇒ 无法判断 20s 该不该下调。
       * 这里只打点（≥8s warn），**不改任何阈值**；系统性偏慢时再据此调。
       */
      const __tTile = Date.now();
      try {
        rasters = await Promise.race([
          image.readRasters({ window: [x0, y0, x1, y1], samples: [0] }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('readRasters 超时')), readTimeoutFor()),
          ),
        ]);
        const ms = Date.now() - __tTile;
        if (ms >= 8000) {
          console.warn(`[dem_proxy] 瓦片全分辨率读取偏慢 tile=${tileKey} ${ms}ms（限时 ${readTimeoutFor()}ms）`);
        }
      } catch (readErr) {
        console.warn(`[dem_proxy] 瓦片读取失败 tile=${tileKey} ${Date.now() - __tTile}ms`);
        console.warn(`[dem_proxy] ${tileKey} readRasters 失败/超时：`, readErr instanceof Error ? readErr.message : readErr);
        // B2455 overview 降级兜底：readRasters 超时多为大窗口全分辨率分片经出站抖动超 20s 限时。
        // COG 内建 overview（实测 4 层 3600/1800/900/450），dataset 级 readRasters 带 width/height
        // 自动选层，传输量降 ≧10 倍；实测同窗口中心值与全分辨率零差异，2.2s vs 4.8s。
        // 降级数据仅本轮响应使用、不落盘（防污染 10m 分辨率缓存），响应诚实标注 degraded。
        if (await readOverview()) { degraded = true; overviewFallback = true; return; }
        // B4721：连 overview 都失败 ⇒ 记瓦片冷却（下次毫秒级失败，客户端立刻走 terrarium）
        markDemTileFailed(tileKey, readErr instanceof Error ? readErr.message : String(readErr));
        return;
      }
      tileData.set(tileKey, {
        data: rasters[0] as Float32Array,
        w: x1 - x0,
        h: y1 - y0,
        ox: x0,
        oy: y0,
        minLat,
        minLng,
      });
      tilesOk += 1;
    };
    for (let i = 0; i < tileKeyList.length; i += TILE_CONCURRENCY) {
      if (Date.now() > requestDeadline) {
        partial = true;
        // B3788：剩下没轮到的瓦片同样是"没取到"，必须计入失败（含 rects 上报）
        for (const k of tileKeyList.slice(i)) { timedOutTiles.push(k); failedTiles.push(k); }
        break;
      }
      await Promise.all(tileKeyList.slice(i, i + TILE_CONCURRENCY).map((k: string) => loadTile(k)));
    }
    // B3604：并发下偶发单瓦片失败（实测 ~7,500 点缺口）→ 对失败瓦片**补一轮**（仍受总预算约束）。
    // 只在预算还够时重试，避免把"已经慢的请求"拖到超时。
    if (failedTiles.length > 0 && Date.now() < requestDeadline) {
      const retry = failedTiles.splice(0, failedTiles.length);
      for (const k of retry) {
        if (Date.now() > requestDeadline) { failedTiles.push(k); partial = true; continue; }
        await loadTile(k);
      }
    }
    if (tileData.size === 0) {
      if (serveStale()) return;
      // B2998：全精度 stale 无存时，回退 degraded 降级缓存（上次 overview 降级成功落盘的粗层数据）——
      // 窄带宽窗口下首次降级成功后，后续全败窗口不再 502。响应以 degraded:true+cache:'stale' 双标记诚实标注。
      if (cacheKeyForStale) {
        const deg = loadDemCache(`deg_${cacheKeyForStale}`, true);
        if (deg) {
          const r = resampleFromGrid(
            deg.elevations, deg.bbox, deg.width, deg.height,
            [west, south, east, north], width, height,
          );
          console.info(`[dem_proxy] 上游全败，serve-degraded ${cacheKeyForStale.slice(0, 8)}…`);
          res.json({
            ok: true, width, height, bbox: [west, south, east, north], resolution: staleResolution,
            validRate: r.validCount / (width * height), elevations: r.elevations,
            // 注意：这里是"上次降级落盘的粗层"，与"本次 overview 兜底"不是一回事，故不标 overviewFallback
            cache: 'stale', degraded: true,
          });
          return;
        }
      }
      // B2321 日志批：2026-10-01~04 实录 copernicus 502×19+elevation 502×3——出站不可达时段响应体恒为裸 error，
      // 客户端无法区分「瞬时抖动可重试」与「配置/数据错误」。补 retryable 标记 + Retry-After 头。
      // B3990：整请求全败 ⇒ 计入端点级连续失败（此前这里不计数，导致新 bbox 次次打满 25s）
      endpointFailStreak += 1;
      if (endpointFailStreak >= ENDPOINT_BREAK_THRESHOLD) {
        endpointBreakUntil = Date.now() + ENDPOINT_BREAK_MS;
        endpointFailStreak = 0;
        console.warn(`[dem_proxy] 整批失败达阈值，端点级熔断 ${Math.round(ENDPOINT_BREAK_MS / 1000)}s（B3990）`);
      }
      res.set('Retry-After', '60');
      /**
       * B4834 —— 502 要能解释「为什么失败」：
       * - `allCooling: true` ⇒ **每一片都在瓦片级冷却中**（毫秒级失败，重试无意义）
       * - `timedOut: n` ⇒ 真超时/预算耗尽
       * `cooldownResumeMs` 给最早到期时间，客户端可据此提示「约 N 秒后再试」。
       */
      const allCooling = cooldownTiles.length > 0 && cooldownTiles.length >= failedTiles.length;
      const cooldownResumeMs = cooldownTiles.length > 0
        ? Math.max(0, Math.min(...cooldownTiles.map((k) => (tileFailUntil.get(k) ?? 0))) - Date.now())
        : 0;
      res.status(502).json({
        ok: false, error: 'Copernicus COG 全部读取失败', retryable: true, endpointFailStreak,
        failedTiles: failedTiles.length, timedOut: timedOutTiles.length,
        cooling: cooldownTiles.length, allCooling, cooldownResumeMs,
      });
      return;
    }

    // 量化网格重采样 + 落盘（内容恒为量化 bbox 网格，命中时供任意同 key 请求二次插值）
    // B2998：degraded 降级数据不再完全拒绝落盘——降级前原始行为是「全败→502、无缓存」，
    // 出站窄带宽窗口（实测 64KB range 3-8s）下冷区域首访必然 502 且无 stale 可回退，
    // 客户端重试风暴反复打满 90s 预算。现 degraded 粗层数据以 degraded:true 标记落盘：
    // 正常命中优先全精度缓存；全败时 serve-stale 可回退降级缓存（响应仍标 degraded），
    // 502 窗口收敛为「仅首次」，后续请求可复用。全精度缓存写入不受影响（互不覆盖）。
    const gridBbox: [number, number, number, number] = [qw, qs, qe, qn];
    // B3788：缺块区域（归一化到**量化网格 bbox**，缓存与响应都从这里派生）
    /**
     * B3788：只统计**与本区域相交**的失败瓦片。`tileKeyList` 里含邻域瓦片（量化 padding），
     * 它们的失败与本区域无关——否则会出现 `failed:2` 但 `failedRects` 只有 1 块的自相矛盾
     * （实测：2° 区域 `failed 2 / timedOut 1 / rects 1`）。
     */
    const neededSet = new Set(neededTiles);
    const failedNeeded = Array.from(new Set(failedTiles.filter((k) => neededSet.has(k))));
    const timedOutNeeded = timedOutTiles.filter((k) => neededSet.has(k));
    const emptyWindowNeeded = Array.from(new Set(emptyWindowTiles.filter((k) => neededSet.has(k))));
    const gridRects = coverageRectsFor(failedNeeded, gridBbox);
    const gridCoverage = {
      tilesOk,
      // 三方相加 = 相交瓦片总数：取到数 + 没取到数 + 在本区域没有像素的数（互斥且穷尽）
      tilesTotal: tilesOk + failedNeeded.length + emptyWindowNeeded.length,
      failed: failedNeeded.length,
      timedOut: timedOutNeeded.length,
      emptyWindow: emptyWindowNeeded.length,
      // 可审计：具体哪几块没取到（≤20）。有了它，"failed 数"与"rects 数"对不上时可当场核对。
      keys: failedNeeded.slice(0, 20),
      rects: gridRects,
    };
    const grid = resampleTileData(gridBbox, width, height, tileData);
    if (!degraded) {
      saveDemCache(key, {
        bbox: gridBbox, width, height, resolution, elevations: grid.elevations, ts: Date.now(),
        ...(gridCoverage.failed > 0 ? { coverage: gridCoverage } : {}),
      });
    } else {
      const degKey = `deg_${key}`;
      if (!loadDemCache(degKey, true)) {
        saveDemCache(degKey, {
          bbox: gridBbox, width, height, resolution, elevations: grid.elevations, ts: Date.now(),
          ...(gridCoverage.failed > 0 ? { coverage: gridCoverage } : {}),
        });
      }
    }

    // 请求网格从量化网格二次重采样（响应 bbox 仍为请求 bbox，客户端按自身 bbox 定位）
    const req = resampleFromGrid(grid.elevations, gridBbox, width, height, [west, south, east, north], width, height);
    const validRate = req.validCount / (width * height);
    const tilesTotal = gridCoverage.tilesTotal; // B3788：口径统一（取到+没取到+无像素），不再直接用相交数
    /**
     * B4989 —— **慢成功（>10s 但 200）必须能在事后拆开**（两次现场：11-23 `40,953ms 200`、B4949 同日一条）。
     *
     * 现象：响应 200、耗时 41s，而预算是 25s（`DEM_REQUEST_BUDGET_MS`），`readTimeoutFor()` 也已按剩余预算封顶
     * ⇒ **光看代码推不出那 16 秒花在哪**（可能是慢出站、可能是概览兜底、也可能是事件循环被挤压 —— B4304）。
     * 落地：慢成功时打一行带分段的 warn（不改变响应、不改预算）。下一次再出现就能直接读数，不用再猜。
     */
    const __elapsed = Date.now() - __t0Handler;
    // B4989b：阀值可配（默认 10s）—— 否则"这条日志会不会打"无法在测试里验证（B4174 同一课）
    const __slowSuccessMs = Number(process.env.DEM_SLOW_SUCCESS_MS ?? 10_000);
    if (__elapsed >= __slowSuccessMs) {
      console.warn('[dem_proxy] 慢成功（超过阀值）'
        + ` ${__elapsed}ms bbox=${[west, south, east, north].map((v) => Number(v).toFixed(3)).join(',')}`
        + ` grid=${width}x${height}@${resolution}m tilesOk=${tilesOk}/${tilesTotal}`
        + ` failed=${gridCoverage.failed} timedOut=${timedOutNeeded.length} emptyWindow=${gridCoverage.emptyWindow}`
        + ` budgetMs=${REQUEST_TOTAL_BUDGET_MS} deadlineLeft=${deadlineLeft()}ms`
        + ` overview=${usedOverview ? 1 : 0} overviewFallback=${overviewFallback ? 1 : 0} degraded=${degraded ? 1 : 0}`
        + ` slowMs=${__slowSuccessMs}`);
    }
    res.json({
      ok: true, width, height, bbox: [west, south, east, north], resolution, validRate,
      elevations: req.elevations, cache: 'miss',
      // B3604：`coverage` 说明"这块地形是否完整"——部分瓦片失败时调用方必须知道（不是降级，是缺块）
      coverage: {
        tilesOk,
        tilesTotal,
        failed: gridCoverage.failed,
        timedOut: timedOutNeeded.length,
        emptyWindow: gridCoverage.emptyWindow,
        // B3788：`complete` 以「实际取到的块数」判定，不以「失败名单是否为空」判定
        // ——预算耗尽跳过时旧写法会把缺块报成完整（tilesOk < tilesTotal 却 complete=true）。
        complete: gridCoverage.failed === 0,
        failedTileKeys: gridCoverage.keys ?? [],
        failedRects: gridRects
          .map((r) => rectGridToRequest(r, gridBbox, [west, south, east, north]))
          .filter((r): r is number[] => Array.isArray(r)),
      },
      partial: (partial || failedTiles.length > 0) || undefined,
      degraded: degraded || undefined,
      overview: usedOverview || undefined,
      // B4417：只拿到概览层 ⇒ 客户端应换源（terrarium 更细），而不是把 215m 当 30m 用
      ...(overviewFallback ? { overviewFallback: true } : {}),
    });
  } catch (err) {
    console.warn('[dem_proxy] Copernicus 读取异常:', err instanceof Error ? err.message : err);
    // B1407：异常路径同样尝试 serve-stale（res 未写时才有效；已写响应时 next 不可达）
    if (!res.headersSent && cacheKeyForStale && staleResolution !== null) {
      try {
        const stale = loadDemCache(cacheKeyForStale, true);
        if (stale) {
          const r = resampleFromGrid(
            stale.elevations, stale.bbox, stale.width, stale.height,
            [west, south, east, north], width, height,
          );
          res.json({
            ok: true, width, height, bbox: [west, south, east, north], resolution: staleResolution,
            validRate: r.validCount / (width * height), elevations: r.elevations, cache: 'stale',
          });
          return;
        }
      } catch { /* stale 回退失败则维持 502 */ }
    }
    // B2321 日志批：同上，502 响应体补 retryable 标记 + Retry-After 头
    res.set('Retry-After', '60');
    res.status(502).json({ ok: false, error: 'Copernicus 数据读取失败', retryable: true });
  }
});

// ═══════════════════════════════════════
// 定时兜底清扫（unref 不阻塞进程退出）
// ═══════════════════════════════════════

const demSweepTimer = setInterval(() => {
  try { cleanupOldDemCache(); } catch { /* 定时器异常不冒泡 */ }
}, SWEEP_INTERVAL_MS);
demSweepTimer.unref?.();
const demFirstSweep = setTimeout(() => {
  try { cleanupOldDemCache(); } catch { /* 同上 */ }
}, SWEEP_FIRST_DELAY_MS);
demFirstSweep.unref?.();

/** 停止定时器（测试隔离；生产进程退出由 unref 保证不悬挂） */
export function stopDemSweepTimer(): void {
  clearInterval(demSweepTimer);
  clearTimeout(demFirstSweep);
}

/**
 * GET /api/imagery/analyze?lat=&lng=&zoom=&grid=
 * B3294：影像像素分析——天地图影像瓦片（img_w，18 级≈0.57m/px）服务端取数→解码→分类。
 * 红线 6：影像出站全部在服务端（复用瓦片代理缓存与天地图节流），前端只拿结构化结果。
 * 参数：lat/lng 中心；zoom 瓦片级（默认 18）；grid 瓦片矩阵边长（1=单瓦片，2=2×2，3=3×3）。
 */
/**
 * B3425：影像分析结果短 TTL 缓存（日志驱动）。
 *
 * 由来：`user_activity-20261021.jsonl` 实测 3 次 `GET /api/imagery/analyze` 耗时 53s/53s/58s（均 200）——
 * 每次都要 取 grid² 瓦片 → 解码 → 分类 → 连通域，同一点位在数分钟内被重复请求（分析重跑/切面板）
 * 就再付一次全价。此处按「点位(1e-5≈1m) + zoom + grid」做 10 分钟 TTL 缓存：
 *  - 命中即返回原结果 + `cached:true` / `cacheAgeMs`（前端不消费额外字段，纯附加）；
 *  - 上限 30 条，超限淘汰最旧（Map 插入序），避免长驻内存；
 *  - 失败路径（502/500）**不缓存**，上游一恢复即能重取。
 * 红线：影像出站仍在服务端（瓦片代理），缓存不改变数据来源与分类口径。
 */
const IMAGERY_CACHE_TTL_MS = 10 * 60 * 1000;
const IMAGERY_CACHE_MAX = 30;
const imageryCache = new Map<string, { at: number; payload: Record<string, unknown> }>();

/**
 * B3573：有界并发 + 请求预算的**通用批取**（导出供单测；影像路由用它取瓦片）。
 *
 * - 每批最多 `concurrency` 个并发（顺序仍按入参顺序返回）；
 * - 超过 `budgetMs` 立即停止并返回 `budgetExceeded: true`（调用方据此回 504 + retryAfterMs）；
 * - 任一 fetch 返回 null 即视为失败（`failedIndex` 指出第几个），调用方据此回 502。
 */
export async function fetchBounded<T>(
  coords: Array<[number, number]>,
  opts: { concurrency: number; budgetMs: number; deadline?: number },
  fetcher: (x: number, y: number) => Promise<T | null>,
  now: () => number = Date.now,
): Promise<{ items: T[]; budgetExceeded: boolean; failedIndex: number | null }> {
  const concurrency = Math.max(1, Math.min(9, Math.floor(opts.concurrency) || 3));
  const deadline = opts.deadline ?? now() + Math.max(1, opts.budgetMs);
  const items: T[] = [];
  for (let i = 0; i < coords.length; i += concurrency) {
    if (now() > deadline) return { items, budgetExceeded: true, failedIndex: null };
    const chunk = coords.slice(i, i + concurrency);
    const fetched = await Promise.all(chunk.map(([x, y]) => fetcher(x, y)));
    for (let k = 0; k < chunk.length; k++) {
      const got = fetched[k];
      if (got === null || got === undefined) return { items, budgetExceeded: false, failedIndex: i + k };
      items.push(got);
    }
  }
  return { items, budgetExceeded: false, failedIndex: null };
}

/** 缓存键：点位保留 1e-5 度（≈1m），保证同点重复分析命中、邻点不误命中 */
export function imageryCacheKey(lat: number, lng: number, zoom: number, grid: number): string {
  return `${zoom}/${grid}/${lat.toFixed(5)}/${lng.toFixed(5)}`;
}

/** 取缓存（过期即删）；命中返回 payload 与年龄 */
export function getCachedImagery(
  key: string,
  now: number = Date.now(),
): { payload: Record<string, unknown>; ageMs: number } | null {
  const hit = imageryCache.get(key);
  if (!hit) return null;
  if (now - hit.at > IMAGERY_CACHE_TTL_MS) {
    imageryCache.delete(key);
    return null;
  }
  // LRU：命中后移到末尾（Map 顺序即淘汰顺序）
  imageryCache.delete(key);
  imageryCache.set(key, hit);
  return { payload: hit.payload, ageMs: Math.max(0, now - hit.at) };
}

/** 写缓存（超上限淘汰最旧） */
export function putCachedImagery(key: string, payload: Record<string, unknown>, now: number = Date.now()): void {
  if (imageryCache.size >= IMAGERY_CACHE_MAX) {
    const oldest = imageryCache.keys().next().value;
    if (oldest) imageryCache.delete(oldest);
  }
  imageryCache.delete(key);
  imageryCache.set(key, { at: now, payload });
}

/** 测试清理 */
export function clearImageryCacheForTest(): void {
  imageryCache.clear();
}

export const IMAGERY_CACHE = { TTL_MS: IMAGERY_CACHE_TTL_MS, MAX: IMAGERY_CACHE_MAX } as const;

imageryRouter.get('/api/imagery/analyze', async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const zoom = Math.min(19, Math.max(14, Number(req.query.zoom) || 18));
  const grid = Math.min(3, Math.max(1, Number(req.query.grid) || 2));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -85 || lat > 85 || lng < -180 || lng > 180) {
    res.status(400).json({ ok: false, error: 'lat/lng 非法' });
    return;
  }
  const cacheKey = imageryCacheKey(lat, lng, zoom, grid);
  const cachedHit = getCachedImagery(cacheKey);
  if (cachedHit) {
    res.setHeader('X-Imagery-Cache', 'hit');
    res.json({ ...cachedHit.payload, cached: true, cacheAgeMs: cachedHit.ageMs });
    return;
  }
  try {
    const n = 2 ** zoom;
    const xt = ((lng + 180) / 360) * n;
    const latRad = (lat * Math.PI) / 180;
    const yt = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
    const cx = Math.floor(xt), cy = Math.floor(yt);
    const startX = cx - Math.floor(grid / 2);
    const startY = cy - Math.floor(grid / 2);

    // B3573（日志驱动）：瓦片改为**有界并发**取数 + 请求级预算。
    // 由来：`user_activity` 实测该端点正常 3–6s，但有多次 **52–58s**（10-21 16:22 真实用户 58.1s、
    // 10-22 15:26 真实用户 54.6s）。原实现 grid²（最多 9）瓦片**串行** `await getTile`，
    // 冷缓存且上游慢时 9 × 6s ≈ 54s —— 与实测完全吻合。
    // 两条修正：①有界并发（默认 3，可用 IMAGERY_TILE_CONCURRENCY 调）；②总预算（默认 20s，
    // 超时返回 504 + retryAfterMs，而不是让用户干等一分钟）。
    const concurrency = Math.max(1, Math.min(9, Number(process.env.IMAGERY_TILE_CONCURRENCY ?? 3) || 3));
    // 预算默认 45s（实测依据见下）：冷缓存 9 瓦片在上游慢时 **串行 46s / 并发 33.6s**（2026-10-23 复测），
    // 日志里真实用户最坏 54–58s。20s/35s 会**误杀合法冷请求**（首版两次踩过）；
    // 45s 只砍掉"比并发耗时还高一截"的病态请求，同时并发已把典型值压到一半。
    const budgetMs = Math.max(1000, Number(process.env.IMAGERY_BUDGET_MS ?? 45_000) || 45_000);
    const deadline = Date.now() + budgetMs;
    const coords: Array<[number, number]> = [];
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const x = ((startX + c) % n + n) % n;
        const y = Math.max(0, Math.min(n - 1, startY + r));
        coords.push([x, y]);
      }
    }
    const tiles: Array<{ rgba: Uint8Array; width: number; height: number }> = [];
    let tileBytes = 0;
    // B3698：**先量再改**——冷启动 9s 里"取瓦片 / 解码 / 分类"各占多少，以前只能猜。
    // 只加只读 timings 字段（前端不消费），用于决定该压哪一段。
    const timings: Record<string, number> = { tilesMs: 0, decodeMs: 0, classifyMs: 0, buildingsMs: 0, roadsMs: 0, totalMs: 0 };
    const tStart = Date.now();
    const fetched = await fetchBounded(coords, { concurrency, budgetMs, deadline }, (x, y) => getTile('satellite', zoom, x, y));
    timings.tilesMs = Date.now() - tStart;
    if (fetched.budgetExceeded) {
      res.set('Retry-After', '30');
      return res.status(504).json({
        ok: false, error: `影像分析超时（${Math.round(budgetMs / 1000)}s 预算内未取完瓦片）`, retryable: true, retryAfterMs: 30_000,
      });
    }
    const tDecode = Date.now();
    for (let k = 0; k < fetched.items.length; k++) {
      const [x, y] = coords[k];
      const buf = fetched.items[k];
      tileBytes += buf.length;
      const decoded = await decodeImageToRgba(buf);
      if (!decoded) return res.status(502).json({ ok: false, error: `瓦片 ${zoom}/${x}/${y} 解码失败` });
      tiles.push(decoded);
    }
    timings.decodeMs = Date.now() - tDecode;
    if (fetched.failedIndex !== null) {
      const [x, y] = coords[fetched.failedIndex];
      return res.status(502).json({ ok: false, error: `瓦片 ${zoom}/${x}/${y} 获取失败（上游不可用）` });
    }

    const mosaic = buildMosaic(tiles, grid, grid);
    if (!mosaic) return res.status(500).json({ ok: false, error: '拼贴失败（瓦片尺寸不一致）' });

    const tClassify = Date.now();
    const stats = classifyTilePixels(mosaic.rgba, mosaic.width, mosaic.height);
    timings.classifyMs = Date.now() - tClassify;   // B3698：就地取，别放到后面（不然会把 buildings/roads 一起算进去）

    // 像元尺度：Web Mercator 分辨率 = 156543.03392 * cos(lat) / 2^zoom （m/px，按 256px 瓦片计）。
    // B3295 修复：原式误再除 256（得 0.0006m/px），且 156543/2^zoom 已是「每像素」而非「每瓦片」。
    const pixelSizeM = (156543.03392 * Math.cos(latRad)) / n;
    // 参照点在拼贴中的像元坐标
    const originPx = {
      x: (xt - startX) * 256,
      y: (yt - startY) * 256,
    };
    const edge = waterEdgeFromMask(stats.waterMask, stats.width, stats.height, pixelSizeM, originPx);
    // B3295：环带半径自适应拼贴覆盖（取短边的 40%，避免全越界）；同时透出覆盖范围
    const coverageM = Math.min(stats.width, stats.height) * pixelSizeM / 2;
    const ringRadiusM = Math.max(60, Math.round(coverageM * 0.8));
    const ringRatios = ringWaterRatiosFromMask(stats.waterMask, stats.width, stats.height, originPx, pixelSizeM, ringRadiusM);

    // B3698：**这三段才是冷启动的真凶**（实测 handler 内 timings.total 仅 414ms，而墙钟 7.8s）——
    // 之前 timings 是在 payload 字面量里算的，那时 buildings/roads/greenPatches 还没跑。
    const tBuildings = Date.now();
    const buildingsDetected = detectBlobs(builtUpMask(stats.classes), stats.width, stats.height, pixelSizeM, { minAreaPx: 30, maxBlobs: 30 });
    const buildingsPayload = {
      totalBlobs: buildingsDetected.totalBlobs, sourceRatio: buildingsDetected.sourceRatio,
      method: buildingsDetected.method, note: buildingsDetected.note, blobs: buildingsDetected.blobs.slice(0, 12),
    };
    timings.buildingsMs = Date.now() - tBuildings;

    const tRoads = Date.now();
    const gray = new Uint8Array(stats.classes.length);
    for (let i = 0; i < stats.classes.length; i++) {
      // 建成(3) 与 其他(0) 同属「低饱和/灰」——道路多落在这两类（植被/水体已排除）
      if (stats.classes[i] === 3) gray[i] = 1;
    }
    const roadsExtracted = extractRoadSegments(gray, stats.width, stats.height, pixelSizeM, { maxRoadHalfWidthM: 12 });
    const roadsPayload = {
      totalSegments: roadsExtracted.totalSegments, candidateRatio: roadsExtracted.candidateRatio,
      method: roadsExtracted.method, note: roadsExtracted.note, segments: roadsExtracted.segments.slice(0, 12),
    };
    timings.roadsMs = Date.now() - tRoads;

    const tGreen = Date.now();
    const greenDetected = detectBlobs(vegetationMask(stats.classes), stats.width, stats.height, pixelSizeM, { minAreaPx: 200, maxBlobs: 10 });
    const greenPayload = { totalBlobs: greenDetected.totalBlobs, blobs: greenDetected.blobs.slice(0, 6) };
    timings.greenMs = Date.now() - tGreen;

    const payload = {
      ok: true,
      method: stats.method,
      note: stats.note,
      zoom,
      grid,
      pixelSizeM: Math.round(pixelSizeM * 100) / 100,
      tileBytes,
      // B3698：分阶段耗时（只读诊断；冷启动时用来定位瓶颈）
      timings: (() => {
        timings.totalMs = Date.now() - tStart;
        return timings;
      })(),
      mosaic: { width: stats.width, height: stats.height },
      // B3302：拼贴覆盖范围（经纬度）——前端据此把像素坐标换算为地图坐标，实现影像识别结果叠加
      coverageBbox: (() => {
        const n2 = 2 ** zoom;
        const lngOf = (xt2: number) => (xt2 / n2) * 360 - 180;
        const latOf = (yt2: number) => {
          const nn = Math.PI - 2 * Math.PI * yt2 / n2;
          return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(nn) - Math.exp(-nn)));
        };
        return [lngOf(startX), latOf(startY + grid), lngOf(startX + grid), latOf(startY)] as [number, number, number, number];
      })(),
      counts: stats.counts,
      ratios: stats.ratios,
      shorelinePixels: stats.shorelinePixels,
      nearestWaterEdge: edge,
      ringWaterRatios: ringRatios,
      // B3296：建筑/绿地块轮廓（0.46m/px 影像连通域）——仅可见轮廓，不替代 OSM 建筑
      buildings: buildingsPayload,
      // B3301：道路线状提取（低饱和灰色掩膜 → 形态学开运算 → PCA 主轴线段）
      roads: roadsPayload,
      greenPatches: greenPayload,
      ringRadiusM,
      coverageRadiusM: Math.round(coverageM),
    } as unknown as Record<string, unknown>;
    putCachedImagery(cacheKey, payload);
    res.setHeader('X-Imagery-Cache', 'miss');
    return res.json(payload);
  } catch (e) {
    return res.status(502).json({ ok: false, error: String((e as Error)?.message || e).slice(0, 160) });
  }
});

/** 影像解码（PNG/JPEG → RGBA） */
async function decodeImageToRgba(buf: Buffer): Promise<{ rgba: Uint8Array; width: number; height: number } | null> {
  try {
    const isPng = buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50;
    if (isPng) {
      const { PNG } = await import('pngjs');
      const png = PNG.sync.read(buf);
      return { rgba: new Uint8Array(png.data), width: png.width, height: png.height };
    }
    const { decode } = await import('jpeg-js');
    const img = decode(buf, { useTArray: true, maxMemoryUsageInMB: 512 });
    return { rgba: new Uint8Array(img.data), width: img.width, height: img.height };
  } catch {
    return null;
  }
}
