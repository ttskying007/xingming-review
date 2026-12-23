/**
 * B3832/B3833 — 真实浏览器：**同一会话能不能再算一次？**（客户端 304 是否可达）
 *
 * 背景：B3832 给 `remoteCalculate` 加了"最近一次 {sig, etag, report}" 的条件请求（304 复用对象）。
 * 但客户端缓存要生效，前提是**同一页面会话能对同一份 params 再发一次请求**。
 *
 * 本探针只做两件可证伪的事：
 *   ① 点一次「排盘」→ 记录 `/api/calculate` 响应码与 ETag；
 *   ② 分析完成后查找"再次排盘"的入口（`#calculate_btn` 是否还在 / 是否有"重新排盘"类按钮）。
 * 若入口不存在 ⇒ 客户端 304 **不可达**，退出码 3（不适用），并把结论写进证据文件。
 *
 * 写操作提示：会点「排盘」（前端会把结果存进服务端历史）。仅本机；非本机需 `PROBE_ALLOW_WRITE=1`。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const IS_LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
if (!IS_LOCAL && process.env.PROBE_ALLOW_WRITE !== '1') {
  console.log(JSON.stringify({ ok: false, reason: '写操作探针仅限本机（会点排盘）', base: BASE }));
  process.exit(2);
}

const cred = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3832' }),
})).json();

const browser = await chromium.launch({
  executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe',
  headless: true,
});
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(({ token, user }) => {
  localStorage.setItem('xmsy_license_token', token);
  localStorage.setItem('xmsy_license_user', JSON.stringify(user));
  localStorage.setItem('xmsy_license_device', 'probe-b3832');
}, { token: cred.token, user: cred.user });

const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));

const hits = [];
page.on('response', (r) => {
  if (!r.url().includes('/api/calculate') || r.request().method() !== 'POST') return;
  const h = r.headers();
  hits.push({ status: r.status(), etag: h.etag ?? null, contentLength: h['content-length'] ?? null });
});

await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForTimeout(2500);
for (const t of ['我知道了', '知道了', '关闭']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}

const btn = page.locator('#calculate_btn').first();
const btnBefore = await btn.count();
if (!btnBefore) {
  const out = { url: BASE, applicable: false, reason: '未找到 #calculate_btn（面板结构变化？）' };
  fs.writeFileSync('docs/evidence/_tmp_b3832_client_304.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out));
  await browser.close();
  process.exit(1);
}

const respP = page.waitForResponse((r) => r.url().includes('/api/calculate') && r.request().method() === 'POST', { timeout: 300000 }).catch(() => null);
const t0 = Date.now();
await btn.evaluate((el) => el.click());
const resp = await respP;
const firstMs = Date.now() - t0;
if (resp && resp.status() !== 304) await resp.body().catch(() => null);
await page.waitForTimeout(2500);

// ② 分析之后：还有没有"再算一次"的入口？
const after = await page.evaluate(() => {
  const btnNow = !!document.querySelector('#calculate_btn');
  const reRunCandidates = [...document.querySelectorAll('button')]
    .map((b) => (b.textContent || '').trim())
    .filter((t) => t && /重新排盘|重新分析|再次排盘|重新计算|清空报告|再看一次/.test(t));
  return { calculateBtn: btnNow, reRunCandidates };
});

const out = {
  url: BASE,
  firstRequest: { status: resp?.status() ?? 0, ms: firstMs, etag: hits[0]?.etag ?? null },
  repeatEntry: {
    calculateBtnAfterAnalysis: after.calculateBtn,
    reRunCandidates: after.reRunCandidates,
    reachable: after.calculateBtn || after.reRunCandidates.length > 0,
  },
  hits,
  pageErrors: pageErrors.slice(0, 3),
  applicable: after.calculateBtn || after.reRunCandidates.length > 0,
  verdict: (after.calculateBtn || after.reRunCandidates.length > 0)
    ? '同一会话可再算一次 ⇒ 客户端 304 可达（请用 B3832 锁验证命中）'
    : '分析后输入面板被报告替换、无"重新排盘"入口 ⇒ 客户端 304 **当前不可达**（能力就绪、入口缺失）',
};
fs.writeFileSync('docs/evidence/_tmp_b3832_client_304.json', JSON.stringify(out, null, 1));
await page.screenshot({ path: 'docs/evidence/_tmp_b3832_client_304.png' });
console.log(JSON.stringify({ first: out.firstRequest, repeatEntry: out.repeatEntry, verdict: out.verdict }));
await browser.close();
process.exit(out.applicable ? 0 : 3);
