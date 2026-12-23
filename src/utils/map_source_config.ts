/**
 * 客户端地图与数据源配置读取（管理员后台手工控制）
 *
 * 从服务端公开端点 /api/map-source 读取 config.json 的 map 节点:
 * - tileSource: 瓦片源策略（auto=国内优先自动降级 / china=强制国内 / global=强制全球）
 * - satelliteSource: 3D 卫星（Cesium baseLayer）瓦片源
 * - demSource: DEM 源策略
 * - geocodeSource: 地理编码源
 * - routeMode: 客户端直连/代理（proxy=恒代理发布默认 / auto=运行时探测 / direct=恒直连）
 *
 * 内存缓存 60s（地图渲染高频读取，服务端配置变更 60s 内生效）;
 * 失败/未配置时回退默认值（auto + proxy），不阻塞地图渲染。
 */

export interface MapSourceConfig {
  tileSource: 'auto' | 'china' | 'global';
  satelliteSource: 'auto' | 'china' | 'global';
  demSource: 'auto' | 'china' | 'global';
  geocodeSource: 'auto' | 'china' | 'global';
  routeMode: 'proxy' | 'auto' | 'direct';
}

export const MAP_SOURCE_DEFAULTS: MapSourceConfig = {
  tileSource: 'auto',
  satelliteSource: 'auto',
  demSource: 'auto',
  geocodeSource: 'auto',
  routeMode: 'proxy',
};

const CACHE_TTL_MS = 60 * 1000;
/** fetch 超时：防网络悬挂拖死地图渲染链路 */

const FETCH_TIMEOUT_MS = 5000;
let cached: MapSourceConfig | null = null;
let cacheTs = 0;
let inFlight: Promise<MapSourceConfig> | null = null;
/** 上次惰性预热尝试时间戳（失败冷却，防重复打端点） */
let lastPrefetchTryTs = 0;
/** 惰性预热失败冷却（ms）：服务器断线时避免每帧重试 */
const PREFETCH_COOLDOWN_MS = 10 * 1000;

function isValidMapSource(v: unknown): v is MapSourceConfig {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  const okEnum = (x: unknown, allowed: string[]): boolean => typeof x === 'string' && allowed.includes(x);
  return okEnum(o.tileSource, ['auto', 'china', 'global'])
    && okEnum(o.satelliteSource, ['auto', 'china', 'global'])
    && okEnum(o.demSource, ['auto', 'china', 'global'])
    && okEnum(o.geocodeSource, ['auto', 'china', 'global'])
    && okEnum(o.routeMode, ['proxy', 'auto', 'direct']);
}

async function fetchMapSource(): Promise<MapSourceConfig | null> {
  try {
    // 服务端已下发 Cache-Control: max-age=60（浏览器层缓存），客户端内存 60s 缓存为二次防线
    const resp = await fetch('/api/map-source', { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { map?: unknown };
    if (!isValidMapSource(data?.map)) return null;
    return { ...MAP_SOURCE_DEFAULTS, ...data.map };
  } catch {
    return null;
  }
}

/** 读取地图源配置（60s 缓存；并发去重；失败回退默认） */
export function getMapSourceConfig(): Promise<MapSourceConfig> {
  const now = Date.now();
  if (cached && now - cacheTs < CACHE_TTL_MS) return Promise.resolve(cached);
  if (inFlight) return inFlight;
  inFlight = fetchMapSource().then((cfg) => {
    if (cfg) {
      cached = cfg;
      cacheTs = Date.now();
      return cfg;
    }
    // 失败不缓存（保持 null 语义），返回默认值供调用方不阻塞
    return { ...MAP_SOURCE_DEFAULTS };
  }).finally(() => { inFlight = null; });
  return inFlight;
}

/** 同步读取缓存（未缓存/已过期返回 null——调用方区分"管理员已配置" vs "未配置"；构建期直连开关优先） */
export function getMapSourceConfigSync(): MapSourceConfig | null {
  if (cached && Date.now() - cacheTs < CACHE_TTL_MS) return cached;
  // F7 惰性预热：缓存未填充/过期时后台触发一次拉取（in-flight 去重 + 失败冷却），
  // 本次仍返回 null 走既有逻辑，下次调用（地图渲染高频）即可读到管理员配置
  triggerPrefetch();
  return null;
}

/** 后台预热拉取（fire-and-forget；in-flight 去重 + 失败冷却防重复打端点） */
function triggerPrefetch(): void {
  if (inFlight) return;
  const now = Date.now();
  if (now - lastPrefetchTryTs < PREFETCH_COOLDOWN_MS) return;
  lastPrefetchTryTs = now;
  inFlight = fetchMapSource().then((cfg) => {
    if (cfg) {
      cached = cfg;
      cacheTs = Date.now();
    }
    // 失败不缓存：保持 null 语义，构建期直连开关优先不被覆盖
    return cfg ?? { ...MAP_SOURCE_DEFAULTS };
  }).finally(() => { inFlight = null; });
}

/** 强制刷新（管理员后台保存后调用，立即可见） */
export function invalidateMapSourceConfig(): void {
  cached = null;
  cacheTs = 0;
}

/** 测试用：直接注入配置（跳过网络） */
export function setMapSourceConfigForTest(cfg: MapSourceConfig | null): void {
  cached = cfg ? { ...cfg } : null;
  cacheTs = cfg ? Date.now() : 0;
  inFlight = null;
  lastPrefetchTryTs = 0;
}
