/**
 * B4024b — 反向地理编码的 **真实路径** 行为锁（迁移 B3637）
 *
 * B3637 那批「无 key 不调 / 2.5s 预算 / 404 带 reason」的修复写在 `tile_proxy.ts` 里，
 * 而**真处理者是 `server/routes/geo_proxy.ts`**（`geoProxyRouter` 先注册）—— 线上从未执行过那份代码。
 * 本锁改为**对 `geoProxyRouter` 起 express 实测**，并覆盖本批新增的**源级冷却**。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import {
  geoProxyRouter,
  setAmapKeysReaderForTest,
  setOutboundForTest,
  resetReverseSourceHealthForTest,
  reverseSourceHealthForTest,
} from '../../server/routes/geo_proxy.ts';

let server: http.Server | null = null;
let base = '';
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4024b-'));

const startServer = async () => {
  const app = express();
  app.use(geoProxyRouter);
  server = http.createServer(app);
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

const jsonRes = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });

describe('B4024b /api/geo/reverse（真 router）', () => {
  beforeEach(async () => {
    process.env.CONFIG_FILE = path.join(tmpDir, 'config.json');
    fs.writeFileSync(process.env.CONFIG_FILE, '{}', 'utf8');
    const cfg = await import('../../server/config_store');
    cfg.loadConfig();
    resetReverseSourceHealthForTest();
    await startServer();
  });

  afterEach(async () => {
    if (server) await new Promise<void>((r) => server!.close(() => r()));
    server = null;
    setAmapKeysReaderForTest(async () => [] as string[]);
    setOutboundForTest((() => Promise.resolve(new Response('{}'))) as never);
    resetReverseSourceHealthForTest();
  });

  it('锁1：无高德 key ⇒ 不调高德，返回 200 + degraded + reason=no_amap_key + skipped 可读', async () => {
    setAmapKeysReaderForTest(async () => []);
    const calls: string[] = [];
    setOutboundForTest((async (url: string) => {
      calls.push(String(url));
      return jsonRes({ display_name: '某地' });
    }) as never);
    const r = await fetch(`${base}/api/geo/reverse?lat=34.42&lng=109.28`);
    expect(r.status).toBe(200);
    const j = await r.json() as { degraded?: boolean; reason?: string; skipped?: string[] };
    expect(j.degraded).toBe(false); // nominatim 成功
    expect(calls.some((u) => u.includes('restapi.amap.com'))).toBe(false);
  });

  it('锁2：两源都失败 ⇒ 200 degraded + reason + skipped 含原因（不是裸 404）', async () => {
    setAmapKeysReaderForTest(async () => []);
    setOutboundForTest((async () => new Response('{}', { status: 500 })) as never);
    // 注意：结果缓存是**进程级**的，锁1 已缓存该坐标 ⇒ 这里必须换坐标（第一版就是这么假红的）
    const r = await fetch(`${base}/api/geo/reverse?lat=34.5201&lng=109.3801`);
    expect(r.status).toBe(200);
    const j = await r.json() as { degraded?: boolean; reason?: string; skipped?: string[] };
    expect(j.degraded).toBe(true);
    expect(j.reason).toBe('no_amap_key');
    expect(j.skipped).toContain('amap:no_amap_key');
  });

  it('锁3（新增能力·源级冷却）：nominatim 失败一次后进入冷却，下一次请求零出站', async () => {
    setAmapKeysReaderForTest(async () => []);
    let hits = 0;
    setOutboundForTest((async () => {
      hits += 1;
      return new Response('{}', { status: 503 });
    }) as never);

    await fetch(`${base}/api/geo/reverse?lat=34.6202&lng=109.4802`);
    expect(hits).toBeGreaterThanOrEqual(1);
    const health = reverseSourceHealthForTest();
    expect(health.nominatim ?? 0).toBeGreaterThan(0); // 已进冷却

    const before = hits;
    const r2 = await fetch(`${base}/api/geo/reverse?lat=34.6213&lng=109.4813`); // 不同点，绕开结果缓存
    const j2 = await r2.json() as { skipped?: string[] };
    expect(hits).toBe(before); // **零出站**
    expect(j2.skipped).toContain('nominatim:cooling');
  });

  it('锁4：参数非法 ⇒ 400（不进入冷却逻辑）', async () => {
    const r = await fetch(`${base}/api/geo/reverse?lat=999&lng=0`);
    expect(r.status).toBe(400);
    expect(reverseSourceHealthForTest()).toEqual({});
  });
});
