/**
 * B4773 —— **慢推算落盘必须带"机器当时在干什么"**（B4304 的 `calc_perf` 版）。
 *
 * 现场（2026-11-20 `user_activity`）：真实用户 `POST /api/calculate` **46,609ms**，
 * 而同一生辰在机器空闲时冷启动 **9.9s**、热命中 **0.65s**（4.4×）。
 * `calc_perf.jsonl` 里只写了 `compileMs / segments`，**看不出慢是因为代码还是因为机器**，
 * 于是只能事后再跑一次去"猜"（B4130 口径：重跑就绿要先说清为什么第一次红）。
 *
 * 处置：每条慢推算记录 `machine = { lagP95Ms, lagMaxMs, load1 }`。
 * 语义与 `yin_perf` 的 `machine`（B4304）保持一致，便于两本台账横向比较。
 *
 * **诚实边界**：Windows 的 `os.loadavg()` 恒为 `[0,0,0]` ⇒ `load1` 记 `null`，
 * 不写成 0（"平台不支持"与"机器空闲"是两件事，B4304 同款）。
 */

export interface MachineSnapshot {
  /** 事件循环延迟 p95（毫秒；来自 `event_loop_lag` 的 12s 滚动窗口） */
  lagP95Ms: number;
  /** 事件循环延迟最大值（毫秒） */
  lagMaxMs: number;
  /** 1 分钟平均负载；平台不支持时为 null */
  load1: number | null;
}

/**
 * 纯函数：把事件循环快照 + `os.loadavg()` 归一成落盘字段。
 * 非有限数一律回落 0（lag）/ null（load），**不产生 NaN**（JSON 里 NaN 会变 null，读者会误判）。
 */
export function buildMachineSnapshot(
  lag: { lagP95Ms?: number; lagMaxMs?: number } | null | undefined,
  loadavg: readonly number[] | null | undefined,
): MachineSnapshot {
  const p95 = lag?.lagP95Ms;
  const max = lag?.lagMaxMs;
  const l1 = Array.isArray(loadavg) ? loadavg[0] : undefined;
  return {
    lagP95Ms: typeof p95 === 'number' && Number.isFinite(p95) && p95 >= 0 ? Math.round(p95) : 0,
    lagMaxMs: typeof max === 'number' && Number.isFinite(max) && max >= 0 ? Math.round(max) : 0,
    load1: typeof l1 === 'number' && Number.isFinite(l1) && l1 > 0 ? Math.round(l1 * 100) / 100 : null,
  };
}
