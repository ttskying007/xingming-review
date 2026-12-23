#!/usr/bin/env node
/**
 * B5037 —— **有界预取的端到端验证**（B5036 留下的唯一未验证项）
 *
 * B5036 的坑：拿热点地块（秦始皇陵）测，浏览器 IDB + 服务端 OSM 缓存都命中 ⇒ 取数 <6s，上限没碰到。
 * 本探针**不依赖地块冷热**：用 `page.route` 把 `/api/geo/overpass-proxy` **人为延迟 10s**
 * （B4224 用过同一手法验证进度文案），于是"上游很慢"变成确定性条件。
 *
 * 观测点（都从真实网络与真实响应里取，不猜字段）：
 *   ① POST /api/fengshui/yin 的 **请求体** `clientTimings.prefetchMs`（B4223 起上报）
 *   ② 响应 `results[0].details.osmFailedParts` / `osmDegraded`
 * 判据：`VITE_YIN_PREFETCH_TIMEOUT_MS=6000` 构建下 ⇒ `prefetchMs ≤ 8000` 且 `osmFailedParts` 非空。
 *      `=0`（默认）构建下 ⇒ 探针给 exit 3（不适用）并说明"当前构建未启用有界预取"。
 *
 * 退出码：0 通过；1 不通过；3 不适用。
 */
import { chromium } from 'playwright';
import { installOfflineProbeAuth, resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const DELAY_MS = Number(process.env.PROBE_OSM_DELAY_MS || 10_000);
const EXPECT_CAP_MS = Number(process.env.PROBE_EXPECT_CAP_MS || 6000);
installOfflineProbeAuth();
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-b5037', modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({
  extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b5037' },
  viewport: { width: 1400, height: 900 },
});
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5037', name: 'probe-b5037' }));
  localStorage.setItem('xmsy_license_device', 'probe-b5037');
}, { t: cred.token });

const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

/** 人为让 OSM 代理变慢（只影响主线程 fetch，预取正是在主线程发起） */
let routeHits = 0;
await page.route('**/api/geo/overpass-proxy*', async (route) => {
  routeHits += 1;
  await new Promise((r) => setTimeout(r, DELAY_MS));
  await route.abort().catch(() => {});   // 慢且失败 —— 与"上游抖动"等价
});

let prefetchMs = null;
let reportBody = null;
page.on('request', (req) => {
  if (!req.url().includes('/api/fengshui/yin') || req.method() !== 'POST') return;
  try {
    const b = JSON.parse(req.postData() || '{}');
    const ct = b?.clientTimings;
    if (ct && typeof ct.prefetchMs === 'number') prefetchMs = ct.prefetchMs;
  } catch { /* ignore */ }
});
page.on('response', async (res) => {
  if (!res.url().includes('/api/fengshui/yin') || res.status() !== 200) return;
  try { reportBody = await res.json(); } catch { /* ignore */ }
});

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
for (const t of ['我知道了', '知道了']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
/** 清缓存：避免"热点地块 + 本地缓存"让预取秒回（B5036 的教训） */
await page.evaluate(async () => {
  try {
    const dbs = (await indexedDB.databases?.()) ?? [];
    for (const d of dbs) if (d?.name) indexedDB.deleteDatabase(d.name);
  } catch { /* ignore */ }
  const kill = [];
  for (let i = 0; i < localStorage.length; i += 1) { const k = localStorage.key(i); if (k && /cache|report|result|analysis|osm/i.test(k)) kill.push(k); }
  for (const k of kill) localStorage.removeItem(k);
}).catch(() => {});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
await page.waitForTimeout(2500);
const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
if (await combo.count()) {
  await combo.first().click().catch(() => {});
  await page.waitForTimeout(600);
  await page.getByRole('option', { name: new RegExp(process.env.PROBE_TOMB || '秦始皇陵') }).first().click().catch(() => {});
}
for (let i = 0; i < 240 && !reportBody; i += 1) await page.waitForTimeout(1000);
await browser.close();

const det = reportBody?.results?.[0]?.details ?? {};
const failedParts = det.osmFailedParts ?? null;
const degraded = det.osmDegraded ?? null;
const out = {
  at: new Date().toISOString(),
  expectCapMs: EXPECT_CAP_MS,
  osmDelayMs: DELAY_MS,
  routeHits,
  prefetchMs,
  failedParts,
  osmDegraded: degraded,
  pageErrors: errors,
  ok: null,
};
out.ok = prefetchMs !== null && prefetchMs <= EXPECT_CAP_MS + 2000 && Array.isArray(failedParts) && failedParts.length > 0 && errors.length === 0;
console.log(JSON.stringify(out, null, 1));

if (prefetchMs === null) {
  console.log('PROBE SKIP: 没拿到 clientTimings.prefetchMs（该构建可能未启用/未上报）');
  process.exit(3);
}
if (routeHits === 0) {
  console.log('PROBE SKIP: 没有任何 OSM 代理请求被拦到（预取可能命中缓存）');
  process.exit(3);
}
console.log(out.ok ? 'PROBE OK: 有界预取生效（prefetchMs ≤ 上限 + 2s，且降级部件非空）' : 'PROBE FAIL: 见上方读数');
process.exit(out.ok ? 0 : 1);
