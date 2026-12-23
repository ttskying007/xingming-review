import { parentPort } from 'node:worker_threads';
import { compileFullReport } from '../src/engine/processor.ts';
import { takePerfSegments } from '../src/engine/utils/perf_logger.ts';
// B4232：预热用（静态 import —— `require()` 在 ESM/vitest 下不可用，且这三者本就属于常驻引擎模块）
import { calculateBazi } from '../src/engine/bazi/bazi_engine.ts';
import { calculateBaziScoring } from '../src/engine/bazi/bazi_scoring.ts';
import { generateComprehensiveReport } from '../src/engine/bazi/bazi_comprehensive_report.ts';
import { ephemerisCacheStats } from '../src/engine/astro_ephemeris.ts';
/**
 * B4310 —— 阴宅分析也搬进 worker。
 *
 * 现场（B4293/B4304 实测）：`/api/fengshui/yin` 的 `analysisMs` 可达 **48,776ms**（逐候选点评分是同步 CPU），
 * 而它一直跑在**主线程** ⇒ 期间 `/api/health`、首页静态资源、其他用户请求全部排队（与 B3483 的 `/api/analyze` 同病）。
 * 浏览器侧的 `yin_analysis_client.ts` 用的是 Web Worker，**在 Node 里必然失败**（`new Worker(file://…ts)`）⇒ 一直走串行回退。
 */
import { injectPassages, resetInjectedPassages } from '../src/engine/fengshui/passages/passage_provider.ts';

/**
 * B3483 — 引擎计算 worker 入口（生产构建产物 dist/engine_worker.cjs）。
 *
 * 背景：compileFullReport 是 20s+ 的**同步 CPU**计算。在主线程跑时，Node 单线程被占满，
 * 期间**所有** HTTP 请求（首页静态资源、/api/health、其他用户的 API）全部排队——
 * 实测：分析进行中 `/api/health` 25,840ms 无响应。多用户并发时排队叠加 → 反向代理 100s 超时 = 524。
 *
 * 本 worker 承接 /api/analyze 与 /api/calculate 的整盘计算，让主线程专注 I/O。
 * 兜底：worker 不可用（dev/tsx、文件缺失、崩溃）时 engine_pool 自动退回主线程同步调用。
 */

type Payload = {
  id: number;
  birthDateTime: string;
  lng: number;
  lat: number;
  config: Parameters<typeof compileFullReport>[3];
  tz: string;
  gender: string;
  mStatus: string;
  reality?: Parameters<typeof compileFullReport>[7];
  knownEvents?: Parameters<typeof compileFullReport>[8];
  extraBirthData?: Parameters<typeof compileFullReport>[9];
};

/**
 * B4232 — **后台 JIT 预热**（回收后新 worker 的首个请求不该现付冷启动）。
 *
 * 现场（2026-11-10，本机生产实例）：`generateComprehensiveReport` **冷 1,061ms / 暖 174ms**
 * —— `[perf] bazi综合报告` 在生产段里 804ms/次，几乎全是**首调用**的懒加载 + JIT。
 * 而 `warmEnginePool()` 只"加载模块不做计算"，且 `ENGINE_WORKER_MAX_JOBS=20` 回收后
 * 新 worker 是**冷**的 ⇒ 每 20 个任务就有一个用户请求替我们付这 1 秒。
 *
 * 处置：worker 支持 `{ type: 'warm' }` 消息 —— 跑一次**最小的真实计算链**（排盘 + 评分 + 综合报告），
 * 把模块图/JIT 预热好，然后回 `{ type: 'warmed', ms }`。主线程在 spawn 后**立即**发这条，
 * 不占队列、不算任务数（jobsPerWorker 不动），失败也不影响服务。
 */
