/**
 * 国内地理数据源（Overpass 不可达时的第二通道）— 当前实现：高德地图 Web 服务
 *
 * 背景：受限网络下海外 Overpass 镜像可能全部不可达（SNI 阻断/证书劫持/超时），
 * 本模块提供国内 POI 周边检索作为冗余通道，保证外煞评估在 Overpass
 * 全挂时仍有建筑/POI 点位数据可分析。发布架构（客户端零直连）下默认经
 * 服务端代理 /api/geo/amap-proxy 出站（key 服务端读取），仅降级模式
 * （VITE_GEO_DIRECT_FALLBACK=true）才允许浏览器直连高德。
 *
 * 数据性质诚实化：高德返回的是 POI 点（餐饮/购物/住宅/写字楼等），
 * 非 OSM 的道路线/建筑面——路冲/反弓等依赖线几何的外煞无法检测，
 * 由调用方（geospatial_fetch）在 warning 中显式标注。
 *
 * key 配置（单独文件，用户可自定义/增删，不硬编码）：
 *   server/data/geo_keys.json（服务端私有，红线6：key 不进浏览器网络栈；历史 public/geo_keys.example.json 模板参考）：
 *   { "amap": ["高德Web服务key1", "key2", ...] }   ← 多个 key 并发冗余/分摊配额
 * 编辑文件后刷新页面即生效（dev 直读 public，prod 直读 dist 同名文件）。
 * key 申请：https://console.amap.com 创建「Web服务」类型 key，并在安全设置
 * 中配置域名白名单（本地开发填 http://localhost:5173 / http://localhost:3000）。
 */

import { viteEnv } from '../../utils/vite_env.ts';
import logger from '../../utils/logger';

/**
 * 发布架构开关：客户端零直连——高德 POI 默认仅经服务端代理 /api/geo/amap-proxy 出站；
 * 浏览器直连 restapi.amap.com 仅允许构建期显式 VITE_GEO_DIRECT_FALLBACK=true
 * （无服务端环境的本地开发降级模式）时启用。
 * 运行时读取（非模块级常量）以允许测试按用例切换发布/降级模式（同 geospatial_fetch.overpassDirectEnabled）。
 */
function directFallbackEnabled(): boolean {
  return viteEnv().VITE_GEO_DIRECT_FALLBACK === 'true';
}

/** 归一化 POI（坐标约定 [lat, lng]，与 OSM 要素一致） */
export interface DomesticPoi {
  id: string;
  name: string;
  /** 高德分类名（如「商务写字楼;写字楼」，取首段），用于建筑类型语义映射 */
  category: string;
  position: [number, number];
  /** 到查询中心距离（米，Haversine 自算，不依赖服务端字段） */
  distance: number;
}

export interface DomesticPoiResult {
  /** 数据源标识（amap） */
  source: string;
  pois: DomesticPoi[];
}

export interface GeoKeysConfig {
  amap: string[];
}

const CONFIG_URL = '/geo_keys.json';
const CONFIG_TTL = 10 * 60 * 1000; // 配置成功缓存 10min；失败不缓存（每次重试，编辑后最快生效）

let configCache: { keys: GeoKeysConfig; ts: number } | null = null;
// 会话内 key 黑名单：明确校验失败（如 10009 平台类型不匹配/10008 KEY 无效）的 key 自动标记并
// 轮换（后续调用排除），避免一个坏 key 每次评估都拉长失败链路；刷新页面即重置（非持久惩罚）
let keyBlacklist = new Set<string>();

/** key 级错误码集合（key 本身无效/无权/平台不匹配，排除该 key 后重试其余 key 有意义） */
const KEY_LEVEL_INFOCODES = new Set(['10002', '10003', '10008', '10009', '10012']);

/** 判断单 key 失败是否为 key 级错误（如 10009 平台类型不匹配），是则排除该 key 重试 */
function isKeyLevelError(err: string): boolean {
  const m = /高德周边检索失败（(\d{5})）/.exec(err);
  return m ? KEY_LEVEL_INFOCODES.has(m[1]) : false;
}

/** 清除 key 黑名单（测试/“重新检测”用：清 failCache 后重跑全量 key） */
export function clearGeoKeyBlacklist(): void {
  keyBlacklist = new Set();
}

/**
 * 读取国内源 key 配置 — 仅构建期 VITE_GEO_DIRECT_FALLBACK=true 降级模式（浏览器直连高德）
 * 才 fetch 浏览器端 key 文件。发布架构（客户端零直连）默认模式不向 /geo_keys.json 发请求：
 * key 由服务端代理自 server/data/geo_keys.json 读取，客户端网络栈零接触（红线6）。
 * 成功缓存 10 分钟；读取失败（文件缺失/网络错误）返回空配置且不缓存。
 */
