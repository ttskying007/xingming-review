/**
 * B3709/B3714 探针：**API 入参健壮性扫描**（四轮，任何违规 → exit 1）
 *
 * 由来：今晚用同一个扫描器换了四个维度，连续挖出四批"入参处理错误"：
 *   ① 缺字段       → `/api/analyze/fengshui {}` 500（`reading 'schools'`）、`/api/analyze/qimen {}` 500（`reading '0'`）
 *   ② 值非法       → `birthDateTime:"bad"` 四处 500；`"2024-13-45 99:99"` 竟然 **200**
 *   ③ 坐向非法     → `sitting:'abc'` **200 + 42KB 报告**（引擎 `|| '坎'` 静默默认）
 *   ④ 坐标越界     → `latitude:999` **200**（真算了一遍阴宅）
 * 这些都属于"用户能触发、但结果不可信"的失败。本探针把四轮变成**能自己失败的命令**：
 *
 *   A 轮 缺字段      ：必须 4xx（5xx = 把入参问题报成服务端故障）
 *   B 轮 值非法      ：必须 400（200 = 悄悄算出一份错报告；5xx = 同上）
 *   C 轮 合法边界    ：必须 2xx（证明 B 轮不是"一律拒绝"——`0` 度数 / `(0,0)` 坐标 / 闰日都要能过）
 *
 * 用法：
 *   node scripts/probe_b3709_post_endpoints_sweep.mjs                 # 打本机 3000
 *   PROBE_BASE=https://xm365.top node scripts/probe_b3709_post_endpoints_sweep.mjs
 *   PROBE_ROUNDS=A,B node …                                           # 只跑部分轮次
 *   PROBE_OUT=…（默认 docs/evidence/_tmp_b3714_api_input_sweep.json）
 */
import fs from 'node:fs';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const USER = process.env.PROBE_USER || '13800002700';
const PASS = process.env.PROBE_PASS || 'Probe2757#ok';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b3714_api_input_sweep.json';
const ROUNDS = (process.env.PROBE_ROUNDS || 'A,B,C').split(',').map((s) => s.trim()).filter(Boolean);

/** A 轮：缺字段（`{}`）——期望 4xx */
const ROUND_A = [
  '/api/analyze', '/api/analyze/ziwei', '/api/analyze/bazi', '/api/analyze/qimen', '/api/analyze/qizheng',
  '/api/analyze/shaozi', '/api/analyze/tieban', '/api/analyze/huangji', '/api/analyze/cross-validation',
  '/api/analyze/fengshui', '/api/calculate', '/api/rectify-time', '/api/couple-analysis',
  '/api/fengshui/yin', '/api/fengshui/yang', '/api/interpret', '/api/verify', '/api/diagnose', '/api/roundtable',
].map((p) => ({ path: p, body: {}, expect: '4xx' }));

/** B 轮：值非法——期望 400（允许 422） */
const ROUND_B = [
  { path: '/api/analyze', body: { birthDateTime: 'not-a-date' } },
  { path: '/api/analyze', body: { birthDateTime: '2024-13-45 99:99' } },      // 曾经 200
  { path: '/api/analyze/ziwei', body: { birthDateTime: 'bad' } },
  { path: '/api/analyze/bazi', body: { birthDateTime: 'bad' } },
  { path: '/api/analyze/qizheng', body: { birthDateTime: 'bad' } },
  { path: '/api/analyze', body: { birthDateTime: '1990-05-20 08:30', longitude: 999 } },
  { path: '/api/analyze/qizheng', body: { birthDateTime: '1990-05-20 08:30', latitude: -999 } },
  { path: '/api/fengshui/yin', body: { latitude: 999, longitude: 999 } },     // 曾经 200
  { path: '/api/fengshui/yang', body: { sitting: 'abc', facing: {} } },        // 曾经 200 + 42KB
  { path: '/api/fengshui/yang', body: { sitting: '子', facing: '午', sittingDegree: 400 } },
  { path: '/api/fengshui/yang', body: { sitting: '子', facing: '子' } },
  { path: '/api/analyze/qimen', body: { year: '2024', month: 6, day: 15, hour: 10 } },
].map((c) => ({ ...c, expect: '400' }));

