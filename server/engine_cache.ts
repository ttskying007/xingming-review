/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3.1：通用内存 TTL 缓存（服务端单实例假设下的进程级缓存）。
 * 用途：引擎计算去重——同一生辰的七政基础盘在 5 个单引擎 API 间共享，
 *       完整报告在同一生辰重复分析时直接命中，避免重复排盘。
 * 约束：maxEntries 超限淘汰最旧条目；TTL 过期条目视为未命中。
 */

interface CacheEntry<T> {
  data: T;
  ts: number;
  /** 该条目约占多少字节（估算；用于按内存上限淘汰，而不是只按条数） */
  bytes: number;
}

export interface TtlCache<T> {
  get(key: string): T | null;
  /** B3828：`bytes` 可由调用方提供（已知序列化长度时，省掉一次 `JSON.stringify` 估算） */
  set(key: string, data: T, explicitBytes?: number): void;
  clear(): void;
  /** 当前条目数（测试/观测用） */
  size(): number;
  /** 全部 key 快照（缓存管理面板枚举用） */
  keys(): string[];
  /** 删除指定 key；返回是否命中 */
  delete(key: string): boolean;
  /** C1 命中率统计 + B3826 字节占用/淘汰次数（"缓存吃了多少内存"必须可读） */
  /**
   * B4314：新增 `size` —— 命中率 0% 时必须能区分"没有重复请求"与"键不稳定"
   * （判据：`size === requests - hits` 且 `evicted === 0` ⇒ 每个 miss 都是新键 ⇒ 无重复请求）。
   */
  stats(): { hits: number; requests: number; bytes: number; evicted: number; maxBytes: number; size: number };
}

/**
 * 创建进程级 TTL 缓存（默认 50 条 / 10 分钟）。
 *
 * B3826：**同时按条数与字节上限淘汰**。实测 3 次完整分析让 RSS 从 350MB 涨到 1,031MB
 * （≈ +200MB/次），而当时只有"条数上限"——一条报告多大、总共吃了多少内存，**没有任何数**
 * 能回答。现在每次 `set` 记录估算字节，超过 `maxBytes` 就从最旧开始淘汰，
 * 并把 `bytes / evicted / maxBytes` 暴露到 `stats()`。
 *
 * 估算口径（`estimateBytes` 可覆盖）：
 *  - 字符串 → `length × 2`（UTF-16）；
 *  - TypedArray / ArrayBuffer → `byteLength`；
 *  - 其它对象 → `JSON.stringify(v).length × 2`（失败则按 0 计，不影响功能）。
 */
export function estimateEntryBytes(v: unknown): number {
  try {
    if (typeof v === 'string') return v.length * 2;
    if (v instanceof ArrayBuffer) return v.byteLength;
    if (ArrayBuffer.isView(v)) return (v as ArrayBufferView).byteLength;
    if (v && typeof v === 'object') {
      const json = JSON.stringify(v);
      return typeof json === 'string' ? json.length * 2 : 0;
    }
    return 0;
  } catch {
    return 0;
  }
}

export function createTtlCache<T>(
  maxEntries = 50,
  ttlMs = 10 * 60 * 1000,
  opts: { maxBytes?: number; estimateBytes?: (v: T) => number } = {},
): TtlCache<T> {
  const map = new Map<string, CacheEntry<T>>();
  const estimate = opts.estimateBytes ?? ((v: T) => estimateEntryBytes(v));
  const maxBytes = typeof opts.maxBytes === 'number' && opts.maxBytes > 0 ? opts.maxBytes : 0;
  let hits = 0, requests = 0, bytes = 0, evicted = 0;
  /**
   * B4414 —— **`overwrites` 是"同一个 key 又被 set 了一次"的次数**。
   *
   * 用途：巡检要回答"缓存 0 命中，是**没有重复请求**还是**键不稳定/存不住**"。
   * 旧判据用 `size < misses` 猜"有过重复请求" —— 但**字节上限淘汰、跳过写入**同样会让 `size < misses`
   * （实测 `hits 0 / requests 22 / size 15 / evicted 0` 被判成"键不稳定"，而同一 body 连发两次其实 **13725ms→368ms 命中**）。
   * 现在的直接测量：
   *   · `sets` 记 set 调用次数，`overwrites` 记"set 时 key 已存在"的次数；
   *   · `overwrites > 0 && hits === 0` ⇒ **确实有同键重复，但一次没命中** ⇒ 真问题；
   *   · `overwrites === 0` ⇒ 输入本来就各不相同 ⇒ 样本不足，不下结论。
   */
  let sets = 0, overwrites = 0;

  const evictOldest = (): boolean => {
    const oldest = map.keys().next().value;
    if (oldest === undefined) return false;
    const e = map.get(oldest);
    if (e) bytes -= e.bytes;
    map.delete(oldest);
    evicted += 1;
    return true;
  };

  return {
    get(key: string): T | null {
      requests++;
      const entry = map.get(key);
      if (entry && Date.now() - entry.ts < ttlMs) {
        hits++;
        return entry.data;
      }
      return null;
    },
    set(key: string, data: T, explicitBytes?: number): void {
      // 注意：**不能**把参数叫 `bytes`——会遮蔽外层的字节累加器（第一版就是这么踩的，tsc 直接报 3 处）
      const size = typeof explicitBytes === 'number' && explicitBytes > 0 ? Math.round(explicitBytes) : Math.max(0, Math.round(estimate(data)));
      sets += 1;
      const prev = map.get(key);
      if (prev) { bytes -= prev.bytes; overwrites += 1; }
      map.delete(key); // 重新插入到队尾（LRU 语义：Map 保序）
      if (map.size >= maxEntries) evictOldest();
      // B3826：字节上限（这里"超了就继续淘汰"，直到装得下或只剩这一条）
      if (maxBytes > 0) {
        while (bytes + size > maxBytes && map.size > 0) {
          if (!evictOldest()) break;
        }
      }
      map.set(key, { data, ts: Date.now(), bytes: size });
      bytes += size;
    },
    clear(): void {
      map.clear();
      bytes = 0;
    },
    size(): number {
      return map.size;
    },
    keys(): string[] {
      return [...map.keys()];
    },
    delete(key: string): boolean {
      const prev = map.get(key);
      if (!prev) return false;
      bytes -= prev.bytes;
      return map.delete(key);
    },
    stats(): { hits: number; requests: number; bytes: number; evicted: number; maxBytes: number; size: number; sets: number; overwrites: number } {
      return { hits, requests, bytes, evicted, maxBytes, size: map.size, sets, overwrites };
    },
  };
}