export async function loadGeoKeys(): Promise<GeoKeysConfig> {
  if (!directFallbackEnabled()) return { amap: [] };
  if (configCache && Date.now() - configCache.ts < CONFIG_TTL) return configCache.keys;
  try {
    if (typeof fetch === 'undefined') return { amap: [] };
    const resp = await fetch(CONFIG_URL, { cache: 'no-store' });
    if (!resp.ok) return { amap: [] };
    const json = await resp.json();
    const keys: GeoKeysConfig = {
      amap: Array.isArray(json.amap)
        ? json.amap.filter((k: unknown): k is string => typeof k === 'string' && k.length > 0)
        : [],
    };
    configCache = { keys, ts: Date.now() };
    return keys;
  } catch {
    return { amap: [] }; // 失败不缓存：文件补齐/网络恢复后下次立即生效
  }
}

/** 清除配置缓存（测试与运行时"立即重载配置"用） */
export function clearGeoKeysCache(): void {
  configCache = null;
}

/** Haversine 距离（米）——内联实现避免与 geospatial_fetch 循环依赖 */
function haversineMeters(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const dLat = (b[0] - a[0]) * Math.PI / 180;
  const dLng = (b[1] - a[1]) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 +
    Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/**
 * 查询国内 POI（高德周边检索）——双通道（发布架构客户端零直连）：
 * ①服务端代理（默认/唯一出站：/api/geo/amap-proxy，key 服务端读取，客户端网络栈零接触，
 *    无 CORS/域名白名单限制；代理失败透传服务端诊断，不直连）；
 * ②浏览器直连 restapi.amap.com（仅构建期 VITE_GEO_DIRECT_FALLBACK=true 的降级模式，
 *    纯静态托管无 server 场景，依赖控制台域名白名单配置）。
 * 降级模式多 key 并发请求（配额分摊 + 冗余）；全部未配置 → 立即返回错误（零请求）。
 */
export async function fetchDomesticPois(
  lat: number,
  lng: number,
  radius: number,
  timeoutMs: number,
): Promise<DomesticPoiResult | { error: string }> {
  // ① 配置预检：仅降级模式（浏览器直连高德）需客户端 key；发布模式 key 由服务端代理读取，
  //    客户端无需 /geo_keys.json（红线6：key 不进浏览器网络栈）——直接走代理，服务端自判 key。
  //    黑名单（校验失败）key 过滤仅降级模式有意义（代理模式 key 在服务端轮换）。
  if (!directFallbackEnabled()) {
    return fetchAmapProxy(lat, lng, radius);
  }
  const { amap } = await loadGeoKeys();
  const usable = amap.filter(k => !keyBlacklist.has(k));
  if (usable.length === 0) {
    const hint = amap.length > 0 && keyBlacklist.size > 0
      ? `（${keyBlacklist.size} 个 key 已因校验失败被自动轮换，见浏览器控制台；刷新页面重置）`
      : '';
    return { error: `国内源未配置（服务端 server/data/geo_keys.json 缺 amap key，或降级模式 public/geo_keys.json）${hint}` };
  }
  // ② 服务端代理（发布架构唯一出站通道：无域名白名单限制，受限网络下更可靠）
  const proxied = await fetchAmapProxy(lat, lng, radius);
  if ('pois' in proxied) return proxied;
  // 发布架构（客户端零直连）：代理失败透传服务端诊断（key 配额/网络/校验问题），不直连高德；
  // 仅构建期 VITE_GEO_DIRECT_FALLBACK=true 的降级模式（无服务端环境本地开发）才回退直连
  if (!directFallbackEnabled()) return proxied;
  // ③ 回退直连（降级模式：server 未部署/代理不可达场景）：多 key 并发，任一成功即用；
  //    明确校验失败的 key（如 10009 平台类型不匹配）自动排除后重试其余 key，
  //    避免一个坏 key 拖垮整个通道（轮数 ≤ key 数，通常 1-2 轮即出结果）
  const directTimeout = Math.min(timeoutMs, DIRECT_TIMEOUT_CAP_MS);
  const attempts: Array<{ key: string; result: DomesticPoiResult | { error: string } }> = [];
  let active = usable;
  while (active.length > 0) {
    const round = await Promise.all(
      active.map(async k => ({ key: k, result: await fetchAmapAround(k, lat, lng, radius, directTimeout) })),
    );
    attempts.push(...round);
    // 先收集 key 级错误并加入黑名单（即使本轮有其他 key 成功，也记录坏 key 供后续调用轮换，
    // 避免一个坏 key 在每次评估中都拖长失败链路）；随后才按成功命中返回
    const badKeys = new Set(round
      .filter(r => 'error' in r.result && isKeyLevelError(r.result.error))
      .map(r => r.key));
    badKeys.forEach(k => {
      keyBlacklist.add(k);
      const detail = round.find(r => r.key === k);
      const reason = detail && 'error' in detail.result ? detail.result.error : '未知';
      logger.warn('geo', `高德 key 校验失败已轮换：${k.slice(0, 6)}…（${reason}）`);
    });
    const hit = round.find((r): r is { key: string; result: DomesticPoiResult } => 'pois' in r.result);
    if (hit) return hit.result;
    // 无 key 级错误（全部网络/配额问题）则无重试意义；有则下一轮仅重试其余 key
    if (badKeys.size === 0) break;
    active = active.filter(k => !badKeys.has(k));
  }
  const errs = attempts.map(r => ('error' in r.result ? r.result.error : ''));
  return { error: `国内源全部失败：${errs.join('；')}` };
}

const AMAP_PROXY_URL = '/api/geo/amap-proxy';
// 客户端代理请求超时须 > 服务端内部超时（6s），避免慢查询被客户端提前 abort；
// 8s→12s：与外煞获取主链路超时（15s）对齐，缓解弱网下代理慢查询被提前 abort
const AMAP_PROXY_TIMEOUT_MS = 12_000;
// 直连超时上限：主链路传入 timeoutMs 可能更大，这里 clamp 到 12s 防止单 key 慢查询拖长总链路
const DIRECT_TIMEOUT_CAP_MS = 12_000;

/** 服务端代理通道（失败原因透传服务端诊断，便于定位 key/配额/网络问题） */
async function fetchAmapProxy(
  lat: number,
  lng: number,
  radius: number,
): Promise<DomesticPoiResult | { error: string }> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), AMAP_PROXY_TIMEOUT_MS);
    const resp = await fetch(AMAP_PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lng, radius }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!resp.ok) {
      try {
        const errJson = await resp.json();
        if (errJson && typeof errJson.error === 'string') return { error: `高德代理：${errJson.error}` };
      } catch { /* 非 JSON 错误体，走通用文案 */ }
      return { error: `高德代理失败 (HTTP ${resp.status})` };
    }
    return parseAmapResponse(await resp.json(), lat, lng);
  } catch (err) {
    const aborted = typeof DOMException !== 'undefined' &&
      err instanceof DOMException && err.name === 'AbortError';
    return { error: `高德代理${aborted ? '超时' : '不可达'}` };
  }
}

