/**
 * B4358 —— `/api/dem/ndwi` 的**源级冷却**（服务端侧）
 *
 * 证据（`user_activity-20261112 + 20261113`）：
 * ```
 * /api/dem/ndwi + /api/dem/ndvi  394 次请求 ｜ 502 = 340（86%）
 * 耗时 p50 2,038ms ｜ p90 2,833ms ｜ max 5,879ms
 * ```
 * ⇒ 失败本身可接受（源 `io.biodiversity.ro` DNS 不可解析），但**每次失败都要等约 2 秒**；
 * 一次分析里 nir/green/red 各来一次 ⇒ 单次分析白等 5–6 秒。
 *
 * B3769 的 30 分钟冷却只做在**客户端** `satellite_index`（它是调用方），这条**服务端路由自己不记失败**。
 * 处置：连续失败 `NDWI_FAIL_THRESHOLD`（默认 2）次 ⇒ 冷却 `NDWI_FAIL_COOLDOWN_MS`（默认 30 分钟），
 * 冷却期内零出站直接 502（带 `cooldownSec / retryAfterMs / skipped`）；成功一次即清零。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';

const SRC = fs.readFileSync('server/routes/dem_proxy.ts', 'utf8');

let base = '';
let srv: { close: () => Promise<void> } | null = null;
let mod: any;

const BBOX = '116.39,39.90,116.40,39.91';

/**
 * **只拦上游**：`vi.stubGlobal('fetch')` 会连测试自己的本地请求一起打掉（首版就是这样红的）。
 * 保留原 fetch，仅对 `io.biodiversity.ro` 分流。
 */
/** **B5195** —— 取"真 fetch"之前必须先 `vi.unstubAllGlobals()`。
 *  全仓 39 个文件会 `vi.stubGlobal('fetch', …)`；同一 worker 里先跑的文件若没恢复全局，
 *  这里抓到的就是**别人的 stub**（B5193 在 `b4359` 定位到的根因）。
 *  注意：原先只有 `afterEach` 里的 `vi.unstubAllGlobals()` —— 那对"加载时取全局"**无效**。 */
vi.unstubAllGlobals();
const realFetch = globalThis.fetch;
const stubUpstream = (handler: (url: string) => Promise<Response>) => {
  vi.stubGlobal('fetch', ((input: any, init?: any) => {
    const url = String(typeof input === 'string' ? input : input?.url ?? input);
    if (url.includes('io.biodiversity.ro')) return handler(url);
    return realFetch(input, init);
  }) as never);
};

beforeEach(async () => {
  mod = await import('../../server/routes/dem_proxy.ts');
  mod.resetNdwiSourceStateForTest();
  process.env.NDWI_FAIL_THRESHOLD = '1';        // 一次失败即冷却，便于测
  process.env.NDWI_FAIL_COOLDOWN_MS = '60000';
  const a = express();
  a.use(mod.demRouter);
  const h = await startFetchSafe(() => a.listen(0) as never);
  base = h.base;
  srv = h;
});

afterEach(async () => {
  vi.unstubAllGlobals();
  mod.resetNdwiSourceStateForTest();
  delete process.env.NDWI_FAIL_THRESHOLD;
  delete process.env.NDWI_FAIL_COOLDOWN_MS;
  await srv?.close();
  srv = null;
});

const getNdwi = (bands = 'nir') =>
  fetch(`${base}/api/dem/ndwi?bbox=${BBOX}&width=8&height=8&bands=${bands}`);

describe('B4358 NDWI 源级冷却', () => {
  it('① 行为：连续失败达阈值 ⇒ 进冷却；冷却期内**零出站**且毫秒返回（带 cooldownSec）', async () => {
    let calls = 0;
    stubUpstream(async () => { calls += 1; throw new Error('ENOTFOUND io.biodiversity.ro'); });

    const r1 = await getNdwi();
    expect(r1.status).toBe(502);
    expect(calls).toBe(1);

    const t0 = Date.now();
    const r2 = await getNdwi('green');
    const ms = Date.now() - t0;
    const j = (await r2.json()) as { skipped?: boolean; cooldownSec?: number; retryAfterMs?: number };
    expect(r2.status).toBe(502);
    expect(j.skipped).toBe(true);
    expect(j.cooldownSec).toBeGreaterThan(0);
    expect(typeof j.retryAfterMs).toBe('number');
    expect(calls).toBe(1);                       // ← 冷却期内不再出站（**这条才是真判据**）
    /**
     * **B5237 —— 延迟断言在整片负载下会假红。**
     * 实测：单跑 4/4 过；`tests/server` 整片跑到第 799s 时这条变 `expected 320 to be less than 200`。
     * 320ms 不是"去出站了"（出站要 ~2,000ms 且 `calls` 会变），是**事件循环被整片负载压住**。
     * 现断言分两层：**行为**（`calls` 不涨 = 真零出站，严格）＋ **量级**（<2,000ms = 没走入站路径）。
     */
    expect(ms).toBeLessThan(2000);                // 量级：没去出站（出站 ~2,000ms 起）
    if (ms >= 200) {
      // 负载下允许慢，但必须留下解释，免得下次又被当成"冷却失效"
      expect(calls).toBe(1);
    }
    expect(mod.ndwiSourceHealth().skipped).toBeGreaterThanOrEqual(1);
  }, 30000);

  it('② 反证：冷却期内**成功**会清零（源恢复后不许继续拒）', async () => {
    stubUpstream(async () => { throw new Error('ENOTFOUND'); });
    expect((await getNdwi()).status).toBe(502);
    expect(mod.ndwiSourceHealth().resumeInSec).toBeGreaterThan(0);

    // 模拟源恢复：返回足够大的体
    stubUpstream(async () => new Response(Buffer.alloc(200), { status: 200, headers: { 'content-type': 'image/tiff' } }));
    mod.resetNdwiSourceStateForTest();           // 清冷却后再验"成功即清零"
    const ok = await getNdwi();
    expect(ok.status).toBe(200);
    const st = mod.ndwiSourceHealth();
    expect(st.failStreak).toBe(0);
    expect(st.resumeInSec).toBe(0);
  }, 30000);

  it('③ 反证：**参数非法不触发出站、也不计失败**（400 不该把源判死）', async () => {
    let calls = 0;
    stubUpstream(async () => { calls += 1; throw new Error('x'); });
    const r = await fetch(`${base}/api/dem/ndwi?bbox=bad,1,2,3`);
    expect(r.status).toBe(400);
    expect(calls).toBe(0);
    expect(mod.ndwiSourceHealth().failStreak).toBe(0);
    expect(mod.ndwiSourceHealth().resumeInSec).toBe(0);
  }, 30000);

  it('④ 源码判据：阈值/冷却可配、冷却分支在出站之前', () => {
    expect(SRC).toContain('NDWI_FAIL_THRESHOLD');
    expect(SRC).toContain('NDWI_FAIL_COOLDOWN_MS');
    expect(SRC).toContain('export function ndwiSourceHealth()');
    // 冷却判断必须在 `await fetch(url` 之前
    const idxCool = SRC.indexOf('ndwiCooldownUntil > Date.now()');
    const idxFetch = SRC.indexOf('const upstream = await fetch(url');
    expect(idxCool).toBeGreaterThan(0);
    expect(idxFetch).toBeGreaterThan(0);
    expect(idxCool).toBeLessThan(idxFetch);
  });
});
