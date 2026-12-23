/**
 * B3573 — `/api/imagery/analyze` 瓦片取数：**串行 vs 有界并发** A/B（同一份代码，只改 env）
 *
 * 日志证据（`user_activity`）：该端点正常 3–6s，但多次 **52–58s**
 * （10-21 16:22 真实用户 **58.1s**、10-22 15:26 真实用户 **54.6s**、10-22 02:54 探针 55.6s）。
 * 原实现 grid²（最多 9）瓦片**串行** `await getTile` → 冷缓存 + 上游慢时 9×6s ≈ 54s，与实测吻合。
 *
 * 验证方式：起 dist，`TILE_PROXY_CACHE_DIR` 指向**每次全新的临时目录**（保证冷缓存），
 * `IMAGERY_TILE_CONCURRENCY=1`（等价串行）与 `=3`（新默认）各打一次同一个点位，比较耗时与结果一致性。
 *
 * 用法：node scripts/probe_b3573_imagery_parallel.mjs
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.PROBE_PORT ?? 3187);
const BASE = process.env.PROBE_BASE || `http://127.0.0.1:${PORT}`;
const OWN = !process.env.PROBE_BASE;
const POINT = { lat: Number(process.env.PROBE_LAT ?? 24.4798), lng: Number(process.env.PROBE_LNG ?? 118.0894), zoom: 18, grid: 3 };

const dir = mkdtempSync(join(tmpdir(), 'b3573-'));
const cfgPath = join(dir, 'config.json');
writeFileSync(cfgPath, JSON.stringify({
  license: { userEnforce: false, jwtSecret: 'b3573' + 'q'.repeat(30) },
  map: { tileProxyEnabled: true },
}), 'utf8');

const waitReady = async () => {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) })).ok) return true; } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
};

const run = async (label, concurrency) => {
  const cacheDir = join(dir, `tiles-${label}`);
  const child = OWN ? spawn(process.execPath, ['dist/server.cjs'], {
    env: {
      ...process.env,
      PORT: String(PORT),
      NODE_ENV: 'production',
      CONFIG_FILE: cfgPath,
      TILE_PROXY_CACHE_DIR: cacheDir,
      IMAGERY_TILE_CONCURRENCY: String(concurrency),
      ENGINE_WORKERS: '1',
      ERROR_LOG: '0',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  }) : null;
  let log = '';
  child?.stdout.on('data', (d) => { log += String(d); });
  child?.stderr.on('data', (d) => { log += String(d); });
  try {
    if (!(await waitReady())) throw new Error('服务未就绪');
    const qs = new URLSearchParams({ lat: String(POINT.lat), lng: String(POINT.lng), zoom: String(POINT.zoom), grid: String(POINT.grid) });
    const t0 = Date.now();
    const res = await fetch(`${BASE}/api/imagery/analyze?${qs}`, { signal: AbortSignal.timeout(120_000) });
    const ms = Date.now() - t0;
    const body = await res.json().catch(() => ({}));
    return {
      label, concurrency, status: res.status, ms,
      ok: body?.ok === true, cached: body?.cached === true,
      ratios: body?.ratios, counts: body?.counts,
      pixelSizeM: body?.pixelSizeM, tileBytes: body?.tileBytes,
      error: body?.error,
    };
  } finally {
    child?.kill('SIGKILL');
    await new Promise((r) => setTimeout(r, 400));
  }
};

const results = {};
try {
  results.serial = await run('serial', 1);
  results.parallel = await run('parallel', 3);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

const sameCounts = JSON.stringify(results.serial.counts) === JSON.stringify(results.parallel.counts);
const out = {
  at: new Date().toISOString(), base: BASE, point: POINT,
  serial: results.serial, parallel: results.parallel,
  speedup: results.serial.ms && results.parallel.ms ? +(results.serial.ms / results.parallel.ms).toFixed(2) : null,
  sameCounts,
  // 判定口径（B3573）：以**并发路径成功**为准（这正是要上线的路径）；
  // 若串行也成功则要求计数完全一致（证明"并发不改变结论"）；
  // 串行因预算超时而失败是**预期现象**（上游慢），不算缺陷。
  verdict: (results.parallel.ok
    && (results.serial.ok ? sameCounts : true)
    && results.parallel.ms <= results.serial.ms) ? 'PASS' : 'FAIL',
};
console.log(JSON.stringify(out, null, 2));
process.exit(out.verdict === 'PASS' ? 0 : 1);