/** C 轮：合法边界——期望 2xx（防 B 轮变成"一审全拒"） */
const ROUND_C = [
  { path: '/api/analyze', body: { birthDateTime: '1990-05-20 08:30' } },       // 缺坐标 → 默认 120/30
  { path: '/api/analyze', body: { birthDateTime: '2000-02-29 00:00' } },       // 闰日
  { path: '/api/analyze/ziwei', body: { birthDateTime: '1990/5/20 8:30' } },    // 非标准写法但合法
  { path: '/api/analyze/qimen', body: { year: 2024, month: 6, day: 15, hour: 10 } },
  { path: '/api/fengshui/yang', body: { sitting: '子', facing: '午' } },
  { path: '/api/fengshui/yang', body: { sitting: '子', facing: '午', sittingDegree: 0 } },  // 0 度合法
  { path: '/api/fengshui/yang', body: { sitting: '子山', facing: '午向' } },    // 常见写法
].map((c) => ({ ...c, expect: '2xx' }));

const ALL = { A: ROUND_A, B: ROUND_B, C: ROUND_C };

// B3714：**自检模式**——故意塞一条注定违规的期望，用来证明"这个探针真的会失败"
/**
 * （`PROBE_SELFTEST=1`：对**一个不存在的路径**发 POST → 404，而期望是 400 → 必违规 → exit 1。）
 *
 * B4348 —— 原先这里打的是 `POST /api/health`（它只有 GET）⇒ **每次跑锁都在日志里留一条
 * `POST /api/health 404`**，读起来像"健康检查端点坏了"。现改成一个**自解释的探针路径**，
 * 并在日志窗里按路径归为探针（`/api/__selftest`）。
 */
if (process.env.PROBE_SELFTEST === '1') {
  ALL.A = [...ALL.A, { path: '/api/__selftest_should_404', body: {}, expect: '400' }];
}

async function login() {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: USER, password: PASS, deviceId: 'probe-b3714' }),
  });
  const j = await r.json().catch(() => ({}));
  return { token: j.token || j.accessToken, status: r.status };
}

function verdict(expect, status) {
  if (expect === '4xx') return typeof status === 'number' && status >= 400 && status < 500;
  if (expect === '400') return status === 400 || status === 422;
  if (expect === '2xx') return typeof status === 'number' && status >= 200 && status < 300;
  return false;
}

const { token, status: loginStatus } = await login();
// B3740：**自报探针身份**。本脚本故意发缺字段/非法值，必然产生大量 4xx
// （实测一天 463 条），一旦撞出 5xx，`verify:prod` 第⑥条就会变红。
// 服务端只认显式自报（`x-probe-name`），不认裸 `node` UA（三方对接也是 node UA）。
const H = {
  'content-type': 'application/json',
  'x-probe-name': process.env.PROBE_NAME || 'b3709-sweep',
  ...(token ? { authorization: `Bearer ${token}` } : {}),
};

const rows = [];
for (const round of ROUNDS) {
  for (const c of ALL[round] ?? []) {
    const t0 = Date.now();
    let status = 'ERR';
    let body = '';
    try {
      const r = await fetch(BASE + c.path, { method: 'POST', headers: H, body: JSON.stringify(c.body) });
      status = r.status;
      const txt = (await r.text()).slice(0, 200);
      if (!verdict(c.expect, status)) body = txt;
    } catch (e) {
      body = String(e).slice(0, 120);
    }
    rows.push({ round, path: c.path, body: c.body, expect: c.expect, status, ms: Date.now() - t0, ...(body ? { resp: body } : {}) });
  }
}

const violated = rows.filter((r) => !verdict(r.expect, r.status));
const result = {
  at: new Date().toISOString(), base: BASE, loginStatus,
  rounds: ROUNDS, checked: rows.length, violated: violated.length, rows,
};

try {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(result, null, 1), 'utf8');
} catch { /* 证据写不进去不影响判定 */ }

console.log(JSON.stringify({
  checked: result.checked,
  violated: result.violated,
  byRound: ROUNDS.map((r) => `${r}:${rows.filter((x) => x.round === r).length}`).join(' '),
}));
if (violated.length) {
  console.error('❌ 入参健壮性违规：');
  for (const v of violated) console.error(`   [${v.round}] ${v.path} ${JSON.stringify(v.body)} → ${v.status}（期望 ${v.expect}）${v.resp ? ' :: ' + v.resp : ''}`);
  process.exit(1);
}
const LABEL = { A: '缺字段 4xx', B: '值非法 400', C: '合法边界 2xx' };
console.log(`✅ 全部符合预期（${ROUNDS.map((r) => LABEL[r] ?? r).join(' / ')}）`);
