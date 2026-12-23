/**
 * B4210 — 阴宅分析**慢请求耗时台账**（按日落盘 JSONL，只记慢请求）
 *
 * ## 为什么需要
 *
 * 2026-11-10 日志窗实测：`POST /api/fengshui/yin` 当天 89 条请求，**p50 177ms / p90 22,749ms / max 67,469ms**，
 * 其中 **13 条 >20s**、4 条 >40s。也就是说真实用户点一次「寻龙点穴」有时要等半分钟以上。
 *
 * 但**耗时拆分只随响应体返回**（`details.osmTimings`），从不落盘。于是：
 * - `user_activity-*.jsonl` 只能告诉我们「这一次 67 秒」；
 * - 不能告诉我们「67 秒里 DEM 几秒 / OSM 几秒 / 计算几秒」；
 * - 也不能区分「真实用户等待」与「探针压力测试」（B4171 就是被探针稀释了分母才判错）。
 *
 * 这与 B4185（`stay` 与 `request` 的 durationMs 语义不同）、B4159（单次 47s 无法归因）同族：
 * **没有分母/拆分，就只能靠猜**。
 *
 * ## 口径
 * - **只记慢请求**（`totalMs >= YIN_PERF_SLOW_MS`，默认 10s），正常命中/快请求不写盘；
 * - 每条带 `probe` 归因（`isProbeContext`，与 `server_errors` 同一套判据）——
 *   统计"真实用户有多慢"时先剔掉探针，别重复 B4171 的错；
 * - 拆分直接取 `details.osmTimings`（引擎自证字段，B3765/B3760），不另算一遍：
 *   **重复计时会让两个数字互相矛盾**；
 * - 写盘失败一律静默（日志不能反过来把服务搞崩）。
 *
 * ## 开关
 * - `YIN_PERF_LOG=0` 关闭；`YIN_PERF_FILE` 指向固定文件（测试隔离）；
 * - `YIN_PERF_DIR` 覆盖目录；`YIN_PERF_SLOW_MS` 覆盖慢阈值。
 */

import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { loadavg } from 'node:os';
import path from 'node:path';
import { currentRequestContext, isProbeContext, probeIdentityFromEnv } from './request_context.ts';
import { eventLoopLagSnapshot } from './event_loop_lag.ts';
import { REPO_ROOT } from './esm_paths.ts';   // B5642

export interface YinPerfBreakdown {
  /** B4297：条文匹配段耗时（ms，含自定义条文） */
  passageMs?: number;
  /** 命中的条文条数 */
  passageEvidenceCount?: number;
  totalMs?: number;
  demMs?: number;
  terrainMs?: number;
  osmMs?: number;
  analysisMs?: number;
  earlyWaterMs?: number;
  water?: number;
  roads?: number;
  bridges?: number;
  ndwi?: number;
  ndvi?: number;
  wall?: number;
}

export interface YinPerfCounts {
  water?: number;
  roads?: number;
  bridges?: number;
  railways?: number;
  buildings?: number;
  towers?: number;
  /** B4294：工作量规模（把 analysisMs 的"点数/候选数"写进台账，否则 40s 无从归因） */
  candidates?: number;
  evaluatedPoints?: number;
  veins?: number;
  /** B4303：龙脉采样点总数（单点成本的分母来源候选） */
  veinPathPoints?: number;
  /** analysisMs / evaluatedPoints（单点平均分析成本，ms） */
  analysisPerPointMs?: number;
}

export interface YinPerfRow {
  ts: number;
  pid: number;
  /** 请求总耗时（服务端口径，含缓存查找与序列化前） */
  totalMs: number;
  /** 引擎自报的分析总耗时（`osmTimings.totalMs`，只含分析段） */
  engineTotalMs: number | null;
  lat: number | null;
  lng: number | null;
  /** DEM 覆盖半宽换算的跨度（km）——归因「是不是范围太大」 */
  bboxSpanKm: number | null;
  /** 前端是否预取了 OSM 快照（B3770） */
  prefetched: boolean;
  /** 前端是否上传了 DEM（`dem` 字段） */
  demFromClient: boolean;
  breakdown: YinPerfBreakdown;
  demSource: string | null;
  demSynthetic: boolean | null;
  osmDegraded: boolean | null;
  osmDegradedDetail: string | null;
  counts: YinPerfCounts;
  /** B4295：DEM 网格规模（同一个 analysisMs，196×196@10m 与 148×148@27m 完全不是一件事） */
  demGrid: { width: number; height: number; resolution: number } | null;
  /** 是否探针（与 server_errors 同一套判据；统计真实用户前先剔掉） */
  probe: boolean;
  /** B4302：是否命中了服务端缓存（此时 `breakdown` 为空，慢在**浏览器侧** prefetch/DEM） */
  cacheHit: boolean;
  /** B4297：请求 UA 前 80 字符（用于**事后**判断 probe 标记是否可信） */
  ua: string | null;
  /**
   * B4223 — **客户端分段耗时**（浏览器上报，只记录不参与任何计算）。
   *
   * 由来：真机探针实测「点寻龙 → 分析完成」**7,530ms**，而 `/api/fengshui/yin` 本身只 **1,402ms**
   * —— 差额全在浏览器侧（OSM 预取 + DEM 取数）。而台账原先只按服务端 `totalMs >= 10s` 记，
   * **用户还在等 8 秒时台账一声不吭**（"没有读数"和"没有观测"是一回事）。
   */
  client?: {
    prefetchMs?: number;
    demMs?: number;
    totalMs?: number;
    effectiveMs?: number;
    /** B4305：预取三件套各自的耗时（哪一件慢，一目了然） */
    prefetchParts?: { waterMs?: number; roadsMs?: number; bridgeTowerMs?: number; slowest?: string; failed?: string };
  };
}

