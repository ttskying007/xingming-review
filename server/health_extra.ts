import { yinWorkerSatelliteHealth } from './yin_worker_client.ts';
/**

 * B3597 — 健康检查补"磁盘余量"（ENOSPC 我们踩过两次，却没有任何预警字段）

 *

 * 事故背景：

 *   · B3556：C: 只剩 **23MB** → 整套 `tests/server` 出现"0 test / 文件整片红"的假崩溃，排查了很久；

 *   · 之后 `server/data` 一度涨到 **670MB**（历史库快照），也没人看得见趋势。

 * 监测手段一直是 `GET /api/health`，但它只说"进程活着"，不说"磁盘还有多少"。

 *

 * 这里只做两件事（都很便宜、只读）：

 *   1. `/api/health` 增 `disk: { freeMb, totalMb, usedPct }`（`fs.statfs`，取不到就 `null`，绝不让健康检查失败）；

 *   2. 低于阈值（默认 500MB）时**节流**打一行警告（默认 30 分钟一次）——否则会被别的东西刷屏。

 */

import { promises as fsp } from 'node:fs';

import path from 'node:path';
import os from 'node:os'; // B4025：原为 require('node:os')（ESM 下不可用）
import v8 from 'node:v8'; // B4025：原为 require('node:v8')
import {
  amapKeysConfigured,
  // B4024e：下面三个原本都用 `require('./routes/tile_proxy.ts')` 拿 —— **ESM/vitest 下 require 不可用**，
  // 测试里被 catch 吞掉（等于这三个 health 字段从来没被测试保护过）。改静态 import。
  elevationSourceStatus,
  tiandituThrottleStatus,
  tileServeStats,
} from './routes/tile_proxy.ts';



export interface DiskStats {

  freeMb: number;

  totalMb: number;

  usedPct: number;

}



/** 读磁盘余量；任何异常都返回 null（健康检查不能因为取不到磁盘信息而失败） */

export async function diskStats(dir: string = process.cwd()): Promise<DiskStats | null> {

  try {

    const st = await fsp.statfs(dir);

    const total = Number(st.blocks) * Number(st.bsize);

    const free = Number(st.bavail) * Number(st.bsize);

    if (!Number.isFinite(total) || total <= 0) return null;

    const freeMb = Math.round(free / 1048576);

    const totalMb = Math.round(total / 1048576);

    const usedPct = Math.round(((total - free) / total) * 1000) / 10;

    return { freeMb, totalMb, usedPct };

  } catch {

    return null;

  }

}



/** 阈值（MB），`DISK_WARN_MB=0` 表示关闭警告 */

export function diskWarnMb(): number {

  const n = Number(process.env.DISK_WARN_MB ?? 500);

  return Number.isFinite(n) && n >= 0 ? n : 500;

}



const lastWarnAt = new Map<string, number>();



/**

 * 低于阈值就返回一行警告文案（并记录节流时间）；否则返回 null。

 * `now` 可注入，便于测试节流而不 sleep。

 */

export function diskWarningLine(

  stats: DiskStats | null,

  opts: { warnMb?: number; throttleMs?: number; now?: number; target?: string } = {},

): string | null {

  if (!stats) return null;

  const warnMb = opts.warnMb ?? diskWarnMb();

  if (warnMb <= 0) return null;

  if (stats.freeMb >= warnMb) return null;

  const key = opts.target ?? 'default';

  const now = opts.now ?? Date.now();

  const throttleMs = opts.throttleMs ?? 30 * 60_000;

  const last = lastWarnAt.get(key) ?? 0;

  if (now - last < throttleMs) return null;

  lastWarnAt.set(key, now);

  return `[disk] 磁盘余量偏低：剩余 ${stats.freeMb}MB / 共 ${stats.totalMb}MB（已用 ${stats.usedPct}%，阈值 ${warnMb}MB）`

    + `｜目录 ${path.basename(opts.target ?? process.cwd()) || '.'}`;

}



/** 供测试重置节流状态 */

export function resetDiskWarnForTest(): void {

  lastWarnAt.clear();

}



