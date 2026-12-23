/**
 * B3580 — **只读**的生产渲染体检（不登录、不写库、不触发分析）
 *
 * 为什么需要：`smoke_prod.mjs` 跑的是**本机 dist**，而线上是同一个产物 + CF 代理 + 真配置。
 * 部署后至少该证明"线上首页能正常渲染、没有 console 错误、导航齐全"，且**不产生任何写入**。
 *
 * 断言：
 *  ① 首页 200，且**不含** `@vite/client`（生产构建）；
 *  ② 侧栏渲染出主面板入口（≥12 个）；
 *  ③ 0 pageerror / 0 console error；
 *  ④ 屏幕截图留证。
 *
 * 用法：PROBE_BASE=https://xm365.top node scripts/probe_b3580_live_render.mjs
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const HOST_TAG = /127\.0\.0\.1|localhost/.test(BASE) ? '' : '_live';
const OUT = `docs/evidence/_tmp_b3580_live_render${HOST_TAG}.json`;

const result = { at: new Date().toISOString(), base: BASE, steps: {}, errors: [] };
let browser;
try {
  const health = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(10_000) });
  const h = await health.json().catch(() => ({}));
  result.steps.health = { status: health.status, buildId: h.buildId ?? null, staleBuild: h.staleBuild ?? null, mode: h.mode ?? null, uptime: h.uptime ?? null };

  const html = await (await fetch(BASE, { signal: AbortSignal.timeout(20_000) })).text();
  result.steps.htmlBytes = html.length;
  result.steps.hasViteClient = html.includes('@vite/client');
  result.steps.title = (/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '').slice(0, 60);

  browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const page = await (await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1440, height: 900 } })).newPage();
  page.on('pageerror', (e) => result.errors.push(`pageerror: ${e.message}`.slice(0, 160)));
  page.on('console', (m) => { if (m.type() === 'error') result.errors.push(`console: ${m.text()}`.slice(0, 160)); });

  // 线上有持续的后台请求（telemetry/SSE 类），`networkidle` 永远不会到达 → 45s 超时（首版踩过）。
  // 改为 domcontentloaded + 显式等导航渲染出来。
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  await page.locator('nav button').first().waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  const ack = page.getByRole('button', { name: /我知道了/ }).first();
  if (await ack.count()) await ack.click({ force: true }).catch(() => {});
  await page.waitForTimeout(1200);

  const navTexts = (await page.locator('nav button').allTextContents()).map((t) => t.trim()).filter(Boolean);
  const uniq = [...new Set(navTexts)];
  result.steps.navCount = uniq.length;
  result.steps.navSample = uniq.slice(0, 14);
  result.steps.bodyHasAppRoot = (await page.locator('#root').count()) > 0;
  result.steps.visibleText = ((await page.locator('body').innerText().catch(() => '')) || '').replace(/\s+/g, ' ').slice(0, 160);

  await page.screenshot({ path: `docs/evidence/_tmp_b3580_live_render${HOST_TAG}.png`, fullPage: false });
} catch (e) {
  result.errors.push(`fatal: ${e?.message ?? e}`.slice(0, 200));
} finally {
  try { await browser?.close(); } catch { /* ignore */ }
}

const s = result.steps;
result.verdict = (
  s.health?.status === 200
  && s.health?.staleBuild === false
  && s.hasViteClient === false
  && s.navCount >= 12
  && s.bodyHasAppRoot === true
  && result.errors.length === 0
) ? 'PASS' : 'FAIL';
writeFileSync(OUT, JSON.stringify(result, null, 2), 'utf8');
console.log(JSON.stringify(result, null, 2));
process.exit(result.verdict === 'PASS' ? 0 : 1);
