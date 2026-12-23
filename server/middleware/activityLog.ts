/**
 * R15 需求⑤ — 请求活动日志中间件与 IP 归属解析
 *
 * 职责：
 *   - 记录 /api/* 请求：method/path/status/耗时/IP/userId（license 会话解析）/body 摘要；
 *   - body 摘要脱敏（password/passwordHash/token 等字段不落盘，截断 4KB）；
 *   - IP 归属（非代理 IP、县级精度尽力而为）：仅服务端解析，不采信客户端上报；
 *     IP_GEOLOC=offline|amap|auto（默认 auto：高德 IP 定位优先，失败降级离线库）。
 *   - 离线库 ip2region 为可选降级（IP2REGION_XDB 指向 xdb 文件且项目安装 ip2region 包时生效，
 *     否则静默返回 null，不引入硬依赖）；内网/本地 IP 一律不解析归属。
 *
 * 落盘与聚合见 data_store.ts R15 区（异步队列批量 flush，不阻塞请求路径）。
 */

import type { Request, Response, NextFunction } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { verifyToken } from '../license_core.ts';
import { buildIdCached } from '../build_id.ts';   // B4891：日志带构建号（区分新旧构建）
import { jwtSecret } from './authGuard.ts';
import { recordActivity } from '../data_store.ts';

/** 敏感字段黑名单：递归脱敏，不落盘真实值（telemetry.compactPayload 复用同一黑名单） */
export const SENSITIVE_KEYS = new Set([
  'password', 'passwordHash', 'newPassword', 'oldPassword',
  'token', 'accessToken', 'refreshToken', 'authorization',
  'code', 'emailCode', 'verifyCode', 'smsCode',
]);

const BODY_DIGEST_MAX = 4096;
/** 摘要序列化保护：超深/超大 body 不完整序列化（防恶意大 body 引发 CPU 峰值） */
const BODY_DIGEST_MAX_DEPTH = 8;
const BODY_DIGEST_MAX_KEYS = 200;
/** 超过该尺寸（content-length）的 body 不做同步遍历：/api/chat 等携带完整排盘 report 可达数百 KB，
 *  sanitizeValue 递归 + stringify 会在请求路径同步阻塞事件循环（毫秒级×高频请求叠加） */
const BODY_DIGEST_MAX_INPUT = 32 * 1024;
const REGION_TTL_MS = 10 * 60 * 1000;

// ═══════════════════════════════════════
// IP 解析（非代理 IP）
// ═══════════════════════════════════════

/** 私有/本地/保留地址判定（IPv4-mapped IPv6 归一化后判定） */
export function isPrivateIp(ip: string): boolean {
  const v = ip.replace(/^::ffff:/i, '').toLowerCase();
  if (v === '::1' || v === '127.0.0.1' || v === '0.0.0.0') return true;
  if (v.includes(':')) {
    // IPv6：fc00::/7（ULA）、fe80::/10（链路本地）判首段高位
    const first = v.split(':')[0];
    const n = parseInt(first || '0', 16);
    if (Number.isFinite(n) && ((n & 0xfe00) === 0xfc00 || (n & 0xffc0) === 0xfe80)) return true;
    return false;
  }
  const parts = v.split('.').map(Number);
  if (parts.length !== 4 || parts.some(n => !Number.isFinite(n))) return false;
  const [a, b] = parts;
  if (a === 10) return true;                    // 10/8
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16/12
  if (a === 192 && b === 168) return true;      // 192.168/16
  if (a === 127) return true;                   // 127/8
  if (a === 169 && b === 254) return true;      // 链路本地
  if (a === 0) return true;                     // 0/8
  return false;
}

/**
 * 取客户端真实 IP：
 *  - TRUST_PROXY=1|true 时采信 x-forwarded-for 链上最左非私有 IP（nginx 等反代场景）；
 *  - 否则不采信 xff（防伪造头污染归属统计），直接取 req.socket.remoteAddress（本地直连场景）。
 * 返回前统一剥离 IPv4-mapped IPv6 的 ::ffff: 前缀（Node 对 IPv4 客户端常报此格式，
 * 剥除后下游归属解析/落库拿到纯 IPv4，避免高德/ip2region 不识前缀导致解析失败）。
 */