function runWarmup(depth: 'bazi' | 'full' = 'bazi'): void {
  const t0 = Date.now();
  try {
    const chart = calculateBazi('1990-05-12 08:30:00', 116.4, 39.9, 'Asia/Shanghai', '男', true);
    const scoring = calculateBaziScoring(chart);
    generateComprehensiveReport(chart, scoring);
    /**
     * B4234 — **`full` 深度**：再跑一次完整 `compileFullReport`。
     *
     * 为什么需要：冷/暖逐段实测（同进程两张盘）
     * ```
     * calculateMonthlyTriggers 2,042 → 99   (−1,943ms，星历 972 个 JD)
     * runBazi                  1,575 → 1,010 (−565ms)
     * bazi综合报告             1,368 → 880   (−488ms)
     * compileFullReport 总计    8,098 → 4,493 (−3,605ms)
     * ```
     * 只预热 bazi 三件套盖不住星历与七政/紫微等模块 ⇒ **开机**时用 `full`（没有用户在等），
     * **回收后**仍用 `bazi`（那时新 worker 是等着接用户请求的，深预热会让请求排队）。
     */
    if (depth === 'full') {
      compileFullReport('1990-05-12 08:30:00', 116.4, 39.9, { sourceEdition: 'XMSY_V1_GUJI' } as never, 'Asia/Shanghai', '男', '未婚');
    }
    parentPort?.postMessage({ type: 'warmed', ms: Date.now() - t0, depth });
  } catch (e) {
    parentPort?.postMessage({ type: 'warmed', ms: Date.now() - t0, error: e instanceof Error ? e.message : String(e) });
  }
}

/**
 * 单个 yin 任务（B4313 抽成函数，便于串行链调用）。
 *
 * 两条硬约束：
 *  ① **条文口径与主线程一致**：`[...内置全量, ...custom]`；
 *  ② 注入后**必须还原**（worker 会连续处理多个请求，不还原会把上一个用户的条文带给下一个）。
 */
async function handleYinJob(y: YinPayload): Promise<void> {
  const t0 = Date.now();
  try {
    // B4310：**动态 import 阴宅引擎**——它是很大一张模块图（含 OSM/DEM/条文），
    // 静态 import 会把整条链拉进 worker 的加载期（实测因此踩到 `web-worker` 在 worker 线程里崩）。
    const { analyzeYinHouse } = await import('../src/engine/fengshui/yin/index.ts');
    const custom = Array.isArray(y.customPassages) ? y.customPassages : [];
    /**
     * B4313 —— **必须与主线程同口径**：`[...内置全量, ...custom]`。
     *
     * 缺陷（B4310 引入）：原先只注入 `custom` ⇒ 只要请求带了自定义条文，
     * **内置 6,900+ 条全部丢失**。实测（2026-11-11，带 1 条 customPassages 的请求）
     * `passageEvidence` 从基线 **105 条掉到 0 条**，而报告照常 200 返回（静默变空最难发现）。
     */
    if (custom.length > 0) {
      const { allFengshuiPassages } = await import('../src/engine/fengshui/passages/index.ts');
      injectPassages([...allFengshuiPassages, ...(custom as never[])] as never);
    }
    try {
      const report = await analyzeYinHouse(y.input as never, y.dem as never, undefined, y.prefetched as never);
      /**
       * B4778 —— **卫星指数源健康必须由 worker 自报**（B4233 同族）。
       *
       * 现场：`/api/health.satelliteIndex` 恒 `{available:true, consecutiveFailures:0}`，
       * 而同一时段 `/api/dem/ndwi` 全是 502 —— 因为 `satellite_index` 的冷却计数活在**阴宅 worker 的模块实例**里，
       * 主线程那份永远是初始值（「字段存在且为 0」，读者会当成「源没问题」，B4228 同型）。
       */
      const { getSatelliteSourceHealth } = await import('../src/engine/fengshui/yin/satellite_index.ts');
      parentPort!.postMessage({
        id: y.id, ok: true, json: JSON.stringify(report), ms: Date.now() - t0,
        sat: getSatelliteSourceHealth(),
      });
    } finally {
      if (custom.length > 0) resetInjectedPassages();
    }
  } catch (e) {
    parentPort!.postMessage({
      id: y.id, ok: false, ms: Date.now() - t0,
      error: e instanceof Error ? e.message : String(e),
      stack: e instanceof Error ? (e.stack ?? '') : '',
    });
  }
}

