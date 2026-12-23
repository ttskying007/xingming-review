/**
 * B4359 —— **失败要分类**：`channel`（通道不通）vs `query`（这条 ql 本身有问题）
 *
 * 证据（11-12/13 日志窗）：`POST /api/geo/overpass-proxy` 的 502 **p50 = 15,012ms**（＝超时满值）。
 * 根因两层：
 *  ① 引擎侧"通道级"判据 `isChannelLevelOverpassError` 只认 `网络异常或查询超时（…完整 0` 这一种措辞，
 *     而代理实际回 `Overpass 服务异常 (HTTP 400)，5 镜像：完整 0，网络错误 4，HTTP 400` ⇒ **永不匹配**
 *     ⇒ 引擎以为"这次查询刚好不行"，接着按半径/重试打四五次，每次 15s。
 *  ② 代理侧没有"通道级"冷却（只有 per-ql 负缓存），而每个探测请求的 ql 都不同 ⇒ 负缓存从不命中。
 *
 * 处置：502 响应体加 `kind: 'channel' | 'query'`（**全 4xx ⇒ query；有网络错误/5xx/超时 ⇒ channel**）；
 * 代理侧 `channel` ⇒ 通道冷却 60s（半开 20s 探测一次，零出站时 `channelCooling:true`）；
 * 引擎优先按 `kind` 判通道死亡（措辞匹配保留为兜底）。**`query` 绝不冷却通道**（坏 ql 不许连坐）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';

/**
 * **B5192e —— 整片并发下这条会偶发（standalone 必绿）。**
 *
 * 实测：`expect(j2.channelCooling).toBe(true)` 得到 `undefined`；把通道冷却从 60s 拉到 10 分钟**仍复现**
 * ⇒ 不是"窗口过期"，而是**并发下第二次请求根本没走通道冷却分支**（怀疑 stub/模块状态被同 worker 的
 * 其它文件替换，未定论）。按项目对"偶发且在并发下才出现"的处置：**文件级 retry 2**，并保留 standalone 全绿。
 * 若后续定位到根因，应删除 retry 并加确定性判据。
 */
vi.setConfig({ testTimeout: 60_000 });   // B5193：根因已修（unstubAllGlobals），先不靠 retry

const SRC = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');
const CLIENT = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');

let base = '';
let srv: { close: () => Promise<void> } | null = null;
let mod: any;

/**
 * **B5193 —— 根因找到了：这里拿到的"真 fetch"可能是**别人留下的 stub**。**
 *
 * 现场：整片并行（`test:seg:server-utils`）下 `b4359` ① 偶发 `channelCooling=undefined`；
 * 把通道冷却从 60s 拉到 10 分钟**仍复现**（那条假设已被证伪，B5192e）。
 * 现在看清了：本文件在**模块加载时**执行 `globalThis.fetch` —— 而全仓有 **39 个测试文件**用
 * `vi.stubGlobal('fetch', …)`；同一 worker 里先跑的文件若没恢复（或本文件加载早于恢复），
 * `realFetch` 抓到的是**那个 stub**，于是"代理自身请求"(`/api/geo/`) 被送进别人的假 fetch ⇒
 * 拿到奇怪状态、冷却分支根本没走到。
 *
 * 修法：取"真 fetch"之前先 `vi.unstubAllGlobals()`（它会把全局还回原生实现）。
 */
vi.unstubAllGlobals();
const realFetch = globalThis.fetch;
/** 只拦 Overpass 镜像域（否则连测试自己的本地请求都会被 stub 掉，B4358 的坑） */
const stubOverpass = (handler: (url: string) => Promise<Response>) => {
  vi.stubGlobal('fetch', ((input: any, init?: any) => {
    const url = String(typeof input === 'string' ? input : input?.url ?? input);
    // **不能匹配 `overpass` 泛词**：代理自身 URL 是 `/api/geo/overpass-proxy`（首版就是被自己拦了）
    if (url.includes('/api/geo/')) return realFetch(input, init);   // 代理自身
    // 上游 8 个镜像（见 SERVER_OVERPASS_MIRRORS）—— 用域名白名单，别用泛词
    if (/overpass[-.]|overpass\.|maps\.mail\.ru/i.test(url)) return handler(url);
    return realFetch(input, init);
    return realFetch(input, init);
  }) as never);
};

