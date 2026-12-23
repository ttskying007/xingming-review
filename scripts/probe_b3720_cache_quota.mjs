/**
 * B3720 探针：**本地报告缓存到底吃掉多少配额**（先量，别猜）
 *
 * 背景：一份完整报告约 11.5M 字符（periodReading 4.4M + lifecycleReport 3.5M）。
 * `PersistentCache.MAX_ENTRIES = 500` 但**没有字节预算** —— 若每条 ~20MB，500 条就是 ~10GB，
 * 用户（尤其是命例库重度用户）迟早撞配额，而 `set()` 失败是静默的（catch 掉）。
 *
 * 本探针在真实浏览器里：清空缓存 → 跑一次分析 → 读 `navigator.storage.estimate()` 与 IDB 条目大小。
 */
import { chromium } from 'playwright';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const BROWSER = process.env.PROBE_BROWSER || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const { token } = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3720' }),
})).json();

const browser = await chromium.launch({ executablePath: BROWSER });
const page = await browser.newPage();
await page.addInitScript((t) => {
  try {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
    localStorage.setItem('xmsy_license_device', 'probe-b3720');
  } catch { /* 忽略 */ }
}, token);
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
// **先让"build-id 变化 → 整页重载一次"发生完**（首访必有一次；
// 若不等它，后面 evaluate 会撞上导航，报 "Execution context was destroyed" —— 本探针踩过）
await page.waitForTimeout(2500);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
for (const sel of ['text=我知道了', 'text=知道了']) {
  const el = page.locator(sel).first();
  if (await el.count().catch(() => 0) && await el.isVisible().catch(() => false)) { await el.click({ timeout: 2000 }).catch(() => {}); break; }
}

const before = await page.evaluate(async () => {
  const est = await navigator.storage.estimate().catch(() => ({}));
  return { usage: est.usage ?? null, quota: est.quota ?? null };
});

// **公告模态会拦截 #calculate_btn 的点击**（z-[1900] 全屏遮罩）——必须用 evaluate 直接点，
// 否则 Playwright 点击会一直重试到超时，而"分析未开始"会被误读成"缓存没写入"（本探针踩过两次）。
await page.evaluate(() => document.querySelector('#calculate_btn')?.click());
await page.waitForFunction(() => document.body.innerText.includes('综合评分'), { timeout: 180000 });
await page.waitForTimeout(8000);   // 让 IndexedDB 写入完成

async function readCacheState() {
  return page.evaluate(async () => {
    const est = await navigator.storage.estimate().catch(() => ({}));
    const entries = await new Promise((resolve) => {
      const req = indexedDB.open('xmsy_cache');
      req.onerror = () => resolve([]);
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('computed_data')) { db.close(); resolve([]); return; }
        const store = db.transaction('computed_data', 'readonly').objectStore('computed_data');
        const keysReq = store.getAllKeys();
        keysReq.onsuccess = () => {
          const keys = keysReq.result || [];
          const all = store.getAll();
          all.onsuccess = () => resolve((all.result || []).map((r, i) => ({
            key: String(keys[i] ?? '').slice(0, 30),
            chars: JSON.stringify(r?.data ?? r).length,
            ts: r?.timestamp ?? null,
          })));
          all.onerror = () => resolve([]);
        };
        keysReq.onerror = () => resolve([]);
      };
    });
    return { usage: est.usage ?? null, quota: est.quota ?? null, entries: entries.length, sizes: entries };
  });
}

// 同页读取（分析完成后应用通常不再重载）；撞上导航就重试一次，再不行换新标签页
let after;
try {
  after = await readCacheState();
} catch (e) {
  if (!/Execution context was destroyed|navigation/i.test(String(e))) throw e;
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2000);
  try { after = await readCacheState(); } catch {
    const fresh = await browser.newPage();
    await fresh.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await fresh.waitForTimeout(1500);
    after = await fresh.evaluate(async () => {
      const est = await navigator.storage.estimate().catch(() => ({}));
      return { usage: est.usage ?? null, quota: est.quota ?? null, entries: -1, sizes: [] };
    });
  }
}
const fmt = (n) => (typeof n === 'number' ? `${(n / 1048576).toFixed(1)}MB` : String(n));
console.log(JSON.stringify({
  before: { usage: fmt(before.usage), quota: fmt(before.quota) },
  after: { usage: fmt(after.usage), quota: fmt(after.quota), entries: after.entries },
  entryChars: after.sizes.map((s) => s.chars),
  projectedAt500: typeof after.usage === 'number' && before.usage !== null && after.entries
    ? fmt((after.usage - before.usage) * 500)
    : null,
}, null, 1));
await browser.close();