export function parseClientIp(req: Request): string {
  const trustProxy = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';
  let ip: string;
  if (!trustProxy) {
    // Cloudflare 隧道专属头：Cf-Connecting-Ip 由 Cloudflare 边缘设置（客户端无法伪造），
    // 即使 TRUST_PROXY=0 也采信——解决 cloudflared 隧道下服务器只见 127.0.0.1 的问题
    const cfIp = req.headers['cf-connecting-ip'];
    if (typeof cfIp === 'string' && cfIp.trim() && !isPrivateIp(cfIp.trim())) {
      ip = cfIp.trim();
    } else {
      ip = req.socket?.remoteAddress ?? '0.0.0.0';
    }
  } else {
    const xff = req.headers['x-forwarded-for'];
    const chain = typeof xff === 'string'
      ? xff.split(',').map(s => s.trim()).filter(Boolean)
      : Array.isArray(xff) ? xff.flatMap(s => s.split(',').map(t => t.trim())).filter(Boolean)
      : [];
    const publicInChain = chain.find(c => c && !isPrivateIp(c));
    ip = publicInChain ?? req.socket?.remoteAddress ?? '0.0.0.0';
  }
  return ip.replace(/^::ffff:/i, '');
}

// ═══════════════════════════════════════
// body 脱敏摘要
// ═══════════════════════════════════════

function sanitizeValue(v: unknown, depth = 0): unknown {
  if (depth > BODY_DIGEST_MAX_DEPTH) return '[truncated]';
  if (Array.isArray(v)) return v.slice(0, BODY_DIGEST_MAX_KEYS).map(x => sanitizeValue(x, depth + 1));
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    let n = 0;
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (n++ >= BODY_DIGEST_MAX_KEYS) {
        out['[more]'] = `+${Object.keys(v as Record<string, unknown>).length - n + 1} 字段`;
        break;
      }
      out[k] = SENSITIVE_KEYS.has(k) ? '[REDACTED]' : sanitizeValue(val, depth + 1);
    }
    return out;
  }
  return v;
}

function buildBodyDigest(body: unknown, inputSize?: number): string | undefined {
  // 超大 body 跳过同步遍历，仅记大小（保留可审计性，避免阻塞请求路径）
  if (inputSize != null && inputSize > BODY_DIGEST_MAX_INPUT) {
    return `[large-body ${inputSize} bytes]`;
  }
  try {
    const s = JSON.stringify(sanitizeValue(body));
    if (!s) return undefined;
    return s.length > BODY_DIGEST_MAX ? s.slice(0, BODY_DIGEST_MAX) : s;
  } catch {
    return '[unserializable]';
  }
}

/** 从 Authorization 会话令牌解析 userId（无令牌/无效返回 null，不抛异常） */
function resolveUserId(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  try {
    const payload = verifyToken(header.slice(7), jwtSecret());
    return typeof payload?.userId === 'string' ? payload.userId : null;
  } catch {
    return null;
  }
}

// ═══════════════════════════════════════
// IP 归属（高德 IP 定位 → 离线库降级；10min TTL 缓存）
// ═══════════════════════════════════════

type GeoMode = 'offline' | 'amap' | 'auto';

function geoMode(): GeoMode {
  const v = process.env.IP_GEOLOC;
  if (v === 'offline' || v === 'amap') return v;
  return 'auto';
}

let amapKeysCache: { keys: string[]; ts: number } | null = null;

async function loadAmapKeysFromDisk(): Promise<string[]> {
  if (amapKeysCache && Date.now() - amapKeysCache.ts < 60_000) return amapKeysCache.keys;
  // dev 直读 public/geo_keys.json；prod 直读 dist 同名文件（public 构建时复制）
  const { readFileSync } = await import('node:fs');
  const candidates = [
    path.resolve(process.cwd(), 'public', 'geo_keys.json'),
    path.resolve(process.cwd(), 'dist', 'geo_keys.json'),
  ];
  for (const p of candidates) {
    try {
      if (!existsSync(p)) continue;
      const json = JSON.parse(readFileSync(p, 'utf8')) as { amap?: unknown };
      const keys = Array.isArray(json.amap)
        ? json.amap.filter((k: unknown): k is string => typeof k === 'string' && k.length > 0)
        : [];
      amapKeysCache = { keys, ts: Date.now() };
      return keys;
    } catch { /* 尝试下一个候选路径 */ }
  }
  return [];
}

