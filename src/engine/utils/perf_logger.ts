/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 性能日志统一封装 — 分段累计 + **只打慢段**
 *
 * B5063（日志驱动）：2026-11-24 的 `server/data/prod.log` 实测 **181,510 行 / 13.4MB 一天**，
 * 其中 `[perf]` 占 **42.9%（77,679 行）**，而其中 ≥200ms 的只有 **5,905 行（7.6%）**：
 * 逐段计时在"慢"的时候才有诊断价值，快的那 92% 只是刷屏（把真正要看的 warn/error 淹掉）。
 *
 * 口径（三层，与 B4317「慢的必记、快的才丢」同一条）：
 *   ① 分段累计**始终**记录（`takePerfSegments()` → 慢推算 >10s 时落 `calc_perf.jsonl`，B1138）——
 *      归因不依赖 stdout；
 *   ② stdout **只打 ≥ `PERF_LOG_MIN_MS`（默认 200ms）的段**，格式与 `console.timeEnd` 一致
 *      （`label: 12.345ms`），既有 grep 习惯不变；
 *   ③ `PERF_LOG_CONSOLE=1` 或 `PERF_LOG=true` 时全打（排查专用）。
 *
 * 注意：不能用 `console.time` + `console.timeEnd` 实现"只在结束时按耗时决定"——
 * `console.time` 必须与 `timeEnd` 成对，否则 Node 会打 `No such label`。所以自己记时间、自己打印。
 */

/** `PERF_LOG=true`：记录并打印**全部**标签（历史上只看 `[perf]` 前缀） */
function enabledAll(): boolean {
  return typeof process !== 'undefined' && process.env?.PERF_LOG === 'true';
}

/** 关键引擎阶段：即使不开 PERF_LOG 也参与计时（`[perf]` 前缀） */
const CRITICAL_PREFIXES = ['[perf]'];

function isCritical(label: string): boolean {
  return CRITICAL_PREFIXES.some(p => label.startsWith(p));
}

/**
 * B5063：打印阈值（毫秒）。**函数内现读**，模块级常量会让"改 env 测不到"（B4174 的坑）。
 * `PERF_LOG_CONSOLE=1` 显式要求全打时返回 0。
 */
function consoleMinMs(): number {
  if (typeof process === 'undefined') return 0; // 浏览器：保持原样全打（前端 perfTrace 另有开关）
  if (process.env?.PERF_LOG_CONSOLE === '1') return 0;
  const raw = process.env?.PERF_LOG_MIN_MS;
  if (raw !== undefined && raw !== '') {
    const v = Number(raw);
    if (Number.isFinite(v) && v >= 0) return v;
  }
  return 200;
}

const lastStarts = new Map<string, number>();
const lastSegments = new Map<string, number>();

export function perfStart(label: string): void {
  if (enabledAll() || isCritical(label)) {
    lastStarts.set(label, Date.now());
  }
}

export function perfEnd(label: string): void {
  if (!(enabledAll() || isCritical(label))) return;
  const t0 = lastStarts.get(label);
  if (t0 === undefined) return;
  lastStarts.delete(label);
  // B1138：分段累计（同步 CPU 段无并发交错；供慢推算落盘归因）—— 口径与实现均未变
  lastSegments.set(label, (lastSegments.get(label) ?? 0) + (Date.now() - t0));
  // B5063：只打"慢段"（格式与 console.timeEnd 等价：`label: 12.345ms`）
  const ms = Date.now() - t0;
  if (enabledAll() || ms >= consoleMinMs()) {
    const shown = Math.round(ms * 1000) / 1000;
    console.log(`${label}: ${shown}ms`);
  }
}

/** B1138：取出本轮分段计时并清零（服务端慢推算 >10s 时落盘归因用） */
export function takePerfSegments(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of lastSegments) out[k] = v;
  lastSegments.clear();
  return out;
}
