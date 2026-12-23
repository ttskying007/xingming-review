/**
 * 网络智能路由（用户需求：本地可直接访问资源 → 直连，不通 → 服务端代理）
 *
 * 现状（构建期静态决定）：VITE_TILE_PROXY_ENABLED 编译时常量，发布模式强制代理。
 * 本模块增加**运行时自适应**：探测直连上游可达性，可达则直连（省代理往返/带宽），
 * 不可达则回落代理。探测结果 localStorage 缓存（TTL 10min）避免每次探测。
 *
 * 安全约束：
 * - 默认仍以代理为主（发布架构"服务端唯一出站出口"不变）
 * - 仅当探测确认直连可达才切换（自建镜像/局域网/公网可达场景）
 * - 探测失败静默回落代理，不产生用户可见错误
 *
 * 用法：
 *   const route = getRouteDecision('tiles', 'osm');
 *   // route.mode === 'proxy' | 'direct'
 */

import { viteEnv } from './vite_env';
import { getMapSourceConfigSync } from './map_source_config';

const PROBE_CACHE_KEY = 'xmsy_network_route';
const PROBE_TTL_MS = 10 * 60 * 1000; // 10 分钟

export interface ProbeCache {
  /** 上次探测时间戳 */
  ts: number;
  /** 直连上游可达性（按类别） */
  reachable: Partial<Record<RouteKind, boolean>>;
}

type RouteKind = 'tiles' | 'dem' | 'geo';

/** 各类别直连探测 URL（GET 小请求；失败静默） */
const PROBE_URLS: Record<RouteKind, string[]> = {
  // OSM 瓦片子域
  tiles: ['https://a.tile.openstreetmap.org/0/0/0.png'],
  // Terrarium DEM（S3 无 CORS 头，浏览器直连会被拦——探测用 HEAD 或 no-cors 只判可达性）
  dem: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/0/0/0.png'],
  // Overpass API（POST 才查询，GET 根路径探测）
  geo: ['https://overpass-api.de/api/'],
};

/** 模块级状态：进程内记忆（避免重复探测） */
let inFlight: Partial<Record<RouteKind, Promise<boolean>>> = {};
let lastDecision: Partial<Record<RouteKind, boolean>> = {};

/** 纯函数：探测结果 → 缓存条目（测试用；TTL 判定与合并逻辑可测） */
export function mergeProbeCache(
  existing: ProbeCache | null,
  kind: RouteKind,
  reachable: boolean,
  now = Date.now(),
): ProbeCache {
  const base = existing && now - existing.ts <= PROBE_TTL_MS
    ? { ...existing, reachable: { ...existing.reachable } }
    : { ts: now, reachable: {} };
  base.reachable[kind] = reachable;
  base.ts = now;
  return base;
}

/** 纯函数：缓存 → 路由决策（测试用） */
export function decideFromCache(cache: ProbeCache | null, kind: RouteKind): { mode: 'proxy' | 'direct'; probeState: 'cached' | 'probing' | 'unknown' } {
  if (cache?.reachable[kind] === true) return { mode: 'direct', probeState: 'cached' };
  if (cache?.reachable[kind] === false) return { mode: 'proxy', probeState: 'cached' };
  return { mode: 'proxy', probeState: 'probing' };
}

function readCache(): ProbeCache | null {
  try {
    const raw = localStorage.getItem(PROBE_CACHE_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as ProbeCache;
    if (Date.now() - c.ts > PROBE_TTL_MS) return null;
    return c;
  } catch { return null; }
}

function writeCache(reachable: ProbeCache['reachable']): void {
  try {
    localStorage.setItem(PROBE_CACHE_KEY, JSON.stringify({ ts: Date.now(), reachable } satisfies ProbeCache));
  } catch { /* 隐私模式/配额：忽略 */ }
}

/**
 * 探测单 URL 可达性：GET + 短超时 + AbortController。
 * 返回 true 表示"资源可被浏览器请求到"（no-cors 下仅需网络可达，
 * 无法读状态码——对 S3/Overpass 足够判断能否直连）。
 */
async function probeUrl(url: string): Promise<boolean> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const resp = await fetch(url, { method: 'GET', mode: 'no-cors', cache: 'no-store', signal: ctrl.signal });
    clearTimeout(timer);
    // no-cors 模式下 status 恒为 0，网络可达即 resolve → true
    return resp.type === 'opaque' ? true : resp.status < 500;
  } catch {
    return false;
  }
}

/** 探测一类直连上游（并发所有候选 URL，任一可达即 true） */
async function probeKind(kind: RouteKind): Promise<boolean> {
  if (inFlight[kind]) return inFlight[kind]!;
  inFlight[kind] = (async () => {
    const urls = PROBE_URLS[kind] ?? [];
    const results = await Promise.allSettled(urls.map(probeUrl));
    return results.some((r) => r.status === 'fulfilled' && r.value);
  })().finally(() => { inFlight[kind] = undefined; });
  return inFlight[kind]!;
}

