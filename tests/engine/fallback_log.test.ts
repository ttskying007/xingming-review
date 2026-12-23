/**
 * G42 兜底审计 — fallback_log 采样/聚合/上报单测（node 环境，纯逻辑）
 *
 * 覆盖：基础记录与字段、最新在前排序、同 key 窗口聚合计数、
 * 窗口外新条目、环形缓冲裁剪、字段截断防御、flush 成功清空/失败保留、
 * 防抖批量上报、积压超阈值立即上报。
 */

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  recordFallback,
  recordAndFlush,
  listFallbacks,
  clearFallbacks,
  fallbackCount,
  flushFallbacks,
  FALLBACK_BUFFER_MAX,
  FALLBACK_SAMPLE_WINDOW_MS,
  FALLBACK_FLUSH_BATCH,
  FALLBACK_FLUSH_DELAY_MS,
} from '../../src/engine/audit/fallback_log';

beforeEach(() => {
  clearFallbacks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('fallback_log 基础记录', () => {
  it('recordFallback 写入条目且字段完整', () => {
    recordFallback('yin-dem', 'DEM 数据源不可用', '合成 DEM', 'provider=proxy');
    const [e] = listFallbacks();
    expect(e.module).toBe('yin-dem');
    expect(e.reason).toBe('DEM 数据源不可用');
    expect(e.fallback).toBe('合成 DEM');
    expect(e.detail).toBe('provider=proxy');
    expect(e.count).toBe(1);
    expect(typeof e.ts).toBe('number');
    expect(typeof e.id).toBe('number');
  });

  it('listFallbacks 最新在前', () => {
    recordFallback('a', 'r1', 'f');
    recordFallback('b', 'r2', 'f');
    const l = listFallbacks();
    expect(l[0].module).toBe('b');
    expect(l[1].module).toBe('a');
  });

  it('fallbackCount 反映缓冲条数', () => {
    expect(fallbackCount()).toBe(0);
    recordFallback('a', 'r', 'f');
    expect(fallbackCount()).toBe(1);
  });

  it('clearFallbacks 清空缓冲', () => {
    recordFallback('a', 'r', 'f');
    clearFallbacks();
    expect(fallbackCount()).toBe(0);
    expect(listFallbacks()).toEqual([]);
  });
});

describe('fallback_log 采样聚合', () => {
  it('同 module+reason 窗口内合并计数', () => {
    recordFallback('yin-dragon', '平原模式未找到龙脉', '放宽阈值二次提取');
    recordFallback('yin-dragon', '平原模式未找到龙脉', '放宽阈值二次提取');
    recordFallback('yin-dragon', '平原模式未找到龙脉', '放宽阈值二次提取');
    expect(fallbackCount()).toBe(1);
    expect(listFallbacks()[0].count).toBe(3);
  });

  it('不同 reason 不聚合', () => {
    recordFallback('yin-dem', 'r1', 'f');
    recordFallback('yin-dem', 'r2', 'f');
    expect(fallbackCount()).toBe(2);
  });

  it('窗口外同 key 生成新条目', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    recordFallback('a', 'r', 'f');
    vi.setSystemTime(FALLBACK_SAMPLE_WINDOW_MS + 1);
    recordFallback('a', 'r', 'f');
    expect(fallbackCount()).toBe(2);
    expect(listFallbacks()[0].count).toBe(1);
  });
});

describe('fallback_log 缓冲与防御', () => {
  it('超容量丢最旧（环形缓冲）', () => {
    for (let i = 0; i < FALLBACK_BUFFER_MAX + 20; i++) recordFallback(`m${i}`, 'r', 'f');
    expect(fallbackCount()).toBe(FALLBACK_BUFFER_MAX);
    const modules = listFallbacks().map(e => e.module);
    expect(modules).not.toContain('m0');
    expect(modules).toContain(`m${FALLBACK_BUFFER_MAX + 19}`);
  });

  it('字段截断防御（module/reason/fallback/detail）', () => {
    recordFallback('x'.repeat(100), 'r'.repeat(300), 'f'.repeat(300), 'd'.repeat(600));
    const [e] = listFallbacks();
    expect(e.module).toBe('x'.repeat(32));
    expect(e.reason).toHaveLength(200);
    expect(e.fallback).toHaveLength(200);
    expect(e.detail).toHaveLength(500);
  });

  it('非字符串 module 回退 unknown，detail 缺省省略', () => {
    // 防御性入参（服务端接收外部上报同路径，clean 处理非字符串）
    recordFallback(123 as unknown as string, '', '');
    const [e] = listFallbacks();
    expect(e.module).toBe('unknown');
    expect(e.detail).toBeUndefined();
  });
});

describe('fallback_log 上报', () => {
  it('空缓冲 flush 直接成功且不发请求', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await flushFallbacks()).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('flush 成功清空本地缓冲', async () => {
    recordFallback('a', 'r', 'f');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
    expect(await flushFallbacks()).toBe(true);
    expect(fallbackCount()).toBe(0);
  });

  it('flush 非 2xx 保留缓冲待重试', async () => {
    recordFallback('a', 'r', 'f');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }));
    expect(await flushFallbacks()).toBe(false);
    expect(fallbackCount()).toBe(1);
  });

  it('flush 网络异常静默失败并保留缓冲', async () => {
    recordFallback('a', 'r', 'f');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await flushFallbacks()).toBe(false);
    expect(fallbackCount()).toBe(1);
  });
});

describe('fallback_log 防抖调度', () => {
  it('recordAndFlush 防抖延迟后批量上报', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    recordAndFlush('tile-fallback', '瓦片代理失败', '直连上游');
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(FALLBACK_FLUSH_DELAY_MS + 50);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    // B3755：传的是 `selfUrl(...)`——浏览器里相对路径，Node 里是绝对 URL
    // （相对路径在 Node 会抛 `Failed to parse URL`，这条链路此前一条都传不上去）。
    // 锁能力不锁形态：必须是"本站的 /api/audit/fallbacks"。
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url.endsWith('/api/audit/fallbacks')).toBe(true);
    expect(url).toMatch(/^(https?:\/\/[^/]+)?\/api\/audit\/fallbacks$/);
    expect(init.method).toBe('POST');
    const body = JSON.parse(String(init.body)) as { items: { module: string }[] };
    expect(body.items[0].module).toBe('tile-fallback');
  });

  it('积压超批量阈值立即上报（不等防抖）', () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    for (let i = 0; i < FALLBACK_FLUSH_BATCH; i++) recordAndFlush(`m${i}`, 'r', 'f');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
