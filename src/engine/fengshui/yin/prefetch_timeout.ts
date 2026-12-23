/**
 * B5035 —— **有界预取**的纯决策（默认关闭，只提供"可调用的机制"）
 *
 * ## 为什么只做机制、不改默认
 * 决策页 ⑥ 的选项 B（"到 N 秒带已到手的部分提交"）此前写着"需要改 `useYinAnalysis` 的预取等待"，
 * 读起来像要改数据流。实际上**诚实化机制早就存在**：
 *   - `useYinAnalysis` 把超时项留成 `null`；
 *   - `buildYinPrefetchSnapshot()` 会把 `null` 转成 `osmFetchFailed` + `osmFailDetail`（B3767/B4214）；
 *   - 引擎的复用分支**接受空数组 + 降级标记，且不再自己重取**（`index.ts` 的 `prefetched` 分支）。
 * ⇒ 所以"有界预取"= **给三次取数各自套一个上限**，其余照旧。
 *
 * ## 默认值
 * `VITE_YIN_PREFETCH_TIMEOUT_MS = 0` ⇒ **不限制**，行为与引入本模块前**逐字一致**。
 * 产品要选 B 时，只需设一个数（例如 6000），不需要再改代码。
 */

/** 读配置（HTTP 层返回 0 = 不限制） */
export function resolvePrefetchTimeoutMs(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  // 夹取：<500ms 无意义（几乎必然全丢）；>120s 等于不限制
  return Math.max(500, Math.min(120_000, Math.round(n)));
}

/**
 * 给一个取数 Promise 套上限。
 *
 * 超时 ⇒ **返回 null**（不是空数组！）—— 空数组在引擎里表示"这里确实没有"，
 * 而 null 表示"我们没拿到"，会被 `buildYinPrefetchSnapshot()` 记成 `osmFetchDetail`（B3767）。
 * `ms <= 0` ⇒ 原样返回（零开销、零行为变化）。
 */
export function capByTimeout<T>(p: Promise<T | null>, ms: number): Promise<T | null> {
  if (!(ms > 0)) return p;
  return new Promise<T | null>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(null);      // 超时 ⇒ "没拿到"，不是"没有"
    }, ms);
    p.then(
      (v) => { if (!settled) { settled = true; clearTimeout(timer); resolve(v); } },
      () => { if (!settled) { settled = true; clearTimeout(timer); resolve(null); } },
    );
  });
}
