import { Worker } from 'node:worker_threads';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { compileFullReport } from '../src/engine/processor.ts';
import { takePerfSegments } from '../src/engine/utils/perf_logger.ts';
import { appendServerError } from './error_log.ts';
import { IS_BUNDLED, THIS_DIR } from './esm_paths.ts';   // B5642

/**
 * B3483 — 整盘计算 worker 池（主线程不被 20s+ 同步 CPU 阻塞）。
 *
 * 实测缺陷（修复前，dist 生产产物）：
 *   - 分析进行中 `GET /api/health` **25,840ms 无响应**（CPU 占满事件循环）；
 *   - 冷分析 23.4s / warm 3.1s，期间首页静态资源同样排队；
 *   - 多用户并发时排队线性叠加 → 反向代理 100s 超时（Cloudflare **524**，用户实测）。
 *
 * 方案：把 compileFullReport 放到 worker_threads 跑，主线程只做 I/O。
 * 池大小 `ENGINE_WORKERS`（默认 1；0 = 关闭并退回主线程）。单任务超时 `ENGINE_WORKER_TIMEOUT_MS`（默认 180s）。
 * 兜底：worker 文件不存在（dev/tsx）、spawn 失败、执行抛错、超时 → 一律**退回主线程**同步计算，
 * 保证功能永远可用（只是失去非阻塞收益），绝不因 worker 问题让分析失败。
 */

type ReportArgs = [
  birthDateTime: string,
  lng: number,
  lat: number,
  config: Parameters<typeof compileFullReport>[3],
  tz: string,
  gender: string,
  mStatus: string,
  reality?: Parameters<typeof compileFullReport>[7],
  knownEvents?: Parameters<typeof compileFullReport>[8],
  extraBirthData?: Parameters<typeof compileFullReport>[9],
];

type Job = {
  resolve: (v: unknown) => void;
  reject: (e: unknown) => void;
  args: ReportArgs;
  timer: ReturnType<typeof setTimeout> | null;
};

/**
 * 仅当**本文件已被 esbuild 打包**（.cjs）时才允许用 worker：
 * dev（tsx 直跑 .ts 源码）必须留在主线程，否则会拿 dist/engine_worker.cjs 里的**旧引擎产物**
 * 计算——dev 改了 src 却算出旧结果，比慢更糟。dev 下主线程同步跑（单用户可接受）。
 */

/** dist/engine_worker.cjs 与打包后的 server.cjs 同目录；dev/未打包 → 走主线程 */
function workerFile(): string | null {
  if (!IS_BUNDLED) return null;
  const candidates = [
    path.resolve(THIS_DIR, 'engine_worker.cjs'),
    path.resolve(process.cwd(), 'dist', 'engine_worker.cjs'),
  ];
  for (const c of candidates) if (existsSync(c)) return c;
  return null;
}

const MAX_WORKERS = (() => {
  const raw = process.env.ENGINE_WORKERS;
  if (raw === undefined) return 1;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 1;
})();

const JOB_TIMEOUT_MS = (() => {
  const n = Number(process.env.ENGINE_WORKER_TIMEOUT_MS || 180000);
  return Number.isFinite(n) && n > 5000 ? n : 180000;
})();

const idle: Worker[] = [];
const queue: Job[] = [];
const pending = new Map<number, { job: Job; worker: Worker }>();
let seq = 0;
let fallbackLogged = false;
let disabled = false;

const syncRun = (args: ReportArgs) => attachSegments(compileFullReport(...(args as unknown as ReportArgs)), takePerfSegments());

/**
 * B3592：把 worker 里的分段计时**挂在报告对象上**（不可枚举 → `JSON.stringify(report)` 不会把它发出去）。
 * 用属性而不是"池里存最后一份"：`ENGINE_WORKERS>1` 时并发请求会互相覆盖。
 */
const SEGMENTS_KEY = '__perfSegments';
function attachSegments<T>(report: T, segments: Record<string, number> | undefined): T {
  if (report && typeof report === 'object') {
    try { Object.defineProperty(report, SEGMENTS_KEY, { value: segments ?? {}, enumerable: false, configurable: true }); } catch { /* 冻结对象忽略 */ }
  }
  return report;
}

