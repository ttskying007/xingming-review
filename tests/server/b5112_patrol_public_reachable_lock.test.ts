/**
 * B5112 —— **公网可达性进巡检**（此前 `patrol:health` 只查本机，公网 521 多日不报）
 *
 * 痛点（2026-11-26）：站点公网 521 已持续多轮，而每日巡检**一次都没报** ——
 * 它只 GET 本机 `/api/health`。而「用户打不开站点」恰恰是最该被每天看见的那件事。
 *
 * 分级刻意用 **warn** 而不是 fail：521 是**运维/隧道侧**的事，不是代码坏了；
 * `fail` 留给"跑旧代码/内存越界"这类代码侧问题，否则两类混在一起，"fail 0" 就失去含义。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** 起一个双端点 stub：`/api/health` 给最小合法 health，`/pub` 给指定状态码 */
async function withStub<T>(publicStatus: number, fn: (base: string) => Promise<T>): Promise<T> {
  const server = http.createServer((req, res) => {
    if (req.url?.startsWith('/pub')) {
      res.writeHead(publicStatus, { 'content-type': 'text/plain', 'cf-ray': 'abc1234-AMS' });
      res.end('origin down');
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({
      ok: true,
      pid: 1,
      uptime: 3600,
      buildId: 'stub-build',
      staleBuild: false,
      memory: { rssMb: 100, heapUsedMb: 50 },
      disk: { freeMb: 5000, usedPct: 30 },
    }));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    return await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
}

async function runPatrol(base: string, extraEnv: Record<string, string> = {}) {
  const { stdout } = await execFileAsync(
    process.execPath,
    ['scripts/health_patrol.mjs', '--url', `${base}/api/health`, '--json'],
    {
      maxBuffer: 16 * 1024 * 1024,
      timeout: 180_000,
      env: {
        ...process.env,
        PATROL_PUBLIC_URL: `${base}/pub`,
        PATROL_EVIDENCE_NAME: 'tests/fixtures/_audit_b5112/patrol.json'.replace(/\//g, '/'),
        ...extraEnv,
      },
    },
  );
  return JSON.parse(stdout.slice(stdout.indexOf('{')));
}

describe('B5112 巡检必须看得见“公网打不开”', () => {
  it('① 公网 521 ⇒ warn `public_unreachable_cf`，并点明“不是应用返回的”', async () => {
    await withStub(521, async (base) => {
      const j = await runPatrol(base);
      const hit = (j.results ?? []).find((r: { code: string }) => r.code === 'public_unreachable_cf');
      expect(hit, JSON.stringify((j.results ?? []).map((r: { code: string }) => r.code))).toBeTruthy();
      expect(hit.level).toBe('warn');            // 不是 fail（那类留给代码侧）
      expect(hit.detail).toContain('521');
      expect(hit.detail).toContain('不是应用返回的');
      expect(hit.hint).toContain('Restart-Service Cloudflared');
      // 本机健康仍然要正常上报（两条判据互不干扰）
      expect((j.results ?? []).some((r: { code: string; level: string }) => r.code === 'collected' && r.level === 'ok')).toBe(true);
    });
  });

  it('② 公网 200 ⇒ ok `public_reachable`（带 POP）', async () => {
    await withStub(200, async (base) => {
      // 让 /pub 回 200：stub 的 publicStatus 已经决定
      const j = await runPatrol(base);
      const hit = (j.results ?? []).find((r: { code: string }) => r.code === 'public_reachable');
      expect(hit).toBeTruthy();
      expect(hit.level).toBe('ok');
      expect(hit.detail).toContain('200');
    });
  });

  it('③ 反证·`PATROL_SKIP_PUBLIC=1` ⇒ na `public_skipped`（离线环境不假红）', async () => {
    await withStub(521, async (base) => {
      const j = await runPatrol(base, { PATROL_SKIP_PUBLIC: '1' });
      const hit = (j.results ?? []).find((r: { code: string }) => r.code === 'public_skipped');
      expect(hit).toBeTruthy();
      expect(hit.level).toBe('na');
      expect((j.results ?? []).some((r: { code: string }) => r.code === 'public_unreachable_cf')).toBe(false);
    });
  });

  it('④ 源码口径：只对 520–524 用 `public_unreachable_cf`，其余状态用 `public_unreachable`', () => {
    const src = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(src).toContain('[520, 521, 522, 523, 524].includes(pr.status)');
    expect(src).toContain("add('warn', 'public_unreachable_cf'");
    expect(src).toContain("add('warn', 'public_unreachable',");
    // 不许把公网问题记成 fail（会与代码侧 fail 混淆）
    expect(src).not.toContain("add('fail', 'public_");
  });
});
