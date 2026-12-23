/**
 * R8 商业化 — 分析网关 facade（核心评分 API 化，防破解主体）
 *
 * 判定规则：licenseStore.enforce === true → 走服务端 API（带 Authorization: Bearer），
 * 否则走本地引擎（dev/离线零感知，与无 Key 优雅降级惯例一致）。
 *
 * 覆盖三条主链路：
 *   命理 compileFullReport → POST /api/calculate
 *   阳宅 analyzeYangHouse  → POST /api/fengshui/yang
 *   阴宅 analyzeYinHouseAsync → POST /api/fengshui/yin（DEM 与自定义条文随 body 透传）
 *
 * 401/403 统一映射为中文提示并引导 ModuleGate/账户页兑换。
 */

import { useLicenseStore } from '../stores/licenseStore.ts';
import { reportActivity } from './telemetry.ts';
import type { FullXMSYReport, SystemVersionConfig, RealityContext, KnownHistoryEvent } from '../engine/types.ts';
import type { FengshuiReport, YangHouseInput, YinHouseInput } from '../engine/fengshui/types.ts';
import type { FengshuiPassage } from '../engine/fengshui/passages/types.ts';
import type { DEMGrid } from '../engine/fengshui/yin/terrain.ts';

/** enforce 开启时走服务端 API（licenseStore 探测失败已降级 false，不会误锁） */
export function shouldUseRemoteAnalysis(): boolean {
  return useLicenseStore.getState().enforce === true;
}

/** D5 本地兜底扣次映射：仅单模块链路可确定命中模块；/api/calculate 聚合端点跳过（依赖服务端响应头） */
const URL_TO_MODULE: Record<string, string> = {
  '/api/fengshui/yang': 'fs_yang',
  '/api/fengshui/yin': 'fs_yin',
};