/** 取出某次计算的阶段耗时（主线程侧读，供 `_perf.segments` 与慢推算日志使用） */
export function takeWorkerSegments(report: unknown): Record<string, number> {
  const v = (report as Record<string, unknown> | null)?.[SEGMENTS_KEY];
  return v && typeof v === 'object' ? v as Record<string, number> : {};
}

function logFallback(reason: string) {
  if (fallbackLogged) return;
  fallbackLogged = true;
  console.log(`[engine_pool] 退回主线程同步计算（${reason}）——功能不受影响，仅失去非阻塞收益`);
}

function flushToMainThread() {
  while (queue.length > 0) {
    const job = queue.shift()!;
    if (job.timer) clearTimeout(job.timer);
    try { job.resolve(syncRun(job.args)); } catch (e) { job.reject(e); }
  }
}

function totalWorkers() { return idle.length + pending.size; }

/**
 * B3612：**故意杀掉**的 worker 不许记成异常。
 *
 * 由来（2026-10-24 server_errors 实录）：每次 `stop:prod` / `restart:prod` 都会多出
 * 一条 `[engine_pool] worker 异常，任务已退回主线程：Error: worker exit 1` ——
 * 那是 `shutdownEnginePool()` 里 `w.terminate()` 的正常结果（terminate 的退出码就是 1），
 * 以及任务超时后主动 terminate。它们既不是崩溃，也**不该**在停机过程中再跑一遍
 * `syncRun`（整盘计算）去拖慢退出。
 */
const intentionallyKilled = new WeakSet<Worker>();
let shuttingDown = false;

/**
 * B3691 — worker **崩溃**要留下可诊断的痕迹（不只一句 `worker exit 1`）。
 *
 * 由来（2026-10-24 真实日志，B3688 改口径后可见）：
 *   `[engine_pool] worker 异常，任务已退回主线程：Error: worker exit 1` —— **一天 9 条**，
 *   而日志里**没有任何原因**：worker 的 stderr 从来没被读取，退出码 1 可能是 OOM、
 *   原生模块崩溃、也可能是模块加载期 throw。功能没坏（退回主线程仍算得出），
 *   但"为什么崩"完全不可查，池也因此反复在"有 worker / 没 worker"之间摆动。
 *
 * 处置：①接住 `worker.stderr`（保留尾部 4KB）②退出时把原因+stderr 尾部一起落盘
 * ③计数（crashes/fallbacks/lastReason）并暴露到 `/api/health.enginePool` —— 让它在生产可观测。
 */
export interface EnginePoolStats {
  /** 当前池内 worker 数（idle + 在飞） */
  workers: number;
  /** 空闲 worker 数 */
  idle: number;
  /** 在飞任务数 */
  inflight: number;
  /** 崩溃次数（**不含**主动 terminate / 停机） */
  crashes: number;
  /** 退回主线程的累计次数（崩溃 / 超时 / spawn 失败都算） */
  fallbacks: number;
  /** 池是否被禁用（spawn 失败后置 true） */
  disabled: boolean;
  /**
   * B3726：**worker 自己的内存**（最近一次回传）。
   * 主线程 `/api/health.memory` 看不到 worker 堆；实测整进程 RSS 1.6–1.9GB 里有一部分在 worker 上，
   * 而 worker 是长驻线程——没有这个数字就只能靠整体 RSS 猜。
   */
  workerMemMb: { rssMb: number; heapUsedMb: number } | null;
  /** B4232：后台 JIT 预热的完成次数（每次 spawn 一次）——"这个 worker 到底预热没有"的可读面 */
  warmed?: number;
  /** B4232：最近一次预热耗时（worker 自报；失败时为 null） */
  lastWarmMs?: number | null;
  /** B4232：最近一次预热失败原因（正常应为 undefined） */
  lastWarmError?: string;
  /**
   * B4233：**worker 自报的星历缓存统计**（主线程那份永远是 0，见 `engine_worker.ts` 注释）。
   * `calculateMonthlyTriggers` 每张盘算 972 个 JD：冷 2.6s / 暖 ~10ms ⇒ 这两个数字决定 `/api/calculate` 的量级。
   */
  workerEphemeris?: { orbital: Record<string, number>; analytical: Record<string, number> } | null;
  /**
   * B3727：**按任务数回收 worker 的次数**。
   * 实测（B3726 之后）：worker RSS 随任务数单调爬升 900MB → 1,634MB（12 个任务），
   * 而 heapUsed 在 306–661MB 之间振荡 —— 说明**不是 JS 泄漏，是 V8 不把已释放页还给系统**。
   * 长驻进程的常规做法：跑到一定任务数就换一个新 worker（进程内 RSS 因此有界）。
   */
  recycled: number;
  /** 最近一次崩溃原因（含 stderr 尾部；无崩溃为 null） */
  lastCrashReason: string | null;
  /** 最近一次崩溃时间（ms；无崩溃为 null） */
  lastCrashAt: number | null;
}

