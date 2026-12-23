/**
 * B3630 — 卫星瓦片加载：**有界并发 + 中心优先 + 跨会话缓存**（用户反馈"3D 卫星视图十分缓慢、缓存效果差"）
 *
 * 修复前（`YinTerrain3DEngine.buildSatelliteTexture`）：`Promise.all` 一次性打出全部瓦片（最多 64+），
 * 浏览器每域名并发只有 6 → 其余排队；每块瓦片 200ms–1s，慢的那块拖住整张纹理；
 * 且**只依赖 HTTP 缓存**，3D 面板一关一开就要重新取一遍（服务端有磁盘缓存，但网络往返与解码仍在）。
 *
 * 本模块提供：
 *   1. `loadTilesBounded()`：并发上限（默认 6）、**中心优先**（先给画面中间那块，用户先看到东西）、
 *      单块超时（默认 12s）不拖死整张图，返回成功/失败计数便于诚实提示；
 *   2. `SatelliteTileCache`：内存 LRU（默认 400 块）+ **IndexedDB 持久层**（默认 14 天，跨会话），
 *      任何一步失败都静默降级（无 IDB 的浏览器照常工作）。
 *
 * 纯逻辑与浏览器 API 分离：并发调度是纯函数，可在 node 下测试（注入 loader）。
 */

export interface TileLoadResult {
  url: string;
  ok: boolean;
  /** 命中来源（便于诊断"缓存效果差"到底差在哪） */
  source?: 'memory' | 'idb' | 'network';
  error?: string;
}

export interface BoundedLoadOptions {
  concurrency?: number;
  timeoutMs?: number;
  /** 中心优先排序用的中心坐标（瓦片 tx/ty） */
  center?: { tx: number; ty: number } | null;
  signal?: AbortSignal;
}

/** 默认并发：与浏览器每域名连接数上限对齐（再多也只会排队） */
export const DEFAULT_TILE_CONCURRENCY = 6;
export const DEFAULT_TILE_TIMEOUT_MS = 12_000;

/**
 * 有界并发 + 中心优先调度（纯函数式：loader 由调用方注入）。
 * 返回结果顺序与输入一致，便于逐块回贴。
 */
export async function loadTilesBounded<T>(
  urls: string[],
  loader: (url: string) => Promise<T>,
  opts: BoundedLoadOptions = {},
): Promise<Array<{ url: string; value: T | null; error?: string }>> {
  const concurrency = Math.max(1, Math.min(16, opts.concurrency ?? DEFAULT_TILE_CONCURRENCY));
  const timeoutMs = Math.max(1000, opts.timeoutMs ?? DEFAULT_TILE_TIMEOUT_MS);
  const out: Array<{ url: string; value: T | null; error?: string }> = urls.map((url) => ({ url, value: null }));

  // 中心优先：按到中心的曼哈顿距离排序（其余保持原相对顺序）
  const order = urls.map((_, i) => i);
  if (opts.center) {
    const { tx: cx, ty: cy } = opts.center;
    const dist = (u: string) => {
      const m = /\/(\d+)\/(\d+)\/(\d+)\.png$/.exec(u);
      if (!m) return Number.MAX_SAFE_INTEGER;
      return Math.abs(Number(m[2]) - cx) + Math.abs(Number(m[3]) - cy);
    };
    const weights = new Map(urls.map((u, i) => [i, dist(u)]));
    order.sort((a, b) => (weights.get(a)! - weights.get(b)!) || (a - b));
  }

  const queue = order.slice();
  const workers: Promise<void>[] = [];
  const runOne = async (idx: number) => {
    const url = urls[idx];
    if (opts.signal?.aborted) { out[idx].error = 'aborted'; return; }
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const value = await Promise.race([
        loader(url),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`瓦片超时 ${timeoutMs}ms`)), timeoutMs);
        }),
      ]);
      out[idx].value = value as T;
    } catch (e) {
      out[idx].error = e instanceof Error ? e.message : String(e);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  for (let w = 0; w < concurrency; w += 1) {
    workers.push((async () => {
      for (;;) {
        const idx = queue.shift();
        if (idx === undefined) return;
        await runOne(idx);
      }
    })());
  }
  await Promise.all(workers);
  return out;
}

/**
 * 瓦片缓存：内存 LRU + IndexedDB 持久层。
 * 所有 IDB 操作失败都静默降级（隐私模式/无 IDB/配额满都能跑）。
 */
export class SatelliteTileCache {
  private mem = new Map<string, ImageBitmap | HTMLImageElement>();
  private readonly maxMem: number;
  private readonly ttlMs: number;
  private readonly dbName: string;
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private hits = { memory: 0, idb: 0, network: 0 };

  /** B3642：可注入 IDB 工厂（默认 `globalThis.indexedDB`）——node 下用假实现即可**行为级**验证读/写/过期 */
  private readonly idbFactory: IDBFactory | null;
  /** B3643：IDB 容量治理（只按 TTL 过期会无限累积：14 天内跑十几个地点就是几千块） */
  private readonly maxIdbEntries: number;
  private idbWrites = 0;