type YinPayload = {
  id: number;
  type: 'yin';
  input: unknown;
  dem?: unknown;
  prefetched?: unknown;
  /** R5：自定义条文（worker 是独立模块图，主线程的 injectPassages 不可见） */
  customPassages?: unknown[];
};

/**
 * B4313 —— yin 任务的**串行链**。
 *
 * 这个 handler 是 `async`，而主线程可以连续 postMessage 两个任务 ⇒ 两个 `analyzeYinHouse` 会**并发交错**；
 * 更糟的是条文注入是**模块级全局状态**：A 分析到一半时 B 注入自己的条文、B 结束时 `resetInjectedPassages()`
 * ⇒ **A 后半段用的是错条文**（且 A 结束时会再把 B 的注入清掉）。用一条 promise 链把它变成"一个接一个"。
 */
let yinChain: Promise<void> = Promise.resolve();

parentPort?.on('message', async (msg: Payload & { type?: string }) => {
  if (msg?.type === 'warm') { runWarmup((msg as { depth?: 'bazi' | 'full' }).depth === 'full' ? 'full' : 'bazi'); return; }
  if (msg?.type === 'yin') {
    const y = msg as unknown as YinPayload;
    // 串行：排队执行，永不并发（失败不影响后续任务）
    yinChain = yinChain.then(() => handleYinJob(y)).catch(() => undefined);
    return;
  }
  try {
    const report = compileFullReport(
      msg.birthDateTime, msg.lng, msg.lat, msg.config,
      msg.tz, msg.gender, msg.mStatus, msg.reality, msg.knownEvents, msg.extraBirthData,
    );
    // B3483：报告内含函数（部分规则 condition 闭包），structured clone 会抛 DataCloneError
    // → 用 JSON 字符串回传（与 res.json 输出语义一致），主线程 parse 后使用。
    // B3592：**分段计时必须在 worker 内取走**——`takePerfSegments()` 读的是本线程的模块级累加器，
    // 主线程调用它永远是空对象（这也是 `calc_perf.jsonl` 里 `segments: {}` 的真正原因）。
    const segments = takePerfSegments();
    // B3726：**worker 自己的内存也要能被看见**。主线程的 `/api/health.memory` 只统计主线程；
    // 实测整进程 RSS 1.6–1.9GB 里有一部分在 worker 堆上，而 worker 是长驻线程，累积了也无从观测。
    // 回传一行 rss/heapUsed 成本可忽略（每条消息一次）。
    const mem = process.memoryUsage();
    /**
     * B4233 — **星历缓存统计必须由 worker 自报**。
     * 引擎跑在 worker 线程（独立模块实例），主线程那份永远是 `size 0 / hits 0` ——
     * 直接暴露主线程的数会得到"恒 0"（B4228 同型：字段存在且为 0，读者会当成"没命中"）。
     */
    const eph = ephemerisCacheStats();
    parentPort!.postMessage({
      id: msg.id, ok: true, json: JSON.stringify(report), segments, eph,
      mem: { rssMb: Math.round(mem.rss / 1048576), heapUsedMb: Math.round(mem.heapUsed / 1048576) },
    });
  } catch (e) {
    // B3500：把 worker 内的**栈**一起回传——否则主线程只知道一句话，server_errors 里无从定位
    parentPort!.postMessage({
      id: msg.id,
      ok: false,
      error: e instanceof Error ? e.message : String(e),
      stack: e instanceof Error ? (e.stack ?? '') : '',
    });
  }
});
