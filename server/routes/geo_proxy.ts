/**
 * 地理数据服务端代理通道（受限网络破局）
 *
 * 背景：浏览器直连 Overpass 镜像在部分网络环境全挂（证书被劫持 ERR_CERT_AUTHORITY_INVALID、
 * TLS 协商失败 ERR_SSL_VERSION_OR_CIPHER_MISMATCH、SNI 拒绝 ERR_SSL_UNRECOGNIZED_NAME_ALERT、
 * 连接关闭、CORS 拦截），高德 Web 服务 key 受域名白名单限制。服务端代理提供：
 * - TLS 栈差异：Node OpenSSL vs Chrome BoringSSL，部分浏览器不可达镜像可连
 * - 无 CORS/Origin/Referer 域名白名单限制（高德 Web 服务对无 Referer 请求放行）
 * - 内部并发轮询 + 响应缓存（同查询复查秒回，浏览器侧 20s 等待限制消失）
 * - 高德 key 不出现于浏览器网络栈（服务端读配置，客户端零接触）
 *
 * 协议约定（与客户端直连语义对齐，客户端复用 isTruncatedResponse 检测截断）：
 * - 成功 → HTTP 200 + Overpass/高德原始 JSON（截断响应原样透传，由客户端判定）
 * - 失败 → HTTP 502 + { error: 聚合诊断 }；参数非法 → 400；key 未配置 → 400
 *
 * TLS 容错：环境变量 OVERPROXY_INSECURE=1 时忽略 TLS 证书校验（证书被劫持环境下
 * 使用，数据可信度由用户自担；默认关闭保持安全优先）。
 */

import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import https from 'https';
import { URL } from 'url';
import { validateAmapProxyParams } from '../fengshui_input_validation.ts';
import {
  parseOverpassQL, categoryFingerprint, cellKeysFor, loadCell, isFullyCovered,
  missingCells, collectElements, storeIntoCells, cellBboxOf, noteGeoCacheRequest,
  noteGeoCacheOutbound, MAX_QUERY_CELLS,
  type Bbox, type GeoElement, type GeoCellFile, type ParsedOverpassQL,
} from '../geo_cache_store.ts';

export const geoProxyRouter = Router();

/**
 * Overpass 镜像服务端副本（与客户端 geospatial_fetch.ts 保持同步）
 * B1628 实测（20261009，直连中国网络）：fr=403（IP/WAF 级，换 UA 无效）、de=406、
 * kumi/bbbike/nchc/ru/mail.ru=TCP 000、private.coffee=GET 通但 interpreter POST 挂起；
 * 全灭时由 queryOverpassServer 并行竞速+healthyMirrors 冷却承担，降级链=高德 POI。
 * ⚠ osm.ch 已移除（B1628）：仅覆盖瑞士数据，对全球 bbox 返回「合法 0 要素」，
 *   会被 best-of 竞速误选为「确无数据」——假空污染真实判定，准确性红线。
 */
export const SERVER_OVERPASS_MIRRORS = [
  'https://overpass.openstreetmap.fr/api/interpreter', // 20261009 实测 403（保留观察，WAF 可能解封）
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.bbbike.org/api/interpreter',
  'https://overpass.nchc.org.tw/api/interpreter',
  'https://overpass.openstreetmap.ru/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

/**
 * B4325 —— 服务端 Overpass 轮询上限（客户端请求超时须 > 此值）。
 *
 * 现场（2026-11-11，`slowPath=geo` 数据）：`overpass-proxy` **277 次慢调用 p50 = 10,001ms**
 * （正好等于本上限）、真实用户（浏览器 UA）**39%（22/56）是 502**；
 * 而 8×8 冷点实测「三件套并发」median **10,011ms**（6/8 卡天花板）——
 * ⇒ 相当一部分 502 不是"上游没有数据"，而是**我们自己等满 10s 就放弃**。
 * 失败代价很贵：水系/道路拿不到 ⇒ 引擎退回 DEM 推演水 ⇒ **结论会变**（B4320/B4322 已登记）。
 * **A/B 实测（2026-11-11，6 冷点 × 3 查询，两组互不重叠单元格）**：
 * ```
 * 上限 10s（原默认）：median 6,542ms，失败 2/18
 * 上限 15s（新默认）：median 3,282ms，失败 0/18
 * ```
 * ⇒ 默认改 **15s**（客户端 abort 20s 仍在其上方）；`OVERPASS_PROXY_TIMEOUT_MS=10000` 可回退。
 */
const OVERPASS_PROXY_TIMEOUT = (() => {
  const v = Number(process.env.OVERPASS_PROXY_TIMEOUT_MS ?? 15_000);
  return Number.isFinite(v) && v >= 2000 && v <= 30_000 ? v : 15_000;
})();
const AMAP_PROXY_TIMEOUT = 6_000;
/**
 * B3666 — 网格增量补齐也要有**整体预算**（B3665 同款教训：`N×M×timeout` 必须封顶）。
 *
 * 原实现：缺失单元按批（CHUNK=8）出站，每单元 10s 超时，**批数不设上限**——
 * 半径大/缓存冷时 `单元数/8 × 10s` 会到几十秒甚至更久（客户端早超时，服务端还在烧出站）。
 * 现在：`GEO_CELL_BUDGET_MS`（默认 20000）到点即停，剩余单元交给「整 ql 出站兜底」
 * （一次 10s 尝试，正确性优先）；并在响应外留痕 `geoCellBudgetHit`（诊断用，不进响应体）。
 */
const GEO_CELL_BUDGET_MS = Number(process.env.GEO_CELL_BUDGET_MS ?? 20_000);
let geoCellBudgetHit = 0;
export function geoCellBudgetInfoForTest(): { budgetMs: number; hitCount: number } {
  return { budgetMs: GEO_CELL_BUDGET_MS, hitCount: geoCellBudgetHit };
}
export function resetGeoCellBudgetForTest(): void { geoCellBudgetHit = 0; }
// 用浏览器 UA：部分镜像（如 api.de）的 WAF/mod_security 会拒非浏览器 UA（HTTP 406）
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const MAX_BODY = 50 * 1024 * 1024; // Overpass 响应体防御上限 50MB

// ═══════════════════════════════════════
// 出站请求（可替换：测试注入 / insecure 模式）
// ═══════════════════════════════════════

type OutboundFetch = (url: string, init: RequestInit) => Promise<Response>;

let outbound: OutboundFetch = (url, init) => (globalThis.fetch as unknown as OutboundFetch)(url, init);
if (process.env.OVERPROXY_INSECURE === '1') {
  console.warn('[geo-proxy] ⚠ OVERPROXY_INSECURE=1：忽略出站 TLS 证书校验（仅限受限网络诊断用）');
  outbound = insecureHttpsFetch;
}

/** 测试注入出站实现 */
export function setOutboundForTest(fn: OutboundFetch): void {
  outbound = fn;
}

/** https.request 实现的 fetch 替代（支持 rejectUnauthorized=false；响应 JSON 化） */
function insecureHttpsFetch(url: string, init: RequestInit): Promise<Response> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const body = typeof init.body === 'string' ? init.body : undefined;
    const req = https.request({
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: init.method || 'GET',
      headers: {
        ...(init.headers as Record<string, string>),
        'Content-Length': body ? Buffer.byteLength(body) : 0,
      },
      rejectUnauthorized: false,
    }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      res.on('data', (c: Buffer) => {
        size += c.length;
        if (size > MAX_BODY) {
          req.destroy();
          reject(new Error('响应超过 50MB 上限'));
          return;
        }
        chunks.push(c);
      });
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        const status = res.statusCode ?? 0;
        const parsed = { ok: status >= 200 && status < 300, status } as Response;
        (parsed as any).json = async () => JSON.parse(text);
        (parsed as any).text = async () => text;
        resolve(parsed);
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

// ═══════════════════════════════════════
// 响应缓存（同查询复查秒回；Overpass 30min / 高德 30min）
// ═══════════════════════════════════════

const cache = new Map<string, { data: unknown; ts: number }>();
const CACHE_TTL = 30 * 60 * 1000;
const CACHE_MAX = 40;

function cacheGet(key: string): unknown | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  cache.delete(key);
  cache.set(key, entry);
  return entry.data;
}

function cacheSet(key: string, data: unknown): void {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { data, ts: Date.now() });
}

