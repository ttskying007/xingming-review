/**
 * B3563 — `/api/dem/copernicus` 大而粗的 bbox 实测（基线 / 优化后 / 精度对照）
 *
 * 由来（日志窗 10-20~10-23）：真实用户请求里最慢的全是这个端点——
 *   10-20 `POST /api/dem/elevation` 21.6s(502)、`copernicus` 20.7s/46s
 *   10-21 `copernicus` 7.5s、`imagery/analyze` 58s
 *   10-22 `copernicus` 205×117 **77s（200）/ 93s（502）**、176×176 **77s**
 * 这些 bbox 覆盖 0.6–0.9°、请求网格 176×176/205×117 → **地面分辨率约 450m**，
 * 而实现里默认按**全分辨率 30m**读 COG（窗口上万像素），再把结果重采样回粗网格 —— 纯浪费。
 *
 * 本探针：对同一 bbox 分别用「强制全分辨率」与「新口径」各跑一次，记录耗时 / validRate /
 * 高程均值与差值，作为"提速是否伤害数据"的证据。
 *
 * 用法：PROBE_PORT=3165 node scripts/probe_b3563_copernicus_latency.mjs
 *      （可用 PROBE_BASE 指向已起好的实例；DEM_OVERVIEW_MIN_RES_M 控制触发阈值）
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.PROBE_PORT ?? 3165);
const BASE = process.env.PROBE_BASE || `http://127.0.0.1:${PORT}`;
const BBOX = process.env.PROBE_BBOX
  ? process.env.PROBE_BBOX.split(',').map(Number)
  : [110.02, 30.42, 110.62, 30.98];   // ~0.6° 见方（约 4 个瓦片），与日志中的大 bbox 同量级
const GRID = Number(process.env.PROBE_GRID ?? 176);

const dir = mkdtempSync(join(tmpdir(), 'b3563-'));
const spawnServer = (overviewThreshold, cacheDir) => spawn(process.execPath, ['dist/server.cjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: 'production',
    DEM_CACHE_DIR: cacheDir,
    DEM_OVERVIEW_MIN_RES_M: String(overviewThreshold),
    ENGINE_WORKERS: '1',
    ERROR_LOG: '0',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

const waitReady = async () => {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) })).ok) return true; } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
};

const run = async (label, overviewThreshold) => {
  const cacheDir = join(dir, label);
  const child = spawnServer(overviewThreshold, cacheDir);
  let log = '';
  child.stdout.on('data', (d) => { log += String(d); });
  child.stderr.on('data', (d) => { log += String(d); });
  try {
    if (!(await waitReady())) throw new Error('服务未就绪');
    const qs = new URLSearchParams({
      west: String(BBOX[0]), south: String(BBOX[1]), east: String(BBOX[2]), north: String(BBOX[3]),
      width: String(GRID), height: String(GRID),
    });
    const t0 = Date.now();
    const res = await fetch(`${BASE}/api/dem/copernicus?${qs}`, { signal: AbortSignal.timeout(180_000) });
    const ms = Date.now() - t0;
    const body = await res.json();
    const els = Array.isArray(body.elevations) ? body.elevations.filter((v) => Number.isFinite(v)) : [];
    const mean = els.length ? els.reduce((a, b) => a + b, 0) / els.length : null;
    return {
      label, threshold: overviewThreshold, status: res.status, ms,
      cache: body.cache, overview: body.overview ?? false, degraded: body.degraded ?? false,
      validRate: body.validRate, resolution: body.resolution,
      meanElevation: mean, sampleN: els.length,
      elevations: els,
      degradedLogLines: log.split('\n').filter((l) => l.includes('降级') || l.includes('readRasters')).slice(0, 2),
    };
  } finally {
    child.kill('SIGKILL');
    await new Promise((r) => setTimeout(r, 500));
  }
};

const results = {};
try {
  results.fullRes = await run('fullres', 0);        // 0 = 关闭预判 → 仍按全分辨率读（旧行为）
  results.overview = await run('overview', 120);    // ≥120m 地面分辨率 → 直接读 overview
} finally {
  rmSync(dir, { recursive: true, force: true });
}

const a = results.fullRes.elevations;
const b = results.overview.elevations;
let maxAbs = null;
let meanAbs = null;
if (a.length && a.length === b.length) {
  let m = 0;
  let mx = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    m += d;
    if (d > mx) mx = d;
  }
  meanAbs = m / a.length;
  maxAbs = mx;
}
const out = {
  at: new Date().toISOString(), base: BASE, bbox: BBOX, grid: GRID,
  fullRes: { ...results.fullRes, elevations: undefined },
  overview: { ...results.overview, elevations: undefined },
  speedup: results.fullRes.ms && results.overview.ms ? +(results.fullRes.ms / results.overview.ms).toFixed(2) : null,
  meanAbsDiffM: meanAbs, maxAbsDiffM: maxAbs,
  verdict: (results.overview.status === 200
    && results.overview.validRate >= 0.95
    && (maxAbs === null || maxAbs < 30)
    && results.overview.ms < results.fullRes.ms) ? 'PASS' : 'FAIL',
};
console.log(JSON.stringify(out, null, 2));
process.exit(out.verdict === 'PASS' ? 0 : 1);
