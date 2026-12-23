/**
 * B3631 锁：瓦片出站**显式直连**（不许被 `setGlobalDispatcher(ProxyAgent)` 劫持）
 *
 * 证据（2026-10-24，同一块卫星瓦片 z12/3360/1602，本机 `HTTPS_PROXY=http://127.0.0.1:7897`，
 * 生产 `server/data/prod.log` 确有此行 `[server] 全局出站代理已启用`）：
 *   · 改前：瓦片代理逐块 **748ms**（首块 2,967ms），36 块冷取 **9,756ms**（p50 881 / p90 4,416）
 *   · 直连对照：同一批瓦片直连上游 **p50 43ms**、36 块 **630ms**
 *   · 改后：36 块冷取 **901ms**（p50 97 / p90 343）→ **10.8×**；热缓存 42ms 不变
 * 根因：`server.ts` 启动时按 `HTTPS_PROXY` 设了全局 `ProxyAgent`，而 tile_proxy 未配
 * `TILE_OUTBOUND_PROXY_URL` 时走的是**全局 fetch** → 每块瓦片都绕本地代理（与 B2455 在
 * dem_proxy 踩到的坑同型）。注释里"tile_proxy 自带 dispatcher"的说法当时**不成立**。
 *
 * 本锁的两半：①能力断言（源码里必须真有 per-request `dispatcher`）；
 * ②**行为断言**——把全局 dispatcher 指向一个必然连不上的代理，瓦片 outbound 仍必须成功
 * （**反证**：同样的全局 dispatcher 下裸 `fetch` 必须失败，证明这条测试不是白测）。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { AddressInfo } from 'node:net';
import { tileOutboundForTest } from '../../server/routes/tile_proxy.ts';

const ROOT = process.cwd();
const SRC = fs.readFileSync(path.join(ROOT, 'server', 'routes', 'tile_proxy.ts'), 'utf8');

/** 本地上游替身（证明出站真的走通了，而不是被代理挡在半路） */
let upstream: http.Server;
let upstreamUrl = '';

describe('B3631 瓦片出站直连（免疫全局 ProxyAgent）', () => {
  let undici: typeof import('undici');

  beforeAll(async () => {
    upstream = http.createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('tile-ok');
    });
    await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', () => r()));
    upstreamUrl = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}/probe`;
    undici = await import('undici');
  });

  afterAll(async () => {
    // 还原全局 dispatcher，避免污染同进程其它测试
    try { undici.setGlobalDispatcher(new undici.Agent()); } catch { /* 忽略 */ }
    await new Promise<void>((r) => upstream.close(() => r()));
  });

  it('锁1：源码默认出站复用自持 Agent（不是全局 fetch）', () => {
    // 能力断言：必须有 per-request dispatcher
    expect(SRC).toMatch(/new undici\.Agent\(/);
    expect(SRC).toMatch(/dispatcher: tileDirectAgent/);
    // 反证：不许再回到"裸全局 fetch"写法（B3631 的根因）
    expect(SRC).not.toMatch(/let outbound: OutboundFetch = \(url, init\) => import\('undici'\)/);
  });

  it('锁2：全局 dispatcher 指向死代理时，瓦片出站仍直连成功（行为）', async () => {
    undici.setGlobalDispatcher(new undici.ProxyAgent('http://127.0.0.1:9'));
    const resp = await tileOutboundForTest()(upstreamUrl, { method: 'GET' });
    expect(resp.status).toBe(200);
    expect(await resp.text()).toBe('tile-ok');
  });

  it('锁3（反证）：同样的全局 dispatcher 下，裸 fetch 必须连不上——证明锁2 有分辨力', async () => {
    undici.setGlobalDispatcher(new undici.ProxyAgent('http://127.0.0.1:9'));
    await expect(fetch(upstreamUrl)).rejects.toThrow();
    undici.setGlobalDispatcher(new undici.Agent());
  });

  it('锁4：显式配置 TILE_OUTBOUND_PROXY_URL / OVERPROXY_INSECURE 的既有能力没被删掉', () => {
    expect(SRC).toMatch(/TILE_OUTBOUND_PROXY_URL/);
    expect(SRC).toMatch(/new ProxyAgent\(outboundProxyUrl\)/);
    expect(SRC).toMatch(/OVERPROXY_INSECURE === '1'/);
    expect(SRC).toMatch(/insecureHttpsFetch/);
  });

  it('锁5：测试注入仍是唯一改写入口（注入后 outbound 原样返回）', async () => {
    const { setTileOutboundForTest } = await import('../../server/routes/tile_proxy.ts');
    const fake = async () => new Response('injected', { status: 200 });
    setTileOutboundForTest(fake);
    expect(await (await tileOutboundForTest()(upstreamUrl, { method: 'GET' })).text()).toBe('injected');
    // 注入锁定后不再被代理异步覆盖（既有 B1629 语义保留）
    expect(SRC).toMatch(/outboundTestLocked = true/);
  });
});