/**
 * 公网 IP 判定（私有/回环/保留段 → 本地部署场景，直连公网上游无意义 → 强制代理）
 * 供 getRouteDecision 前置过滤：私网 IP 时跳过直连探测（省一次无谓的网络探测）
 */
export function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  const v = ip.replace(/^::ffff:/i, '').trim();
  if (v === '127.0.0.1' || v === '::1' || v === 'localhost') return true;
  if (/^10\./.test(v) || /^192\.168\./.test(v)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(v)) return true;
  if (/^169\.254\./.test(v)) return true; // link-local
  if (/^0\./.test(v) || /^::ffff:/.test(v) === false && v.startsWith('::')) return true; // 保留
  return false;
}

/** 记录服务端下发的客户端 IP（/api/auth/status clientIp；用于公网判定） */
let knownClientIp: string | undefined;
export function setKnownClientIp(ip: string | undefined): void {
  knownClientIp = ip;
}
export function getKnownClientIp(): string | undefined {
  return knownClientIp;
}

/**
 * 发布架构开关：客户端零直连——瓦片/DEM/地理默认仅经服务端代理出站。
 * 运行时自适应直连（探测可达→直连）仅允许构建期显式 VITE_GEO_DIRECT_FALLBACK=true 时启用，
 * 与 domestic_poi.directFallbackEnabled / geospatial_fetch.overpassDirectEnabled 语义一致：
 * 默认发布构建不向第三方上游发探测请求，不绕过服务端代理/缓存/限流。
 * 运行时读取（非模块级常量）以允许测试按用例切换发布/降级模式。
 */
export function directFallbackEnabled(): boolean {
  return viteEnv().VITE_GEO_DIRECT_FALLBACK === 'true';
}

/**
 * 获取路由决策（同步返回，探测异步触发）：
 * - 构建期显式关代理（VITE_TILE_PROXY_ENABLED=false）→ 恒直连（原行为保留）
 * - 未显式开启直连兜底（VITE_GEO_DIRECT_FALLBACK≠true）→ 恒代理，跳过探测与缓存写入
 * - 否则：缓存命中 → 直接返回缓存结论；无缓存 → 默认代理，后台探测写缓存
 */
export function getRouteDecision(kind: RouteKind): { mode: 'proxy' | 'direct'; probeState: 'cached' | 'probing' | 'unknown' } {
  // 管理员手工控制（config.json map.routeMode）：proxy=恒代理 / direct=恒直连，优先于一切
  // （后台保存后 60s 内生效——map_source_config 缓存 TTL；地图渲染高频调用用同步读）
  const admin = getMapSourceConfigSync();
  if (admin && admin.routeMode === 'direct') return { mode: 'direct', probeState: 'unknown' };
  if (admin && admin.routeMode === 'proxy') return { mode: 'proxy', probeState: 'unknown' };
  // 构建期显式关闭代理（VITE_TILE_PROXY_ENABLED=false）→ 恒直连（原行为保留）
  if (viteEnv().VITE_TILE_PROXY_ENABLED === 'false') {
    return { mode: 'direct', probeState: 'unknown' };
  }
  // 发布架构红线：未显式开启直连兜底（VITE_GEO_DIRECT_FALLBACK=true）→ 恒代理，跳过探测
  // （红线6：客户端零直连；默认构建不向 OSM/AWS/Overpass 发探测，不泄露客户端 IP）
  if (!directFallbackEnabled()) {
    return { mode: 'proxy', probeState: 'unknown' };
  }
  // 私网 IP（本地部署/隧道内网）：直连公网上游无意义 → 恒代理（跳过无谓探测）
  if (knownClientIp && isPrivateIp(knownClientIp)) {
    return { mode: 'proxy', probeState: 'unknown' };
  }
  const cached = readCache();
  const decision = decideFromCache(cached, kind);
  if (decision.mode === 'direct' || (cached?.reachable[kind] !== undefined)) {
    return decision;
  }
  // 无缓存：默认代理，后台探测（结果写缓存供下次决策）
  probeKind(kind).then((ok) => {
    lastDecision[kind] = ok;
    writeCache(mergeProbeCache(readCache(), kind, ok).reachable);
  }).catch(() => { /* 探测失败保持代理 */ });
  return decision;
}

/** 立即探测并返回结论（供启动时预热/测试；受 VITE_GEO_DIRECT_FALLBACK 闸门约束） */
export async function decideRoute(kind: RouteKind): Promise<'proxy' | 'direct'> {
  if (viteEnv().VITE_TILE_PROXY_ENABLED === 'false') return 'direct';
  if (!directFallbackEnabled()) return 'proxy';
  const ok = await probeKind(kind);
  writeCache(mergeProbeCache(readCache(), kind, ok).reachable);
  return ok ? 'direct' : 'proxy';
}

/** 清除路由缓存（网络环境变化/测试用） */
export function clearRouteCache(): void {
  try { localStorage.removeItem(PROBE_CACHE_KEY); } catch { /* ignore */ }
  lastDecision = {};
}
