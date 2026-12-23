/**
 * B1152 永久测试：客户端 DEM 代理请求有界重试（5xx/网络错误，5s/10s ×2）
 *
 * 0915/0917 日志实测 POST /api/dem/elevation 502 率 40%+（B526 熔断开启期快速
 * 502 级联），客户端此前零重试——单次熔断窗口即降级低精度源。B1152：
 * fetchDemProxyWithRetry 仅对同源 /api/ 路径重试（直连外部 API 各自已有重试），
 * 5xx 与网络错误重试、4xx 不重试；不引入缓存、不影响确定性。
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchDemProxyWithRetry } from '../../src/engine/fengshui/dem_client';

afterEach(() => { vi.restoreAllMocks(); });

describe('B1152 DEM 代理有界重试', () => {
  it('① 5xx 重试后成功（2 次 502 → 第 3 次返回 200，退避 5s/10s）', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('boom', { status: 502 }))
      .mockResolvedValueOnce(new Response('boom', { status: 502 }))
      .mockResolvedValueOnce(new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const p = fetchDemProxyWithRetry('/api/dem/copernicus?west=1', undefined, { backoffMs: [5, 10] });
    await vi.advanceTimersByTimeAsync(20);
    const resp = await p;
    expect(resp.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('② 4xx 不重试（401 一次即返）', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('no', { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);
    const resp = await fetchDemProxyWithRetry('/api/dem/copernicus?west=1', undefined, { backoffMs: [1, 1] });
    expect(resp.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('③ 非 /api/ 直连 URL 零重试（避免与调用方既有重试叠加）', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('boom', { status: 502 }))
      .mockResolvedValueOnce(new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const resp = await fetchDemProxyWithRetry('https://api.open-meteo.com/v1/elevation', undefined, { backoffMs: [1, 1] });
    expect(resp.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('④ Copernicus 主源调用点已切换至重试包装（源码锁）', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
    // B3760：URL 从相对路径改为**绝对 URL**（`selfUrl(...)`）——Node 里 `fetch('/api/…')` 直接抛
    // `Failed to parse URL`，这也是服务端永远拿不到真 DEM 的根因之一。
    // 锁能力不锁位置：调用点仍必须经重试包装，且不许裸 `fetch(` + 相对路径。
    expect(src).toContain('fetchDemProxyWithRetry(selfUrl(');
    expect(src).toContain('/api/dem/copernicus?');
    expect(src).not.toMatch(/await fetch\(`\/api\/dem\/copernicus/);
  });
});