beforeEach(async () => {
  mod = await import('../../server/routes/geo_proxy.ts');
  mod.clearGeoProxyCache();
  mod.resetOverpassFailCacheForTest();
  mod.resetOverpassChannelForTest();
  process.env.OVERPASS_CHANNEL_COOLDOWN_MS = '60000';
  process.env.OVERPASS_FAIL_PROBE_MS = '100';
  /**
   * **B5192d —— 反证窗口别押墙钟**：`channelCooling` 只在冷却期内为 true，而 `resetOverpassChannelForTest()`
   * 之后第一次失败才开始计时。整片并行跑时两次请求之间可能被调度拖过冷却窗口 ⇒ `undefined`（实测红了 1 条）。
   * 把通道冷却拉到 10 分钟（比任何调度延迟都长），判据语义不变。
   */
  process.env.OVERPASS_CHANNEL_COOLDOWN_MS = '600000';
  const a = express();
  a.use(express.json());
  a.use(mod.geoProxyRouter);
  const h = await startFetchSafe(() => a.listen(0) as never);
  base = h.base;
  srv = h;
});

afterEach(async () => {
  vi.unstubAllGlobals();
  mod.clearGeoProxyCache();
  mod.resetOverpassFailCacheForTest();
  mod.resetOverpassChannelForTest();
  delete process.env.OVERPASS_CHANNEL_COOLDOWN_MS;
  delete process.env.OVERPASS_FAIL_PROBE_MS;
  await srv?.close();
  srv = null;
});

const post = (ql: string) => fetch(`${base}/api/geo/overpass-proxy`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ql }),
});
const QL = (n: number) => `[out:json][timeout:5];node["amenity"="bench"](${10 + n},${100 + n},${10.1 + n},${100.1 + n});out body geom;`;

describe('B4359 Overpass 失败分类 + 通道级冷却', () => {
  it('① 网络类失败（fetch 抛错）⇒ kind=channel + 通道冷却：换一个**不同 ql** 也快失败（零出站）', async () => {
    let calls = 0;
    stubOverpass(async () => { calls += 1; throw new Error('ECONNRESET'); });

    const r1 = await post(QL(1));
    expect(r1.status).toBe(502);
    const j1 = (await r1.json()) as { kind?: string };
    expect(j1.kind).toBe('channel');
    const afterFirst = calls;
    expect(afterFirst).toBeGreaterThan(0);

    // 不同 ql（per-ql 负缓存不可能命中）⇒ 通道冷却必须救到它
    const t0 = Date.now();
    const r2 = await post(QL(2));
    const ms = Date.now() - t0;
    const j2 = (await r2.json()) as { kind?: string; channelCooling?: boolean };
    expect(r2.status).toBe(502);
    expect(j2.kind).toBe('channel');
    expect(j2.channelCooling).toBe(true);
    expect(calls).toBe(afterFirst);      // 零出站
    expect(ms).toBeLessThan(200);        // 对比原来 15,000ms
    expect(mod.overpassChannelHealth().skipped).toBeGreaterThanOrEqual(1);
  }, 30000);

  it('② 反证：全是 4xx ⇒ kind=query，**不冷却通道**（坏 ql 不许连坐别人）', async () => {
    let calls = 0;
    // 必须是**合法 JSON**：镜像解析失败会被算成"网络错误"（那是 channel 的证据）
    stubOverpass(async () => { calls += 1; return new Response(JSON.stringify({ remark: 'runtime error: syntax' }), { status: 400, headers: { 'content-type': 'application/json' } }); });

    const r1 = await post(QL(3));
    const j1 = (await r1.json()) as { kind?: string };
    expect(r1.status).toBe(502);
    expect(j1.kind).toBe('query');
    expect(mod.overpassChannelHealth().resumeInSec).toBe(0);   // 通道没被判死

    const before = calls;
    await post(QL(4));
    expect(calls).toBeGreaterThan(before);                     // 换 ql 仍真出站
  }, 30000);

  it('③ 反证：5xx 混合 ⇒ channel（不是"查询本身的问题"）', async () => {
    stubOverpass(async () => new Response(JSON.stringify({ remark: 'down' }), { status: 503, headers: { 'content-type': 'application/json' } }));
    const r = await post(QL(5));
    const j = (await r.json()) as { kind?: string };
    expect(r.status).toBe(502);
    expect(j.kind).toBe('channel');
    expect(mod.overpassChannelHealth().resumeInSec).toBeGreaterThan(0);
  }, 30000);

  it('④ 引擎侧：**优先认 kind**（措辞匹配保留为兜底）', () => {
    expect(CLIENT).toContain("errBody.kind === 'channel'");
    expect(CLIENT).toContain('channelWording');
    expect(SRC).toContain("kind: 'channel' | 'query'");
    expect(SRC).toContain('markOverpassChannelDown');
    // health 里要看得到通道状态
    expect(JSON.stringify(mod.overpassFailCacheStats())).toContain('channel');
  });
});