/**

 * B3645 — 健康检查里的**可动作配置缺口**（不含任何凭据，只说"有没有"）。

 *

 * 由来：`GET /api/geo/reverse` 曾每次白等 8s 再 404，根因是 `public/geo_keys.json` **不存在**

 * （只有 `.example`）→ 高德 key 列表为空。这种"配置缺失"在日志里只表现为一串 404，

 * 要人去翻代码才明白；放进 `/api/health` 才能被运维/用户一眼看到。

 *

 * 只读、同步、失败静默（健康检查不能因此 500）。

 */

export function healthConfigWarnings(): string[] {

  const out: string[] = [];

  try {

    // B4024e：原实现用 `require('./routes/tile_proxy.ts')` —— **ESM/vitest 下 require 不可用**
    // （本仓老坑 B3991/B4011），测试里这段被 catch 吞掉，等于没测；而 dist（CJS bundle）里它能跑，
    // 于是「测试绿 + 线上误报」同时成立。现在改成**静态 import** geo_proxy 的真源函数。
    if (!amapKeysConfigured()) {
      out.push('geo_keys_missing：未配置高德 key（server/data/geo_keys.json 或 public/geo_keys.json），反向/正向地理编码会降级（地名不显示）');
    }
  } catch { /* 拿不到就不断言 */ }

  return out;

}



/**

 * B3673 — 高程源降级状态（`degraded` 时 `/api/health` 应如实显示，但不判失败）。

 *

 * 场景（2026-10-25 实测）：open-meteo 免费额度按天耗尽 → 系统自动走 terrarium 兜底，

 * 功能完全正常（0.5–3.7s、数据完整），但"现在走的是兜底"没人知道。

 * 健康检查是唯一会被运维/自检看到的地方，所以在这里露出。

 */

export function elevationSourceHealth(): {

  primary: string; degraded: boolean; degradedReason: string | null; resumeInSec: number; fallback: string;

} | null {

  try {

    return typeof elevationSourceStatus === 'function' ? elevationSourceStatus() : null;

  } catch {

    return null;

  }

}



/**

 * B3701 — 瓦片上游节流状态（`/api/health.tileUpstream`）。

 * 由来：卫星贴图合成 6.9s 全在取图，而取图受**天地图单 host 100ms 间隔**限制（防 418 封禁）；

 * 这个间隔该不该调取决于 key 的 QPS 额度（在用户手上），所以先把状态暴露出来，让人看着数据决定。

 * 只读、不联网、不含 key；取不到就返回 null（**不判失败**）。

 */

export function tileUpstreamHealth(): {

  minIntervalMs: number;

  hosts: number;

  queuedHosts: number;

  cooldownHosts: number;

  maxConsecutiveRejects: number;

} | null {

  try {

    return typeof tiandituThrottleStatus === 'function' ? tiandituThrottleStatus() : null;

  } catch {

    return null;

  }

}



/**

 * B3705 — 瓦片服务成败计数（`/api/health.tiles`）。

 * 由来：活动日志把 `/api/tiles` 列进 `NOISE_PATHS`（秒级频率不该写盘），于是"今天瓦片全 200"

 * 这句话**没有任何数据支撑**（B3680 白班观察清单第 3 项）。进程内计数，只读、不含凭据、**不判失败**。

 */

export function tileServeHealth(): {

  total: number;

  byLayer: Record<string, { ok: number; bad400: number; miss404: number; errors: number; upstreamMiss: number }>;

  upstreamMiss: number;

} | null {

  try {

    return typeof tileServeStats === 'function' ? tileServeStats() : null;

  } catch {

    return null;

  }

}


/**
 * B3721 — **进程内存要能被观测**（`/api/health.memory`）。
 *
 * 由来：实测同一个服务进程，跑 6 个不同生辰的完整分析后 RSS 从 **238MB → 1,189MB**（+约 950MB）。
 * 而 `engineResultCache` / `fengshuiCache` 的条目上限都是 **50**（每条是一份完整报告，约 11.5M 字符）——
 * 若按实测线性外推，50 条就是 ~8GB，Node 默认堆上限会先撞。**没有内存观测，这件事只能等 OOM 才发现。**
 * 只读、不含凭据、**不判失败**（与 elevationSource / aiLlm / tiles 同口径）。
 */
/**
 * B3825：**本进程启动以来的内存峰值**（每 30s 采样一次，独立于 `/api/health` 是否被调用）。
 *
 * 为什么需要：巡检的 FAIL 阈值（`PATROL_RSS_MB`）此前是"看数字觉得安全"拍的，
 * 而实测同一个进程跑 6 个完整分析后 RSS 能到 1.2GB —— **没有峰值就没有标定依据**。
 * 有了 `peakRssMb / peakHeapUsedMb`，阈值可以按真实峰值定，并且"当前值 / 峰值"可以对比。
 */
