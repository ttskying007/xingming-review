/**
 * 事件循环延迟采样（B4293）
 *
 * 背景：`/api/fengshui/yin` 是**进程内**同步执行（不像 `/api/analyze` 走 engine worker）。
 * 实测（`docs/evidence/_tmp_b4293_yin_event_loop.json`）：5×5km 合成地形下 `analysisMs=463ms`
 * 会造成**单次 516ms** 的事件循环停顿；而阴宅慢请求台账里 `analysisMs` **max 40,444ms** ——
 * 这种地块一旦出现，等于整个 Node 进程冻结几十秒：`/api/health`、静态资源、其他用户请求全部排队。
 *
 * 本模块只做**观测**（不改执行模型）：每 `sampleMs` 打一次 tick，漂移即"本进程被阻塞了多久"，
 * 用滑动窗口统计 p50/p95/max，经 `/api/health.eventLoop` 暴露，供巡检设阈值。
 *
 * 诚实边界：这是"事后可见"，不是"不会阻塞"——真正的收口是搬到 worker（已登记为后续批次）。
 */

export interface EventLoopLagSnapshot {
  sampleMs: number;
  samples: number;
  lagP50Ms: number;
  lagP95Ms: number;
  lagMaxMs: number;
  /** 超过阈值的采样次数（阈值默认 200ms） */
  overThreshold: number;
  thresholdMs: number;
}

const MAX_SAMPLES = 240; // 50ms × 240 ≈ 12s 窗口

const lags: number[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let lastTick = 0;
let thresholdMs = 200;
let sampleMs = 50;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
}

/** 纯函数：从延迟样本计算快照（便于单测） */
export function summarizeLag(samples: number[], opts: { thresholdMs?: number; sampleMs?: number } = {}): EventLoopLagSnapshot {
  const th = opts.thresholdMs ?? 200;
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    sampleMs: opts.sampleMs ?? 50,
    samples: samples.length,
    lagP50Ms: percentile(sorted, 0.5),
    lagP95Ms: percentile(sorted, 0.95),
    lagMaxMs: sorted.length ? sorted[sorted.length - 1] : 0,
    overThreshold: samples.filter((v) => v >= th).length,
    thresholdMs: th,
  };
}

/** 启动采样（幂等；测试里可 stop/start） */
export function startEventLoopMonitor(opts: { sampleMs?: number; thresholdMs?: number } = {}): void {
  if (timer) return;
  sampleMs = opts.sampleMs ?? Number(process.env.EVENT_LOOP_SAMPLE_MS ?? 50);
  thresholdMs = opts.thresholdMs ?? Number(process.env.EVENT_LOOP_LAG_WARN_MS ?? 200);
  lastTick = Date.now();
  timer = setInterval(() => {
    const now = Date.now();
    const lag = Math.max(0, now - lastTick - sampleMs);
    lastTick = now;
    lags.push(lag);
    if (lags.length > MAX_SAMPLES) lags.shift();
  }, sampleMs);
  timer.unref?.();
}

export function stopEventLoopMonitor(): void {
  if (timer) clearInterval(timer);
  timer = null;
  lags.length = 0;
}

/** 当前快照（health 用） */
export function eventLoopLagSnapshot(): EventLoopLagSnapshot {
  return summarizeLag(lags, { thresholdMs, sampleMs });
}

/** 测试用：重置 */
export function resetEventLoopMonitorForTest(): void {
  stopEventLoopMonitor();
  thresholdMs = 200;
  sampleMs = 50;
}
