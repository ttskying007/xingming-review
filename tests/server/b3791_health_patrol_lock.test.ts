/**
 * B3791 — `/api/health` 巡检：**把打点出来的数字接到一个会读它、也会失败的地方**
 *
 * 本轮为可观测性加了一堆字段（osmChannel / satelliteIndex / demProxy.rangeCache* /
 * elevationSource / enginePool / memory / tiles.byUpstream），但此前只有人肉 curl 才会看到——
 * 没有读者的观测等于没有观测。判定分三级：FAIL / WARN / NA（**降级 ≠ 故障**）。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { execFile } from 'node:child_process';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import fs from 'node:fs';
import path from 'node:path';

type Payload = Record<string, unknown>;
let server: Server | null = null;
let port = 0;
let current: Payload = {};

const healthy = (): Payload => ({
  pid: 4242,
  uptime: 600,
  buildId: 'b3791',
  buildIdAtBoot: 'b3791',
  staleBuild: false,
  memory: { totalMemMb: 16000, rssMb: 200, heapUsedMb: 90 },
  disk: { freeMb: 20000, totalMb: 400000, usedPct: 50 },
  enginePool: { disabled: false, crashes: 0, recycled: 0, workers: 1, inflight: 0 },
  demProxy: { rangeCacheEntries: 10, rangeCacheBytes: 11 * 1024 * 1024, rangeCacheHits: 6, rangeCacheLookups: 20 },
  osmChannel: { cooldownMs: 120000, failedUntil: {}, skipped: 0 },
  satelliteIndex: { available: true, consecutiveFailures: 0, resumeInSec: 0, lastReason: '' },
  elevationSource: { primary: 'open-meteo', degraded: false, fallback: 'terrarium', resumeInSec: 0 },
  tiles: { total: 100, upstreamMiss: 0, bad400: 0 },
  configWarnings: [],
  aiLlm: { configured: true },
});

function runPatrol(args: string[], env: Record<string, string> = {}): Promise<{ code: number; out: string }> {
  return new Promise((resolve) => {
    execFile(process.execPath, ['scripts/health_patrol.mjs', '--url', `http://127.0.0.1:${port}/api/health`, ...args], {
      cwd: process.cwd(),
      env: { ...process.env, ...env },
      timeout: 60_000,
    }, (err, stdout, stderr) => {
      const code = err && typeof (err as { code?: number }).code === 'number' ? (err as { code: number }).code : 0;
      resolve({ code, out: `${stdout}${stderr}` });
    });
  });
}

beforeAll(async () => {
  const app = express();
  app.get('/api/health', (_req, res) => { res.json(current); });
  await new Promise<void>((r) => {
    server = app.listen(0, '127.0.0.1', () => { port = (server!.address() as AddressInfo).port; r(); });
  });
});

afterAll(async () => {
  await new Promise<void>((r) => { if (server) server.close(() => r()); else r(); });
});

describe('B3791 健康巡检', () => {
  it('锁1：健康快照 → 退出 0，且有一条 collected', async () => {
    current = healthy();
    const { code, out } = await runPatrol([]);
    expect(code).toBe(0);
    expect(out).toContain('[collected]');
    expect(out).not.toContain('✗');
  });

  it('锁2：跑旧代码 / 内存越界 / 磁盘不足 / 线程池禁用 → FAIL(1)', async () => {
    current = { ...healthy(), staleBuild: true };
    expect((await runPatrol([])).out).toContain('[stale_build]');
    expect((await runPatrol([])).code).toBe(1);

    current = { ...healthy(), memory: { totalMemMb: 16000, rssMb: 5000, heapUsedMb: 90 } };
    expect((await runPatrol([])).out).toContain('[rss_high]');

    // B5065：磁盘拆两档 —— 100MB（<200 严重下限）⇒ FAIL `disk_critical`；旧名 `disk_low` 已降为 WARN
    current = { ...healthy(), disk: { freeMb: 100, totalMb: 400000, usedPct: 99 } };
    expect((await runPatrol([])).out).toContain('[disk_critical]');
    expect((await runPatrol([])).code).toBe(1);

    // B5065：300MB 在“正常波动带”里（本机 450–570），只能 WARN —— 否则 preflight 同代码红绿交替
    current = { ...healthy(), disk: { freeMb: 300, totalMb: 400000, usedPct: 99 } };
    expect((await runPatrol([])).out).toContain('[disk_low]');
    expect((await runPatrol([])).code).toBe(0);

    // ≥500MB ⇒ 两档都不该响
    current = { ...healthy(), disk: { freeMb: 800, totalMb: 400000, usedPct: 60 } };
    expect((await runPatrol([])).out).not.toContain('[disk_low]');
    expect((await runPatrol([])).out).not.toContain('[disk_critical]');

    current = { ...healthy(), enginePool: { disabled: true, crashes: 3, lastCrashReason: 'OOM' } };
    expect((await runPatrol([])).out).toContain('[engine_pool_disabled]');
  });

  it('锁3：阈值可由环境变量覆盖（同一份数据在不同机器上判定不同）', async () => {
    current = { ...healthy(), memory: { totalMemMb: 16000, rssMb: 2000, heapUsedMb: 90 } };
    expect((await runPatrol([])).code).toBe(1);                        // 默认 1800MB
    expect((await runPatrol([], { PATROL_RSS_MB: '3000' })).code).toBe(0);
  });

  it('锁4：通道/源不通是 WARN 不是 FAIL（降级 ≠ 故障）', async () => {
    current = {
      ...healthy(),
      osmChannel: { cooldownMs: 120000, failedUntil: { water: Date.now() + 60_000 }, skipped: 3 },
      satelliteIndex: { available: false, consecutiveFailures: 2, resumeInSec: 900, lastReason: 'ENOTFOUND' },
      elevationSource: { primary: 'open-meteo', degraded: true, degradedReason: 'quota', fallback: 'terrarium', resumeInSec: 30 },
      // B4352：告警要由**真失败**触发（miss404/errors），"出站取图次数"不再告警
      tiles: { total: 100, upstreamMiss: 40, cacheMissServed: 40, bad400: 2,
        byLayer: { satellite: { ok: 60, bad400: 2, miss404: 30, errors: 8, upstreamMiss: 40 } } },
      configWarnings: ['geo_keys_missing'],
    };
    const { code, out } = await runPatrol([]);
    expect(code).toBe(0);                                              // 一条 FAIL 都没有
    for (const code_ of ['osm_channel_dead', 'satellite_index_down', 'elevation_degraded', 'tiles_upstream_fail', 'tiles_bad400', 'config_warning']) {
      expect(out).toContain(`[${code_}]`);
    }
  });

  it('锁5：缓存"装了但没命中"要被看见（lookups 有量、hits 恒 0）', async () => {
    current = { ...healthy(), demProxy: { rangeCacheEntries: 4, rangeCacheBytes: 1024, rangeCacheHits: 0, rangeCacheLookups: 40 } };
    const { out, code } = await runPatrol([]);
    expect(code).toBe(0);
    expect(out).toContain('[range_cache_idle]');
  });

  it('锁6：站点不可达 → NA(退出码 3)，不是"通过"也不是"失败"', async () => {
    const { code, out } = await new Promise<{ code: number; out: string }>((resolve) => {
      execFile(process.execPath, ['scripts/health_patrol.mjs', '--url', 'http://127.0.0.1:9/api/health'], {
        cwd: process.cwd(), timeout: 60_000,
      }, (err, stdout, stderr) => {
        const c = err && typeof (err as { code?: number }).code === 'number' ? (err as { code: number }).code : 0;
        resolve({ code: c, out: `${stdout}${stderr}` });
      });
    });
    expect(code).toBe(3);
    expect(out).toContain('[unreachable]');
  });

  it('锁7：--advisory 只报告不阻断（部署流程用）；--json 结构可读', async () => {
    current = { ...healthy(), staleBuild: true };
    expect((await runPatrol(['--advisory'])).code).toBe(0);
    const j = await runPatrol(['--json']);
    expect(j.code).toBe(1);
    const parsed = JSON.parse(j.out.slice(j.out.indexOf('{'))) as { results: Array<{ level: string; code: string }> };
    expect(parsed.results.some((r) => r.level === 'fail' && r.code === 'stale_build')).toBe(true);
  });

  it('锁8：每次巡检落盘一份快照（历史可比），且 npm 脚本存在', async () => {
    current = healthy();
    await runPatrol([]);
    const p = path.join(process.cwd(), 'docs', 'evidence', '_tmp_health_patrol.json');
    expect(fs.existsSync(p)).toBe(true);
    const snap = JSON.parse(fs.readFileSync(p, 'utf8')) as { fail: number; results: unknown[] };
    expect(snap.fail).toBe(0);
    expect(Array.isArray(snap.results)).toBe(true);
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['patrol:health']).toContain('health_patrol.mjs');
    // 巡检必须挂在"会自然发生的事件"上：每次发布（restart:prod）都读一遍 health
    const restart = fs.readFileSync(path.join(process.cwd(), 'scripts/restart_prod.mjs'), 'utf8');
    expect(restart).toContain("'scripts/health_patrol.mjs', '--advisory'");
    expect(restart).toContain("patrol.on('exit'");
  });
});