const stats: Omit<EnginePoolStats, 'workers' | 'idle' | 'inflight'> = {
  crashes: 0,
  fallbacks: 0,
  disabled: false,
  lastCrashReason: null,
  lastCrashAt: null,
  workerMemMb: null,
  recycled: 0,
};

/** 只读统计（供 `/api/health.enginePool`；不联网、不含凭据） */
export function enginePoolStats(): EnginePoolStats {
  return { ...stats, workers: totalWorkers(), idle: idle.length, inflight: pending.size };
}

/** 测试用：清零计数（不动池本身） */
export function resetEnginePoolStatsForTest(): void {
  stats.crashes = 0;
  stats.fallbacks = 0;
  stats.lastCrashReason = null;
  stats.lastCrashAt = null;
  stats.workerMemMb = null;
  stats.recycled = 0;
}

const WORKER_STDERR_TAIL = 4_096;

/**
 * 接住 worker 的 stderr 与退出原因（导出以便单测用真 Worker 验证）。
 * `sink(reason)` 在**非零退出**时调用一次；`stderrTail()` 返回已捕获的尾部文本。
 */
export function attachWorkerDiagnostics(
  w: Worker,
  sink: (reason: string) => void,
  maxBytes = WORKER_STDERR_TAIL,
): { stderrTail: () => string } {
  let tail = '';
  try {
    const err = (w as unknown as { stderr?: NodeJS.ReadableStream | null }).stderr;
    if (err && typeof (err as NodeJS.ReadableStream).on === 'function') {
      (err as NodeJS.ReadableStream).on('data', (chunk: Buffer | string) => {
        tail += String(chunk);
        if (tail.length > maxBytes) tail = tail.slice(-maxBytes);
      });
    }
  } catch { /* 没有 stderr 通道也不影响主流程 */ }
  w.once('exit', (code: number | null, signal: string | null) => {
    if (code === 0 && !signal) return;
    sink(describeWorkerExit(code, signal, tail));
  });
  return { stderrTail: () => tail };
}

/** 把"退出码 + 信号 + stderr 尾部"拼成一句可搜索的原因（纯函数，便于单测） */
export function describeWorkerExit(code: number | null, signal: string | null, stderrTail: string): string {
  const head = signal ? `worker 被信号 ${signal} 终止` : `worker exit ${code ?? 'unknown'}`;
  const cleaned = String(stderrTail ?? '')
    .split(String.fromCharCode(10)).map((l) => l.trim()).filter(Boolean).slice(-6).join(' | ').slice(0, 600);
  return cleaned ? `${head}：${cleaned}` : `${head}（无 stderr 输出）`;
}

/** 故意终止：先记账再 terminate（顺序不能反，exit 事件是异步的但可能非常快） */
async function terminateIntentionally(w: Worker): Promise<void> {
  intentionallyKilled.add(w);
  try { await w.terminate(); } catch { /* 已退出 */ }
}