let peakRssMb = 0;
let peakHeapUsedMb = 0;
let samplerInstalled = false;

function samplePeaks(): void {
  try {
    const m = process.memoryUsage();
    const rss = Math.round(m.rss / 1048576);
    const heap = Math.round(m.heapUsed / 1048576);
    if (rss > peakRssMb) peakRssMb = rss;
    if (heap > peakHeapUsedMb) peakHeapUsedMb = heap;
  } catch { /* 采样失败不影响主流程 */ }
}

/** 幂等挂接 30s 采样（`HEALTH_PEAK_SAMPLE_MS` 可调；`unref` 不阻止进程退出） */
export function installMemoryPeakSampler(): void {
  if (samplerInstalled) return;
  samplerInstalled = true;
  samplePeaks();
  const every = (() => {
    const n = Number(process.env.HEALTH_PEAK_SAMPLE_MS ?? 30_000);
    return Number.isFinite(n) && n >= 1_000 ? n : 30_000;
  })();
  const timer = setInterval(samplePeaks, every);
  (timer as unknown as { unref?: () => void }).unref?.();
}

/** 仅供测试：读/重置峰值 */
export function memoryPeaksForTest(): { peakRssMb: number; peakHeapUsedMb: number } {
  samplePeaks();
  return { peakRssMb, peakHeapUsedMb };
}
export function resetMemoryPeaksForTest(): void { peakRssMb = 0; peakHeapUsedMb = 0; }

export function memoryHealth(): {
  rssMb: number; heapUsedMb: number; heapTotalMb: number; externalMb: number; maxHeapMb: number;
  totalMemMb: number; freeMemMb: number; peakRssMb: number; peakHeapUsedMb: number;
} | null {
  try {
    samplePeaks();
    const m = process.memoryUsage();
    return {
      peakRssMb, peakHeapUsedMb,
      // 宿主内存：判断"RSS 1.9GB 是多是少"必须有分母（实测该进程跑到 1.9GB 时仍稳，但小内存机上就危险）
      totalMemMb: Math.round(os.totalmem() / 1048576),
      freeMemMb: Math.round(os.freemem() / 1048576),
      rssMb: Math.round(m.rss / 1048576),
      heapUsedMb: Math.round(m.heapUsed / 1048576),
      heapTotalMb: Math.round(m.heapTotal / 1048576),
      externalMb: Math.round(m.external / 1048576),
      // V8 的堆上限（可能小于机器内存）
      maxHeapMb: Math.round(v8.getHeapStatistics().heap_size_limit / 1048576),
    };
  } catch {
    return null;
  }
}

/**
 * B3766 — **OSM 通道冷却要能被看到**（`/api/health.osmChannel`）。
 *
 * 由来：2026-10-26 晚 Overpass 镜像大面积不可达，一次阴宅分析 81s（扇出 40.1s + 逐点取数 40.7s）。
 * 加冷却后"慢"会被压成"降级"，但**降级必须可观测**：这里把冷却窗口与跳过次数透出，
 * 便于把"OSM 现在不通"与"引擎算得慢"分开。只读、不判失败（与 elevationSource / tiles 同口径）。
 */
/**
 * B4350 —— **Overpass 代理的 per-ql 负缓存**（失败也记住 60s）。
 *
 * 判据：这不是"通道死没死"（那由 `osmChannel` 管），而是"同一个查询刚失败过、别问第二遍"。
 * 实测依据：588 次代理调用里 57 次是同一 ql 在 60s 内重复失败（合计干等 9.6 分钟）。
 */
export function overpassProxyFailCacheHealth(): { entries: number; ttlMs: number; probeMs: number; hits: number; probes: number;
  channel: { resumeInSec: number; reason: string | null; skipped: number; probes: number } } | null {
  try {
    // @lazy-require 正当保留（B4025 同 `osmChannelHealth`）：geo 路由链较重，启动期不静态拉起。
    const mod = require('./routes/geo_proxy.ts') as {
      overpassFailCacheStats?: () => { entries: number; ttlMs: number; probeMs: number; hits: number; probes: number;
        channel: { resumeInSec: number; reason: string | null; skipped: number; probes: number } };
    };
    return typeof mod.overpassFailCacheStats === 'function' ? mod.overpassFailCacheStats() : null;
  } catch {
    return null;
  }
}