function authHeaders(): Record<string, string> {
  const { token } = useLicenseStore.getState();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/**
 * B4462 —— **网关类失败自动重试一次**（把"用户点重试"变成"我们自己重试"）。
 *
 * 取证（2026-11-16 `client_errors-2026-11-16.jsonl` 2 条真实用户记录）：
 * ```
 * 08:26:56 / 08:35:40  module=阴宅分析
 * 分析失败: 分析服务暂时无响应（源站重启中），请稍等约 30 秒后重试…
 * context.buildId = f68c2f93（正是当天发布的那一版），ua = Edge/157 真实浏览器
 * ```
 * 而同一时段 `user_activity` 的 5xx 聚集正是 `08:26:47 → 08:27:46（4 次 / 1 分钟）` = **发布重启窗口**。
 * 结论：这不是分析出错，而是**用户在重启的空窗里点了分析**；一次 1.5s 后的重试大概率成功。
 *
 * 边界：只重试**网关类**（502/503/504/520–524）与网络异常，且**只重试一次**：
 *   · 4xx（含 401/413/422）= 我们的问题或用户的输入，重试没有意义；
 *   · 500 = 服务端 bug，重试会掩盖（B3610 的精神：错误要如实、可执行）。
 * 诚实边界：若首个请求其实已被服务端处理（响应在边缘丢失），重试会产生一次重复计算/扣次 —— 概率极低但存在。
 */
const GATEWAY_RETRY_STATUSES = new Set([502, 503, 504, 520, 521, 522, 523, 524]);
const gatewayRetry = { max: 1, delayMs: 1500 };
/** 测试钩子：避免真的等 1.5s（B4174「模块级常量要能被测试改写」） */
export function __setGatewayRetryForTest(opts: { max?: number; delayMs?: number } = {}): void {
  if (typeof opts.max === 'number') gatewayRetry.max = opts.max;
  if (typeof opts.delayMs === 'number') gatewayRetry.delayMs = opts.delayMs;
}
export function __getGatewayRetryForTest(): { max: number; delayMs: number } {
  return { ...gatewayRetry };
}

const sleepMs = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 网关/边缘层状态码：Cloudflare 520–524 与 502/503/504 都表示「源站在重启/无响应」而非用户操作错误 */
const GATEWAY_HINT: Record<number, string> = {
  502: '分析服务正在重启或上游不可达',
  503: '分析服务正在维护/更新',
  504: '分析服务响应超时',
  520: '分析服务暂时无响应（源站重启中）',
  521: '分析服务已下线（源站未响应）',
  522: '分析服务连接超时',
  523: '分析服务不可达',
  524: '分析服务响应超时',
};

/**
 * B3610：网关错误要给**可执行的下一步**，不要把 `阴宅分析失败(520)` 原样丢给用户。
 * 真实日志里的用户可见文案就是这句（10-20 / 10-22 各 1 次，都是服务重启窗口）。
 * 服务端若给了具体文案（如 LLM 未配置）优先用服务端的。
 */
export function gatewayMessage(status: number, serverError: string, fallback: string): string {
  const hint = GATEWAY_HINT[status];
  if (!hint) return serverError || `${fallback}(${status})`;
  const detail = serverError ? `（${serverError}）` : '';
  return `${hint}${detail}，请稍等约 30 秒后重试；若持续失败请联系管理员`;
}

/**
 * B3718：服务端给的**具体原因**要显示出来，而不是被丢掉。
 *
 * 由来：B3711/B3712/B3713 让服务端回 400 时带上 `detail`（"2024 年 2 月只有 29 天，收到 30 日"）
 * 与 `missingFields`（`["year","month","day","hour"]`）。但这里只读 `data.error`，
 * 于是用户看到的是一句通用文案，**我们精心写的具体原因全被客户端丢掉了**。
 *
 * 安全边界：`detail` 由服务端作者书写（不是 `err.message`，见 B3717），可以展示；
 * 展示时仍做长度截断，避免异常长文本撑爆 UI。
 */
export function describeApiError(status: number, data: Record<string, unknown> | null, fallback: string): string {
  const serverError = typeof data?.error === 'string' ? data.error : '';
  // B3719：服务端 500 会回 `traceId`（B3717）——**把它显示给用户**，
  // 这样他报障时能一句话对上我们的日志（`[${traceId}] …`），不用我们再去猜时间窗。
  const traceId = typeof data?.traceId === 'string' && /^[A-Za-z0-9_-]{4,32}$/.test(data.traceId) ? data.traceId : '';
  const detail = typeof data?.detail === 'string' ? data.detail.slice(0, 200) : '';
  const missing = Array.isArray(data?.missingFields) ? (data.missingFields as unknown[]).filter((x) => typeof x === 'string') : [];
  if (status === 401) {
    // 401 可能是令牌过期/未登录，也可能是设备轨道无授权但账号有授权（用户已登录时不应出现）。
    // 引导到账户页登录/兑换（登录后账号授权自动合并，跨设备可用）。
    return '授权已过期或未登录，请前往「账户」页登录/兑换后重试';
  }
  if (status === 403) {
    return data?.quotaExhausted
      ? '次数已用完，请购买新的次数码'
      : serverError || '未持有该模块授权，请前往「账户」页兑换激活';
  }
  const hint = GATEWAY_HINT[status];
  if (hint && !(detail || missing.length)) {
    return `${hint}${serverError ? `（${serverError}）` : ''}，请稍等约 30 秒后重试；若持续失败请联系管理员`;
  }
  // 4xx/500：用户能改的说清楚；我们的故障给错误码
  const parts = [serverError || `${fallback}(${status})`];
  if (missing.length) parts.push(`缺少字段：${missing.join('、')}`);
  if (detail) parts.push(detail);
  if (traceId) parts.push(`错误码 ${traceId}（报障时请提供）`);
  return parts.join('｜');
}

/** 401/403 → 授权类错误统一中文映射；其余读 body.error/body.detail 兜底 */
async function parseApiError(res: Response, fallback: string): Promise<Error> {
  let data: Record<string, unknown> | null = null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch { /* body 非 JSON 时忽略 */ }
  return new Error(describeApiError(res.status, data, fallback));
}

/** 401 自动换发：调 /api/auth/session 拿新 token → 更新本地 → 带新 token 重试一次（成功返回结果，失败返回 undefined 走原错误） */
async function refreshSessionAndRetry<T>(url: string, body: unknown, fallback: string): Promise<T | undefined> {
  const license = useLicenseStore.getState();
  try {
    const res = await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: license.deviceId }),
    });
    if (!res.ok) return undefined;
    const session = (await res.json()) as { token?: string; grants?: LicenseGrantLike[] };
    if (!session.token) return undefined;
    // 更新本地 token（grants 由服务端权威下发）
    license.applyRemoteToken(session.token);
    // 带新 token 重试原请求
    const retry = await fetch(url, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(body),
    });
    if (!retry.ok) return undefined; // 换发后仍失败 → 走原 parseApiError
    const xToken = retry.headers.get('X-License-Token');
    if (xToken) useLicenseStore.getState().applyRemoteToken(xToken);
    return (await retry.json()) as unknown as T;
  } catch {
    return undefined; // 网络异常 → 原错误路径
  }
}