/** 带超时的 JSON 出站请求；失败/非 2xx 返回 null（高德归属失败仅影响画像丰富度，不阻塞请求） */
async function fetchJson(url: string, timeoutMs: number): Promise<any | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        headers: { 'User-Agent': 'xmsy-activitylog/1.0' },
        signal: controller.signal,
      });
      if (!resp.ok) return null;
      return await resp.json();
    } finally {
      clearTimeout(timeoutId);
    }
  } catch {
    return null;
  }
}

/** 高德 IP 定位（restapi.amap.com/v3/ip，县级 district/adcode；key 服务端读取） */
async function regionViaAmap(ip: string): Promise<string | null> {
  const keys = await loadAmapKeysFromDisk();
  for (const key of keys) {
    const url = `https://restapi.amap.com/v3/ip?ip=${encodeURIComponent(ip)}&key=${encodeURIComponent(key)}`;
    const data = await fetchJson(url, 4000);
    if (data?.status === '1' && data.info === 'OK') {
      const province = typeof data.province === 'string' && data.province && data.province !== '[]' ? data.province : '';
      const cityRaw = Array.isArray(data.city) ? (data.city.length ? String(data.city[0]) : '') : (typeof data.city === 'string' ? data.city : '');
      const district = typeof data.district === 'string' && data.district && data.district !== '[]' ? data.district : '';
      const region = [province, cityRaw, district].filter(Boolean).join('·');
      return region || null;
    }
  }
  return null;
}

let offlineSearcher: ((ip: string) => string | null) | null = null;

/** 离线 ip2region 降级：IP2REGION_XDB 指向 xdb 且安装 ip2region 包时生效，否则恒 null */
async function regionViaOffline(_ip: string): Promise<string | null> {
  if (offlineSearcher) return offlineSearcher(_ip);
  const xdbPath = process.env.IP2REGION_XDB;
  if (!xdbPath || !existsSync(xdbPath)) {
    offlineSearcher = () => null;
    return null;
  }
  try {
    // 可选依赖：未安装/加载失败时静默降级；变量导入避免 tsc 静态解析不存在的模块
    const pkgName = 'ip2region';
    const ip2region = await import(pkgName);
    const mod = ip2region as any;
    const SearcherCtor = typeof mod.Searcher === 'function' ? mod.Searcher : null;
    const searcher: any = mod.create
      ? mod.create({ dbPath: xdbPath })
      : SearcherCtor ? new SearcherCtor({ dbPath: xdbPath }) : null;
    if (!searcher) {
      offlineSearcher = () => null;
      return null;
    }
    offlineSearcher = (ip: string) => {
      try {
        const r = searcher?.search?.(ip);
        return r && typeof r.region === 'string' ? r.region : null;
      } catch {
        return null;
      }
    };
    return offlineSearcher(_ip);
  } catch {
    offlineSearcher = () => null; // 未安装/加载失败：静默降级
    return null;
  }
}

type RegionResolver = (ip: string) => Promise<string | null>;
let regionResolver: RegionResolver | null = null;
/** 归属缓存容量上限：防御超量不同 IP 长尾请求导致 Map 无限增长（仅淘汰最旧条目，保留最近热点） */
const REGION_CACHE_MAX = 5000;
const regionCache = new Map<string, { region: string | null; ts: number }>();

/**
 * IP 归属解析入口（内网/本地不解析；10min TTL 缓存）。
 * 测试注入 setRegionResolverForTest 后优先走注入器，避免真实出站。
 */