export function osmChannelHealth(): { cooldownMs: number; failedUntil: Record<string, number>; skipped: number } | null {
  try {
    // @lazy-require 正当保留（B4025）：DEM 客户端是引擎侧大模块：静态 import 会把整条引擎链拉进服务启动路径；
    //   代价：该字段在 ESM/vitest 下取不到（catch → null），由 dist 冒烟/patrol 覆盖。
    const mod = require('../src/engine/fengshui/dem_client.ts') as {
      getOsmChannelCooldownState?: () => { cooldownMs: number; failedUntil: Record<string, number>; skipped: number };
    };
    return typeof mod.getOsmChannelCooldownState === 'function' ? mod.getOsmChannelCooldownState() : null;
  } catch {
    return null;
  }
}

/**
 * B3769 — **卫星指数源（NDWI/NDVI）也得能看见**（`/api/health.satelliteIndex`）。
 *
 * 由来：`details.osmTimings.ndwi=3,243ms / ndvi=7,662ms`，而上游 `io.biodiversity.ro` DNS 都解析不了
 * （curl exit 6）——每次分析为死源付 3–8 秒，`satelliteWaterCross` 恒 `unavailable`。
 * 现在：连续失败 2 次 → 源级冷却（默认 30 分钟）不再出站。这里把状态透出。只读、不判失败。
 */
export interface SatelliteIndexHealth {
  available: boolean; cooldownUntil: number; resumeInSec: number;
  consecutiveFailures: number; threshold: number; skipped: number; lastReason: string; cooldownMs: number;
  /** B4779：本次连续失败已持续多久（毫秒；0 = 当前可用）。旧构建无此字段 ⇒ 可选 */
  downSinceMs?: number;
  /**
   * B4779 —— 该快照是否**来自 worker 自报**。
   * `false` = 本进程还没跑过阴宅任务（退回主线程读数）⇒ 巡检应给 NA 而不是「正常」。
   */
  reported?: boolean;
}

/**
 * B4778 —— **优先用阴宅 worker 自报的卫星指数源健康**（B4233 同族）。
 *
 * 现场：`/api/health.satelliteIndex` 恒 `{available:true, consecutiveFailures:0}`，
 * 而同一时段 `/api/dem/ndwi` 全是 502 —— `satellite_index` 的冷却计数活在**阴宅 worker 的模块实例**里，
 * 主线程 `require` 到的是初始值。「字段存在且为 0」会被读成「源没问题」（B4228 同型）。
 *
 * 边界：worker 还没跑过阴宅任务时返回 `null` ⇒ 退回主线程读数（并如实标「未自报」）。
 */
/**
 * B4778 —— 纯选择器（便于逐态断言）：worker 有自报就用它，否则退回主线程读数。
 *
 * 为什么不写成 `w ?? main` 了事：**"worker 还没跑过任务"与"worker 说源正常"是两件事**，
 * 前者退回主线程（那份可能也是初始值），后者必须原样返回 —— 混在一起会让读者以为"有人自报过"。
 */
export function pickSatelliteIndexHealth(
  worker: SatelliteIndexHealth | null | undefined,
  main: SatelliteIndexHealth | null | undefined,
): SatelliteIndexHealth | null {
  if (worker && typeof worker.available === 'boolean') return { ...worker, reported: true };
  return main ? { ...main, reported: false } : null;
}

export function satelliteIndexHealthPreferred(): SatelliteIndexHealth | null {
  // `yin_worker_client` 只依赖 node 内置（无环），静态 import 即可；返回 null 表示「本进程还没跑过阴宅任务」
  return pickSatelliteIndexHealth(yinWorkerSatelliteHealth(), satelliteIndexHealth());
}

/**
 * B4358 —— `/api/dem/ndwi` 的**源级冷却**状态（服务端侧；客户端 `satelliteIndex` 是另一份）。
 * 证据：394 次请求里 340 次 502，每次仍等 p50 2,038ms ⇒ 加冷却后这些请求毫秒返回。
 */