/** 清空代理缓存（测试用） */
export function clearGeoProxyCache(): void {
  cache.clear();
  gridInFlight.clear();
}

/** 需求⑥ Task 1.5：代理响应缓存统计（只读，供缓存管理面板注册展示） */
export function geoProxyMemCacheStats(): { entries: number; max: number; ttlMs: number } {
  return { entries: cache.size, max: CACHE_MAX, ttlMs: CACHE_TTL };
}

/** 需求⑥ Task 1.5：代理响应缓存 key 枚举（只读，供面板查看键） */
export function geoProxyMemCacheKeys(): string[] {
  return [...cache.keys()];
}

/** 同 ql 并发请求共享同一 Promise（single-flight：多面板同区域并发时防重复出站） */
const gridInFlight = new Map<string, Promise<GridServeResult>>();

// ═══════════════════════════════════════
// Overpass 代理
// ═══════════════════════════════════════

interface MirrorResult {
  ok: boolean;
  status?: number;
  aborted?: boolean;
  json?: unknown;
  truncated?: boolean;
}

function isTruncatedJson(json: any): boolean {
  if (!json || typeof json !== 'object') return false;
  if (json.truncated === true) return true;
  const remark = typeof json.remark === 'string' ? json.remark : '';
  return /truncated|timed out/i.test(remark);
}

/**
 * B4173 — **进程级 Overpass 出站令牌桶**（保护上游，也保护真实用户）。
 *
 * 由来（2026-11-09 量化）：`prod.log` 里 `[XMSY][dem]` 行 **9,784 条**，
 * **峰值 275 行/分钟 ≈ 4.6 次/秒**（11-08 15:31），其中
 * `Overpass 通道失败…过于频繁` **204 条**、`网络异常` 574 条。
 * 逐时段核对：5 个高峰时段的 `/api/fengshui/yin` 请求**全是探针**（真实用户 0 条）
 * ⇒ 限流是我们自己的审计（47 名墓 × 每墓数十次扇出）打出来的。
 *
 * 公共 Overpass 实例的常规配额约 **2 req/s/IP**，我们峰值超一倍 ⇒ 被限流 ⇒ 那段时间**数据是降级的**。
 * 120 次/分钟虽然比 275 慢，但**不降级**——比"快但拿到空数据"更有价值。
 *
 * 实现：简单令牌桶（容量 `burst`，按 `rate` 补充），**只节流不拒绝**（等令牌，不返回错误）。
 * 环境变量：`OVERPASS_MAX_RPS`（默认 **2**，0 = 关闭限速）。
 */
/**
 * B4351（否证记录，**别再改这里去"提速"**）：曾怀疑"每镜像各拿一个令牌 + 8 镜像扇出 ⇒ 2rps 下排队 ~3s
 * 就是 p50 8s 的主因"，并试过改成"按 host 分桶"。**实测否证**（同一 build、8 个互不重叠冷 bbox）：
 *   host 分桶 2rps → median 3,613ms ｜ 全局桶 2rps → 3,552ms ｜ RPS=8 → 3,493ms（全部 200）
 * 三者无差异 ⇒ 延迟是**上游网络**。原因：令牌只在镜像**真正出站**时消耗，而 `queryOverpassServer`
 * 是**先到先用**（B3763：首个完整结果 + 600ms 宽限即返回），排队不落在关键路径上。
 * 若真要再压延迟，方向是"减少查询次数 / 提前预取 / 加长缓存"，不是限速。锁：`b4351`。
 */
const overpassRateFromEnv = (): number => {
  const raw = process.env.OVERPASS_MAX_RPS;
  if (raw != null && raw !== '') {
    const v = Number(raw);
    return Number.isFinite(v) && v >= 0 ? v : 2;
  }
  /**
   * **测试环境默认不限速**（否则 7 个既有 geo 测试各被拖慢 10–30s：
   * 2026-11-09 实测 `geo_cache.test.ts` 单跑 60s+、`single-flight` 撞 21s 超时）。
   * 限速行为本身由 `b4173` 用 `resetOverpassTokensForTest(2)` **显式**验证 ——
   * 这是"默认关、显式开"，与 `DEM_OVERVIEW_MIN_RES_M=0` 同处理，不是"测试测不到"。
   */
  if (process.env.VITEST) return 0;
  return 2;
};
/**
 * **可变状态**而不是模块常量（B4171 的坑在 B4173 又踩一次）：
 * `const RPS = Number(process.env.X)` 在**模块加载那一刻**求值，测试里 `reset(0)` 改不动它
 * ⇒ 锁3 "rps=0 关闭限速" 实测仍等 506ms。现在速率本身是可变值，reset 能真正改。
 */
let ovpRps = overpassRateFromEnv();
let ovpTokens = ovpRps > 0 ? ovpRps : 0;
let ovpLastRefill = Date.now();
/** 等待一个令牌（限速关闭时立即返回）。导出供测试 */
export async function takeOverpassToken(): Promise<{ waitedMs: number }> {
  if (!(ovpRps > 0)) return { waitedMs: 0 };
  const t0 = Date.now();
  for (;;) {
    const now = Date.now();
    const elapsed = (now - ovpLastRefill) / 1000;
    if (elapsed > 0) {
      ovpTokens = Math.min(ovpRps, ovpTokens + elapsed * ovpRps);
      ovpLastRefill = now;
    }
    if (ovpTokens >= 1) { ovpTokens -= 1; return { waitedMs: Date.now() - t0 }; }
    const needMs = Math.ceil(((1 - ovpTokens) / ovpRps) * 1000);
    // 单次最多等 1s 再重算（防长 sleep 期间配置变更/时钟跳变）
    await new Promise((r) => setTimeout(r, Math.max(10, Math.min(needMs, 1000))));
  }
}

/** 重置令牌桶（测试用） */
export function resetOverpassTokensForTest(rps?: number): void {
  ovpRps = rps ?? overpassRateFromEnv();
  ovpTokens = ovpRps > 0 ? ovpRps : 0;
  ovpLastRefill = Date.now();
}

async function fetchMirror(url: string, ql: string, timeoutMs: number): Promise<MirrorResult> {
  try {
    // B4173：出站前先拿令牌（不拒绝，只排队）
    await takeOverpassToken();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const resp = await outbound(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': UA,
        // api.de 的 WAF 校验 Referer/Origin（非 turbo 客户端拒 406）；浏览器 fetch 无法设 Referer（forbidden header），仅服务端可加
        'Origin': 'https://overpass-turbo.eu',
        'Referer': 'https://overpass-turbo.eu/',
      },
      body: `data=${encodeURIComponent(ql)}`,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!resp.ok) return { ok: false, status: resp.status };
    const json = await resp.json();
    return { ok: true, json, truncated: isTruncatedJson(json) };
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    return { ok: false, aborted };
  }
}