/** 慢请求阈值（毫秒）。默认 10s —— 与 `calc_perf.jsonl` 的慢推算口径一致。 */
export function yinPerfSlowMs(): number {
  const v = Number(process.env.YIN_PERF_SLOW_MS ?? 10_000);
  return Number.isFinite(v) && v >= 0 ? v : 10_000;
}

/**
 * B4223 — **客户端等待的阈值与服务端分开**（5s vs 10s）。
 *
 * 标定：真机实测「点寻龙→出结果」7,530ms，其中服务端只 1,402ms。
 * - 服务端 10s = 原来的慢请求口径（p50 177ms，10s 已是极端）；
 * - 客户端 **5s** = 用户"明显在等"的感知阈值；
 * 若沿用 10s，7.5s 的请求一行都不写 ⇒ 台账恰好在用户最难受的区间沉默。
 * 两把尺子分开，才能既有"服务端慢"又有"用户等得久"。
 */
export function yinPerfClientSlowMs(): number {
  const v = Number(process.env.YIN_PERF_SLOW_CLIENT_MS ?? 5_000);
  return Number.isFinite(v) && v >= 0 ? v : 5_000;
}

export function yinPerfLogPath(now = new Date()): string {
  const explicit = process.env.YIN_PERF_FILE;
  if (explicit) return explicit;
  const day = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}`;
  const dir = process.env.YIN_PERF_DIR
    ?? path.resolve(REPO_ROOT, 'server', 'data');   // B5642：ESM 安全
  return path.resolve(dir, `yin_perf-${day}.jsonl`);
}

const numOrUndef = (v: unknown): number | undefined => {
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

/**
 * 从引擎报告里抽耗时拆分（**纯函数**，便于行为锁）。
 *
 * 字段位置坑（本仓已栽多次，见 AGENTS §九）：`osmTimings` 在 **`results[0].details`**，
 * 而 `waterFeaturesList` / `osmRoads` 等同层；`terrainType` 顶层与 details 各有一份但**这里不用**。
 */
export function yinPerfFromReport(report: unknown): {
  breakdown: YinPerfBreakdown;
  demSource: string | null;
  demSynthetic: boolean | null;
  osmDegraded: boolean | null;
  osmDegradedDetail: string | null;
  counts: YinPerfCounts;
  demGrid: { width: number; height: number; resolution: number } | null;
} {
  const r = (report ?? {}) as Record<string, any>;
  const det = (r?.results?.[0]?.details ?? {}) as Record<string, any>;
  const t = (det?.osmTimings ?? {}) as Record<string, unknown>;
  const breakdown: YinPerfBreakdown = {
    totalMs: numOrUndef(t.totalMs),
    // B4297：条文匹配段（analysisMs 的子段，单独计时以区分"点评估慢"与"条文慢"）
    passageMs: numOrUndef(t.passageMs),
    passageEvidenceCount: numOrUndef(t.passageEvidenceCount),
    demMs: numOrUndef(t.demMs),
    terrainMs: numOrUndef(t.terrainMs),
    osmMs: numOrUndef(t.osmMs),
    analysisMs: numOrUndef(t.analysisMs),
    earlyWaterMs: numOrUndef(t.earlyWaterMs),
    water: numOrUndef(t.water),
    roads: numOrUndef(t.roads),
    bridges: numOrUndef(t.bridges),
    ndwi: numOrUndef(t.ndwi),
    ndvi: numOrUndef(t.ndvi),
    wall: numOrUndef(t.wall),
  };
  const arrLen = (v: unknown) => (Array.isArray(v) ? v.length : 0);
  return {
    breakdown,
    demSource: typeof t.demSource === 'string' ? t.demSource : null,
    demSynthetic: typeof t.demSynthetic === 'boolean' ? t.demSynthetic : null,
    osmDegraded: typeof det.osmDegraded === 'boolean' ? det.osmDegraded : null,
    osmDegradedDetail: typeof det.osmDegradedDetail === 'string' ? det.osmDegradedDetail : null,
    demGrid: (() => {
      const dm = (det.dem ?? {}) as Record<string, unknown>;
      const w = numOrUndef(dm.width), h = numOrUndef(dm.height), res = numOrUndef(dm.resolution);
      return w && h && res ? { width: w, height: h, resolution: res } : null;
    })(),
    counts: {
      water: arrLen(det.waterFeaturesList),
      roads: arrLen(det.osmRoads),
      bridges: arrLen(det.osmBridges),
      railways: arrLen(det.osmRailways),
      buildings: arrLen(det.osmBuildings),
      towers: arrLen(det.osmTowers),
      // B4294：引擎自报的工作量规模（osmTimings 里的 numeric 字段）
      candidates: numOrUndef(t.candidates),
      evaluatedPoints: numOrUndef(t.evaluatedPoints),
      veins: numOrUndef(t.veins),
      veinPathPoints: numOrUndef(t.veinPathPoints),
      analysisPerPointMs: numOrUndef(t.analysisPerPointMs),
    },
  };
}

export interface YinPerfContext {
  /** 服务端口径总耗时 */
  totalMs: number;
  /** B4223：浏览器上报的分段耗时（未经校验前一律当不可信输入，只做有限化处理） */
  clientTimings?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  /** 请求 bbox（[west, south, east, north]），用于算跨度 */
  bbox?: unknown;
  prefetched?: boolean;
  demFromClient?: boolean;
  /** B4297：请求 UA（截断）。**探针判定按 UA 不可靠**——Playwright 可伪造浏览器 UA，
   *  于是"真实用户"里混进我们的探针（2026-11-10 那条 20.2s 的"真实"请求极可能就是）。 */
  ua?: unknown;
  /** B4302：缓存命中路径也要记账（用户等待发生在浏览器侧） */
  cacheHit?: boolean;
  report: unknown;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * B4223 — 客户端耗时**只做有限化**（0 ≤ x ≤ 10 分钟），越界/非数一律丢弃。
 * 客户端数字不可信：它只进日志，不参与任何逻辑判断，所以这里只防"脏数据把统计带歪"。
 */
export function normalizeClientTimings(raw: unknown): YinPerfRow['client'] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const pick = (k: string) => {
    const n = Number(r[k]);
    return Number.isFinite(n) && n >= 0 && n <= 600_000 ? Math.round(n) : undefined;
  };
  const prefetchMs = pick('prefetchMs');
  const demMs = pick('demMs');
  const totalMs = pick('totalMs');
  if (prefetchMs === undefined && demMs === undefined && totalMs === undefined) return undefined;
  // 有效等待 = max(浏览器总耗时, 预取+DEM)——防止上报方只填了其中一项
  const parts = [prefetchMs, demMs].filter((v): v is number => v !== undefined);
  const effectiveMs = Math.max(totalMs ?? 0, parts.length ? Math.max(...parts) : 0);
  /**
   * B4305：预取三件套分段耗时（客户端上报，按不可信输入处理：只做有限化 + 键白名单）。
   * 它们**不参与任何判定**，只用于回答"prefetchMs 28 秒里是谁慢"。
   */
  let prefetchPartsOut: NonNullable<YinPerfRow['client']>['prefetchParts'];
  const ppRaw = (r as { prefetchParts?: unknown }).prefetchParts;
  if (ppRaw && typeof ppRaw === 'object') {
    const pp = ppRaw as Record<string, unknown>;
    const num = (k: string) => {
      const n = Number(pp[k]);
      return Number.isFinite(n) && n >= 0 && n <= 600_000 ? Math.round(n) : undefined;
    };
    const out: NonNullable<typeof prefetchPartsOut> = {
      waterMs: num('waterMs'), roadsMs: num('roadsMs'), bridgeTowerMs: num('bridgeTowerMs'),
    };
    if (typeof pp.slowest === 'string') out.slowest = pp.slowest.slice(0, 20);
    if (typeof pp.failed === 'string') out.failed = pp.failed.slice(0, 60);
    if (Object.values(out).some((v) => v !== undefined)) prefetchPartsOut = out;
  }
  return { prefetchMs, demMs, totalMs, effectiveMs, ...(prefetchPartsOut ? { prefetchParts: prefetchPartsOut } : {}) };
}

/** 组装一条台账记录（纯函数） */
export function buildYinPerfRow(ctx: YinPerfContext, now = Date.now()): YinPerfRow {
  const lat = numOrUndef(ctx.latitude);
  const lng = numOrUndef(ctx.longitude);
  let bboxSpanKm: number | null = null;
  if (Array.isArray(ctx.bbox) && ctx.bbox.length === 4) {
    const [w, s, e, n] = ctx.bbox.map(Number);
    if ([w, s, e, n].every(Number.isFinite)) {
      /**
       * B4240 — **经度 1° ≠ 111km**（要乘 cos 纬度）。首版漏了这步：
       * 北纬 35° 处东西向高报 **1/cos35° ≈ 22%**，于是台账里"24.2km 跨度"其实是 ~20.2km。
       * 影响面：`bboxSpanKm` 只用于"是不是范围太大"的量级判断，但它会被直接读成事实
       * （我在 B4239 就据此怀疑过"DEM 分辨率与 bbox 不匹配"——那其实是这条换算错了）。
       */
      const midLat = (s + n) / 2;
      const latSpanKm = Math.abs(n - s) * 111;                       // 纬度 1° ≈ 111km
      const lngSpanKm = Math.abs(e - w) * 111 * Math.cos((midLat * Math.PI) / 180); // 经度要乘 cos
      bboxSpanKm = round1(Math.max(latSpanKm, lngSpanKm));
    }
  }
  const uaRaw = typeof ctx.ua === 'string' ? ctx.ua : '';
  const lag = eventLoopLagSnapshot();
  let load1: number | null = null;
  try {
    const la = loadavg?.();
    if (Array.isArray(la) && Number.isFinite(la[0]) && la[0] > 0) load1 = Math.round(la[0] * 100) / 100;
  } catch { /* 平台不支持（Windows 恒 0）⇒ null */ }
  const cacheHit = Boolean(ctx.cacheHit);
  const fromReport = yinPerfFromReport(ctx.report);
  const rc = currentRequestContext();
  const probe = currentRequestContextHasProbe(rc);
  return {
    ts: now,
    pid: process.pid,
    totalMs: Math.round(ctx.totalMs),
    engineTotalMs: fromReport.breakdown.totalMs ?? null,
    lat,
    lng,
    bboxSpanKm,
    prefetched: Boolean(ctx.prefetched),
    demFromClient: Boolean(ctx.demFromClient),
    breakdown: fromReport.breakdown,
    demSource: fromReport.demSource,
    demSynthetic: fromReport.demSynthetic,
    osmDegraded: fromReport.osmDegraded,
    osmDegradedDetail: fromReport.osmDegradedDetail,
    /**
     * B4302：缓存命中时**没有引擎报告** ⇒ 不能拿 `yinPerfFromReport(null)` 的 0 值充数
     * （那会让"缓存命中"看起来像"这块地真的没有水/路"）。命中行只保留空 breakdown + 空 counts。
     */
    counts: cacheHit ? {} : fromReport.counts,
    demGrid: cacheHit ? null : fromReport.demGrid,
    probe,
    cacheHit,
    machine: { lagP95Ms: lag.lagP95Ms, lagMaxMs: lag.lagMaxMs, load1 },
    ua: uaRaw ? uaRaw.slice(0, 80) : null,
    client: normalizeClientTimings(ctx.clientTimings),
  } as YinPerfRow;
}

function currentRequestContextHasProbe(rc: ReturnType<typeof currentRequestContext>): boolean {
  const id = probeIdentityFromEnv();
  return isProbeContext(rc, id.userIds, id.devicePrefixes);
}

/** 追加一条台账（永不抛错）。返回是否真的写入（便于锁断言"阈值以下不写"）。 */
export function appendYinPerf(row: YinPerfRow): boolean {
  if (process.env.YIN_PERF_LOG === '0') return false;
  try {
    const file = yinPerfLogPath(new Date(row.ts));
    const dir = path.dirname(file);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    appendFileSync(file, JSON.stringify(row) + '\n');
    return true;
  } catch {
    return false;
  }
}

/**
 * 慢才记（`totalMs >= YIN_PERF_SLOW_MS`）—— 一处判据，避免调用点各写一遍。
 * 返回 true 表示已写入，false 表示低于阈值或已关闭。
 */
export function maybeRecordSlowYinAnalysis(ctx: YinPerfContext): boolean {
  if (process.env.YIN_PERF_LOG === '0') return false;
  const row = buildYinPerfRow(ctx);
  /**
   * B4223 — **用户等的是"浏览器到出结果"这段时间，不是服务端那一段**。
   * 实测：客户端 7,530ms / 服务端 1,402ms。若只按服务端 10s 记，这类请求永远进不了台账。
   * 判据：`max(服务端 totalMs, 客户端 effectiveMs) >= YIN_PERF_SLOW_MS`。
   */
  const clientWait = row.client?.effectiveMs ?? 0;
  if (!(row.totalMs >= yinPerfSlowMs()) && !(clientWait >= yinPerfClientSlowMs())) return false;
  return appendYinPerf(row);
}