export function ndwiSourceHealthLazy(): { coolingUntil: number; resumeInSec: number; reason: string | null; skipped: number; failStreak: number; threshold: number } | null {
  try {
    // @lazy-require 正当保留（B4025）：dem_proxy 又 import tile_proxy（大模块链），静态引入会把整条瓦片/DEM
    //   依赖拉进服务启动路径；代价是该字段在 ESM/vitest 下取不到（catch → null），由 dist 冒烟 / patrol 覆盖（B4358）。
    const mod = require('./routes/dem_proxy.ts') as {
      ndwiSourceHealth?: () => { coolingUntil: number; resumeInSec: number; reason: string | null; skipped: number; failStreak: number; threshold: number };
    };
    return typeof mod.ndwiSourceHealth === 'function' ? mod.ndwiSourceHealth() : null;
  } catch {
    return null;
  }
}

export function satelliteIndexHealth(): SatelliteIndexHealth | null {
  try {
    // @lazy-require 正当保留（B4025）：卫星指数同属引擎侧（含瓦片/NDWI 依赖）；
    //   代价：该字段在 ESM/vitest 下取不到（catch → null），由 dist 冒烟/patrol 覆盖。
    const mod = require('../src/engine/fengshui/yin/satellite_index.ts') as { getSatelliteSourceHealth?: () => SatelliteIndexHealth };
    return typeof mod.getSatelliteSourceHealth === 'function' ? mod.getSatelliteSourceHealth() : null;
  } catch {
    return null;
  }
}

/**
 * B3776 — **DEM 代理的缓存/预算要能看见**（`/api/health.demProxy`）。
 *
 * 由来：B3775 给 COG range 加缓存后，部署实测冷 43.9s / 暖 17.9s **与修复前无差别**——
 * 因为缓存键读不到 geotiff 真实发的 `Range` 头（`Headers` 实例/小写键），键恒为 null。
 * 没有 `hits/lookups` 这两个数，"缓存到底有没有生效"只能靠猜。只读、不判失败。
 */
export function demProxyHealth(): {
  rangeCacheEntries: number; rangeCacheBytes: number; rangeCacheHits: number; rangeCacheLookups: number;
  requestBudgetMs: number;
  /** B3991：端点级熔断（B3990）—— 0 表示未熔断；>0 表示窗口内新请求会立即 503 */
  endpointBreakRemainSec: number;
  endpointFailStreak: number;
  endpointBreakThreshold: number;
  endpointBreakWindowSec: number;
  /** B4721：瓦片级失败冷却（已知必然超时的 COG 瓦片，冷却期内毫秒级失败） */
  tileCooldown?: { entries: number; nextResumeSec: number | null };
} | null {
  try {
    // @lazy-require 正当保留（B4025）：dem_proxy 又 import tile_proxy（大模块），静态引入会推迟服务 listen；
    //   代价：该字段在 ESM/vitest 下取不到（catch → null），由 dist 冒烟/patrol 覆盖。
    const mod = require('./routes/dem_proxy.ts') as {
      getRangeCacheStats?: () => { entries: number; bytes: number; hits: number; lookups: number };
      getDemEndpointBreakerState?: () => { failStreak: number; breakRemainSec: number; threshold: number; windowSec: number };
      demTileFailCooldownState?: () => { entries: number; nextResumeSec: number | null };
    };
    const s = typeof mod.getRangeCacheStats === 'function' ? mod.getRangeCacheStats() : null;
    if (!s) return null;
    const raw = Number(process.env.DEM_REQUEST_BUDGET_MS ?? 25_000);
    const br = typeof mod.getDemEndpointBreakerState === 'function' ? mod.getDemEndpointBreakerState() : null;
    return {
      rangeCacheEntries: s.entries, rangeCacheBytes: s.bytes,
      rangeCacheHits: s.hits, rangeCacheLookups: s.lookups,
      requestBudgetMs: raw === 0 ? 90_000 : Number.isFinite(raw) ? Math.max(3000, Math.min(120000, raw)) : 90_000,
      endpointBreakRemainSec: br?.breakRemainSec ?? 0,
      endpointFailStreak: br?.failStreak ?? 0,
      endpointBreakThreshold: br?.threshold ?? 0,
      endpointBreakWindowSec: br?.windowSec ?? 0,
      tileCooldown: typeof mod.demTileFailCooldownState === 'function' ? mod.demTileFailCooldownState() : undefined,
    };
  } catch {
    return null;
  }
}
