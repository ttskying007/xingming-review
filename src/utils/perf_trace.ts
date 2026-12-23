/**
 * B3639 — **选装**性能探针（默认完全静默）
 *
 * 起因：想量"阴宅分析/3D 首帧到底慢在哪"，但 `logger` 默认级别是 WARN，
 * `logger.info` 全被丢掉（探针里一条 Yin3D 日志都收不到，白忙一轮）。
 * 又不想为了测量在生产控制台刷屏，所以做成 **opt-in**：
 *
 *   浏览器控制台执行 `localStorage.setItem('xmsy_perf_log','1')` 后刷新 → 输出 `[XMSY][perf] …`
 *   探针用 `context.addInitScript` 预置同一键即可（见 scripts/probe_b3637_yin3d_phases.mjs）。
 *
 * 约束：①默认零开销（一次 localStorage 读取失败即静默）；②不许抛；③只在关键阶段打点，
 * 不做"每帧日志"。测完把键删掉即回到静默。
 */
const KEY = 'xmsy_perf_log';

let enabledCache: boolean | null = null;

export function perfTraceEnabled(): boolean {
  if (enabledCache !== null) return enabledCache;
  try {
    enabledCache = typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1';
  } catch {
    enabledCache = false;
  }
  return enabledCache;
}

/** 测试/探针可用：重置缓存（例如同页切换开关后立刻生效） */
export function resetPerfTraceCache(): void { enabledCache = null; }

export function perfTrace(scope: string, msg: string): void {
  if (!perfTraceEnabled()) return;
  try {
    console.info(`[XMSY][perf][${scope}]`, msg);
  } catch { /* 控制台不可用则静默 */ }
}

/** 计时工具：返回一个"打一次耗时"的函数 */
export function perfSpan(scope: string, label: string): (extra?: string) => number {
  if (!perfTraceEnabled()) return () => 0;
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return (extra?: string) => {
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const ms = Math.round(t1 - t0);
    perfTrace(scope, `${label} ${ms}ms${extra ? ` ${extra}` : ''}`);
    return ms;
  };
}