function effectiveMirrors(): string[] {
  const raw = String(process.env.OVERPASS_MIRRORS || '').trim();
  if (!raw) return SERVER_OVERPASS_MIRRORS;
  const list = raw.split(',').map((s) => s.trim()).filter((s) => /^https?:\/\//.test(s));
  return list.length > 0 ? list : SERVER_OVERPASS_MIRRORS;
}

function summarize(results: MirrorResult[]): string {
  const complete = results.filter(r => r.ok && !r.truncated).length;
  const truncated = results.filter(r => r.ok && r.truncated).length;
  const timeouts = results.filter(r => !r.ok && r.aborted).length;
  const network = results.filter(r => !r.ok && !r.aborted && r.status === undefined).length;
  const http = Array.from(new Set(results.filter(r => r.status !== undefined).map(r => r.status as number)));
  const parts = [`${results.length} 镜像：完整 ${complete}`];
  if (truncated > 0) parts.push(`截断 ${truncated}`);
  if (timeouts > 0) parts.push(`超时 ${timeouts}`);
  if (network > 0) parts.push(`网络错误 ${network}`);
  if (http.length > 0) parts.push(`HTTP ${http.join('/')}`);
  return parts.join('，');
}

/** 镜像健康记忆：失败镜像冷却 5 分钟（避免每次并发打 9 个镜像、6 个挂 10s 拖延迟）
 *  健康镜像优先请求，冷却期后重新探测。 */
const mirrorCooldown = new Map<string, number>();
const MIRROR_COOLDOWN_MS = 5 * 60 * 1000;

function markMirrorFailure(url: string): void {
  mirrorCooldown.set(url, Date.now() + MIRROR_COOLDOWN_MS);
}

function healthyMirrors(): string[] {
  const now = Date.now();
  /**
   * B4359b —— `OVERPASS_MIRRORS`（逗号分隔）可覆盖镜像列表：运维可指向自建实例做**故障演练/取证**
   *（本批就是用它把"通道级冷却"在真机路径上验了一遍；默认仍是 8 个公共镜像）。
   */
  const list = effectiveMirrors();
  const healthy = list.filter(u => (mirrorCooldown.get(u) ?? 0) <= now);
  return healthy.length > 0 ? healthy : [...list]; // 全冷却时全部重试
}

function countOverpassElements(json: unknown): number {
  try {
    const els = (json as { elements?: unknown[] })?.elements;
    return Array.isArray(els) ? els.length : 0;
  } catch {
    return 0;
  }
}

/**
 * B3763 — **等所有镜像返回，等于被最慢的那个拖住**。
 *
 * 实测：同一 ql 从本机走代理稳定 **10.2s**（`OVERPASS_PROXY_TIMEOUT` 的满值），
 * 而单个镜像单独打常常 1–3s 就有结果。原因就是下面这行 `await Promise.all(8 个镜像)`
 * ——只要有 1 个镜像超时，整条链路就等到 10s。阴宅首次分析里 `earlyWaterMs≈10.0s` 就是这么来的。
 *
 * 处置：**先到先用 + 短宽限**（不退回"第一个成功的就信"）：
 *  - 只有「完整成功且 **要素数 > 0**」的结果才会触发提前返回（空响应仍要等其他镜像，
 *    保留"空响应不能抢走真实数据"的既有结论）；
 *  - 触发后给其余镜像 `GEO_OVERPASS_GRACE_MS`（默认 600ms）宽限，宽限内到齐的更好结果仍然胜出；
 *  - 全部结束 / 宽限到点 / 总超时，任一条件满足就按"要素数最多"定胜负。
 */
const GEO_OVERPASS_GRACE_MS = (() => {
  const n = Number(process.env.GEO_OVERPASS_GRACE_MS ?? 600);
  return Number.isFinite(n) && n >= 0 && n <= 5000 ? n : 600;
})();
/**
 * 空结果也要有上限地等一会儿（实测：2km 无水体区域首次查询仍是 10.04s）。
 * 语义：只要出现了"完整成功"的结果就够了（哪怕是 0 要素）——但为防"空响应抢走真实数据"，
 * 给 `EMPTY_WAIT`（默认 3s）等一份非空结果；到点仍为空就按空返回（确无数据）。
 */
const GEO_OVERPASS_EMPTY_WAIT_MS = (() => {
  const n = Number(process.env.GEO_OVERPASS_EMPTY_WAIT_MS ?? 3000);
  return Number.isFinite(n) && n >= 0 && n <= 8000 ? n : 3000;
})();

function pickBestResult(results: Array<MirrorResult | null>): { json: unknown; truncated?: boolean } | { error: string; kind?: 'channel' | 'query' } {
  const settled = results.filter((r): r is MirrorResult => !!r);
  // 失败镜像记冷却（网络错误/HTTP 5xx/超时）在收集处完成，这里只做裁决
  const complete = settled.filter(r => r.ok && !r.truncated);
  if (complete.length > 0) {
    // 各镜像对同一查询返回不一致（区域覆盖差异/同步延迟），部分镜像返回"合法但 0 要素"——
    // 取要素数最多者；全空才接受（确无数据）。
    const best = complete.reduce((a, b) =>
      countOverpassElements(b.json) > countOverpassElements(a.json) ? b : a);
    return { json: best.json };
  }
  const truncatedHit = settled.find(r => r.ok && r.truncated);
  if (truncatedHit) return { json: truncatedHit.json, truncated: true };
  const httpErrors = Array.from(new Set(settled.filter(r => r.status !== undefined).map(r => r.status as number)));
  const diag = summarize(settled);
  /**
   * B4359 —— **失败要分类**：`channel`（通道不通，该冷一段时间）vs `query`（这条 ql 本身有问题）。
   *
   * 证据（11-12/13）：`POST /api/geo/overpass-proxy` 的 502 **p50 = 15,012ms**（＝超时满值），
   * 而引擎侧的"通道级"判据 `isChannelLevelOverpassError` 只认 `网络异常或查询超时（…完整 0` 这一种措辞 ——
   * 我们代理实际回的是 `Overpass 服务异常 (HTTP 400)，5 镜像：完整 0，网络错误 4，HTTP 400`，
   * **永远匹配不上** ⇒ 引擎认为"这次查询刚好不行"，于是接着按半径/重试打四五次，每次 15s。
   *
   * 分类规则（保守）：
   *   · 所有失败都是 **4xx** ⇒ `query`（ql 语法/参数问题，别把通道判死）；
   *   · 出现**网络错误 / 5xx / 超时** ⇒ `channel`（不是这条查询的错）。
   */
  /**
   * **只要出现"不是 4xx"的证据，就判 channel** —— 包括网络错误/超时（它们没有 status）。
   * 首版只看 `httpErrors.every(4xx)`，遇到"部分镜像网络错误 + 部分 400"会误判成 `query`（不冷却通道）。
   */
  const networkN = settled.filter((r) => !r.ok && !r.aborted && r.status === undefined).length;
  const timeoutN = settled.filter((r) => !r.ok && r.aborted).length;
  const onlyClientErrors = httpErrors.length > 0 && httpErrors.every((c) => c >= 400 && c < 500);
  const kind: 'channel' | 'query' = (networkN > 0 || timeoutN > 0 || !onlyClientErrors) ? 'channel' : 'query';
  if (httpErrors.length > 0) return { error: `Overpass 服务异常 (HTTP ${httpErrors.join('/')})，${diag}`, kind };
  return { error: `网络异常或查询超时（${diag}）`, kind: 'channel' };
}

/** 并发轮询全部健康镜像：先到先用（带宽限）；完整成功→原始 JSON；全截断→截断 JSON；全失败→error */
async function queryOverpassServer(ql: string, timeoutMs: number): Promise<{ json: unknown; truncated?: boolean } | { error: string; kind?: 'channel' | 'query' }> {
  const mirrors = healthyMirrors();
  const results: Array<MirrorResult | null> = new Array(mirrors.length).fill(null);
  return await new Promise((resolve) => {
    let done = false;
    let settledCount = 0;
    let graceTimer: ReturnType<typeof setTimeout> | null = null;
    let emptyWaitTimer: ReturnType<typeof setTimeout> | null = null;
    let overallTimer: ReturnType<typeof setTimeout> | null = null;
    const finalize = () => {
      if (done) return;
      done = true;
      if (graceTimer) clearTimeout(graceTimer);
      if (emptyWaitTimer) clearTimeout(emptyWaitTimer);
      if (overallTimer) clearTimeout(overallTimer);
      resolve(pickBestResult(results));
    };
    overallTimer = setTimeout(finalize, timeoutMs);
    mirrors.forEach((url, i) => {
      fetchMirror(url, ql, timeoutMs)
        .then((r) => {
          results[i] = r;
          if (!r.ok && !r.truncated) markMirrorFailure(url);
        })
        .catch(() => { results[i] = { ok: false }; })
        .finally(() => {
          settledCount += 1;
          if (done) return;
          // 有"非空完整结果"→ 短宽限后返回（更好的结果仍可能赢）；
          // 只有"空完整结果"→ 给 EMPTY_WAIT 等一份非空的，到点仍空就按"确无数据"返回。
          const hasNonEmpty = results.some(r => r && r.ok && !r.truncated && countOverpassElements(r.json) > 0);
          if (hasNonEmpty) {
            if (!graceTimer && !emptyWaitTimer) graceTimer = setTimeout(finalize, GEO_OVERPASS_GRACE_MS);
          } else {
            const hasAnyComplete = results.some(r => r && r.ok && !r.truncated);
            if (hasAnyComplete && !graceTimer && !emptyWaitTimer) {
              emptyWaitTimer = setTimeout(finalize, GEO_OVERPASS_EMPTY_WAIT_MS);
            }
          }
          if (settledCount === mirrors.length) finalize();
        });
    });
    if (mirrors.length === 0) finalize();
  });
}

// ═══════════════════════════════════════
// 本地网格持久缓存快路径（geo_cache_store.ts：geohash6 单元落盘，数据越用越全）
// ═══════════════════════════════════════

type GridServeResult = { json: unknown } | { error: string; kind?: 'channel' | 'query' };   // B4359：失败分类

/** 缓存命中的 Overpass 格式响应（客户端仅消费 elements + 顶层 truncated 复检，语义一致） */
function buildOverpassResponse(elements: GeoElement[], truncated = false): unknown {
  return {
    version: 0.6,
    generator: '本地网格缓存 (geohash6)',
    osm3s: {
      timestamp_osm_base: new Date().toISOString(),
      copyright: 'The data included in this document is from www.openstreetmap.org. The data is made available under ODbL.',
    },
    elements,
    ...(truncated ? { truncated: true } : {}),
  };
}

/** 单元 bbox → 子查询 QL（与客户端 buildOverpassQL 同构，仅 bbox 缩小为单元） */
function buildCellQL(tags: string[], cellBbox: Bbox): string {
  const [s, w, n, e] = cellBbox;
  const subs = tags.map(t => `${t}(${s},${w},${n},${e})`).join(';');
  return `[out:json][timeout:20];(${subs});out body geom center;`;
}

/** 加载请求 bbox 覆盖的全部单元（无落盘文件的 key 不入 map） */
function loadCoveringCells(fingerprint: string, keys: string[]): Map<string, GeoCellFile> {
  const cells = new Map<string, GeoCellFile>();
  for (const key of keys) {
    const cell = loadCell(fingerprint, key);
    if (cell) cells.set(key, cell);
  }
  return cells;
}

/** 整 ql 出站并将结果按单元落盘（成功 → 原始 Overpass JSON；失败 → error 转 502） */
async function outboundFull(ql: string, bbox: Bbox, fingerprint: string): Promise<GridServeResult> {
  noteGeoCacheOutbound();
  const result = await queryOverpassServer(ql, OVERPASS_PROXY_TIMEOUT);
  if ('error' in result) return { error: result.error };
  storeIntoCells(fingerprint, bbox, result.json, result.truncated === true);
  return { json: result.json };
}

/**
 * 网格持久缓存服务：完整命中零出站；缺失单元增量补齐（单元 bbox 子查询，小响应更稳）；
 * 覆盖单元超上限或补齐失败 → 整 ql 出站兜底（正确性优先）；出站结果均按单元落盘累积。
 */
async function serveFromGeoCache(parsed: ParsedOverpassQL, ql: string): Promise<GridServeResult> {
  const { bbox, tags } = parsed;
  const fingerprint = categoryFingerprint(tags);
  const keys = cellKeysFor(bbox);

  // 1. 完整命中：请求 bbox 被已查矩形并集覆盖 → 直接返回缓存要素（零出站）
  let cells = loadCoveringCells(fingerprint, keys);
  if (isFullyCovered(cells, bbox)) {
    noteGeoCacheRequest(true);
    return { json: buildOverpassResponse(collectElements(cells)) };
  }
  noteGeoCacheRequest(false);

  // 2. 覆盖单元过多 → 整 ql 出站（单次大查询，正确性优先）
  if (keys.length > MAX_QUERY_CELLS) {
    return outboundFull(ql, bbox, fingerprint);
  }

  // 3. 增量补齐：逐缺失单元出站（分批限流：每批最多 4 单元并行，防镜像并发过载）
  const missing = missingCells(bbox, cells);
  const results: { key: string; result: { json: unknown; truncated?: boolean } | { error: string } }[] = [];
  const CHUNK = 8; // 并行批次扩大：500m 半径常跨 2-4 单元，一批并发完成，避免串行多批累计超时
  const cellDeadline = Date.now() + Math.max(2000, GEO_CELL_BUDGET_MS); // B3666：整体预算
  let budgetHit = false;
  for (let i = 0; i < missing.length; i += CHUNK) {
    if (Date.now() > cellDeadline) { budgetHit = true; break; }
    const batch = missing.slice(i, i + CHUNK);
    const batchResults = await Promise.all(batch.map(async (key) => {
      noteGeoCacheOutbound();
      return { key, result: await queryOverpassServer(buildCellQL(tags, cellBboxOf(key)), OVERPASS_PROXY_TIMEOUT) };
    }));
    results.push(...batchResults);
  }
  let failed = false;
  let anyTruncated = false;
  for (const { key, result } of results) {
    if ('error' in result) { failed = true; continue; }
    const truncated = result.truncated === true;
    storeIntoCells(fingerprint, cellBboxOf(key), result.json, truncated);
    if (truncated) anyTruncated = true;
  }

  // B3666：预算耗尽时**不允许**把"只补了一部分"的网格当完整结果返回（否则客户端以为没数据）
  if (budgetHit) {
    geoCellBudgetHit += 1;
    return outboundFull(ql, bbox, fingerprint);
  }

  // 4. 单元补齐全部成功 → 重载合并返回（部分截断带 truncated 标记，客户端按截断降级）
  if (!failed) {
    cells = loadCoveringCells(fingerprint, keys);
    return { json: buildOverpassResponse(collectElements(cells), anyTruncated) };
  }

  // 5. 部分单元失败 → 整 ql 出站兜底（保证本次响应完整性）
  return outboundFull(ql, bbox, fingerprint);
}

/**
 * B4386 —— **单请求总时长硬上限**。
 *
 * 证据（`user_activity-20261113`）：`POST /api/geo/overpass-proxy` 出现 **45,038ms / 45,028ms** 的 502，
 * 而单次镜像超时 `OVERPASS_PROXY_TIMEOUT` 只有 15s。原因：单元补批（CHUNK 8）**只在批与批之间**看
 * `cellDeadline`（20s）⇒ 越过阈值那一刻仍允许再等一整批 15s，随后 `outboundFull` 兜底再等 15s ⇒ 45s。
 *
 * 处置：整条请求（网格补齐 / 整 ql 出站）统一套**硬预算**，超时返回 502 且
 * `kind:'channel' + budgetHit:true + retryAfterMs`（上游慢，不等了），并**不进 per-ql 负缓存**。
 */
function overpassRequestBudgetMs(): number {
  const n = Number(process.env.OVERPASS_REQUEST_BUDGET_MS ?? 25000);
  return Number.isFinite(n) && n > 0 ? n : 25000;
}

/** 给 promise 套硬预算；超时返回**可判别**的 error 结果（不 reject） */
function raceOverpassBudget<T extends object>(
  p: Promise<T>,
): Promise<T | { error: string; kind: 'channel'; budgetHit: true; retryAfterMs: number }> {
  const budget = overpassRequestBudgetMs();
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      resolve({ error: `Overpass 请求超时（整体预算 ${budget}ms，上游过慢）`, kind: 'channel', budgetHit: true, retryAfterMs: budget });
    }, budget);
    p.then((v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } })
      .catch(() => { if (!done) { done = true; clearTimeout(timer); resolve({ error: 'Overpass 请求异常', kind: 'channel', budgetHit: true, retryAfterMs: budget } as never); } });
  });
}