function onWorkerDead(w: Worker, err?: Error) {
  const intentional = intentionallyKilled.has(w) || shuttingDown;
  if (intentional) {
    // 停机/超时主动终止：清掉状态即可——不写错误日志、不在退出路径上再算一遍
    for (const [id, ent] of [...pending.entries()]) {
      if (ent.worker !== w) continue;
      pending.delete(id);
      if (ent.job.timer) clearTimeout(ent.job.timer);
      if (!shuttingDown) {
        // 超时兜底：任务仍要有人答（此时主线程没在退出）
        stats.fallbacks += 1;
        try { ent.job.resolve(syncRun(ent.job.args)); } catch (e) { ent.job.reject(e); }
      } else {
        try { ent.job.reject(new Error('服务正在停机，请稍后重试')); } catch { /* 调用方已放弃 */ }
      }
    }
    const idx = idle.indexOf(w);
    if (idx >= 0) idle.splice(idx, 1);
    return;
  }
  for (const [id, ent] of [...pending.entries()]) {
    if (ent.worker !== w) continue;
    pending.delete(id);
    if (ent.job.timer) clearTimeout(ent.job.timer);
    // 在飞任务退回主线程（保证可用）
    try { ent.job.resolve(syncRun(ent.job.args)); } catch (e) { ent.job.reject(e); }
  }
  const i = idle.indexOf(w);
  if (i >= 0) idle.splice(i, 1);
  if (err) {
    stats.fallbacks += 1;
    // B3500：用 console.error（会被 error_log 捕获落盘），并显式带上栈
    // B3691：附带最近一次崩溃原因（含 worker stderr 尾部）—— 否则日志里只有一句 "worker exit 1"
    const hint = stats.lastCrashReason ? ` [原因：${stats.lastCrashReason}]` : '';
    console.error(`[engine_pool] worker 异常，任务已退回主线程${hint}：`, err);
  }
  drain();
}

/**
 * B3727：每个 worker 处理多少个任务后回收（默认 20，可用 `ENGINE_WORKER_MAX_JOBS` 调）。
 * 依据：B3726 实测 worker RSS 12 个任务涨到 1,634MB 且**不回落**（heapUsed 却在振荡）。
 * 回收后由 `drain()` 按需重新 spawn，用户无感（新 worker 首次调用多付一次冷启动）。
 */
const MAX_JOBS_PER_WORKER = Math.max(1, Number(process.env.ENGINE_WORKER_MAX_JOBS || 20));
const jobsPerWorker = new WeakMap<Worker, number>();

/** 任务完成后：达到上限就主动回收（标记为"故意终止"，不计崩溃） */
function maybeRecycle(w: Worker): void {
  const done = (jobsPerWorker.get(w) ?? 0) + 1;
  jobsPerWorker.set(w, done);
  if (done < MAX_JOBS_PER_WORKER) return;
  jobsPerWorker.delete(w);
  const idx = idle.indexOf(w);
  if (idx >= 0) idle.splice(idx, 1);
  stats.recycled += 1;
  // terminateIntentionally 会先记账，exit 事件里就不会算成崩溃（B3612 同款）
  void terminateIntentionally(w);
}

/**
 * B4232 — **spawn 后立刻让 worker 跑一次最小计算链**（后台 JIT 预热）。
 *
 * 现场：`generateComprehensiveReport` **冷 1,061ms / 暖 174ms**，而 `warmEnginePool()` 只加载模块；
 * `ENGINE_WORKER_MAX_JOBS=20` 回收后新 worker 是冷的 ⇒ 每 20 个任务就有**一个用户请求**替我们付这 1 秒。
 * 这里在 spawn 后立刻发 `{type:'warm'}`：不占队列、不算任务数（jobsPerWorker 不动）、失败只留痕。
 */
function requestWarm(w: Worker, depth: 'bazi' | 'full' = 'bazi'): void {
  try {
    w.postMessage({ type: 'warm', depth });
  } catch { /* 预热失败不影响服务 */ }
}

