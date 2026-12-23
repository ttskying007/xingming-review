/**
 * B3832 — 前端"重复查看同一个人"走条件请求（If-None-Match → 304）
 *
 * 服务端 B3830/B3831 已支持 `/api/calculate` 的 304（实测 0.015s / 0 字节），
 * 但**浏览器不会对 POST 做条件重验证** ⇒ 必须我们自己带。收益两层：
 * ①网络 0 字节（不再传 1.9MB gzip / 19MB 明文）；②客户端**不再 JSON.parse 19MB**，直接复用上次对象。
 *
 * 口径：只缓存最近一次（同签名）；签名变化必然 200；304 返回**同一对象引用**。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const params = {
  birthDateTime: '1990-05-12T08:30:00', longitude: 116.4, latitude: 39.9,
  timeZone: 'Asia/Shanghai', gender: '男' as const, maritalStatus: '未婚' as const,
};

let fetchCalls: Array<{ url: string; init?: RequestInit }> = [];
let mode: 'first' | 'notModified' = 'first';
const report = { baziChart: { x: 1 }, _perf: { compileMs: 10, cache: 'hit' } } as unknown as Record<string, unknown>;

beforeEach(async () => {
  fetchCalls = []; mode = 'first';
  const m = await import('../../src/services/analysis_gateway');
  m.__clearRemoteCalcCache();
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    // 注意：`reportActivity` 也会发一次 fetch（/api/telemetry）——本锁只关心 /api/calculate
    if (String(url) === '/api/calculate') fetchCalls.push({ url: String(url), init });
    if (String(url) !== '/api/calculate') return new Response('{}', { status: 200 });
    const inm = (init?.headers as Record<string, string>)?.['If-None-Match'];
    if (mode === 'notModified' && inm === 'W/"etag-1"') {
      return new Response(null, { status: 304, headers: { ETag: 'W/"etag-1"' } });
    }
    return new Response(JSON.stringify(report), { status: 200, headers: { 'Content-Type': 'application/json', ETag: 'W/"etag-1"' } });
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('B3832 客户端条件请求', () => {
  it('锁1（行为）：首次 200 记下 ETag；同参数再来一次 → 带 If-None-Match 且 304 复用同一对象', async () => {
    const { remoteCalculate } = await import('../../src/services/analysis_gateway');
    const first = await remoteCalculate(params as never);
    expect(first).toBeTruthy();
    expect(fetchCalls).toHaveLength(1);
    // 首次不应带 If-None-Match
    const h1 = fetchCalls[0].init?.headers as Record<string, string>;
    expect(h1['If-None-Match']).toBeUndefined();

    mode = 'notModified';
    const again = await remoteCalculate(params as never);
    expect(fetchCalls).toHaveLength(2);
    const h2 = fetchCalls[1].init?.headers as Record<string, string>;
    expect(h2['If-None-Match']).toBe('W/"etag-1"');
    // 304 → 返回**同一对象引用**（不再解析 19MB）
    expect(again).toBe(first);
  });

  it('锁2（行为）：参数变了就不许复用（签名不同 ⇒ 必然 200）', async () => {
    const { remoteCalculate } = await import('../../src/services/analysis_gateway');
    const first = await remoteCalculate(params as never);
    mode = 'notModified';
    const other = await remoteCalculate({ ...params, birthDateTime: '1991-01-01T00:00:00' } as never);
    const h = fetchCalls[1].init?.headers as Record<string, string>;
    expect(h['If-None-Match']).toBeUndefined();   // 新签名 ⇒ 不带条件头
    expect(other).not.toBe(first);
  });

  it('锁3（行为）：条件请求异常时要**回退到普通请求**（不许因为优化把功能弄挂）', async () => {
    const { remoteCalculate } = await import('../../src/services/analysis_gateway');
    const first = await remoteCalculate(params as never);
    // 第二次：条件请求抛网络错 → 应回退 postJson 再取一次
    let call = 0;
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      call += 1;
      if (call === 1) throw new Error('network down');
      return new Response(JSON.stringify(report), { status: 200, headers: { ETag: 'W/"etag-2"' } });
    });
    const second = await remoteCalculate(params as never);
    expect(second).toBeTruthy();
    expect(call).toBeGreaterThanOrEqual(2);   // 回退请求确实发了
    expect(first).toBeTruthy();
  });

  it('锁4（源码）：只缓存最近一次（无多条目 Map）+ 304 不计解析', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('src/services/analysis_gateway.ts', 'utf8');
    expect(src).toContain('let lastCalc: { sig: string; etag: string | null; report: FullXMSYReport } | null = null;');
    expect(src).not.toContain('new Map<string, { sig');   // 不许退化成多条目缓存（19MB×N）
    expect(src).toContain("if (res.status === 304) {");
    expect(src).toContain('return lastCalc.report;');
  });
});