/**
 * B4350 —— **失败也要记住**（per-ql 负缓存，60s）。
 *
 * 证据（`user_activity-20261111+12`）：`/api/geo/overpass-proxy` **588 次**，
 * p50 **8,169ms** / p90 11,892ms / max 15,033ms，**502 共 185 次（31%）**；
 * **同一 ql 重复出现 60%**（238 distinct / 588，最高一条重复 **48 次**）。
 * 其中 **57 次是"同一 ql 在 60s 内再次失败"** ⇒ 再烧一遍 8–15s（合计 575,779ms ≈ 9.6 分钟）。
 *
 * 为什么不直接做"全局冷却"：实测若"任一 502 后 60s 内全拒"，
 * 会连带压掉 **111 次本来会 200 的请求**（上游只是慢，不是全挂）⇒ **不做**。
 * 只对**同一个 ql**（同样的查询已经被证明拿不到）记 60s，语义等价于"别问同一个问题两遍"。
 */
/**
 * **必须函数读取**（B4174/B4349 同族）：写成模块级常量时值在模块加载那一刻冻结 ⇒
 * 测试改 env 测不到（"过期后应重试"这类行为锁会假红）。
 */
function overpassFailCacheMs(): number {
  const v = Number(process.env.OVERPASS_FAIL_CACHE_MS ?? 60_000);
  return Number.isFinite(v) && v >= 0 ? v : 60_000;
}
/**
 * B4356 —— **半开探测**：负缓存不许把"整次分析的水系"锁死 60s。
 *
 * 现场（2026-11-13 00:0x 部署后 3D 自证复验）：`waterRenderPaths` 只有 **1**（基线 82），
 * 而紧接着直接跑分析又拿到 **82（osm 104 体）** ⇒ 说明那次 3D 会话的 OSM 水系查询**命中了负缓存**，
 * 整次分析退回"DEM 推演水 1 条"。用户在 60s 窗口内重试也会一样拿不到水。
 *
 * 处置：负缓存保留（挡住"同一问题问两遍"的 8–15s），但每 `OVERPASS_FAIL_PROBE_MS`（默认 **20s**）
 * 允许**一次**真探测（成功即清记录）。这样最坏情况是"最多 20 秒的过期失败"，而不是一分钟。
 */
