/**
 * B4797 —— `calc_perf.jsonl` 的 `machine` 快照**端到端**取证。
 *
 * 背景（B4773 的遗留）：B4773 把行内容抽成纯函数 `buildCalcPerfRecord()` 并加了锁，
 * 但**没有任何证据证明"真实实例真的把它写进文件"** —— 而 `calc_perf.jsonl` 只记 >10s 的慢推算
 * （B3747），线上慢请求本身难复现（B4130「重跑就绿」）。
 * 实测：`server/data/calc_perf.jsonl` 最后一行停在 **2026-11-20T01:24**（B4773 部署之前），
 * 所以"文件里没 machine"看起来像"没生效"，其实是"还没有新数据" —— 两种解释必须区分开。
 *
 * 做法：起**隔离实例**（独立端口 + `CALC_PERF_SLOW_MS=1` + 临时落盘文件），真打一次
 * `POST /api/calculate`，然后读那行断言 `machine` 三字段。**不碰 3000**、不写真实台账。
 *
 * 退出码：0 通过 / 1 失败 / 2 环境不具备（dist 缺失）/ 3 不适用（登录或计算被拒）
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { offlineProbeToken } from './lib/probe_auth.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PORT = Number(process.env.PROBE_PORT || 3227);
if (PORT === 3000) {
  console.error('✗ 拒绝在 3000 端口起实例（生产端口）');
  process.exit(2);
}
const OUT = process.env.PROBE_OUT || path.join(ROOT, 'docs/evidence/_tmp_b4797_calc_perf_machine.json');

const distEntry = path.join(ROOT, 'dist/server.cjs');
if (!fs.existsSync(distEntry)) {
  console.error('✗ dist/server.cjs 不存在（先 npm run build）');
  process.exit(2);
}

const perfFile = path.join(os.tmpdir(), `calcperf-b4797-${Date.now()}.jsonl`);
const child = spawn(process.execPath, [distEntry], {
  cwd: ROOT,
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(PORT),
    CALC_PERF_SLOW_MS: '1',
    CALC_PERF_FILE: perfFile,
    ERROR_LOG: '0',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let childLog = '';
child.stdout.on('data', (b) => { childLog += b.toString(); });
child.stderr.on('data', (b) => { childLog += b.toString(); });

const cleanup = () => { try { child.kill('SIGTERM'); } catch {} };
process.on('exit', cleanup);

async function waitHealth(timeoutMs = 60_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/api/health`);
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((res) => setTimeout(res, 500));
  }
  return null;
}

const health = await waitHealth();
if (!health) {
  console.error('✗ 隔离实例未能起服务\n' + childLog.slice(-1500));
  cleanup();
  process.exit(1);
}

const token = offlineProbeToken({ deviceId: 'probe-b4797', modules: ['mingli', 'fengshui'] });
if (!token) {
  console.error('✗ 无法离线现签令牌（config.json 缺 license.jwtSecret）');
  cleanup();
  process.exit(3);
}

let calcStatus = 0;
let calcMs = 0;
try {
  const t0 = Date.now();
  const r = await fetch(`http://127.0.0.1:${PORT}/api/calculate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'x-probe': '1' },
    body: JSON.stringify({ birthDateTime: '1990-05-12 10:30', longitude: 116.4, latitude: 39.9 }),
  });
  calcStatus = r.status;
  calcMs = Date.now() - t0;
  await r.arrayBuffer();
} catch (e) {
  calcStatus = -1;
  childLog += `\n[calc] ${e}`;
}

const rows = [];
if (fs.existsSync(perfFile)) {
  for (const line of fs.readFileSync(perfFile, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); } catch {}
  }
}
const row = rows[rows.length - 1] || null;
const machine = row?.machine ?? null;
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const checks = {
  calcStatus200: calcStatus === 200,
  wroteRow: rows.length >= 1,
  hasMachineKey: !!machine && typeof machine === 'object',
  lagP95Finite: finite(machine?.lagP95Ms),
  lagMaxFinite: finite(machine?.lagMaxMs),
  /** Windows 的 `os.loadavg()` 恒 [0,0,0] ⇒ 必须写 `null`（不能把"平台不支持"记成"真空闲"） */
  load1NullOrPositive: machine?.load1 === null || (finite(machine?.load1) && machine.load1 >= 0),
  hasSegments: !!row && Object.keys(row.segments || {}).length > 0,
};

const evidence = {
  batch: 'B4797',
  at: new Date().toISOString(),
  port: PORT,
  buildId: health.buildId ?? null,
  calcStatus,
  calcMs,
  perfFile,
  rowKeys: row ? Object.keys(row) : [],
  compileMs: row?.compileMs ?? null,
  machine,
  segmentCount: row ? Object.keys(row.segments || {}).length : 0,
  checks,
  note: '隔离实例 + CALC_PERF_SLOW_MS=1；不写真实 server/data 台账',
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(evidence, null, 2), 'utf8');

const bad = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
if (calcStatus === 403 || calcStatus === 401) {
  console.log(`· 不适用：/api/calculate ${calcStatus}（模块授权/登录）`);
  cleanup();
  process.exit(3);
}
if (bad.length) {
  console.error(`✗ B4797 machine 快照未落盘：${bad.join(', ')}`);
  console.error(JSON.stringify(evidence, null, 2));
  cleanup();
  process.exit(1);
}
console.log(`✓ machine 落盘：lag p95 ${machine.lagP95Ms}ms / max ${machine.lagMaxMs}ms ｜ load1 ${JSON.stringify(machine.load1)} ｜ 段数 ${evidence.segmentCount} ｜ compile ${evidence.compileMs}ms ｜ 证据 ${path.relative(ROOT, OUT)}`);
cleanup();
process.exit(0);
