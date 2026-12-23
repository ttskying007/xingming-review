/**
 * B3642 锁：卫星瓦片 **IndexedDB 跨实例缓存**真的生效（用户反馈「缓存效果差」的正面回答）
 *
 * 实机证据（`scripts/probe_b3642_satellite_idb_cache.mjs`，秦始皇陵，同一会话内切 2D→3D 重建引擎）：
 *   · 首次挂载：36 块，**network 36 / idb 0**，1,907ms
 *   · 重建引擎（内存缓存随实例销毁、IDB 保留）：36 块，**network 0 / idb 36**，1,603ms
 *   → 首次之后**零网络请求**，这就是 B3630/B3631 之后"缓存"的真实状态。
 *
 * 诚实边界（同批实测）：**跨浏览器会话**只有在 bbox/zoom 完全相同时才命中；
 * 第二轮会话分析缓存命中后 bbox 变小 → 直接跳到 z15（瓦片集完全不同），命中 0 是**合法**的，
 * 不能据此判定缓存坏。所以本锁锁"读路径可用 + 过期会清 + 无 IDB 会降级"，不锁"跨会话必然命中"。
 *
 * 测试手段：给 `SatelliteTileCache` 注入假 IDB 工厂（node 无 indexedDB），做**行为级**验证。
 */
import { describe, it, expect } from 'vitest';
import { SatelliteTileCache } from '../../src/engine/fengshui/yin/satellite_tiles.ts';

/** 极简假 IDB（够 open/transaction/objectStore/get/put/delete 的语义） */
const makeFakeIdb = () => {
  const stores = new Map<string, Map<string, unknown>>();
  const db = {
    objectStoreNames: { contains: (n: string) => stores.has(n) },
    createObjectStore: (n: string) => { stores.set(n, new Map()); },
    transaction: (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const data = stores.get(name)!;
      const tx: Record<string, unknown> = {};
      tx.objectStore = () => ({
        getAllKeys: () => {
          const req: Record<string, unknown> = {};
          queueMicrotask(() => { req.result = [...data.keys()]; (req.onsuccess as undefined | (() => void))?.(); });
          return req;
        },
        getAll: () => {
          const req: Record<string, unknown> = {};
          queueMicrotask(() => { req.result = [...data.values()]; (req.onsuccess as undefined | (() => void))?.(); });
          return req;
        },
        get: (key: string) => {
          const req: Record<string, unknown> = {};
          queueMicrotask(() => { req.result = data.get(key); (req.onsuccess as undefined | (() => void))?.(); });
          return req;
        },
        put: (val: unknown, key: string) => {
          data.set(key, val);
          queueMicrotask(() => { (tx.oncomplete as undefined | (() => void))?.(); });
          return {};
        },
        delete: (key: string) => {
          data.delete(key);
          queueMicrotask(() => { (tx.oncomplete as undefined | (() => void))?.(); });
          return {};
        },
      });
      return tx;
    },
  } as unknown as IDBDatabase;

  const factory = {
    open: () => {
      const req: Record<string, unknown> = { result: db };
      queueMicrotask(() => {
        (req.onupgradeneeded as undefined | (() => void))?.();
        (req.onsuccess as undefined | (() => void))?.();
      });
      return req;
    },
  } as unknown as IDBFactory;

  return { factory, stores };
};

const blobOf = (text: string) => new Blob([text], { type: 'image/png' });

describe('B3642 卫星瓦片 IDB 缓存读路径', () => {
  it('锁1：写入后能读回（新实例也算命中）——跨实例复用**不是**靠内存', async () => {
    const { factory, stores } = makeFakeIdb();
    const a = new SatelliteTileCache({ idbFactory: factory, dbName: 'probe' });
    await a.putIdb('/api/tiles/satellite/12/1/2.png', blobOf('png-a'));
    expect(stores.get('tiles')?.size).toBe(1);

    // 新实例（等价于引擎重建：内存 LRU 是空的）
    const b = new SatelliteTileCache({ idbFactory: factory, dbName: 'probe' });
    expect(b.stats().memory).toBe(0);
    const got = await b.getFromIdb('/api/tiles/satellite/12/1/2.png');
    expect(got).not.toBeNull();
    expect(await got!.text()).toBe('png-a');
    expect(b.stats().idb).toBe(1);
  });

  it('锁2：过期记录读不到，并且会被顺手删掉（14 天不是永久）', async () => {
    const { factory, stores } = makeFakeIdb();
    const c = new SatelliteTileCache({ idbFactory: factory, dbName: 'probe', ttlMs: 1000 });
    await c.putIdb('/old.png', blobOf('old'));           // 先正常写入（顺带建好 store）
    const data = stores.get('tiles')!;
    data.set('/old.png', { blob: blobOf('old'), at: Date.now() - 5000 }); // 改成"很久以前"

    const got = await c.getFromIdb('/old.png');
    expect(got).toBeNull();
    await new Promise((r) => setTimeout(r, 20));
    expect(data.has('/old.png')).toBe(false);            // 过期即删
    expect(c.stats().idb).toBe(0);                        // 过期不算命中
  });

  it('锁3：没有 IDB 时静默降级（返回 null，不抛）', async () => {
    const c = new SatelliteTileCache({ idbFactory: null });
    await expect(c.getFromIdb('/x.png')).resolves.toBeNull();
    await expect(c.putIdb('/x.png', blobOf('x'))).resolves.toBeUndefined();
  });

  it('锁5（B3643）：IDB 总量超上限时按"最久未写入"淘汰，只留 maxIdbEntries 条', async () => {
    const { factory, stores } = makeFakeIdb();
    const c = new SatelliteTileCache({ idbFactory: factory, dbName: 'probe', maxIdbEntries: 3 });
    // 直接铺 5 条（at 递增）
    for (let i = 0; i < 5; i += 1) {
      await c.putIdb(`/t${i}.png`, blobOf(`p${i}`));
    }
    const data = stores.get('tiles')!;
    // 改写 at：越早写的越旧
    let t = Date.now() - 5000;
    for (const k of [...data.keys()]) { data.set(k, { blob: blobOf('x'), at: t }); t += 1000; }
    expect(data.size).toBe(5);
    const removed = await c.pruneIdb();
    expect(removed).toBe(2);                 // 5 - 3
    expect(data.size).toBe(3);
    // 留下的是 at 最大的三条（最久未写入的被删）
    const left = [...data.values()].map((v) => (v as { at: number }).at).sort((a, b) => a - b);
    expect(left.length).toBe(3);
    expect(left[0]).toBeGreaterThan(Date.now() - 5000 + 1500);
  });

  it('锁4：内存 LRU 也有上限（超出 maxMem 必须淘汰）', () => {
    const { factory } = makeFakeIdb();
    const c = new SatelliteTileCache({ idbFactory: factory, maxMem: 2 });
    const fakeImg = () => ({ width: 1, height: 1 }) as unknown as ImageBitmap;
    c.putMemory('a', fakeImg());
    c.putMemory('b', fakeImg());
    c.putMemory('c', fakeImg());
    expect(c.stats().memSize).toBe(2);
    expect(c.getFromMemory('a')).toBeUndefined(); // 最旧被淘汰
    expect(c.getFromMemory('c')).toBeDefined();
  });
});