/**
 * B4359 —— **通道级冷却**（与 per-ql 负缓存分开）。
 *
 * `kind === 'channel'` 说明"不是这条查询的错"（网络错误/5xx/超时），
 * 此时所有查询都会付同样的 15s；所以按**通道**记冷却（默认 60s，半开 20s 探测一次）。
 * `kind === 'query'`（全是 4xx）只走 per-ql 负缓存，**不冷却通道** —— 否则一条写错的 ql 会把大家挡 1 分钟。
 */
function overpassChannelCooldownMs(): number {
  const v = Number(process.env.OVERPASS_CHANNEL_COOLDOWN_MS ?? 60_000);
  return Number.isFinite(v) && v >= 0 ? v : 60_000;
}
/**
 * B4785 —— **死源不该每 60 秒让真实用户等 25 秒**。
 *
 * 现场（2026-11-20 `audit:failing-endpoints`）：`POST /api/geo/overpass-proxy` n=3、p50 **25,022ms** 全 502 ——
 * 每次都是「冷却到期 → 半开探测 → 再等满 25s 预算」。上游死一整天时，这会每小时烧掉几十个 25 秒。
 *
 * 处置：**指数退避**（60s → 120 → 240 → … 封顶 30 分钟），成功即清零。
 * 探测窗口仍固定 20s（`OVERPASS_FAIL_PROBE_MS`）⇒ 每个冷却窗口只探一次，频率随退避下降。
 */
function overpassChannelMaxCooldownMs(): number {
  const v = Number(process.env.OVERPASS_CHANNEL_MAX_COOLDOWN_MS ?? 30 * 60_000);
  return Number.isFinite(v) && v >= 0 ? v : 30 * 60_000;
}
/** 纯函数：连续失败次数 → 本次冷却时长（指数退避，封顶 `max`） */
export function nextChannelCooldownMs(streak: number, base: number, max: number): number {
  if (base <= 0 || max <= 0) return 0;
  /**
   * B4786 —— **NaN 会把冷却静默关掉**：`Math.floor(NaN) → NaN`、`Date.now() + NaN → NaN`，
   * 而 `NaN > Date.now()` 恒 false ⇒ 冷却永不生效、每个请求都白等满预算。
   * 非有限数一律按**第 1 档**（最保守的「有冷却」），而不是「没有冷却」。
   */
  const n = Number.isFinite(streak) ? Math.max(1, Math.floor(streak)) : 1;
  // 2^10 已远超任何合理上限；先夹指数避免 Infinity
  const raw = base * 2 ** Math.min(n - 1, 10);
  return Math.min(raw, max);
}
let ovpChannelDownUntil = 0;
let ovpChannelDownStart = 0;
let ovpChannelFailStreak = 0;
let ovpChannelReason = '';
let ovpChannelSkipped = 0;
let ovpChannelProbes = 0;
export function overpassChannelHealth(): {
  resumeInSec: number; reason: string | null; skipped: number; probes: number;
  /** B4785：连续失败次数与本次冷却时长（指数退避可核对） */
  failStreak: number; cooldownMs: number;
} {
  const remain = Math.max(0, ovpChannelDownUntil - Date.now());
  return {
    resumeInSec: Math.round(remain / 1000),
    reason: remain > 0 ? (ovpChannelReason || 'Overpass 通道不通') : null,
    skipped: ovpChannelSkipped,
    probes: ovpChannelProbes,
    failStreak: ovpChannelFailStreak,
    cooldownMs: remain > 0 ? Math.max(0, ovpChannelDownUntil - ovpChannelDownStart) : 0,
  };
}
export function resetOverpassChannelForTest(): void {
  ovpChannelDownUntil = 0; ovpChannelDownStart = 0; ovpChannelFailStreak = 0;
  ovpChannelReason = ''; ovpChannelSkipped = 0; ovpChannelProbes = 0;
}
function markOverpassChannelDown(reason: string): void {
  const base = overpassChannelCooldownMs();
  if (base <= 0) return;
  ovpChannelFailStreak += 1;
  const cd = nextChannelCooldownMs(ovpChannelFailStreak, base, overpassChannelMaxCooldownMs());
  const now = Date.now();
  ovpChannelDownStart = now;
  ovpChannelDownUntil = now + cd;
  ovpChannelReason = reason.slice(0, 160);
  if (cd > base) {
    // 退避是「降级动作」，用 warn 留痕（不许进 console.error → 不许污染 verify:prod 判据，B3753）
    console.warn(`[geo_proxy] Overpass 通道连续失败 ${ovpChannelFailStreak} 次 → 冷却 ${Math.round(cd / 1000)}s 退避`);
  }
}

function overpassFailProbeMs(): number {
  const v = Number(process.env.OVERPASS_FAIL_PROBE_MS ?? 20_000);
  return Number.isFinite(v) && v >= 0 ? v : 20_000;
}
const overpassFailCache = new Map<string, { ts: number; error: string; lastProbe?: number }>();
const OVERPASS_FAIL_CACHE_MAX = 200;
let overpassFailProbes = 0;

/** 只读统计（供 /api/health 与缓存面板） */
export function overpassFailCacheStats(): { entries: number; ttlMs: number; probeMs: number; hits: number; probes: number;
  channel: { resumeInSec: number; reason: string | null; skipped: number; probes: number } } {
  return {
    entries: overpassFailCache.size, ttlMs: overpassFailCacheMs(), probeMs: overpassFailProbeMs(),
    hits: overpassFailHits, probes: overpassFailProbes,
    channel: overpassChannelHealth(),   // B4359：通道级冷却状态（与 per-ql 负缓存分开）
  };
}
let overpassFailHits = 0;
export function resetOverpassFailCacheForTest(): void {
  overpassFailCache.clear();
  overpassFailHits = 0;
  overpassFailProbes = 0;
}

