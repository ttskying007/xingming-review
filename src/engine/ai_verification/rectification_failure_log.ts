/**
 * B5106 —— 定盘（时辰反推）里的引擎失败告警：**12 时辰 × 6 个引擎 = 最多 72 条 console.warn**
 *
 * 现场（`time_rectification.ts` 的 6 处 `catch`）：
 * ```ts
 * } catch (err) { console.warn(`时辰反推[${HOUR_NAMES[shichen]}时] 八字排盘失败：`, err); }
 * ```
 * 逐个时辰打一条。用户体验上：
 * - 控制台一次定盘刷 **最多 72 条**（且每条都带整段 `err` 堆栈）；
 * - 真正的信息（"只有紫微在 8/12 个时辰失败"）被稀释成 8 条重复文本；
 * - 服务端跑时这些行还进 `prod.log`（B5063 的 `[perf]` 同类问题）。
 *
 * 本模块把它压成**一条汇总**：计数 + 去重后的第一处错误摘要。
 * 判据抽成纯函数（`formatRectificationFailures`）以便单测，不依赖 console。
 */

/** 失败计数（阶段名 → 次数）；同一进程内由调用方在每次反推开始时清空 */
const failures = new Map<string, { count: number; firstMessage: string }>();

/** 单条错误 → 一行可读摘要（DOM/循环引用不参与：这里只取 message/name） */
export function briefError(err: unknown): string {
  if (err && typeof err === 'object') {
    const e = err as { message?: unknown; name?: unknown };
    const msg = typeof e.message === 'string' ? e.message : '';
    if (msg) return msg.length > 120 ? `${msg.slice(0, 117)}…` : msg;
    const name = typeof e.name === 'string' ? e.name : '';
    if (name) return name;
  }
  const s = String(err ?? '');
  return s.length > 120 ? `${s.slice(0, 117)}…` : s;
}

/** 记一次失败（同一阶段只保留第一处的摘要） */
export function noteRectificationFailure(stage: string, err: unknown): void {
  const hit = failures.get(stage);
  if (hit) {
    hit.count += 1;
    return;
  }
  failures.set(stage, { count: 1, firstMessage: briefError(err) });
}

/** 每次反推开始时清空（避免上一轮/上一个用户的结果串到本轮） */
export function clearRectificationFailures(): void {
  failures.clear();
}

/** 当前已记的失败（测试/调用方自证用，返回副本） */
export function snapshotRectificationFailures(): Record<string, { count: number; firstMessage: string }> {
  return Object.fromEntries([...failures.entries()].map(([k, v]) => [k, { ...v }]));
}

/**
 * 汇总文案：`时辰反推：3 类引擎失败（八字排盘×2 ｜ 紫微排盘×8 ｜ 铁板排盘×12）—— 首例：…`
 * 空表 ⇒ `''`（调用方据此决定**不打印**）。
 */
export function formatRectificationFailures(
  snap: Record<string, { count: number; firstMessage: string }>,
): string {
  const entries = Object.entries(snap ?? {});
  if (entries.length === 0) return '';
  const parts = entries
    .sort((a, b) => b[1].count - a[1].count)
    .map(([stage, v]) => `${stage}×${v.count}`);
  const first = entries.find(([, v]) => v.firstMessage)?.[1].firstMessage ?? '';
  return `时辰反推：${entries.length} 类引擎失败（${parts.join(' ｜ ')}）${first ? `—— 首例：${first}` : ''}`;
}
