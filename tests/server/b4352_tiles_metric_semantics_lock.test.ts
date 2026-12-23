/**
 * B4352 —— **判据误读**：`upstreamMiss` 是"缓存 miss 且出站成功(200)"，不是"上游失败"
 *
 * 现场（2026-11-12 20:5x，`patrol:health`）：
 * ```
 * ⚠ [tiles_upstream_miss] 瓦片上游未命中 11/27（41%）；最多：satellite 11/27（上游 webst01.is.autonavi.com×11）
 * ```
 * 读起来像"41% 的卫星图取不到"。查实现：`counter.upstreamMiss += 1` 只在 `hit.from === 'upstream'`
 * （**缓存 miss、上游出站成功、随后 200 返回**）时执行 ⇒ 它统计的是**出站取图次数**。
 * 27 次里 11 次出站 ⇒ 其实是**缓存命中率 59%**（健康）。
 *
 * 处置：
 * - 服务端新增自解释字段 `cacheMissServed`（= 旧 `upstreamMiss`，旧字段保留兼容）；
 * - 巡检改为：**失败 = miss404 + errors**，`>20%` 才 WARN（`tiles_upstream_fail`）；
 *   `cacheMissServed` 只输出一行 `ok:tiles_cache_ratio`（缓存命中率），**不告警**。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';

const PATROL_SRC = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
const SERVER_SRC = fs.readFileSync('server/routes/tile_proxy.ts', 'utf8');
const INDEX_SRC = fs.readFileSync('index.html', 'utf8');

let base = '';
let srv: { close: () => Promise<void> } | null = null;
let tilesPayload: any = {};

beforeAll(async () => {
  const app = express();
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mode: 'production',
      uptime: 60,
      buildId: 'test-build',
      staleBuild: false,
      tiles: tilesPayload,
      memory: { rssMb: 200, heapUsedMb: 80, maxHeapMb: 4000 },
    });
  });
  const h = await startFetchSafe(() => app.listen(0) as never);
  base = h.base;
  srv = h;
});

afterAll(async () => { await srv?.close(); srv = null; });

/**
 * **必须用异步 spawn**：`execFileSync` 会阻塞**父进程**的事件循环，
 * 而假健康服务就跑在父进程里 ⇒ 子进程永远连不上（实测 `fetch failed` / `na:unreachable`）。
 */
const runPatrol = (): Promise<Array<{ level: string; code: string; detail: string }>> =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [
      'scripts/health_patrol.mjs', '--json', '--advisory', '--url', `${base}/api/health`,
    ], {
      // B4927：显式落点（闸门判据）
      env: { ...process.env, PATROL_PANELS_LAST_RUN: 'tests/fixtures/_tmp_absent_panels.json' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    child.stdout.on('data', (d) => { out += String(d); });
    child.on('error', reject);
    child.on('close', () => {
      try {
        const j = JSON.parse(out);
        resolve(j.results ?? j.checks ?? []);
      } catch (e) { reject(new Error(`patrol 输出不是 JSON：${out.slice(0, 200)}`)); }
    });
  });

describe('B4352 瓦片判据：失败看 miss404/errors，不看"出站取图次数"', () => {
  it('① 行为：真失败（miss404 高）⇒ WARN tiles_upstream_fail，并指出层与原因', async () => {
    tilesPayload = {
      total: 20, upstreamMiss: 0, cacheMissServed: 0,
      byLayer: { satellite: { ok: 10, bad400: 0, miss404: 8, errors: 2, byUpstream: { 'x.example': 3 } } },
    };
    const codes = (await runPatrol()).map((c) => `${c.level}:${c.code}`);
    expect(codes).toContain('warn:tiles_upstream_fail');
    expect(codes).not.toContain('warn:tiles_upstream_miss');   // 旧代码名不许回来
  });

  it('② 反证：只"缓存命中率 59%"不许告警（旧判据在这里会假红）', async () => {
    tilesPayload = {
      total: 27, upstreamMiss: 11, cacheMissServed: 11,
      byLayer: { satellite: { ok: 27, bad400: 0, miss404: 0, errors: 0, upstreamMiss: 11, byUpstream: { 'webst01.is.autonavi.com': 11 } } },
    };
    const checks = await runPatrol();
    const codes = checks.map((c) => `${c.level}:${c.code}`);
    expect(codes).not.toContain('warn:tiles_upstream_fail');
    expect(codes).not.toContain('warn:tiles_upstream_miss');
    const ratio = checks.find((c) => c.code === 'tiles_cache_ratio');
    expect(ratio?.level).toBe('ok');
    expect(ratio?.detail).toMatch(/59%/);
  });

  it('③ 源码：服务端有自解释字段；巡检不再用 upstreamMiss 判 WARN', () => {
    expect(SERVER_SRC).toContain('cacheMissServed');
    expect(SERVER_SRC).toContain('counter.cacheMissServed');
    expect(PATROL_SRC).toContain('tiles_upstream_fail');
    // 判据必须用 miss404/errors（而不是 upstreamMiss）
    expect(PATROL_SRC).toMatch(/failTotal = layers\.reduce\(\(n, c\) => n \+ \(c\.miss404 \|\| 0\) \+ \(c\.errors \|\| 0\)/);
    expect(INDEX_SRC).toContain('build-id');
  });
});
