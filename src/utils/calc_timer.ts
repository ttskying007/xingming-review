/**
 * B4228 — **前端计算耗时打点不能"恒 0"**
 *
 * ## 现场（2026-11-10，全量 `user_activity-*.jsonl` 的 `type='calc'`，1,681 条）
 * | engine | n | ms |
 * |---|---|---|
 * | `fengshui-yin` | 1,029 | p50 4,637 / p90 22,833 / max 67,118 |
 * | `xingpan` | 90 | p50 5,717 / p90 12,624 |
 * | `fengshui-yang` | 13 | p50 255 |
 * | **`yin`** | **494** | **全是 0** |
 * | **`store-layout`** | **37** | **全是 0** |
 * | **`yang`** | **18** | **全是 0** |
 *
 * 三个面板的 `reportActivity('calc', …)` **根本没传 `ms`**（`FengshuiYinPanel` / `FengshuiYangPanel` /
 * `FengshuiStoreLayoutPanel`）⇒ 下游读到的"前端计算耗时"是 0，
 * 任何据此得出的"这几个面板瞬间出结果"都是**读数假象**（与 B3754「osmTimings 恒 0」同族）。
 *
 * ## 设计
 * - `markCalcStart(engine)`：在**发起计算处**打点（面板/ hook 都行）；
 * - `takeCalcMs(engine)`：在**结果回调处**取用时（取完即清，避免下一次误用旧的起点）；
 * - 取不到（页面刷新后结果来自缓存/骨架）⇒ 返回 `undefined`，调用方**省略 `ms` 字段**。
 *
 * **口径：缺 `ms` = "没测到"，不是"0 毫秒"。** 0 只应出现在真的很快（<1ms）的同步计算里。
 */

const starts = new Map<string, number>();

/** 记下某个引擎"这次计算"的起始时刻（同引擎重复调用以最后一次为准） */
export function markCalcStart(engine: string, now: number = Date.now()): void {
  starts.set(engine, now);
}

/** 取用时毫秒数并清除起点；没有起点 ⇒ `undefined`（调用方应省略字段，而不是写 0） */
export function takeCalcMs(engine: string, now: number = Date.now()): number | undefined {
  const t0 = starts.get(engine);
  if (t0 === undefined) return undefined;
  starts.delete(engine);
  const ms = now - t0;
  // 时钟回拨/异常 ⇒ 宁可当作没测到，也不上报负数
  return Number.isFinite(ms) && ms >= 0 ? Math.round(ms) : undefined;
}

/** 仅测试用：清空所有起点 */
export function resetCalcTimerForTest(): void {
  starts.clear();
}