/** 授权结构最小形状（grants 仅用于本地展示，服务端每次验签） */
interface LicenseGrantLike {
  module: string;
  expiresAt: number;
  used?: number;
}

/** B2766：endpoint→engine 遥测名映射（calc 统一 schema 契约——服务端 route 计时
 *  与面板遥测同落 calc 事件，消费端可按 engine 字段统一过滤聚合）。 */
export function endpointToEngine(url: string): string {
  if (url.includes('fengshui/yin/correct')) return 'fengshui-yin-correct';
  if (url.includes('fengshui/yin')) return 'fengshui-yin';
  if (url.includes('fengshui/yang')) return 'fengshui-yang';
  if (url.includes('calculate')) return 'xingpan';
  return url.replace(/^\/api\//, '');
}

async function postJsonWithMeta<T>(url: string, body: unknown, fallback: string): Promise<{ data: T; etag: string | null }> {
  // B996：成功路径亦上报 calc（phase:'done' + 耗时）——此前仅失败路径上报（B419），
  // 导致八字/紫微/七政等成功批算在三系观测面不可见（日志中 calc 仅风水三面板与错误路径）。
  const startedAt = Date.now();
  // B3247 P2-413 客户端体积守卫：全局 10mb 上限（history 80mb 走 saveAnalysisHistory 不经此），
  // 超限提前本地报错免服务端 413（prod err log 实录：PayloadTooLargeError 无路径上下文难定位）。
  const payload = JSON.stringify(body);
  if (payload.length > 9.5 * 1024 * 1024) {
    reportActivity('calc', { phase: 'error', endpoint: url, engine: endpointToEngine(url), ok: false, kind: 'payload', bytes: payload.length, ms: Date.now() - startedAt, message: '请求体超限' });
    throw new Error('分析数据体积超出服务端限制（>9.5MB），请精简输入（如缩小 DEM 范围/减少自定义条文）后重试');
  }
  /**
   * B5695（复审 §08 弱网首载）—— **请求体 gzip**（`Content-Encoding: gzip`）。
   *
   * 实测（秦始皇陵）：`POST /api/fengshui/yin` 的 body 是 **855 KB / 717 KB**（DEM 网格 JSON 数组），
   * 弱网 4Mbps/150ms（上行 1Mbps）里上传就占 6–7s ⇒ A 阶段 11.8s 的主因。
   * 浏览器支持 `CompressionStream('gzip')` 时压缩（数值数组文本压缩比高，约 3–5×）；
   * 服务端 `express.json()` 默认按 `Content-Encoding` inflate。**不支持/压缩失败 ⇒ 原文发送**（行为不变）。
   */
  let compressedBody: ArrayBuffer | null = null;
  if (payload.length >= 64 * 1024 && typeof CompressionStream !== 'undefined') {
    try {
      const gz = new Blob([payload]).stream().pipeThrough(new CompressionStream('gzip'));
      compressedBody = await new Response(gz).arrayBuffer();
    } catch { compressedBody = null; }
  }
  const reqHeaders = () => ({
    ...authHeaders(),
    ...(compressedBody ? { 'Content-Encoding': 'gzip' } : {}),
  });
  let attempt = 0;
  let res: Response;
  for (;;) {
    attempt += 1;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: reqHeaders(),
        body: compressedBody ?? payload,
      });
    } catch {
      // B4462：重启窗口里 fetch 常以 `TypeError: fetch failed` 结束 —— 先给一次机会
      if (attempt <= gatewayRetry.max) {
        reportActivity('calc', { phase: 'retry', endpoint: url, engine: endpointToEngine(url), ok: false, kind: 'network', attempt, ms: Date.now() - startedAt, message: '网络异常，重试一次' });
        await sleepMs(gatewayRetry.delayMs);
        continue;
      }
      // B419 日志驱动（P3）：批算请求网络异常上报 telemetry，填补 calc 零错误盲区
      reportActivity('calc', { phase: 'error', endpoint: url, engine: endpointToEngine(url), ok: false, kind: 'network', attempt, ms: Date.now() - startedAt, message: '网络异常' });
      throw new Error('网络异常，无法连接分析服务（可能是网络中断或服务正在重启），请稍后重试');
    }
    // B4462：网关类状态码 ⇒ 一次自动重试（服务重启/边缘抖动），不把"再点一次"外包给用户
    if (!res.ok && GATEWAY_RETRY_STATUSES.has(res.status) && attempt <= gatewayRetry.max) {
      reportActivity('calc', { phase: 'retry', endpoint: url, engine: endpointToEngine(url), ok: false, kind: 'gateway', status: res.status, attempt, ms: Date.now() - startedAt, message: '网关错误，重试一次' });
      await sleepMs(gatewayRetry.delayMs);
      continue;
    }
    break;
  }
  if (!res.ok) {
    // 401（令牌失效/过期/签名变化）：自动换发 session 一次后重试（密钥轮换/长时间未访问场景）。
    // 换发后仍 401（如设备确实无授权）→ 走 parseApiError 引导登录/兑换。
    if (res.status === 401) {
      const refreshed = await refreshSessionAndRetry<T>(url, body, fallback);
      if (refreshed !== undefined) return { data: refreshed, etag: null };
      // B419：换发后仍 401，上报（可区分授权类失败频次）
      reportActivity('calc', { phase: 'error', endpoint: url, engine: endpointToEngine(url), ok: false, kind: 'auth', status: 401, ms: Date.now() - startedAt, message: fallback });
    } else {
      // B419：服务端错误（5xx/4xx 非鉴权）上报，带状态码供日志聚合
      reportActivity('calc', { phase: 'error', endpoint: url, engine: endpointToEngine(url), ok: false, kind: 'server', status: res.status, ms: Date.now() - startedAt, message: fallback });
    }
    throw await parseApiError(res, fallback);
  }
  // B996：成功路径遥测（非阻塞；不改变返回语义）
  reportActivity('calc', { phase: 'done', endpoint: url, engine: endpointToEngine(url), ok: res.status >= 200 && res.status < 300, ms: Date.now() - startedAt, status: res.status });

  // D5 扣次同步：quotaGuard 重签令牌随响应头返回（头先于 body 到达）→ 权威同步覆盖本地
  const xToken = res.headers.get('X-License-Token');
  if (xToken) {
    useLicenseStore.getState().applyRemoteToken(xToken);
  } else {
    // 响应头缺失（代理剥离等）：本地兜底 used+1（仅单模块链路；聚合端点跳过）
    const m = URL_TO_MODULE[url];
    if (m) useLicenseStore.getState().bumpLocalQuotaForModule(m);
  }
  const data = (await res.json()) as T;
  return { data, etag: res.headers.get('ETag') };
}

