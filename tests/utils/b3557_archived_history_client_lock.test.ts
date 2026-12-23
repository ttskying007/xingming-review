import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { listArchivedHistory, restoreArchivedHistory } from '../../src/utils/server_history.ts';

/**
 * B3557 — 归档客户端工具契约锁（路径/方法/鉴权头/静默失败）
 *
 * 与 `server/routes/history.ts` 的两个新端点对齐；写错路径时 tsc 不红、面板只是"看不到归档"，
 * 因此用锁固定：`GET /api/history/archived`、`POST /api/history/archived/:id/restore`（id 要 encode）。
 */
vi.unstubAllGlobals();   // B5195：先解除别人的 fetch stub 再取真 fetch
const realFetch = globalThis.fetch;
const calls: Array<{ url: string; init?: RequestInit }> = [];

beforeEach(() => {
  calls.length = 0;
  globalThis.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    if (String(url).includes('/restore')) {
      return new Response(JSON.stringify({ ok: true, alreadyInStore: false }), { status: 200 });
    }
    return new Response(JSON.stringify({ archived: [{ id: 'a1', type: 'bazi', title: '命×', createdAt: 1, archivedAt: 2, reason: 'volume', hasFull: true }], count: 1 }), { status: 200 });
  }) as unknown as typeof fetch;
});

afterEach(() => { globalThis.fetch = realFetch; });

describe('B3557 归档客户端契约', () => {
  it('锁1：list 走 GET /api/history/archived 并带 Bearer 头', async () => {
    const items = await listArchivedHistory('tok');
    expect(calls[0].url).toBe('/api/history/archived');
    expect((calls[0].init?.method ?? 'GET')).toBe('GET');
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    expect(items).toHaveLength(1);
    expect(items[0].reason).toBe('volume');
  });

  it('锁2：restore 走 POST …/:id/restore，id 经 encodeURIComponent', async () => {
    const ok = await restoreArchivedHistory('a/1 b', 'tok');
    expect(ok).toBe(true);
    expect(calls[0].url).toBe('/api/history/archived/a%2F1%20b/restore');
    expect(calls[0].init?.method).toBe('POST');
  });

  it('锁3：非 2xx / 网络异常 → 静默降级（[] / false），不抛错', async () => {
    globalThis.fetch = vi.fn(async () => new Response('nope', { status: 500 })) as unknown as typeof fetch;
    expect(await listArchivedHistory('tok')).toEqual([]);
    expect(await restoreArchivedHistory('a1', 'tok')).toBe(false);

    globalThis.fetch = vi.fn(async () => { throw new Error('boom'); }) as unknown as typeof fetch;
    expect(await listArchivedHistory('tok')).toEqual([]);
    expect(await restoreArchivedHistory('a1', 'tok')).toBe(false);
  });
});