/** 高德周边响应解析（代理/直连共用）：status=1 归一化为 DomesticPoi，否则错误 */
function parseAmapResponse(json: any, lat: number, lng: number): DomesticPoiResult | { error: string } {
  if (!json || json.status !== '1') {
    return { error: `高德周边检索失败（${String(json?.infocode ?? json?.info ?? '?')}）` };
  }
  const pois: DomesticPoi[] = ((json.pois as any[]) || []).map((p: any): DomesticPoi => {
    const [plng, plat] = String(p.location ?? '').split(',').map(Number);
    const position: [number, number] = [plat, plng];
    return {
      id: `amap/${String(p.id ?? '') || p.name || 'poi'}`,
      name: p.name ?? '未命名 POI',
      category: String(p.type ?? '').split(';')[0] ?? '',
      position,
      distance: Math.round(haversineMeters([lat, lng], position)),
    };
  }).filter(p => Number.isFinite(p.position[0]) && Number.isFinite(p.position[1]));
  return { source: 'amap', pois };
}

/** 高德 v3 周边检索（无关键词、types 缺省查全部类别 POI） */
async function fetchAmapAround(
  key: string,
  lat: number,
  lng: number,
  radius: number,
  timeoutMs: number,
): Promise<DomesticPoiResult | { error: string }> {
  const url = 'https://restapi.amap.com/v3/place/around?' +
    `key=${encodeURIComponent(key)}` +
    `&location=${lng.toFixed(6)},${lat.toFixed(6)}` +
    `&radius=${Math.round(radius)}&offset=25&page=1&extensions=base`;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!resp.ok) return { error: `高德周边检索 HTTP ${resp.status}` };
    return parseAmapResponse(await resp.json(), lat, lng);
  } catch (err) {
    const aborted = typeof DOMException !== 'undefined' &&
      err instanceof DOMException && err.name === 'AbortError';
    return { error: `高德周边检索${aborted ? '超时' : '网络失败'}` };
  }
}