/** 兼容包装：只取 body（绝大多数调用方不关心响应头） */
async function postJson<T>(url: string, body: unknown, fallback: string): Promise<T> {
  return (await postJsonWithMeta<T>(url, body, fallback)).data;
}

// ═══════════════════════════════════════
// 命理主链路：POST /api/calculate
// ═══════════════════════════════════════

export interface RemoteCalculateParams {
  birthDateTime: string;
  longitude: number;
  latitude: number;
  timeZone: string;
  gender: string;
  maritalStatus: string;
  config: SystemVersionConfig;
  reality?: RealityContext;
  knownEvents?: KnownHistoryEvent[];
  /** 额外出生数据（六亲生肖等），透传服务端 compileFullReport */
  extraBirthData?: {
    fatherAge?: number;
    motherAge?: number;
    lunarMonth?: number;
    lunarDay?: number;
    /** B213：显式性别（male/female）；缺省由 mappedGender 兜底透传 runShaozi */
    gender?: 'male' | 'female';
    knownKinship?: { fatherZodiac?: string; motherZodiac?: string; spouseZodiac?: string; childrenZodiac?: string; siblingZodiac?: string; friendZodiac?: string };
    useTraditionalBaguaJiaze?: boolean;
  };
}

/**
 * B3832 — **重复查看同一个人：条件请求（If-None-Match → 304）**
 *
 * 服务端 B3830/B3831 已支持 `/api/calculate` 的 304（实测 0.015s / 0 字节），但**浏览器不会对 POST
 * 做条件重验证**，所以只有我们自己带 `If-None-Match` 才吃得到。收益有两层：
 *  - 网络：0 字节（不再传 1.9MB gzip / 19MB 明文）；
 *  - 客户端：**不再 `JSON.parse` 19MB**（实测解析比传输更贵），直接复用上一次的 report 对象。
 *
 * 口径（刻意保守）：
 *  - 只缓存**最近一次**（同一个签名），不做多条目——19MB 级别的对象不该在浏览器里堆多份；
 *  - 签名 = body 序列化串；请求参数变了就必然回到 200；
 *  - 304 时返回的是**同一个对象引用**（调用方若要就地改，需自行拷贝，避免影响缓存）。
 */
