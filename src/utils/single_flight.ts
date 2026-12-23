/**
 * B4225 — **同一件事在飞的时候不要再发一次**（通用单飞去重）
 *
 * ## 为什么抽成通用件
 * 本仓已经手写过两遍同样的东西：
 * - OSM 三件套（`dem_client.ts` 的 `OSM_INFLIGHT`，B3765）——同一个 `osmCacheKey` 只发一次；
 * - 卫星瓦片（本批发现**没有**）：两次并发的贴图合成会把同一批 URL 各取一遍。
 *   3D 探针实测：`12 块 → 网络 18 次`、`36 块 → 网络 40 次`（计数器是累计值，但确实多于去重后的块数）。
 *
 * 手写版的问题是**每处各写一遍清理逻辑**（成功/失败都要 `delete`，漏一处就永久卡住）。
 * 这里收成一个 `createSingleFlight()`：`run(key, fn)` 返回**同一个 promise**，
 * 并在 `finally` 里统一清理（**失败也要清** —— 否则一次网络错误会把该 URL 永久标记为"在飞"）。
 *
 * ## 判据（锁里逐条验证）
 * 1. 并发 N 次同 key ⇒ `fn` 只跑 1 次，N 个调用者拿到同一个结果，只有第 1 个 `reused=false`；
 * 2. 结算之后再调用 ⇒ **重新执行**（缓存不是本组件的职责，它只管"在飞"）；
 * 3. **失败也会清理** ⇒ 下一次调用能重试（不许一次失败永久卡死）；
 * 4. 不同 key 互不影响（避免"一个慢瓦片拖住所有瓦片"）。
 *
 * 边界（诚实）：只保证**同一实例内**去重；跨引擎实例/跨标签页不去重（那要靠 HTTP/IDB 缓存）。
 */

export interface SingleFlightRunner<K, V> {
  /** 执行（或复用）key 对应的在飞 promise；`reused=true` 表示复用了别人的 */
  run(key: K, fn: () => Promise<V>): { promise: Promise<V>; reused: boolean };
  /** 当前在飞数量（自证计数，便于断言"真的复用了"而不是"碰巧很快"） */
  size(): number;
}

export function createSingleFlight<K, V>(): SingleFlightRunner<K, V> {
  const inflight = new Map<K, Promise<V>>();
  return {
    run(key, fn) {
      const existing = inflight.get(key);
      if (existing) return { promise: existing, reused: true };
      let p: Promise<V>;
      try {
        p = fn();
      } catch (e) {
        // 同步抛出也要变成 rejected promise（调用方统一用 catch 处理）
        p = Promise.reject(e);
      }
      const tracked = p.finally(() => { inflight.delete(key); });
      inflight.set(key, tracked);
      return { promise: tracked, reused: false };
    },
    size() {
      return inflight.size;
    },
  };
}
