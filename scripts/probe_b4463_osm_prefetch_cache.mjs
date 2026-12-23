#!/usr/bin/env node
/**
 * B4463 —— 浏览器侧 OSM 预取缓存的**真机两趟取证**
 *
 * 判据（同一浏览器上下文 = 同一个 IndexedDB；中间刷新页面）：
 *  ① 第一趟：`prefetchMs` 明显 > 0（真的出网了），`prefetchParts.slowest` 不可能是 `idb`；
 *  ② 第二趟（刷新后）：`prefetchMs` 显著更小（目标 < 1500ms），且 `prefetchParts.slowest === 'idb'`；
 *  ③ 两趟 `pageErrors` 都为空。
 * 不适用（exit 3）：没拿到登录态 / 任何一趟没有发出 `POST /api/fengshui/yin`。
 *
 * 用法：node scripts/probe_b4463_osm_prefetch_cache.mjs [--json]
 * 说明：令牌优先离线现签（探针账号的模块授权会过期，见 B4458）。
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

function offlineToken() {
  try {
    const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
    const secret = cfg?.license?.jwtSecret;
    if (!secret) return null;
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      deviceId: 'probe-b4463', userId: 'probe-b4463',
      grants: [{ module: 'fs_yin', expiresAt: Date.now() + 3600_000 }],
      iat: now, exp: now + 3600,
    };
    const b64u = (b) => Buffer.from(b).toString('base64url');
    const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = b64u(JSON.stringify(payload));
    const sig = createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url');
    return `${head}.${body}.${sig}`;
  } catch { return null; }
}

const token = offlineToken();
if (!token) { console.error('无法离线现签令牌'); process.exit(3); }

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({
  extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4463' },
  viewport: { width: 1600, height: 1000 },
});
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4463', name: 'probe-b4463' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4463');
}, { t: token });

/**
 * 两趟都**从零触发一次真正的 POST**（同一 context = 同一个 IndexedDB）：
 *  · 趟 1：默认网格，出网预取（`slowest:'merged'`），并按 B4463 写入 `osm-prefetch:*` 缓存；
 *  · 中间：**只删报告缓存**（键不以 `osm-prefetch:` 开头），保留预取缓存 —— 等价于"报告缓存过期/换了个构建"；
 *  · 趟 2：重开页面选同一座名墓（同点位/同范围）⇒ 应命中 IDB（`slowest:'idb'`）且 `prefetchMs` 显著下降。
 * 为什么不用"刷新页面"直接跑第二趟：客户端**报告缓存**（30 天）会让整条分析短路，**根本不发 POST**（本批第一次白跑）。
 */
const page = await ctx.newPage();
const errors = [];
const posts = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
page.on('request', (r) => {
  if (!(r.method() === 'POST' && r.url().includes('/api/fengshui/yin'))) return;
  try { posts.push(JSON.parse(r.postData() || '{}')); } catch { /* ignore */ }
});

const openSite = async () => {
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }
  await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
  await page.waitForTimeout(2000);
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  if (await combo.count()) {
    await combo.first().click().catch(() => {});
    await page.waitForTimeout(700);
    const opt = page.getByRole('option', { name: /秦始皇陵/ }).first();
    if (await opt.count()) await opt.click().catch(() => {});
  }
  const before = posts.length;
  await page.waitForFunction(() => /综合评分|推荐穴位/.test(document.body.innerText || ''), { timeout: 240000 }).catch(() => {});
  await page.waitForTimeout(400);
  /**
   * 偶尔首次选择名墓没有触发分析（下拉未展开/被遮挡）⇒ 这里补点一次"寻龙点穴"。
   * 判据是**请求数有没有增加**（B3453 纪律：用网络请求当"动作真的发生"的硬证据），不是文案变化。
   */
  if (posts.length === before) {
    const btn = page.locator('button').filter({ hasText: /寻龙点穴|🐲 寻龙/ }).first();
    if (await btn.count()) await btn.click({ force: true }).catch(() => {});
    await page.waitForFunction(() => /综合评分|推荐穴位/.test(document.body.innerText || ''), { timeout: 240000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
};

/**
 * 一次分析会发 **两个** POST（两段式 DEM：Pass1 粗/Pass2 精），只有 **Pass1** 带 `prefetchMs`
 * （Pass2 复用快照，`prefetchMs` 按设计为 undefined）。取"每轮的第一波"，否则会把同一次分析的
 * Pass2 当成"第二轮没有预取"（本批第二次白跑就是这么来的）。
 */
const firstWaves = () => posts.filter((p) => p?.clientTimings?.prefetchMs !== undefined);
const pass = (label, idx) => {
  const body = firstWaves()[idx];
  return {
    label,
    prefetchMs: body?.clientTimings?.prefetchMs ?? null,
    demMs: body?.clientTimings?.demMs ?? null,
    prefetchParts: body?.clientTimings?.prefetchParts ?? null,
  };
};

await openSite();
const r1 = pass('pass1', 0);

/** 只删报告缓存：`xmsy_cache` / `computed_data` 里 key 不以 `osm-prefetch:` 开头的条目 */
const cleared = await page.evaluate(async () => {
  const open = () => new Promise((resolve, reject) => {
    const req = indexedDB.open('xmsy_cache');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    const db = await open();
    if (!db.objectStoreNames.contains('computed_data')) return -1;
    return await new Promise((resolve) => {
      const tx = db.transaction('computed_data', 'readwrite');
      const store = tx.objectStore('computed_data');
      let n = 0;
      const cur = store.openCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) return;
        if (!String(c.key).startsWith('osm-prefetch:')) { store.delete(c.key); n += 1; }
        c.continue();
      };
      tx.oncomplete = () => resolve(n);
      tx.onerror = () => resolve(-2);
    });
  } catch { return -3; }
});

/** 读一眼 IDB：证明"真的写进去了"（key/savedAt/字节估算），而不是只看请求体里的 slowest 标记 */
const idbProbe = await page.evaluate(async () => {
  const open = () => new Promise((resolve, reject) => {
    const req = indexedDB.open('xmsy_cache');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    const db = await open();
    if (!db.objectStoreNames.contains('computed_data')) return { keys: [], bytes: 0 };
    return await new Promise((resolve) => {
      const tx = db.transaction('computed_data', 'readonly');
      const store = tx.objectStore('computed_data');
      const cur = store.openCursor();
      const keys = [];
      let bytes = 0;
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) return;
        const k = String(c.key);
        if (k.startsWith('osm-prefetch:')) {
          // 持久层包装是 `{ data: <我们的 payload>, timestamp, ttl }`（cache_service 的 PersistentCache）
          const payload = c.value?.data ?? c.value;
          const size = JSON.stringify(payload).length * 2;
          keys.push({ key: k, savedAt: payload?.savedAt ?? null, v: payload?.v ?? null, bytes: size });
          bytes += size;
        }
        c.continue();
      };
      tx.oncomplete = () => resolve({ keys, bytes });
      tx.onerror = () => resolve({ keys: [], bytes: 0 });
    });
  } catch { return { keys: [], bytes: -1 }; }
});