export async function resolveIpRegion(ip: string): Promise<string | null> {
  if (!ip || ip === '0.0.0.0' || isPrivateIp(ip)) return null;
  const hit = regionCache.get(ip);
  if (hit && Date.now() - hit.ts < REGION_TTL_MS) return hit.region;
  let region: string | null = null;
  const mode = geoMode();
  try {
    if (regionResolver) {
      region = await regionResolver(ip);
    } else if (mode === 'amap' || mode === 'auto') {
      region = await regionViaAmap(ip);
      if (region == null && mode === 'auto') region = await regionViaOffline(ip);
    } else {
      region = await regionViaOffline(ip);
    }
  } catch {
    region = null;
  }
  // 防御：set 前惰性清理过期条目 + 容量上限（防 Map 无限增长；超限移除插入序最旧条目）
  const now = Date.now();
  for (const [k, v] of regionCache) {
    if (now - v.ts >= REGION_TTL_MS) regionCache.delete(k);
  }
  if (regionCache.size >= REGION_CACHE_MAX) {
    regionCache.delete(regionCache.keys().next().value as string);
  }
  regionCache.set(ip, { region, ts: now });
  return region;
}

/** 测试注入：替换归属解析器（null 恢复默认链路） */
export function setRegionResolverForTest(fn: RegionResolver | null): void {
  regionResolver = fn;
}

/** 测试清理：清空归属缓存（避免跨用例串扰） */
export function clearRegionCacheForTest(): void {
  regionCache.clear();
  amapKeysCache = null;
}

// ═══════════════════════════════════════
// 中间件
// ═══════════════════════════════════════

/**
 * UA 摘要（B2888）：截断 120 字符并压缩空白。
 * Playwright/axios/curl/浏览器特征在前 120 字符已足够归属判别；不存完整 UA 防日志膨胀。
 */
export function summarizeUa(ua: unknown): string | undefined {
  if (typeof ua !== 'string' || !ua.trim()) return undefined;
  return ua.replace(/\s+/g, ' ').trim().slice(0, 120);
}

/**
 * B3418：Referer 摘要（只留**同源页面路径**，去域名/query，截断 120）——
 * 日志窗 10-21 实测 85 次 `GET /api/dem/elevation` 405（真实 Android 用户，与 POST 成功 1:1 交错），
 * 只凭 UA/IP 无法定位是哪个页面/旧 chunk 在发 GET，故补这一列做根因诊断。
 * 隐私：不存域名与 query（可能含坐标等业务参数）。
 */
export function summarizeReferer(referer: unknown): string | undefined {
  if (typeof referer !== 'string' || !referer.trim()) return undefined;
  try {
    const u = new URL(referer);
    const p = u.pathname.replace(/\s+/g, '').slice(0, 120);
    return p || undefined;
  } catch {
    return undefined; // 非法/相对 referer 不记
  }
}

/** 高频噪音端点（瓦片/行为上报/地理代理：秒级频率，无日志价值，请求画像已足够） */
const NOISE_PATHS = ['/api/tiles', '/api/telemetry', '/api/geo'];

/** B3275：query 透传白名单（参数性 4xx 根因诊断用，非白名单端点仍只记 path；dem 系含 ndwi/copernicus/elevation） */
const QUERY_LOG_PREFIXES = ['/api/dem'];

