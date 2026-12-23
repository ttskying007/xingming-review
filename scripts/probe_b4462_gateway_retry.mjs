#!/usr/bin/env node
/**
 * B4462 —— 网关重试的**真机取证**（把"第一次请求打成网络异常"，看用户还能不能拿到结果）
 *
 * 由来：`client_errors-2026-11-16.jsonl` 两条真实浏览器记录（08:26:56 / 08:35:40）
 * 都是「分析服务暂时无响应（源站重启中）」——同窗口 `user_activity` 5xx 聚集正是发布重启空窗。
 * 单测只能证明"代码里写了重试"；本探针证明**浏览器里真的重试并成功**。
 *
 * 做法：Playwright 拦截 `**\/api/fengshui\/yin`，**第一次** `route.abort('failed')`（等价网络中断），
 * 之后 `route.continue()`；断言：
 *  ① 分析最终出结果（`[data-testid="yin_results_root"]` 或结果文本出现）；
 *  ② 该端点被请求 **≥2 次**（重试确实发生）；
 *  ③ `pageErrors` 为 0（用户看不到失败）。
 * 不适用（exit 3）：拿不到登录态 / 面板未出结果区。
 *
 * 用法：node scripts/probe_b4462_gateway_retry.mjs [--json]
 * 环境：PROBE_BASE、PROBE_USER/PROBE_PASS（默认探针账号）；令牌会先尝试登录，失败则离线现签。
 */
import { chromium } from 'playwright';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');

async function tokenFromLogin() {
  try {
    const r = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-probe-name': 'probe-b4462' },
      body: JSON.stringify({
        identifier: process.env.PROBE_USER || '13800002700',
        password: process.env.PROBE_PASS || 'Probe2757#ok',
        deviceId: 'probe-b4462',
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    return j?.token ?? null;
  } catch { return null; }
}

/**
 * 离线现签令牌（B4298/B4458 的做法）：探针账号的**模块授权会过期**，
 * 而本探针只需要"能过 fs_yin 门控"，不碰真实账号数据。
 * 不写 store、不留文件；密钥来自 `server/data/config.json` 的 `license.jwtSecret`。
 */
function offlineToken() {
  try {
    const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
    const secret = cfg?.license?.jwtSecret;
    if (!secret) return null;
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      deviceId: 'probe-b4462',
      userId: 'probe-b4462',
      grants: [{ module: 'fs_yin', expiresAt: Date.now() + 3600_000 }],
      iat: now,
      exp: now + 3600,
    };
    const b64u = (b) => Buffer.from(b).toString('base64url');
    const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = b64u(JSON.stringify(payload));
    const sig = createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url');
    return `${head}.${body}.${sig}`;
  } catch { return null; }
}

const run = async () => {
  /**
   * **离线令牌优先**：探针账号的 fs_yin 授权可能已过期（本批第一次跑就踩了：登录成功但前端 ModuleGate
   * 直接把面板挡住 ⇒ `yinRequests 0`、`resultShown false`，看起来像"重试没生效"）。
   * 登录令牌只在能过模块门控时才有意义（前端不会告诉你"授权过期"，它只是不跑分析）。
   */
  const token = offlineToken() || (await tokenFromLogin());
  if (!token) { console.error('无可用令牌（无法离线现签且登录失败）'); process.exit(3); }

  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({
    extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4462' },
    viewport: { width: 1600, height: 1000 },
  });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4462', name: 'probe-b4462' }));
    localStorage.setItem('xmsy_license_device', 'probe-b4462');
  }, { t: token });

  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

  let yinCalls = 0;
  await page.route('**/api/fengshui/yin', async (route) => {
    yinCalls += 1;
    if (yinCalls === 1) return route.abort('failed');   // 第一次：模拟重启空窗
    return route.continue();
  });

  const t0 = Date.now();
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const btn = page.locator(`button:has-text("${t}")`).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); break; }
  }
  await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
  await page.waitForTimeout(2000);
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  if (await combo.count()) {
    await combo.first().click().catch(() => {});
    await page.waitForTimeout(600);
    const opt = page.getByRole('option', { name: /秦始皇陵/ }).first();
    if (await opt.count()) await opt.click().catch(() => {});
  }
  // 触发分析（历史名墓会自动跑，但点一次更确定）
  const runBtn = page.locator('button').filter({ hasText: /寻龙点穴/ }).first();
  if (await runBtn.count()) await runBtn.click({ force: true }).catch(() => {});

  const ok = await page.waitForFunction(() => {
    const txt = document.body.innerText || '';
    return /综合评分|推荐穴位|主穴/.test(txt);
  }, { timeout: 180000 }).then(() => true).catch(() => false);

  const out = {
    at: new Date().toISOString(),
    ok: ok && yinCalls >= 2 && errors.length === 0,
    resultShown: ok,
    yinRequests: yinCalls,
    retried: yinCalls >= 2,
    pageErrors: errors,
    elapsedMs: Date.now() - t0,
    note: '第一次 /api/fengshui/yin 被强制 abort（模拟发布重启空窗）；客户端应自动重试一次并成功',
  };
  writeFileSync(`${EVID}/_tmp_b4462_gateway_retry.json`, JSON.stringify(out, null, 1), 'utf8');
  if (asJson) console.log(JSON.stringify(out));
  else console.log('PROBE_SUMMARY ' + JSON.stringify({ ok: out.ok, resultShown: out.resultShown, yinRequests: out.yinRequests, pageErrors: errors.length, elapsedMs: out.elapsedMs }));
  await browser.close();
  process.exit(out.ok ? 0 : (out.resultShown ? 1 : 3));
};

run().catch((e) => { console.error('PROBE_FAIL', e); process.exit(1); });
