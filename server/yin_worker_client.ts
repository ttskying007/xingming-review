/**
 * B4310 —— 阴宅分析的 **Node worker_threads 客户端**（主线程不再被 48s 的逐点评分冻结）。
 *
 * 背景
 * ----
 * 阴宅分析是同步 CPU（`analysisMs` 实测可达 **48,776ms**），一直跑在主线程 ⇒ 期间
 * `/api/health`、首页静态资源、其他用户请求全部排队（B3483 的 `/api/analyze` 早就搬进 worker，阴宅漏了）。
 * 浏览器侧 `yin_analysis_client.ts` 用的是 **Web Worker**，在 Node 里构造必然失败 ⇒ 一直走串行回退。
 *
 * 设计
 * ----
 * - 复用**已有的** `dist/engine_worker.cjs`（`type:'yin'` 分支），不新增构建入口；
 * - 单例 worker：串行处理（阴宅一次就是一笔大任务，队列只会把内存放大）；
 * - **超时 / 崩溃 / 不可用 / dev 模式** 一律返回 `null` ⇒ 调用方回退主线程同步计算（功能永不丢）；
 * - 回退必须有痕迹（`[yin_worker]` 日志 + `stats()` 计数），否则"worker 悄悄没生效"无从发现。
 */

import { Worker } from 'node:worker_threads';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { IS_BUNDLED, THIS_DIR } from './esm_paths.ts';   // B5642

const JOB_TIMEOUT_MS = Number(process.env.YIN_WORKER_TIMEOUT_MS ?? 180_000);

type Pending = { resolve: (v: string | null) => void; timer: NodeJS.Timeout };

const stats = {
  enabled: false,
  jobs: 0,
  ok: 0,
  failed: 0,
  timeouts: 0,
  crashes: 0,
  lastError: null as string | null,
  lastMs: null as number | null,
  /**
   * B4778 —— worker 自报的**卫星指数源健康**（B4233 同族：引擎在 worker 里，主线程那份恒初始值）。
   * `null` = 本进程还没跑过阴宅任务（此时 health 退回主线程读数并如实标「未自报」）。
   */
  lastSat: null as null | {
    available: boolean; cooldownUntil: number; resumeInSec: number; consecutiveFailures: number;
    threshold: number; skipped: number; lastReason: string; cooldownMs: number; downSinceMs: number;
  },
};

let worker: Worker | null = null;
let seq = 0;
let disabled = false;
const pending = new Map<number, Pending>();
/** B4313：客户端串行队列（一次只让一笔阴宅进 worker） */
let queue: Promise<unknown> = Promise.resolve();

function workerFile(): string | null {
  if (!IS_BUNDLED) return null;   // dev（tsx 直跑 .ts）没有 dist 产物 ⇒ 直接回退主线程
  const candidates = [
    path.resolve(THIS_DIR, 'engine_worker.cjs'),
    path.resolve(process.cwd(), 'dist', 'engine_worker.cjs'),
  ];
  for (const c of candidates) if (existsSync(c)) return c;
  return null;
}

function noteError(msg: string): void {
  stats.lastError = msg.slice(0, 300);
  console.warn(`[yin_worker] ${msg}`);
}

function killWorker(reason: string): void {
  if (!worker) return;
  const w = worker;
  worker = null;
  try { void w.terminate(); } catch { /* ignore */ }
  for (const [id, p] of pending) {
    clearTimeout(p.timer);
    pending.delete(id);
    p.resolve(null);           // 让调用方回退主线程
  }
  noteError(`worker 终止：${reason}`);
}

function spawn(): Worker | null {
  const file = workerFile();
  if (!file) {
    if (!disabled) noteError('dist/engine_worker.cjs 不存在（dev 模式）⇒ 阴宅回退主线程');
    return null;
  }
  try {
    const w = new Worker(file, { env: process.env });
    w.on('message', (m: { type?: string; id?: number; ok?: boolean; json?: string; ms?: number; error?: string; sat?: typeof stats.lastSat }) => {
      const id = Number(m?.id);
      const p = pending.get(id);
      if (!p) return;
      pending.delete(id);
      clearTimeout(p.timer);
      if (m?.ok === true && typeof m.json === 'string') {
        stats.ok += 1;
        stats.lastMs = Number(m.ms ?? 0) || null;
        // B4778：只接受形状完整的快照（脏消息不覆盖上一份，避免「偶尔读成 null」）
        if (m.sat && typeof m.sat === 'object' && typeof m.sat.available === 'boolean') stats.lastSat = m.sat;
        p.resolve(m.json);
      } else {
        stats.failed += 1;
        noteError(`任务失败：${m?.error ?? 'unknown'}`);
        p.resolve(null);
      }
    });
    w.on('error', (e) => { stats.crashes += 1; killWorker(`error: ${e.message}`); });
    w.on('exit', (code) => {
      if (code !== 0) { stats.crashes += 1; killWorker(`exit ${code}`); }
      else if (worker === w) worker = null;
    });
    return w;
  } catch (e) {
    disabled = true;
    noteError(`spawn 失败：${e instanceof Error ? e.message : String(e)}`);
    return null;
  }
}

