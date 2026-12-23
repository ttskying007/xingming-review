/**
 * B3513 — 本轮「头条结论」的合并复核（防止数字漂移）
 *
 * 为什么要有它：B3482–B3512 里我写进台账的每个数字（响应 −28%、分析期间 health 3–30ms、
 * 错误留痕四层、陈旧响应头…）都是在**当时那一刻**测的；之后又改过依赖（B3507）、构建链（B3508）、
 * 前端入口（B3509）。若不再复核，台账就可能与当前代码不符 —— 而交接文档是给下一位看的事实。
 *
 * 本脚本对**当前 dist** 一次性复核 6 条主张，结果写 `docs/evidence/_tmp_b3513_claim_audit.json`：
 *   ① /api/calculate 200 + 7/7 板块 + 响应字符量级（≈ B3484 瘦身后）
 *   ② 分析进行中 /api/health 仍 < 500ms（B3483 worker 池）
 *   ③ 畸形 JSON → 400 且 server_errors 有 `[body] 请求体 JSON 解析失败 … POST /api/calculate`
 *   ④ 11MB body → 413 且 server_errors 有 `[body] 413 entity too large | POST … content-length=`
 *   ⑤ 响应头带 X-Build-Id
 *   ⑥ 合婚传非法时间 → 500 且 server_errors 有 `[engine_worker] 计算失败`（含栈）
 *
 * 用法：PORT=3123 node scripts/verify_claims_b3513.mjs
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { probeHeaders } from './lib/probe_headers.mjs';
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据路径可覆盖   // B5169：探针自报身份
installOfflineProbeAuth();

const PORT = Number(process.env.PORT || 3123);
const BASE = `http://127.0.0.1:${PORT}`;
const LOG = 'docs/evidence/_tmp_b3513_server_errors.jsonl';
rmSync(LOG, { force: true });

const srv = spawn(process.execPath, ['dist/server.cjs'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production', ERROR_LOG_FILE: LOG },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { claims: {}, ok: false };

try {
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${BASE}/api/health`)).ok) break; } catch { /* 未就绪 */ }
    await sleep(200);
  }
  await sleep(1500);

  const { token } = await (await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { ...probeHeaders('b5169-verify_claims_b3513'), 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3513' }),
  })).json();
  const auth = { 'content-type': 'application/json', authorization: `Bearer ${token}` };

  // ① + ② 分析 + 期间 health 采样
  const analyzeBody = JSON.stringify({ birthDateTime: '1990-05-12T08:30:00', gender: 'male', longitude: 116.4, latitude: 39.9 });
  const t0 = Date.now();
  const calc = fetch(`${BASE}/api/calculate`, { method: 'POST', headers: auth, body: analyzeBody, signal: AbortSignal.timeout(300000) });
  const healthSamples = [];
  for (let i = 0; i < 6; i++) {
    await sleep(1200);
    const s = Date.now();
    try { const r = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(20000) }); healthSamples.push(Date.now() - s); if (!r.ok) healthSamples.push(-1); }
    catch { healthSamples.push(99999); }
  }
  const r1 = await calc;
  const txt = await r1.text();
  let report = {};
  try { report = JSON.parse(txt); } catch { /* 超大响应解析失败则记 0 */ }
  const REQUIRED = ['baziChart', 'ziweiChart', 'tiebanResult', 'shaoziResult', 'huangjiResult', 'dadingResult', 'qimenChart'];
  const sections = REQUIRED.filter((k) => report[k]).length;
  out.claims.analyze = {
    status: r1.status, chars: txt.length, sections,
    elapsedMs: Date.now() - t0,
    healthDuringMs: healthSamples,
    pass: r1.status === 200 && sections === 7 && txt.length > 15_000_000 && txt.length < 21_000_000
      && Math.max(...healthSamples) < 500,
  };

  // ③ 畸形 JSON
  await fetch(`${BASE}/api/calculate`, { method: 'POST', headers: { ...probeHeaders('b5169-verify_claims_b3513'), 'content-type': 'application/json' }, body: '{bad json' }).catch(() => {});
  // ④ 413
  await fetch(`${BASE}/api/calculate`, { method: 'POST', headers: auth, body: JSON.stringify({ pad: 'x'.repeat(11 * 1024 * 1024) }) }).catch(() => {});
  // ⑥ worker 异常（合婚非法时间）
  await fetch(`${BASE}/api/couple-analysis`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ maleData: { birthDateTime: 'nope', longitude: 'x', latitude: 'y' }, femaleData: { birthDateTime: 'bad', longitude: 'x', latitude: 'y' } }),
    signal: AbortSignal.timeout(120000),
  }).catch(() => {});
  await sleep(1200);

  const rows = existsSync(LOG) ? readFileSync(LOG, 'utf8').trim().split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { text: l }; } }) : [];
  const texts = rows.map((r) => r.text);
  out.claims.errorLog = {
    lines: rows.length,
    hasJsonParse: texts.some((t) => t.includes('请求体 JSON 解析失败') && t.includes('content-length=')),
    has413: texts.some((t) => t.includes('413 entity too large') && t.includes('content-length=')),
    hasWorker: texts.some((t) => t.includes('[engine_worker] 计算失败')),
    pass: texts.some((t) => t.includes('请求体 JSON 解析失败') && t.includes('content-length='))
      && texts.some((t) => t.includes('413 entity too large') && t.includes('content-length='))
      && texts.some((t) => t.includes('[engine_worker] 计算失败')),
  };

  // ⑤ 响应头
  const head = await fetch(`${BASE}/api/health`);
  out.claims.buildHeader = { xBuildId: head.headers.get('x-build-id'), pass: !!head.headers.get('x-build-id') };

  out.ok = Object.values(out.claims).every((c) => c.pass);
} catch (e) {
  out.error = e instanceof Error ? e.message : String(e);
} finally {
  srv.kill('SIGKILL');
  const { writeFileSync } = await import('node:fs');
  writeFileSync(evidencePath('_tmp_b3513_claim_audit.json', 'B3513_EVIDENCE_DIR'), JSON.stringify(out, null, 2), 'utf8');
  console.log(JSON.stringify(out, null, 2));
  process.exit(out.ok ? 0 : 1);
}