  constructor(opts: { maxMem?: number; ttlMs?: number; dbName?: string; idbFactory?: IDBFactory | null; maxIdbEntries?: number } = {}) {
    this.maxMem = opts.maxMem ?? 400;
    this.ttlMs = opts.ttlMs ?? 14 * 24 * 60 * 60 * 1000;
    this.dbName = opts.dbName ?? 'xmsy_sat_tiles';
    this.maxIdbEntries = Math.max(0, opts.maxIdbEntries ?? 3000);
    this.idbFactory = opts.idbFactory === undefined
      ? (typeof indexedDB !== 'undefined' ? indexedDB : null)
      : opts.idbFactory;
  }

  stats(): { memory: number; idb: number; network: number; memSize: number } {
    return { ...this.hits, memSize: this.mem.size };
  }

  /** 内存命中（同步；命中后提升为最近使用） */
  getFromMemory(url: string): ImageBitmap | HTMLImageElement | undefined {
    const v = this.mem.get(url);
    if (!v) return undefined;
    this.mem.delete(url);
    this.mem.set(url, v);
    this.hits.memory += 1;
    return v;
  }

  putMemory(url: string, img: ImageBitmap | HTMLImageElement): void {
    this.mem.delete(url);
    this.mem.set(url, img);
    while (this.mem.size > this.maxMem) {
      const oldest = this.mem.keys().next();
      if (oldest.done) break;
      const v = this.mem.get(oldest.value);
      this.mem.delete(oldest.value);
      if (v && 'close' in v && typeof (v as ImageBitmap).close === 'function') {
        try { (v as ImageBitmap).close(); } catch { /* 忽略 */ }
      }
    }
  }

  // ── IndexedDB 持久层（跨会话） ─────────────────────────
  private openDb(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve) => {
      try {
        const idb = this.idbFactory;
        if (!idb) return resolve(null);
        const req = idb.open(this.dbName, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('tiles')) db.createObjectStore('tiles');
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch { resolve(null); }
    });
    return this.dbPromise;
  }

  /** 从 IDB 取（返回 Blob 或 null；过期会顺手删除） */
  async getFromIdb(url: string): Promise<Blob | null> {
    const db = await this.openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('tiles', 'readonly');
        const req = tx.objectStore('tiles').get(url);
        req.onsuccess = () => {
          const rec = req.result as { blob: Blob; at: number } | undefined;
          if (!rec || Date.now() - rec.at > this.ttlMs) {
            if (rec) void this.removeFromIdb(url);
            return resolve(null);
          }
          this.hits.idb += 1;
          resolve(rec.blob);
        };
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
  }

  async putIdb(url: string, blob: Blob): Promise<void> {
    const db = await this.openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction('tiles', 'readwrite');
        tx.objectStore('tiles').put({ blob, at: Date.now() }, url);
        tx.oncomplete = () => {
          this.idbWrites += 1;
          // 每 200 次写检查一次总量（不引索引、不升版本：扫描一次键值按 at 排序即可）
          if (this.maxIdbEntries > 0 && this.idbWrites % 200 === 0) void this.pruneIdb();
          resolve();
        };
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch { resolve(); }
    });
  }

  async removeFromIdb(url: string): Promise<void> {
    const db = await this.openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction('tiles', 'readwrite');
        tx.objectStore('tiles').delete(url);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch { resolve(); }
    });
  }

  /**
   * B3643：把 IDB 里的条目裁到 `maxIdbEntries` 以内（**最久未写入**的先删）。
   * 语义与"过期即删"一致：只是把淘汰依据从"时间到"扩成"空间满"。
   * 任何异常都静默（缓存是加速手段，不许因为它抛错影响贴图）。
   */
  async pruneIdb(): Promise<number> {
    const db = await this.openDb();
    if (!db || this.maxIdbEntries <= 0) return 0;
    const all = await new Promise<Array<{ key: string; at: number }>>((resolve) => {
      try {
        const tx = db.transaction('tiles', 'readonly');
        const store = tx.objectStore('tiles');
        const keysReq = store.getAllKeys();
        const valsReq = store.getAll();
        const out: Array<{ key: string; at: number }> = [];
        let keys: IDBValidKey[] | null = null;
        let vals: Array<{ at?: number }> | null = null;
        const done = () => {
          if (!keys || !vals) return;
          for (let i = 0; i < keys.length; i += 1) {
            out.push({ key: String(keys[i]), at: Number(vals[i]?.at ?? 0) });
          }
          resolve(out);
        };
        keysReq.onsuccess = () => { keys = keysReq.result as IDBValidKey[]; done(); };
        valsReq.onsuccess = () => { vals = valsReq.result as Array<{ at?: number }>; done(); };
        keysReq.onerror = () => resolve([]);
        valsReq.onerror = () => resolve([]);
      } catch { resolve([]); }
    });
    const overflow = all.length - this.maxIdbEntries;
    if (overflow <= 0) return 0;
    all.sort((a, b) => a.at - b.at);
    const victims = all.slice(0, overflow).map((e) => e.key);
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction('tiles', 'readwrite');
        const store = tx.objectStore('tiles');
        for (const k of victims) store.delete(k);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch { resolve(); }
    });
    return victims.length;
  }

  /** 测试：当前 IDB 写入计数（用于验证"每 200 次触发一次治理"） */
  idbWriteCountForTest(): number { return this.idbWrites; }

  /** 网络取（计入 network 统计；成功后回填 IDB，由调用方决定是否 putMemory） */
  async fetchNetwork(url: string): Promise<Blob> {
    this.hits.network += 1;
    const r = await fetch(url, { credentials: 'same-origin' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.blob();
  }
}