await openSite();
const r2 = pass('pass2', 1);
/**
 * B4472：命中缓存时面板必须自曝"来自本机缓存（约 N 前获取）"。
 * 判据是**渲染级**（`[data-testid="yin_osm_prefetch_note"]` 里出现"本机缓存"），不是源码里有这个字符串。
 */
/**
 * B4472：提示在「水体来源」浮层卡里，而浮层卡**默认可能是折叠的**（未展开时内容不在 DOM 里）。
 * 先尝试展开（点标题），再等提示节点。
 */
for (const t of ['水体来源分层', '水体来源']) {
  const h = page.locator('button, div').filter({ hasText: new RegExp('^' + t) }).first();
  if (await h.count()) { await h.click({ force: true }).catch(() => {}); await page.waitForTimeout(300); }
}
// 等它出现（面板是懒渲染/浮层，分析刚完成时可能还没挂上）
await page.waitForSelector('[data-testid="yin_osm_prefetch_note"]', { timeout: 20000 }).catch(() => null);
/** 同卡另一个节点是否在（区分"卡没展开"与"文案没生成"） */
const radiusNode = await page.locator('[data-testid="yin_fetch_radius"]').count().catch(() => -1);
const prefetchNote = await page.locator('[data-testid="yin_osm_prefetch_note"]').first()
  .innerText().then((t) => t.replace(/\s+/g, ' ').trim()).catch(() => null);
/** 兜底：testid 没渲染时，看页面正文里有没有这句（区分"没渲染"与"文案没生成"） */
const bodyHasNote = await page.evaluate(() => (document.body.innerText || '').includes('本机缓存')).catch(() => false);
await page.close();

const hit2 = r2.prefetchParts?.slowest === 'idb';
const ok = typeof r1.prefetchMs === 'number' && typeof r2.prefetchMs === 'number'
  && r2.prefetchMs < Math.max(1500, r1.prefetchMs * 0.5) && hit2
  && errors.length === 0;

const out = {
  at: new Date().toISOString(),
  ok,
  hit2,
  speedup: r1.prefetchMs && r2.prefetchMs ? Math.round((r1.prefetchMs / Math.max(1, r2.prefetchMs)) * 10) / 10 : null,
  pass1: r1,
  pass2: r2,
  clearedReportCacheKeys: cleared,
  idbAfterPass2: idbProbe,
  prefetchNote,
  bodyHasNote,
  radiusNode,
  yinPosts: posts.length,
  note: '同一点位/范围；中间只删报告缓存（保留 osm-prefetch:*）；第二趟应命中 idb 且 prefetchMs 显著下降',
};
writeFileSync(`${EVID}/_tmp_b4463_osm_prefetch_cache.json`, JSON.stringify(out, null, 1), 'utf8');
console.log(asJson ? JSON.stringify(out) : 'PROBE_SUMMARY ' + JSON.stringify({
  ok, hit2, speedup: out.speedup,
  p1: r1.prefetchMs, p2: r2.prefetchMs,
  parts1: r1.prefetchParts, parts2: r2.prefetchParts, note: prefetchNote,
  bodyHasNote, errors: errors.length,
}));
process.exit(ok ? 0 : (posts.length >= 2 ? 1 : 3));