/** 记一次失败（容量上限 200，超了删最旧）；`OVERPASS_FAIL_CACHE_MS=0` 时整体关闭 */
function rememberOverpassFailure(ql: string, error: string): void {
  if (!(overpassFailCacheMs() > 0)) return;
  if (overpassFailCache.size >= OVERPASS_FAIL_CACHE_MAX) {
    const oldest = overpassFailCache.keys().next().value;
    if (oldest !== undefined) overpassFailCache.delete(oldest);
  }
  overpassFailCache.set(ql, { ts: Date.now(), error });
}

geoProxyRouter.post('/api/geo/overpass-proxy', async (req, res) => {
  const ql = typeof req.body?.ql === 'string' ? req.body.ql : '';
  if (!ql || ql.length > 20000) {
    return res.status(400).json({ error: '缺少 ql 或超长' });
  }
  const cacheKey = 'op:' + ql;
  const cached = cacheGet(cacheKey);
  if (cached) return res.json(cached);
  // B4359：通道冷却中 ⇒ 零出站快失败（每 `OVERPASS_FAIL_PROBE_MS` 放一次探测）
  if (ovpChannelDownUntil > Date.now()) {
    const sinceProbe = Date.now() - ovpChannelDownStart;   // B4785：用实际冷却起点（退避后 base ≠ 时长）
    if (sinceProbe < overpassFailProbeMs()) {
      ovpChannelSkipped += 1;
      return res.status(502).json({
        error: ovpChannelReason || 'Overpass 通道不通（冷却中）',
        kind: 'channel',
        channelCooling: true,
        retryAfterMs: Math.max(0, ovpChannelDownUntil - Date.now()),
      });
    }
    ovpChannelProbes += 1;   // 半开：放这一次真的出站
  }

  // B4350：同一个 ql 刚失败过 ⇒ 直接如实返回（带 retryAfterMs，不假装是网络问题）
  if (overpassFailCacheMs() > 0) {
    const f = overpassFailCache.get(ql);
    if (f) {
      const age = Date.now() - f.ts;
      const sinceProbe = Date.now() - (f.lastProbe ?? f.ts);
      const canProbe = age <= overpassFailCacheMs() && sinceProbe >= overpassFailProbeMs();
      if (age <= overpassFailCacheMs() && !canProbe) {
        overpassFailHits += 1;
        return res.status(502).json({
          error: f.error,
          failCached: true,
          retryAfterMs: Math.max(0, overpassFailCacheMs() - (Date.now() - f.ts)),
        });
      }
      if (age > overpassFailCacheMs()) {
        overpassFailCache.delete(ql);          // 过期 ⇒ 正常出站
      } else {
        // 半开探测：本次真的出站；失败会被 remember 重写（保留 lastProbe），成功则清记录
        f.lastProbe = Date.now();
        overpassFailCache.set(ql, f);
        overpassFailProbes += 1;
      }
    }
  }

  // 白名单 ql（客户端 buildOverpassQL 同构格式）→ 本地网格持久缓存快路径：
  // 完整命中零出站；缺失单元增量补齐；兜底整 ql 出站；非白名单降级原路径不阻断
  const parsed = parseOverpassQL(ql);
  if (parsed) {
    const inflightKey = 'grid:' + ql;
    let pending = gridInFlight.get(inflightKey);
    if (!pending) {
      pending = serveFromGeoCache(parsed, ql).finally(() => gridInFlight.delete(inflightKey));
      gridInFlight.set(inflightKey, pending);
    }
    const grid = await raceOverpassBudget(pending);
    if ('error' in grid) {
      // B4386：预算超时 ≠ 这条 ql 有问题 ⇒ 不进 per-ql 负缓存（否则换 ql 也白等）
      if ((grid as { budgetHit?: boolean }).budgetHit) {
        markOverpassChannelDown(grid.error ?? 'Overpass 请求超时');
        return res.status(502).json({ error: grid.error, kind: 'channel', budgetHit: true, retryAfterMs: (grid as { retryAfterMs?: number }).retryAfterMs });
      }
      // B4350：失败也记住（per-ql）—— 同一个问题别问第二遍、各烧 8–15s
      rememberOverpassFailure(ql, grid.error);
      return res.status(502).json({ error: grid.error, kind: grid.kind ?? 'query' });
    }
    cacheSet(cacheKey, grid.json);
    return res.json(grid.json);
  }

  const result = await raceOverpassBudget(queryOverpassServer(ql, OVERPASS_PROXY_TIMEOUT));
  if ('error' in result) {
    const budgetHit = (result as { budgetHit?: boolean }).budgetHit === true;
    if (!budgetHit) rememberOverpassFailure(ql, result.error);
    if (result.kind === 'channel' || budgetHit) markOverpassChannelDown(result.error);
    return res.status(502).json({ error: result.error, kind: result.kind ?? 'channel', ...(budgetHit ? { budgetHit: true, retryAfterMs: overpassRequestBudgetMs() } : {}) });
  }
  ovpChannelDownUntil = 0;
  ovpChannelDownStart = 0;
  ovpChannelFailStreak = 0;   // B4785：成功即清零退避
  ovpChannelReason = '';
  // 成功即清掉该 ql 的失败记录（恢复后不许继续报旧错）
  if (overpassFailCache.size) overpassFailCache.delete(ql);
  cacheSet(cacheKey, result.json);
  return res.json(result.json);
});

// ═══════════════════════════════════════
// 高德代理（key 服务端读取，客户端零接触）
// ═══════════════════════════════════════

let amapKeysCache: { keys: string[]; ts: number } | null = null;

async function loadAmapKeysFromDisk(): Promise<string[]> {
  if (amapKeysCache && Date.now() - amapKeysCache.ts < 60_000) return amapKeysCache.keys;
  // 红线6：key 服务端私有化——优先 server/data/geo_keys.json（不进 public/dist，浏览器不可达）；
  // 兼容历史路径（public/dist 的 geo_keys.json）作回退，避免已有部署缺 key
  // B4024e：与 `tile_proxy.ts` 的 `geoKeysCandidates()` **同一份顺序**（含 GEO_KEYS_FILE 覆盖），
  // 否则「health 说没 key、实际有 key」的误报会再次出现（本轮就是这么发现的）。
  const envFile = (process.env.GEO_KEYS_FILE || '').trim();
  const candidates = envFile ? [envFile] : [
    path.join(process.cwd(), 'server', 'data', 'geo_keys.json'),
    path.join(process.cwd(), 'public', 'geo_keys.json'),
    path.join(process.cwd(), 'dist', 'geo_keys.json'),
  ];
  for (const p of candidates) {
    try {
      if (!fs.existsSync(p)) continue;
      const json = JSON.parse(fs.readFileSync(p, 'utf8')) as { amap?: unknown };
      const keys = Array.isArray(json.amap)
        ? json.amap.filter((k: unknown): k is string => typeof k === 'string' && k.length > 0)
        : [];
      amapKeysCache = { keys, ts: Date.now() };
      return keys;
    } catch { /* 尝试下一个候选路径 */ }
  }
  return [];
}

/** 可替换的 key 读取器（测试注入） */
let amapKeysReader: () => Promise<string[]> = loadAmapKeysFromDisk;
export function setAmapKeysReaderForTest(fn: () => Promise<string[]>): void {
  amapKeysReader = fn;
}

