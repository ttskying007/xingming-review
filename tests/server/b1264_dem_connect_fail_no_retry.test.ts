/**
 * B1264 — DEM 出站连接类失败端点内不重试（日志驱动：prod_server_err 20260921）
 *
 * 由来：Copernicus 全挂时段 POST /api/dem/elevation 502 耗时 24-66s（139 次）。
 * 根因：连接层立即报错（fetch failed: DNS/TLS/TCP 拒绝）也走端点内 3 次重试
 * （0.3s/1s 退避 + 每次 15s 超时）× 2 端点 ≈ 90s 上限。
 *
 * B1264 语义（与 B1001 故障转移兼容）：
 *  - 连接类错误（CONNECT_FAIL_RE）→ 端点内**不重试**（退避后同样拒绝），仍跨端点转移；
 *  - 挂起型超时（timeout/aborted/ETIMEDOUT）→ 保留端点内重试（负载抖动可恢复）；
 *  - 数据类错误 → 原语义不变（不重试不换端点）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import { demRouter, setTiffLoaderForTest, setDemCacheDirForTest, clearDemCacheForTest, resetNetBreakerForTest, stopDemSweepTimer, setRetryDelaysForTest } from '../../server/routes/dem_proxy';

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(demRouter);
  const srv = app.listen(0);
  await new Promise<void>((r) => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((r) => srv.close(() => r()));
  }
}

let tmpDir = '';
beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b1264-dem-'));
  clearDemCacheForTest();
  resetNetBreakerForTest(); // ① 的失败会累计 netFailStreak 触发 30s 全局熔断，用例间重置
  setDemCacheDirForTest(tmpDir);
  setRetryDelaysForTest([1, 1]);
});
afterEach(() => {
  stopDemSweepTimer();
  vi.restoreAllMocks();
  if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
});

const URL_Q = '/api/dem/copernicus?west=150&south=60&east=151&north=61&width=4&height=4';
// 端点清单以 dem_proxy.ts COPERNICUS_BASES 实值为准（避免硬编码漂移）
const BASES = ['https://copernicus-dem-30m.s3.amazonaws.com/', 'https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/', 'https://s3.eu-central-1.amazonaws.com/copernicus-dem-30m/'];

describe('B1264 连接类失败端点内不重试', () => {
  it('① fetch failed（连接类）→ 每端点仅 1 次调用（端点内不重试），仍跨端点转移', async () => {
    const calls: string[] = [];
    setTiffLoaderForTest((async (url: string) => {
      calls.push(url);
      throw new Error('fetch failed');
    }) as never);
    await withServer(async (base) => {
      const t0 = Date.now();
      const resp = await fetch(`${base}${URL_Q}`);
      expect(resp.status).toBe(502);
      // 3 端点 × 1 次 = 3 次调用（若端点内重试则为 3×3=9 次）；退避 [1,1] 可忽略
      // bbox 1° 跨 3 个 COG key × 3 端点各 1 次 = 9（若端点内重试保留则为 27）
      expect(calls.length).toBe(9);
      expect(new Set(calls).size).toBe(9); // 每 URL 恰好 1 次 = 端点内不重试的直证
      expect(BASES.some((b) => calls[0].startsWith(b)) && BASES.some((b) => calls[1].startsWith(b))).toBe(true); // 跨端点转移仍发生
      expect(calls.every((u) => BASES.some((b) => u.startsWith(b)))).toBe(true);
      // 连接失败立即报错：总耗时应远小于挂起型（宽松 <2s，生产 15s 超时不适用注入 stub）
      expect(Date.now() - t0).toBeLessThan(2000);
    });
  });

  it('② 挂起型超时（COG 解析超时）→ 保留端点内重试语义（每 URL 3 次）', async () => {
    const calls: string[] = [];
    setTiffLoaderForTest((async (url: string) => {
      calls.push(url);
      throw new Error('COG 解析超时'); // 属 NETWORK_ERR_RE（超时），非 CONNECT_FAIL_RE
    }) as never);
    await withServer(async (base) => {
      // 独立 bbox（152-153）避开用例①已落入 30s 网络冷却的 key
      const resp = await fetch(`${base}/api/dem/copernicus?west=152&south=60&east=153&north=61&width=4&height=4`);
      expect(resp.status).toBe(502);
      expect(calls.length).toBeGreaterThan(0);
      const perUrl = new Map<string, number>();
      for (const u of calls) perUrl.set(u, (perUrl.get(u) ?? 0) + 1);
      // 每 URL 恰好 3 次 = 3 attempts（原端点内重试语义保留）
      expect([...perUrl.values()].every((n) => n === 3)).toBe(true);
    });
  });

  it('③ 源码锁：CONNECT_FAIL_RE 定义与端点内短路分支存在', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../../server/routes/dem_proxy.ts', import.meta.url), 'utf8');
    expect(src).toContain('CONNECT_FAIL_RE');
    expect(src).toContain('B1264：连接层立即报错');
  });
});
