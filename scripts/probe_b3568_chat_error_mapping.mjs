/**
 * B3568 — 「服务端分类文案 → 客户端展示文案」端到端（不依赖 UI 导航）
 *
 * 为什么不用 UI 探针：AI 对话面板入口在侧栏受模块可见性/分组影响，探针里点不到（试过 role/text 均超时）。
 * 但 B3567 的实质是**纯函数对服务端响应的映射**，所以直接取**真服务端响应**再喂给**真客户端函数**，
 * 这比点击更能定位问题：如果服务端文案或客户端映射任一侧退化，这里立刻红。
 *
 * 做法：起 dist（临时 CONFIG_FILE：LLM baseUrl 指向不可达端口、userEnforce=false）
 *   → POST /api/chat（正常 context）→ 取 `{error, status, kind}`
 *   → 用 `mapChatErrorMessage` 计算用户会看到的文案 → 断言"看到的就是服务端那句"。
 *
 * 用法：node scripts/probe_b3568_chat_error_mapping.mjs
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份

const PORT = Number(process.env.PROBE_PORT ?? 3185);
const BASE = process.env.PROBE_BASE || `http://127.0.0.1:${PORT}`;
const OWN = !process.env.PROBE_BASE;
const dir = mkdtempSync(join(tmpdir(), 'b3568-'));
const cfgPath = join(dir, 'config.json');
writeFileSync(cfgPath, JSON.stringify({
  license: { userEnforce: false, jwtSecret: 'b3568' + 'z'.repeat(30) },
  llm: { provider: 'openai', baseUrl: 'http://127.0.0.1:9/v1', apiKey: 'probe-key', model: 'probe-model' },
}), 'utf8');

const child = OWN ? spawn(process.execPath, ['dist/server.cjs'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production', CONFIG_FILE: cfgPath, ENGINE_WORKERS: '1', ERROR_LOG: '0' },
  stdio: ['ignore', 'pipe', 'pipe'],
}) : null;
let boot = '';
child?.stdout.on('data', (d) => { boot += String(d); });
child?.stderr.on('data', (d) => { boot += String(d); });

const result = { at: new Date().toISOString(), base: BASE, steps: {}, verdict: 'FAIL' };
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) })).ok) { result.steps.ready = true; break; } } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  if (!result.steps.ready) throw new Error('服务未就绪');

  const t0 = Date.now();
  const res = await fetch(`${BASE}/api/chat`, {
    method: 'POST',
    headers: { ...probeHeaders('b5169-probe_b3568_chat_error_mappi'), 'content-type': 'application/json' },
    body: JSON.stringify({
      message: '一句话说明什么是命盘',
      context: { analysisResult: { inputData: { birthDateTime: '1984-12-02 10:00:00', gender: '男' } }, birthInfo: { birthDate: '1984-12-02', gender: '男' } },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  const body = await res.json().catch(() => ({}));
  result.steps.status = res.status;
  result.steps.ms = Date.now() - t0;
  result.steps.server = { error: body?.error, kind: body?.kind, retryable: body?.retryable, retryAfterMs: body?.retryAfterMs };

  // 真客户端函数（与面板同源）：src/components/panels/aiChatError.ts
  const { mapChatErrorMessage } = await import('../src/components/panels/aiChatError.ts');
  const shown = mapChatErrorMessage({ status: res.status, message: body?.error });
  result.steps.clientShown = shown;
  result.steps.clientShowsServerText = typeof body?.error === 'string' && shown === body.error;
  result.steps.clientNotRawStatus = !/^请求失败 \(5\d\d\)$/.test(shown.trim());

  result.verdict = (result.steps.ready
    && res.status >= 500
    && typeof body?.kind === 'string'
    && result.steps.clientShowsServerText
    && result.steps.clientNotRawStatus) ? 'PASS' : 'FAIL';
} catch (e) {
  result.steps.fatal = String(e?.message ?? e);
} finally {
  child?.kill('SIGKILL');
  await new Promise((r) => setTimeout(r, 300));
  rmSync(dir, { recursive: true, force: true });
}
result.bootTail = boot.slice(-200);
console.log(JSON.stringify(result, null, 2));
process.exit(result.verdict === 'PASS' ? 0 : 1);