/** 高德 infocode → 中文可读原因（供 502 诊断透传，用户可自助排查） */
const AMAP_INFO_CN: Record<string, string> = {
  '10009': 'key平台类型不匹配：当前为Web端(JS API)类型，需在控制台创建「Web服务」类型key',
  '10001': 'key无效或已被删除',
  '10003': 'key未开通指定服务或权限不足',
  '10008': 'key并发/调用超限',
  '10021': '未申请该服务（Web服务API需控制台开通）',
  '22000': '参数非法',
  '30000': 'IP白名单限制（控制台安全设置需放行本机出口IP）',
  'DAILY_QUERY_OVER_LIMIT': '日配额已用尽',
};

async function fetchAmapServer(key: string, lat: number, lng: number, radius: number): Promise<{ ok: boolean; status?: number; aborted?: boolean; json?: any }> {
  const url = 'https://restapi.amap.com/v3/place/around?' +
    `key=${encodeURIComponent(key)}` +
    `&location=${lng.toFixed(6)},${lat.toFixed(6)}` +
    `&radius=${Math.round(radius)}&offset=25&page=1&extensions=base`;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), AMAP_PROXY_TIMEOUT);
    const resp = await outbound(url, { method: 'GET', headers: { 'User-Agent': UA }, signal: controller.signal });
    clearTimeout(timeoutId);
    if (!resp.ok) return { ok: false, status: resp.status };
    const json = await resp.json();
    return { ok: true, json };
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    return { ok: false, aborted };
  }
}

/**
 * B3749 — **补齐客户端一直在调、服务端却没有的两个端点**（`/api/geo/reverse`、`/api/geo/geocode`）
 *
 * 由来：实机网络日志里 `GET /api/geo/reverse` 恒 **404**（我直接 curl 也是 404），
 * 而客户端 `FengshuiYinPanel` 选点后就调它取地名、`yang_constants` 调 `/api/geo/geocode` 解析地址。
 * ⇒ 地名永远为空、地址永远解析失败，用户看到的"近西安约 34km"其实是**兜底文案**而不是真实地名。
 * 这属于"客户端与服务端契约断裂"，不是缺 key —— 缺 key 只会走 502/降级，不会 404。
 *
 * 口径：
 * - 坐标/关键词非法 → 400（具体原因）；
 * - 高德有 key 先试高德（2.5s 预算），失败/无 key 再试 Nominatim（2.5s 预算）；
 * - **两源都失败或无 key → 200 + `displayName:null` + `degraded:true` + `reason`**，
 *   不抛 5xx：这是"锦上添花"的地名，不该让选点交互失败（B3637 同一口径）。
 */
const GEO_TEXT_TIMEOUT = 2500;

/**
 * B4024 — **源级失败冷却**（从 `tile_proxy.ts` 的死代码迁来；那份从未生效）。
 *
 * 日志驱动（B3637）：`/api/geo/reverse` 曾在 8s 预算下反复烧满（当场 8,013ms）；改成 2.5s 并行后
 * 正常场景 ~2.5s（nominatim 本身慢）。但**源已经挂了**这件事没人记得 —— 每次请求仍为它付满 2.5s。
 * 判据同 B3769（外网源级冷却）：「这个源现在不通」是**源**的属性，不是请求的属性。
 *
 * 口径：
 * - 只对**网络/超时/HTTP 非 2xx** 记失败（业务级“查无此地”不算源故障）；
 * - 同一源连续失败 `GEO_REVERSE_FAIL_THRESHOLD`（默认 1）次即冷却 `GEO_REVERSE_COOLDOWN_MS`（默认 5 分钟）；
 * - 冷却期内零出站，并把 `skipped` 透出（可观测，不静默）；
 * - 任一源成功即清零该源。
 */
const GEO_REVERSE_COOLDOWN_MS = Number(process.env.GEO_REVERSE_COOLDOWN_MS ?? 5 * 60 * 1000);
/**
 * B4024c — **无高德 key 时，nominatim 只给很短的机会**（从 `tile_proxy.ts` 的死代码迁来）。
 *
 * 由来（B3704）：本机 / 多数部署没有 `public/geo_keys.json` ⇒ 只剩 nominatim，而它常超时；
 * 前端已有本地城市点兜底（「近西安 约33km」），那 2.5s 是纯浪费。
 * 但也不能不试（换网络可能就好）⇒ **无 key 时 800ms**，有 key 时仍 2.5s。
 *
 * ⚠️ 这段能力原本只写在 `tile_proxy.ts`（永不命中的重复路由）⇒ **线上测得一直是 2.5s**。
 */
const REVERSE_TIMEOUT_NO_KEY_MS = Number(process.env.REVERSE_TIMEOUT_NO_KEY_MS ?? 800);
const REVERSE_TIMEOUT_MS = Number(process.env.REVERSE_TIMEOUT_MS ?? GEO_TEXT_TIMEOUT);
/** 逆地理两源的健康状态（冷却截止时间戳） */
const reverseSourceHealth = new Map<string, number>();
export function resetReverseSourceHealthForTest(): void { reverseSourceHealth.clear(); }
export function reverseSourceHealthForTest(): Record<string, number> {
  const now = Date.now();
  const out: Record<string, number> = {};
  for (const [k, until] of reverseSourceHealth) out[k] = Math.max(0, Math.round((until - now) / 1000));
  return out;
}
function reverseSourceCooling(src: string): boolean {
  return (reverseSourceHealth.get(src) ?? 0) > Date.now();
}
function markReverseSourceFailed(src: string): void {
  reverseSourceHealth.set(src, Date.now() + GEO_REVERSE_COOLDOWN_MS);
}
function markReverseSourceOk(src: string): void {
  reverseSourceHealth.delete(src);
}
const NOMINATIM_UA = 'xingming-analysis/1.0 (fengshui geocode proxy)';

async function fetchJsonWithTimeout(url: string, timeoutMs: number, headers: Record<string, string> = {}): Promise<{ ok: boolean; status?: number; json?: any; reason?: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const resp = await outbound(url, { method: 'GET', headers: { 'User-Agent': UA, ...headers }, signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) return { ok: false, status: resp.status, reason: `HTTP ${resp.status}` };
    return { ok: true, status: resp.status, json: await resp.json() };
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    return { ok: false, reason: aborted ? 'timeout' : 'network' };
  }
}

/** 高德逆地理（regeo）→ 简要地名 */
async function amapReverse(key: string, lat: number, lng: number): Promise<string | null> {
  const url = 'https://restapi.amap.com/v3/geocode/regeo?' +
    `key=${encodeURIComponent(key)}&location=${lng.toFixed(6)},${lat.toFixed(6)}&extensions=base&radius=1000`;
  const r = await fetchJsonWithTimeout(url, GEO_TEXT_TIMEOUT);
  // B4024：网络/超时/非 2xx = 源故障（记冷却）；HTTP 2xx 但业务 status!=1 = 参数/无结果，不算源故障
  if (!r.ok) { markReverseSourceFailed('amap'); return null; }
  if (r.json?.status !== '1') return null;
  const rc = r.json?.regeocode;
  const name = rc?.formatted_address;
  return typeof name === 'string' && name.trim() ? name.trim() : null;
}