function spawnWorker(file: string, warmDepth: 'bazi' | 'full' = 'bazi'): Worker | null {
  try {
    const w = new Worker(file);
    w.on('message', (msg: { type?: string; id?: number; ok?: boolean; json?: string; error?: string; stack?: string; segments?: Record<string, number>; mem?: { rssMb?: number; heapUsedMb?: number }; eph?: { orbital: Record<string, number>; analytical: Record<string, number> } }) => {
      if (msg?.eph && typeof msg.eph === 'object') {
        // B4233：worker 自报星历缓存（每任务一次，成本可忽略）
        stats.workerEphemeris = msg.eph as { orbital: Record<string, number>; analytical: Record<string, number> };
      }
      if (msg?.type === 'warmed') {
        // B4232：预热完成（成功/失败都留痕在 stats，便于 /api/health 判断"这个 worker 是否真的预热过"）
        stats.warmed = (stats.warmed ?? 0) + 1;
        if (msg.error) stats.lastWarmError = String(msg.error).slice(0, 200);
        else stats.lastWarmMs = typeof (msg as { ms?: number }).ms === 'number' ? (msg as { ms: number }).ms : null;
        return;
      }
      if (typeof msg?.id !== 'number') return;
      // B3726：记录 worker 自报内存（每条任务一次，开销可忽略）
      if (msg.mem && typeof msg.mem.rssMb === 'number') {
        stats.workerMemMb = {
          rssMb: Math.round(msg.mem.rssMb),
          heapUsedMb: Math.round(msg.mem.heapUsedMb ?? 0),
        };
      }
      const ent = pending.get(msg.id);
      if (!ent) return;
      pending.delete(msg.id);
      if (ent.job.timer) clearTimeout(ent.job.timer);
      idle.push(w);
      // B3483：worker 侧 JSON.stringify（报告含函数，无法 structured clone）
      if (msg.ok) {
        try { ent.job.resolve(attachSegments(msg.json ? JSON.parse(msg.json) : null, msg.segments)); }
        catch (e) { ent.job.reject(e); }
        maybeRecycle(w);   // B3727：跑够任务数就换 worker（RSS 有界）
      } else {
        // B3500：worker 内异常——把栈落进 server_errors（原来只有一句 message，且只到 console）
        const err = new Error(msg.error || 'engine_worker failed');
        if (msg.stack) err.stack = msg.stack;
        appendServerError('[engine_worker] 计算失败', err);
        ent.job.reject(err);
      }
      drain();
    });
    requestWarm(w, warmDepth);   // B4232/B4234：后台预热（JIT），不占队列；开机 full / 回收 bazi
    // B3691：先接住 stderr（崩溃原因），再接 exit —— 顺序反了就拿不到尾部输出
    attachWorkerDiagnostics(w, (reason) => {
      if (intentionallyKilled.has(w) || shuttingDown) return;   // 主动终止不算崩溃
      stats.crashes += 1;
      stats.lastCrashReason = reason;
      stats.lastCrashAt = Date.now();
    });
    w.on('error', (e) => onWorkerDead(w, e));
    w.on('exit', (code) => { if (code !== 0) onWorkerDead(w, new Error(`worker exit ${code}`)); });
    return w;
  } catch (e) {
    logFallback(`spawn 失败：${e instanceof Error ? e.message : String(e)}`);
    disabled = true;
    return null;
  }
}

function runOn(w: Worker, job: Job) {
  const id = ++seq;
  pending.set(id, { job, worker: w });
  job.timer = setTimeout(() => {
    if (!pending.has(id)) return;
    pending.delete(id);
    void terminateIntentionally(w);   // 超时的 worker 直接杀，避免脏状态（B3612：记成故意终止，不写异常日志）
    try { job.resolve(syncRun(job.args)); } catch (e) { job.reject(e); }
    drain();
  }, JOB_TIMEOUT_MS);
  w.postMessage({
    id,
    birthDateTime: job.args[0], lng: job.args[1], lat: job.args[2], config: job.args[3],
    tz: job.args[4], gender: job.args[5], mStatus: job.args[6],
    reality: job.args[7], knownEvents: job.args[8], extraBirthData: job.args[9],
  });
}

function drain() {
  if (queue.length === 0) return;
  const file = MAX_WORKERS > 0 ? workerFile() : null;
  if (!file || disabled) {
    if (MAX_WORKERS > 0 && !disabled) logFallback('dist/engine_worker.cjs 不存在（dev 模式）');
    flushToMainThread();
    return;
  }
  // ① 空闲 worker 直接接单
  while (queue.length > 0 && idle.length > 0) runOn(idle.pop()!, queue.shift()!);
  // ② 未达上限则扩容
  while (queue.length > 0 && totalWorkers() < MAX_WORKERS) {
    const w = spawnWorker(file);
    if (!w) { flushToMainThread(); return; }
    runOn(w, queue.shift()!);
  }
  // ③ 仍排队 = 所有 worker 忙 → 正常等待（不占主线程）
}

