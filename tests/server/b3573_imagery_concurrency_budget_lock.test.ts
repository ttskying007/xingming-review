import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fetchBounded } from '../../server/routes/dem_proxy';

/**
 * B3573 — 影像分析：瓦片**有界并发** + **请求级预算**（`fetchBounded` 单测）
 *
 * 日志证据：`/api/imagery/analyze` 正常 3–6s，但多次 **52–58s**
 * （10-21 16:22 真实用户 **58.1s**、10-22 15:26 真实用户 **54.6s**、10-22 02:54 探针 55.6s）。
 * 原实现 grid²（≤9）瓦片**串行** `await getTile` → 冷缓存 9×6s ≈ 54s，与实测吻合。
 *
 * 修正两条：①按 `IMAGERY_TILE_CONCURRENCY`（默认 3）**有界并发**（顺序不变）；
 * ②按 `IMAGERY_BUDGET_MS`（默认 20s）超时 → **504 + retryable + retryAfterMs**，不让用户干等一分钟。
 *
 * 为什么单独锁 `fetchBounded`：路由级测试会被「瓦片磁盘/内存缓存 + 天地图出站」污染（首版就踩了），
 * 而这个函数的语义（并发上限/顺序/预算/失败位置）完全可以脱离 IO 验证。
 */
const coords = (n: number): Array<[number, number]> => Array.from({ length: n }, (_, i) => [i, i]);

describe('B3573 有界并发 + 预算', () => {
  it('锁1：并发上限生效，且输出顺序与入参一致', async () => {
    let inflight = 0;
    let maxInflight = 0;
    const fetcher = async (x: number) => {
      inflight++;
      maxInflight = Math.max(maxInflight, inflight);
      await new Promise((r) => setTimeout(r, 30));
      inflight--;
      return x * 10;
    };
    const r = await fetchBounded(coords(9), { concurrency: 3, budgetMs: 30_000 }, fetcher);
    expect(r.budgetExceeded).toBe(false);
    expect(r.failedIndex).toBeNull();
    expect(maxInflight).toBe(3);                    // 恰好 3（不是 1 也不是 9）
    expect(r.items).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80]);   // 顺序不变

    maxInflight = 0;
    await fetchBounded(coords(9), { concurrency: 1, budgetMs: 30_000 }, fetcher);
    expect(maxInflight).toBe(1);                    // 等价"串行"（旧行为）
  }, 60_000);

  it('锁2：超预算 → budgetExceeded（调用方回 504），且不会继续发出后续批', async () => {
    let calls = 0;
    // 用假时钟：每批推进 400ms，预算 1000ms → 第 3 批前超时
    let t = 0;
    const now = () => t;
    const fetcher = async (x: number) => { calls++; t += 400; return x; };
    const r = await fetchBounded(coords(9), { concurrency: 1, budgetMs: 1000 }, fetcher, now);
    expect(r.budgetExceeded).toBe(true);
    expect(calls).toBeLessThan(9);                  // 没有跑完 9 个
    expect(r.items.length).toBeLessThan(9);
  }, 60_000);

  it('锁3：某一批返回 null → failedIndex 指向该坐标，items 保持已成功的部分', async () => {
    const fetcher = async (x: number) => (x === 4 ? null : x);
    const r = await fetchBounded(coords(9), { concurrency: 3, budgetMs: 30_000 }, fetcher);
    expect(r.budgetExceeded).toBe(false);
    expect(r.failedIndex).toBe(4);
    expect(r.items).toEqual([0, 1, 2, 3]);          // 第 2 批的第 1 个失败 → 前 4 个都在
  }, 60_000);

  it('锁4：源码口径 —— 默认并发 3 / 预算 20s，路由走 fetchBounded（不再逐瓦片串行 await）', () => {
    const src = readFileSync('server/routes/dem_proxy.ts', 'utf8');
    expect(src).toContain('process.env.IMAGERY_TILE_CONCURRENCY ?? 3');
    // 默认 45s：实测冷缓存 9 瓦片串行 46s / 并发 33.6s，20s、35s 都会误杀合法冷请求（两次踩过）
    expect(src).toContain('process.env.IMAGERY_BUDGET_MS ?? 45_000');
    expect(src).toContain('await fetchBounded(coords, { concurrency, budgetMs, deadline }, (x, y) => getTile(\'satellite\', zoom, x, y))');
    expect(src).toContain("res.set('Retry-After', '30')");
    expect(src).toContain('retryable: true, retryAfterMs: 30_000');
  });
});