let lastCalc: { sig: string; etag: string | null; report: FullXMSYReport } | null = null;

/** 仅供测试：清空上一次的条件缓存 */
export function __clearRemoteCalcCache(): void { lastCalc = null; }

/** 服务端命盘推算（与本地 compileFullReport 同构：同引擎同参数同返回值） */
export async function remoteCalculate(params: RemoteCalculateParams): Promise<FullXMSYReport> {
  const sig = JSON.stringify(params);
  if (lastCalc && lastCalc.sig === sig && lastCalc.etag) {
    try {
      const res = await fetch('/api/calculate', {
        method: 'POST',
        headers: { ...authHeaders(), 'If-None-Match': lastCalc.etag },
        body: sig,
      });
      if (res.status === 304) {
        reportActivity('calc', { phase: 'done', endpoint: '/api/calculate', engine: endpointToEngine('/api/calculate'), ok: true, ms: 0, status: 304 });
        return lastCalc.report;
      }
      if (res.ok) {
        const etag = res.headers.get('ETag');
        const report = (await res.json()) as FullXMSYReport;
        lastCalc = { sig, etag, report };
        return report;
      }
      // 其它状态：交给通用路径处理（401 换发/网关文案等）
    } catch { /* 条件请求失败就走普通路径（不能因为优化而让功能不可用） */ }
  }
  const { data: report, etag } = await postJsonWithMeta<FullXMSYReport>('/api/calculate', params, '星盘推算请求失败');
  // B3832：首次响应就把 ETag 记下来（否则条件请求永远拿不到 304）
  lastCalc = { sig, etag, report };
  return report;
}