/**
 * 在 worker 里跑一次阴宅分析。
 * @returns 报告 JSON 字符串；`null` ⇒ 调用方**必须**回退主线程同步计算。
 */
export function runYinAnalysisInWorker(payload: {
  input: unknown; dem?: unknown; prefetched?: unknown; customPassages?: unknown[];
}): Promise<string | null> {
  if (disabled || JOB_TIMEOUT_MS <= 0) return Promise.resolve(null);
  if (!worker) worker = spawn();
  if (!worker) return Promise.resolve(null);
  stats.enabled = true;
  stats.jobs += 1;
  const id = ++seq;
  /**
   * B4313 —— **客户端也串行**（与 worker 内的 `yinChain` 双保险）。
   *
   * 原因：worker 里条文注入是模块级全局状态，两个任务并发会让 A 的后半段用上 B 的条文
   * （worker 侧已串行化，但客户端排队还能顺带把"一次只跑一笔阴宅"的内存峰值压住）。
   */
  const run = () => new Promise<string | null>((resolve) => {
    const timer = setTimeout(() => {
      if (!pending.has(id)) return;
      pending.delete(id);
      stats.timeouts += 1;
      killWorker(`超时 ${JOB_TIMEOUT_MS}ms`);
      resolve(null);
    }, JOB_TIMEOUT_MS);
    timer.unref?.();
    pending.set(id, { resolve, timer });
    try {
      worker!.postMessage({ type: 'yin', id, ...payload });
    } catch (e) {
      pending.delete(id);
      clearTimeout(timer);
      noteError(`postMessage 失败：${e instanceof Error ? e.message : String(e)}`);
      resolve(null);
    }
  });
  const task = queue.then(run, run);
  queue = task.then(() => undefined, () => undefined);
  return task;
}

/**
 * B4778 —— 阴宅 worker 自报的卫星指数源健康（`/api/health.satelliteIndex` 优先用它）。
 * 返回 `null` 表示「本进程还没跑过阴宅任务」（**不是**「源正常」）。
 */
export function yinWorkerSatelliteHealth(): typeof stats.lastSat {
  return stats.lastSat;
}

export function yinWorkerStats() {
  /**
   * B4843 —— **`enabled` 这个名字在说谎**：它只在「首次成功 spawn」后变 true，
   * 而 `enabled:false` 会被读成「worker 被禁用」（实测 B4825 日志窗：`jobs 0 / enabled false`）。
   *
   * 三态（语义明确）：
   * - `disabled` —— spawn 失败，或 `YIN_WORKER_TIMEOUT_MS<=0`（**真的不用 worker**）
   * - `idle`     —— 未禁用但本进程还没跑过阴宅（**惰性初始化**，不是故障）
   * - `active`   —— 本进程已处理过请求
   *
   * `enabled` 保留（向后兼容），但读者应以 `state` 为准。
   */
  const state: 'disabled' | 'idle' | 'active' =
    disabled || JOB_TIMEOUT_MS <= 0 ? 'disabled' : (stats.jobs > 0 ? 'active' : 'idle');
  /**
   * B5051 —— **让 `enabled` 这个词对上它的含义**（B4843 只加了 `state`，字段本身还在说谎）。
   *
   * 现场（本批自查）：我读到 `/api/health.yinWorker = {enabled:false, state:'idle'}` 时，
   * 第一反应仍是"worker 被关了" —— 而 `enabled` 原本只在「首次成功 spawn」后置 true。
   * ⇒ 现在 `enabled = state !== 'disabled'`（"**允许用 worker**"），
   *    `state === 'idle'` 才表示"本进程还没跑过"（惰性初始化）。
   * 兼容性：健康契约里 `enabled` 仍在（smoke 契约不变），但语义改为"是否允许"；
   * 任何想判断"是否已经跑过"的读者应读 `state` 或 `jobs`。
   */
  const enabled = state !== 'disabled';
  return { ...stats, enabled, state, pending: pending.size, alive: worker !== null };
}

/** 供测试/诊断 */
export function __resetYinWorkerForTest(): void {
  killWorker('resetForTest');
  stats.enabled = false; stats.jobs = 0; stats.ok = 0; stats.failed = 0;
  stats.timeouts = 0; stats.crashes = 0; stats.lastError = null; stats.lastMs = null; stats.lastSat = null;
  disabled = false;
}
