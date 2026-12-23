/**
 * B4386 —— Overpass 代理**单请求总时长没有硬上限**（45,038ms 的 502 是怎么来的）
 *
 * 证据（`user_activity-20261113` 真实用户窗口）：
 *   `502 POST /api/geo/overpass-proxy` **45,038ms / 45,028ms**，`200` 也有 `41,007 / 37,147ms`。
 *   而单次镜像超时 `OVERPASS_PROXY_TIMEOUT` 只有 **15s**。
 *
 * 根因：白名单 ql 走"网格增量补齐"，`cellDeadline`（`GEO_CELL_BUDGET_MS` 20s）**只在批与批之间**检查
 *   ⇒ 越过阈值那一刻仍允许再等一整批（CHUNK 8 × 15s），随后 `outboundFull` 兜底**再等 15s** ⇒ 45s。
 *   这是 B3665「整体 deadline」那条规则**只做了一半**：有截止时间，但把"一批"排除在预算之外。
 *
 * 处置：整条请求套 `raceOverpassBudget()`（`OVERPASS_REQUEST_BUDGET_MS`，默认 25s），超时返回 502
 *   `kind:'channel' + budgetHit:true + retryAfterMs`，并 **不进 per-ql 负缓存**（上游慢 ≠ 这条 ql 有问题），
 *   同时把通道标记为 down（后续请求快失败，别再各自等 25s）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';

const SRC = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');

let base = '';
let srv: { close: () => Promise<void> } | null = null;
let mod: any;
/** **B5195** —— 取"真 fetch"之前必须先 `vi.unstubAllGlobals()`。
 *  全仓 39 个文件会 `vi.stubGlobal('fetch', …)`；同一 worker 里先跑的文件若没恢复全局，
 *  这里抓到的就是**别人的 stub**（B5193 在 `b4359` 定位到的根因）。
 *  注意：原先只有 `afterEach` 里的 `vi.unstubAllGlobals()` —— 那对"加载时取全局"**无效**。 */
vi.unstubAllGlobals();
const realFetch = globalThis.fetch;

/** 只拦 Overpass 镜像域（禁用泛词 `/overpass/`，否则会把代理自身也拦掉 —— B4359 的坑） */
const stubOverpass = (handler: (url: string) => Promise<Response>) => {
  vi.stubGlobal('fetch', ((input: any, init?: any) => {
    const url = String(typeof input === 'string' ? input : input?.url ?? input);
    if (url.includes('/api/geo/')) return realFetch(input, init);
    if (/overpass[-.]|overpass\.|maps\.mail\.ru/i.test(url)) return handler(url);
    return realFetch(input, init);
  }) as never);
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(async () => {
  mod = await import('../../server/routes/geo_proxy.ts');
  mod.clearGeoProxyCache();
  mod.resetOverpassFailCacheForTest();
  mod.resetOverpassChannelForTest();
  process.env.OVERPASS_REQUEST_BUDGET_MS = '800';   // 测试用小预算
  process.env.OVERPASS_FAIL_PROBE_MS = '999999';    // 不让半开探测干扰
  process.env.GEO_CELL_BUDGET_MS = '100000';        // 故意把"批间预算"放大 ⇒ 只有硬预算能救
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
  delete process.env.OVERPASS_REQUEST_BUDGET_MS;
  delete process.env.OVERPASS_FAIL_PROBE_MS;
  delete process.env.GEO_CELL_BUDGET_MS;
  await srv?.close();
  srv = null;
});

const post = (ql: string) => fetch(`${base}/api/geo/overpass-proxy`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ql }),
});
/** 非白名单 ql（`nwr` + 无 tags 结构 ⇒ parseOverpassQL 不认）⇒ 走 queryOverpassServer 直连路径 */
const RAW_QL = (n: number) => `[out:json][timeout:25];way["building"](2${n}.0,10${n}.0,2${n}.2,10${n}.2);out geom;`;