/**
 * 整盘计算入口：生产走 worker（主线程不被阻塞），dev / worker 不可用走主线程。
 * 参数与 compileFullReport 一一对应。
 */
export function runFullReport(...args: ReportArgs): Promise<ReturnType<typeof compileFullReport>> {
  return new Promise((resolve, reject) => {
    queue.push({ resolve: resolve as (v: unknown) => void, reject, args, timer: null });
    drain();
  });
}

/**
 * 预热 1 个空闲 worker（只加载模块，不做计算）——把 worker 冷启动成本移出首个用户请求。
 * 在主线程调用是**非阻塞**的（模块图在 worker 线程加载）。返回是否可用。
 */
export function warmEnginePool(): boolean {
  const file = MAX_WORKERS > 0 ? workerFile() : null;
  if (!file || disabled) return false;
  // B3493：按配置预热**全部** worker（原实现只预热 1 个）——否则并发第二个请求要现付
  // ~3–5s 的模块加载成本（实测 ENGINE_WORKERS=2 时第二个请求被拖到 21s）。
  /**
   * B4234b — **深度可配**（`ENGINE_WARM_DEPTH`，默认 `bazi`）。
   *
   * 实测（本机生产实例）：
   * - `bazi`：开机预热 1,286ms；但首个请求仍要付星历冷启动 ⇒ `compile 8,098ms`
   * - `full`：开机预热 **8,938ms**（worker 内首张盘全冷）；**预热完成后**首个请求 `compile 4,787ms`
   *
   * 取舍：`full` 会把首个请求从 8.1s 降到 4.8s，**但预热期间到达的请求要排队**（最多 ~9s）。
   * 所以默认仍是 `bazi`（安全），**计划性重启（低峰）时才设 `ENGINE_WARM_DEPTH=full`**。
   * 这属于"用运维手段换首请求延迟"，不该由代码替用户决定。
   */
  const bootDepth: 'bazi' | 'full' = process.env.ENGINE_WARM_DEPTH === 'full' ? 'full' : 'bazi';
  while (totalWorkers() < MAX_WORKERS) {
    const w = spawnWorker(file, bootDepth);
    if (!w) break;
    idle.push(w);
  }
  drain();
  return idle.length > 0 || pending.size > 0;
}

/** 供测试/诊断：worker 池状态 */
export const __enginePoolStats = () => ({
  enabled: MAX_WORKERS > 0 && !disabled && workerFile() !== null,
  max: MAX_WORKERS,
  idle: idle.length,
  queued: queue.length,
  inflight: pending.size,
  workerFile: workerFile(),
});

/**
 * B3599：优雅停机时**终止 worker 池**。
 *
 * 不终止的后果：主线程 `server.close()` 之后 worker 线程仍然活着 → 进程退不掉，
 * `stop:prod` 只能等 15s 再 SIGKILL（等于又变成硬杀）。这里显式 terminate 并清空队列状态。
 */
export async function shutdownEnginePool(): Promise<void> {
  disabled = true;
  shuttingDown = true;                       // B3612：此后 worker 退出不再算异常
  const all = new Set<Worker>(idle);
  for (const { worker } of pending.values()) all.add(worker);
  const inflight = [...pending.values()];
  idle.length = 0;
  pending.clear();
  queue.length = 0;
  // 在飞任务：停机窗口内不该再被"退回主线程"重算（会拖慢退出、且结果也没人要了）
  for (const ent of inflight) {
    if (ent.job.timer) clearTimeout(ent.job.timer);
    try { ent.job.reject(new Error('服务正在停机，请稍后重试')); } catch { /* 已放弃 */ }
  }
  await Promise.all([...all].map((w) => terminateIntentionally(w)));
}

/** 测试用：只读停机标记（防止未来有人把 shuttingDown 改成永远不会 true） */
export function enginePoolStateForTest(): { disabled: boolean; shuttingDown: boolean } {
  return { disabled, shuttingDown };
}