// ═══════════════════════════════════════
// 阳宅链路：POST /api/fengshui/yang
// ═══════════════════════════════════════

/** 服务端阳宅分析（body 即 YangHouseInput，响应即 FengshuiReport，完全同构） */
export function remoteYangAnalysis(input: YangHouseInput): Promise<FengshuiReport> {
  return postJson<FengshuiReport>('/api/fengshui/yang', input, '阳宅分析请求失败');
}

// ═══════════════════════════════════════
// 阴宅链路：POST /api/fengshui/yin
// ═══════════════════════════════════════

/**
 * 服务端阴宅分析。DEM 由前端获取后随 body 上传（网格另供 3D 寻龙场景使用，
 * 不能整体挪到服务端）；自定义条文快照透传（服务端引擎注入后消费）。
 * 两段式扩展重跑与进度节奏仍由 useYinAnalysis 掌控，此处只替换单次分析调用。
 */
export function remoteYinAnalysis(
  input: YinHouseInput,
  dem?: DEMGrid,
  customPassages?: FengshuiPassage[],
  /** 两段式复用：Pass 2 透传 Pass 1 已获取的 OSM/NDWI */
  prefetched?: import('../engine/fengshui/yin/index').PrefetchedSnapshot,
  /**
   * B4223 — **客户端耗时**（日志用，不参与任何计算）。
   *
   * 由来：真机探针（B3637）实测「点寻龙 → 分析完成」**7,530ms**，
   * 而 `/api/fengshui/yin` 本身只用了 **1,402ms** —— 差额全在浏览器侧（OSM 预取 + DEM 取数）。
   * 服务端台账（B4210）只记服务端耗时、阈值 10s ⇒ **用户还在等 8 秒时台账一声不吭**。
   * 把客户端两段耗时随请求带上去，台账才能回答"用户到底等了多久、等在哪一段"。
   */
  clientTimings?: { prefetchMs?: number; demMs?: number; totalMs?: number },
): Promise<FengshuiReport> {
  // B1826：DEM 序列化修复——data 为 Float32Array，JSON.stringify 会退化成
  // {"0":v0,...} 索引对象，服务端 Array.isArray(data)=false 视为无效 DEM 走
  // 合成兜底 → 龙脉/过峡检测在假地形上跑（秦始皇陵实测：直读有 1 过峡点、
  // 上传链路 0 点）。统一转普通数组，并同步 dem.bbox 键序（[minLng,minLat,...]）。
  const demWire = dem
    ? {
        ...dem,
        data: Array.from(dem.data),
        metadata: dem.metadata ? { ...dem.metadata } : undefined,
      }
    : undefined;
  return postJson<FengshuiReport>(
    '/api/fengshui/yin',
    {
      ...input,
      dem: demWire,
      customPassages: customPassages?.length ? customPassages : undefined,
      ...(prefetched ? { prefetched } : {}),
      ...(clientTimings ? { clientTimings } : {}),
    },
    '阴宅分析请求失败',
  );
}

// ═══════════════════════════════════
// 阴宅校正闭环（dragon-vein-overhaul 阶段五）：POST /api/fengshui/yin/correct
// ═══════════════════════════════════

/** 半自动人工校正：携带拖拽产生的 CorrectionPatch 重跑分析（服务端持久化补丁供下次自动应用） */
export async function remoteYinCorrection(
  input: YinHouseInput,
  corrections: import('../engine/fengshui/yin/vein_contract').CorrectionPatch[],
  dem?: DEMGrid,
  customPassages?: FengshuiPassage[],
): Promise<FengshuiReport> {
  return postJson<FengshuiReport>(
    '/api/fengshui/yin/correct',
    { ...input, corrections, dem, customPassages: customPassages?.length ? customPassages : undefined },
    '阴宅校正请求失败',
  );
}
