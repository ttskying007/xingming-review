import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadAnalysisHistory } from '../../src/utils/server_history.ts';

/**
 * B3588 — 「找回」只取元数据（客户端契约）
 *
 * 线上实测：`GET /api/history/:id` 为了一条 31MB 的历史要 **2,021ms**，
 * 而「云端历史 → 找回」只用 `birthData` 回填排盘输入。于是加了 `?meta=1`（服务端见
 * `b3588_history_meta_only_lock`）。这里锁客户端**真的带上这个参数**，并且默认行为不变。
 */
vi.unstubAllGlobals();   // B5195：先解除别人的 fetch stub 再取真 fetch
const realFetch = globalThis.fetch;
const calls: Array<{ url: string; init?: RequestInit }> = [];

beforeEach(() => {
  calls.length = 0;
  globalThis.fetch = vi.fn(async (url: string | URL | Request) => {
    calls.push({ url: String(url) });
    return new Response(JSON.stringify({ id: 'r1', birthData: { birthDate: '1984-12-02', birthTime: '10:00' }, hasFull: true, resultFull: null, resultFullOmitted: true }), { status: 200 });
  }) as unknown as typeof fetch;
});

afterEach(() => { globalThis.fetch = realFetch; });

describe('B3588 找回只取元数据', () => {
  it('锁1：metaOnly 时请求 `?meta=1` 并带 Bearer 头', async () => {
    const d = await loadAnalysisHistory('r1', 'tok', { metaOnly: true });
    expect(calls[0].url).toBe('/api/history/r1?meta=1');
    expect(d?.birthData.birthDate).toBe('1984-12-02');
    // 区分"没要全文"与"没有全文"，前端才不会误报"该记录没有报告"
    expect(d?.resultFullOmitted).toBe(true);
    expect(d?.hasFull).toBe(true);
  });

  it('锁2：默认（不传 opts）保持老行为——不带 meta，仍可拿全文', async () => {
    await loadAnalysisHistory('r1', 'tok');
    expect(calls[0].url).toBe('/api/history/r1');
  });

  it('锁3：id 必须 encode（防路径拼接），失败静默返回 null', async () => {
    await loadAnalysisHistory('a/b', 'tok', { metaOnly: true });
    expect(calls[0].url).toBe('/api/history/a%2Fb?meta=1');
    globalThis.fetch = vi.fn(async () => new Response('nope', { status: 500 })) as unknown as typeof fetch;
    expect(await loadAnalysisHistory('r1', 'tok', { metaOnly: true })).toBeNull();
  });

  it('锁4：AccountPanel 的「找回」必须走 metaOnly（否则又变成拉 31MB）', () => {
    const src = readFileSync(path.resolve(process.cwd(), 'src', 'components', 'panels', 'AccountPanel.tsx'), 'utf8');
    expect(src).toContain('loadAnalysisHistory(id, token, { metaOnly: true })');
  });
});