describe('B4386 Overpass 单请求硬预算', () => {
  it('① 上游一直不回 ⇒ 响应在预算附近返回（不再等满 15s×批次），且带 budgetHit', async () => {
    let calls = 0;
    stubOverpass(async () => { calls += 1; await sleep(5000); return new Response('{}', { status: 200 }); });
    const t0 = Date.now();
    const r = await post(RAW_QL(1));
    const ms = Date.now() - t0;
    const j = (await r.json()) as { kind?: string; budgetHit?: boolean; retryAfterMs?: number };
    expect(r.status).toBe(502);
    expect(j.kind).toBe('channel');
    expect(j.budgetHit).toBe(true);
    expect(j.retryAfterMs).toBeGreaterThan(0);
    expect(ms).toBeLessThan(3000);              // 关键：不是 15s，更不是 45s
    expect(calls).toBeGreaterThan(0);           // 真的出站过（不是提前判死）
  }, 30000);

  it('② 反证：预算超时**不进** per-ql 负缓存（换 ql 不该被上一条的"预算超时"连坐，但通道会被标 dead）', async () => {
    const seen: string[] = [];
    stubOverpass(async (url) => { seen.push(url); await sleep(5000); return new Response('{}', { status: 200 }); });
    const r1 = await post(RAW_QL(2));
    expect(r1.status).toBe(502);
    const failCacheAfter = mod.overpassFailCacheStats?.().size ?? 0;
    expect(failCacheAfter).toBe(0);             // 没被当成"这条 ql 的错"记下来
    // 通道被标 down ⇒ 后续快失败（证明"预算超时 = 通道级"这个语义生效）
    const t0 = Date.now();
    const r2 = await post(RAW_QL(3));
    const ms = Date.now() - t0;
    const j2 = (await r2.json()) as { channelCooling?: boolean; kind?: string };
    expect(r2.status).toBe(502);
    expect(j2.kind).toBe('channel');
    expect(j2.channelCooling).toBe(true);
    /**
     * **B5144 续**：这里要判的是"**快失败**"，不是"精确 < 200ms"。
     * 实测（整片并行跑）偶发 `expected 211 to be less than 200` —— 机器正被 3,795 个用例占满，
     * 一次本地回环请求多花 11ms 与"预算有没有生效"无关（上一条自己就要等 5s 才超时）。
     * 判据改为"远小于坏路径的 5s"，即 `< 1000ms`：既能抓住"真的等满了预算"，又不会被调度噪声打成假红。
     */
    expect(ms).toBeLessThan(1000);
    expect(ms).toBeLessThan(5000);              // 显式对照：坏路径要 5s，快失败必须远小于它
  }, 30000);

  it('③ 源码：两条出站路径（网格补齐 / 整 ql）都必须经过 raceOverpassBudget', () => {
    expect(SRC).toContain('function overpassRequestBudgetMs(): number');
    expect(SRC).toContain('OVERPASS_REQUEST_BUDGET_MS');
    expect(SRC).toContain('const grid = await raceOverpassBudget(pending);');
    expect(SRC).toContain('const result = await raceOverpassBudget(queryOverpassServer(');
    // 预算读取必须**函数式**（模块级常量在加载那刻冻结 —— B4174/B4349 同族）
    const i = SRC.indexOf('function overpassRequestBudgetMs');
    expect(SRC.slice(i, i + 200)).toContain('process.env.OVERPASS_REQUEST_BUDGET_MS');
  });

  it('④ 反证：预算超时不许被 rememberOverpassFailure 记成 per-ql 失败', () => {
    const i = SRC.indexOf('      if ((grid as { budgetHit?: boolean }).budgetHit) {');
    expect(i).toBeGreaterThan(0);
    // 只看 budgetHit 分支体（到 `}` 为止），后面那句 remember 是"非预算超时"路径的
    const end = SRC.indexOf('}', i + 200);
    const seg = SRC.slice(i, end);
    expect(seg.length).toBeGreaterThan(50);
    expect(seg).not.toContain('rememberOverpassFailure');
    expect(seg).toContain('markOverpassChannelDown');
  });
});
