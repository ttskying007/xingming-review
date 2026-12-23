/**
 * 分段计时（B4305）
 *
 * 背景：阴宅预取 `prefetchMs` 在同一地块波动 **6.3s → 28.5s**（DEM 只 300–1200ms），
 * 说明慢在 **OSM 三件套**（水体/道路/桥塔），但旧计时只有"整体墙钟"，看不出是哪一件、
 * 也看不出是"并行但都慢"还是"被串行拖住"。
 *
 * 这里只做一个纯函数：把若干 promise 并行跑，并**各自**记录耗时与成功/失败。
 * 不改变任何业务语义（失败仍按调用方 `.catch()` 处理），只是把数字留下来。
 */

export interface TimedResult<T> {
  value: T;
  ms: number;
  ok: boolean;
}

/** 并行跑并各自计时（**永不抛**：失败项 ok=false 且 value 为 fallback） */
export async function timedAll<T extends Record<string, Promise<unknown>>>(
  tasks: T,
  fallback: (key: keyof T) => unknown = () => null,
): Promise<{ results: Record<keyof T, TimedResult<unknown>>; totalMs: number; slowest: keyof T | null }> {
  const t0 = Date.now();
  const keys = Object.keys(tasks) as Array<keyof T>;
  const results = {} as Record<keyof T, TimedResult<unknown>>;
  await Promise.all(
    keys.map(async (k) => {
      const s = Date.now();
      try {
        const value = await (tasks[k] as Promise<unknown>);
        results[k] = { value, ms: Date.now() - s, ok: true };
      } catch {
        results[k] = { value: fallback(k), ms: Date.now() - s, ok: false };
      }
    }),
  );
  const totalMs = Date.now() - t0;
  let slowest: keyof T | null = null;
  let max = -1;
  for (const k of keys) {
    const ms = results[k]?.ms ?? 0;
    if (ms > max) { max = ms; slowest = k; }
  }
  return { results, totalMs, slowest };
}