/** Nominatim 逆地理 → 简要地名（无 key 兜底；遵守其 UA 政策） */
async function nominatimReverse(lat: number, lng: number, timeoutMs = REVERSE_TIMEOUT_MS): Promise<string | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&zoom=14&accept-language=zh-CN`;
  const r = await fetchJsonWithTimeout(url, timeoutMs, { 'User-Agent': NOMINATIM_UA });
  // B4024：同 amapReverse —— 源故障记冷却（404/查无此地不记）
  if (!r.ok) { markReverseSourceFailed('nominatim'); return null; }
  if (!r.json) return null;
  markReverseSourceOk('nominatim');
  const name = r.json.display_name;
  return typeof name === 'string' && name.trim() ? name.trim() : null;
}

/** 高德地理编码（geocode）→ 经纬度 */
async function amapGeocode(key: string, q: string): Promise<{ lat: number; lng: number; displayName?: string } | null> {
  const url = 'https://restapi.amap.com/v3/geocode/geo?' +
    `key=${encodeURIComponent(key)}&address=${encodeURIComponent(q)}`;
  const r = await fetchJsonWithTimeout(url, GEO_TEXT_TIMEOUT);
  if (!r.ok || r.json?.status !== '1') return null;
  const g = Array.isArray(r.json?.geocodes) ? r.json.geocodes[0] : null;
  const loc = typeof g?.location === 'string' ? g.location.split(',') : [];
  const lng = Number(loc[0]); const lat = Number(loc[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng, displayName: typeof g?.formatted_address === 'string' ? g.formatted_address : undefined };
}

/** Nominatim 正向地理编码 → 经纬度 */
async function nominatimGeocode(q: string): Promise<{ lat: number; lng: number; displayName?: string } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=zh-CN&q=${encodeURIComponent(q)}`;
  const r = await fetchJsonWithTimeout(url, GEO_TEXT_TIMEOUT, { 'User-Agent': NOMINATIM_UA });
  if (!r.ok || !Array.isArray(r.json) || r.json.length === 0) return null;
  const first = r.json[0];
  const lat = Number(first?.lat); const lng = Number(first?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng, displayName: typeof first?.display_name === 'string' ? first.display_name : undefined };
}

/** GET /api/geo/reverse?lng=&lat= → { displayName, source, degraded } */
geoProxyRouter.get('/api/geo/reverse', async (req, res) => {
  const lng = Number(req.query.lng);
  const lat = Number(req.query.lat);
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return res.status(400).json({ error: '缺少合法 lng/lat（经度 ±180 / 纬度 ±90）' });
  }
  /**
   * B4319 —— 逆地理缓存键对齐到 **3 位小数（≈111m）**，且上游查询也用对齐后的坐标。
   *
   * 现场（B4317 的慢 geo 日志）：`GET /api/geo/reverse 2,519ms`。原键 `toFixed(5)` ≈ **1.1 米**
   * ⇒ 地图点选差几十米就 miss，等于"几乎不缓存"。地名在 100m 内不会变（高德本身带 `radius=1000`）。
   * 同时把**查询**也换成对齐坐标（与 B4308 OSM 键同口径）——否则同一 key 会按"谁先到"缓存不同点的名字。
   * 代价如实：返回地名可能对应 ≤111m 外的点（仅显示用途，无判据依赖）。
   */
  const snapCoord = (v: number) => {
    const n = Math.round(v * 1000) / 1000;
    return n === 0 ? 0 : n;
  };
  const qLat = snapCoord(lat);
  const qLng = snapCoord(lng);
  const cacheKey = `rev:${qLat.toFixed(3)},${qLng.toFixed(3)}`;
  const cached = cacheGet(cacheKey);
  if (cached) return res.json(cached);

  const keys = await amapKeysReader();
  // **并行**跑两源再择优：串行时"高德失败 + Nominatim 慢"会超过客户端 3s 上限
  // （实测串行 3.39s > 客户端 3s abort → 地名永远不显示），并行后总耗时 = 单源预算 2.5s。
  // B4024：冷却期内的源**零出站**（此前每次都为已挂掉的源付满 2.5s），且把跳过原因透出
  const skipped: string[] = [];
  const amapUsable = keys.length > 0 && !reverseSourceCooling('amap');
  if (keys.length === 0) skipped.push('amap:no_amap_key');
  else if (!amapUsable) skipped.push('amap:cooling');
  const osmUsable = !reverseSourceCooling('nominatim');
  if (!osmUsable) skipped.push('nominatim:cooling');

  const [amapName, osmName] = await Promise.all([
    (async (): Promise<string | null> => {
      if (!amapUsable) return null;
      for (const k of keys) {
        const hit = await amapReverse(k, qLat, qLng);
        if (hit) { markReverseSourceOk('amap'); return hit; }
      }
      return null;
    })(),
    // B4024c：无 key ⇒ 短预算（800ms）；有 key ⇒ 常规 2.5s
    osmUsable
      ? nominatimReverse(qLat, qLng, keys.length === 0 ? REVERSE_TIMEOUT_NO_KEY_MS : REVERSE_TIMEOUT_MS)
      : Promise.resolve(null),
  ]);
  const displayName = amapName ?? osmName;
  const source: 'amap' | 'nominatim' | null = amapName ? 'amap' : (osmName ? 'nominatim' : null);
  const out = {
    displayName,
    source,
    degraded: displayName === null,
    ...(displayName === null
      ? {
        reason: keys.length === 0 ? 'no_amap_key' : 'upstream_unavailable',
        // 可观测性（B4024）：让调用方/运维能看出「这次为什么没结果」，而不是只看 degraded:true
        skipped: skipped.length > 0 ? skipped : undefined,
        tried: [
          ...(amapUsable ? ['amap'] : []),
          ...(osmUsable ? ['nominatim'] : []),
        ],
      }
      : {}),
  };
  // 只有拿到结果才缓存（失败不缓存，避免一次网络抖动锁死 30 分钟）
  if (displayName) cacheSet(cacheKey, out);
  return res.json(out);
});

/** GET /api/geo/geocode?q= → { lat, lng, displayName, source, degraded } */
geoProxyRouter.get('/api/geo/geocode', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2 || q.length > 120) {
    return res.status(400).json({ error: '缺少合法 q（2–120 字）' });
  }
  const cacheKey = `geo:${q}`;
  const cached = cacheGet(cacheKey);
  if (cached) return res.json(cached);

  const keys = await amapKeysReader();
  // 同 reverse：并行两源（高德优先），避免串行叠加把总耗时顶到客户端上限之上
  const [amapHit, osmHit] = await Promise.all([
    (async () => {
      for (const k of keys) {
        const found = await amapGeocode(k, q);
        if (found) return found;
      }
      return null;
    })(),
    nominatimGeocode(q),
  ]);
  const hit = amapHit ?? osmHit;
  const source: 'amap' | 'nominatim' | null = amapHit ? 'amap' : (osmHit ? 'nominatim' : null);
  const out = hit
    ? { lat: hit.lat, lng: hit.lng, displayName: hit.displayName ?? q, source, degraded: false }
    : { lat: null, lng: null, displayName: null, source: null, degraded: true, reason: keys.length === 0 ? 'no_amap_key' : 'not_found' };
  if (hit) cacheSet(cacheKey, out);
  return res.json(out);
});

geoProxyRouter.post('/api/geo/amap-proxy', async (req, res) => {
  const lat = Number(req.body?.lat);
  const lng = Number(req.body?.lng);
  const radius = Number(req.body?.radius);
  {
    // B4397：原来只判 finite ⇒ `lat:999` 会照发给上游（范围判定与阴宅/阳宅口径统一）
    const aErr = validateAmapProxyParams(req.body);
    if (aErr) return res.status(400).json({ error: aErr, kind: 'bad_request', retryable: false });
  }
  const keys = await amapKeysReader();
  if (keys.length === 0) {
    return res.status(400).json({ error: '国内源未配置（server 侧 server/data/geo_keys.json 缺 amap key）' });
  }
  const cacheKey = `amap:${lat.toFixed(5)},${lng.toFixed(5)},${Math.round(radius)}`;
  const cached = cacheGet(cacheKey);
  if (cached) return res.json(cached);
  const results = await Promise.all(keys.map(k => fetchAmapServer(k, lat, lng, radius)));
  const hit = results.find(r => r.ok && r.json && r.json.status === '1');
  if (hit) {
    cacheSet(cacheKey, hit.json);
    return res.json(hit.json);
  }
  const diags = results.map(r => {
    if (r.json && r.json.status === '0') {
      const code = String(r.json.infocode ?? r.json.info ?? '?');
      const hint = AMAP_INFO_CN[code] ?? (typeof r.json.info === 'string' ? r.json.info : '?');
      return `业务失败(${code} ${hint})`;
    }
    if (r.status !== undefined) return `HTTP ${r.status}`;
    return '网络失败';
  });
  return res.status(502).json({ error: `高德代理全部失败：${diags.join('；')}` });
});