/** 请求活动日志中间件：/api/* 请求在响应结束时异步入队（不阻塞请求路径） */
export function activityLogMiddleware(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  const userId = resolveUserId(req);
  const ip = parseClientIp(req);
  const bodyDigest = req.body && typeof req.body === 'object'
    // content-length 缺失（chunked）时回退 0：不跳过，走原遍历逻辑（常规请求 body 开销可忽略）
    ? buildBodyDigest(req.body, Number.isFinite(Number(req.headers['content-length'])) ? Number(req.headers['content-length']) : 0)
    : undefined;
  res.on('finish', () => {
    if (!req.path.startsWith('/api/')) return; // 静态资源/健康检查不记
    /**
     * B4317 —— **`/api/geo` 的慢调用必须记**。
     *
     * 现场：用户 UI 侧"预取 20s"（`client.prefetchParts`），而服务端同参数并发实测只要 4.8s ——
     * 差额该由"服务端代理耗时"还是"浏览器侧其它等待"解释？查日志发现 **`/api/geo/*` 一条都没有**：
     * `NOISE_PATHS` 把它整段排除了 ⇒ **最影响用户等待的出站调用完全不可观测**。
     * 处置：仍不记全量（防洪峰），但 `durationMs >= GEO_SLOW_LOG_MS`（默认 2000）的**必记**，
     * 并带 `slowPath: 'geo'` 标记，便于 `log_window_summary` 单独统计。
     */
    const isNoise = NOISE_PATHS.some(p => req.path.startsWith(p));
    const geoSlowMs = Number(process.env.GEO_SLOW_LOG_MS || 2000);
    const elapsed = Date.now() - start;
    const isSlowGeo = req.path.startsWith('/api/geo') && Number.isFinite(geoSlowMs) && elapsed >= geoSlowMs;
    if (isNoise && !isSlowGeo) return; // 高频代理端点不记明细（防日志洪峰）
    void resolveIpRegion(ip).then(region => {
      recordActivity('request', {
        userId: userId ?? 'anonymous',
        // B3275：业务参数性端点透传 query（诊断根因——ndwi 400 实录 ×3 仅记 path 无 query，
        // bbox 方向序/越界根因不可见）；只对参数诊断价值高的端点透传，不泛化防日志膨胀。
        path: `${req.method} ${req.path}${QUERY_LOG_PREFIXES.some(p => req.path.startsWith(p)) ? new URL(req.url, 'http://x').search : ''}`,
        status: res.statusCode,
        // B4317：慢 geo 调用打标（其它请求不带该字段，避免改变既有行形状）
        ...(isSlowGeo ? { slowPath: 'geo' } : {}),
        durationMs: Date.now() - start,
        /**
         * B4891 —— **活动日志必须带构建号**。
         *
         * 现场（B4890）：7 天日志里 `overpass-proxy p50=25026ms` 看起来像回归，
         * 实测当前是 15s（25s 是**旧构建**）—— 而日志里**没有 buildId**，只能靠"改动时间"推断。
         * 不区分构建时，**任何跨天/跨发布的"回归"判断都可能错**（B3838 同族：证据被覆盖）。
         *
         * 用 `buildIdCached()`（按 mtime 缓存）而不是 `currentBuildId()`：
         * 这是**每请求**路径，不能每次读 10KB 的 index.html。
         */
        buildId: buildIdCached(),
        ip,
        ipRegion: region ?? undefined,
        bodyDigest,
        // B2888：UA 摘要（归属诊断——ndwi 400 等无归属请求可凭 UA 分辨自家探针/浏览器/扫描器）
        ua: summarizeUa(req.headers['user-agent']),
        // B3418：Referer 路径（405 GET /api/dem/elevation 之类「谁在发错方法」的根因线索）
        referer: summarizeReferer(req.headers['referer']),
        /**
         * B4361 —— **探针自报身份**（`x-probe: 1` 或 `?__probe=1`）。
         *
         * 由来：Playwright 探针用的是**真 Chrome UA**、ip 仍是回环（反代）、userId 匿名、referer 被截成 `/`
         * ⇒ 在活动日志里与真实用户**无法区分**。B4360 的工具因此把一批探针失败算成"真实用户还在等 4.6 秒"，
         * 我据此差点去改一个没坏的降级路径。
         *
         * 现在探针只要带上这个头，日志行就带 `probe: true`；分析工具可**精确**排除（不再靠 UA 猜）。
         */
        /**
         * B4379 —— 同时认 **`x-probe-name`**（B3740 的脚本自报约定）：API 扫描/压测脚本用的是它，
         * 而不是 `x-probe: 1` ⇒ 此前 `400 POST /api/auth/register ×7`、`400 POST /api/admin/users ×6`
         * 全被算成"真实用户错误"（它们其实是入参健壮性扫描）。
         */
        ...(req.headers['x-probe'] === '1'
          // 只认**本仓探针命名约定**（`probe-*` / `b####`）：任意外部字符串不许把错误"标成探针"
          // （否则他们发个请求头就能让 verify:prod 漏掉真错误，B3694"归因不到一律从严"）
          || /^(?:probe[-_]|b\d{3,4})/i.test(String(req.headers['x-probe-name'] ?? '').trim())
          || String(req.query?.__probe ?? '') === '1' ? { probe: true } : {}),
      });
    });
  });
  next();
}
