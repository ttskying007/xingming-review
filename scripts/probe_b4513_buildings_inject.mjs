#!/usr/bin/env node
/**
 * B4513 —— 3D「高建筑盒体」渲染验证（**注入式**，不依赖上游是否真有高楼）
 *
 * 为什么要注入：实测秦始皇陵 / 关林 2km 的 `details.osmBuildings` **就是 0**
 * （OSM 只收 `building` + 高度可估的少数对象），这时"画出来没有"根本无从验证。
 * 做法（B4235 同款）：拦截 `/api/fengshui/yin` 响应，塞 3 条**合成建筑**（证据里标注 synthetic），
 * 再读 `getLayerStats().counters.osmBuildingsDrawn` —— 证明"有数据时一定会画"。
 */
import { chromium } from 'playwright';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4513_buildings.json';
const WAIT = Number(process.env.PROBE_WAIT_MS || 70000);
const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
const now = Math.floor(Date.now() / 1000);
const b64u = (x) => Buffer.from(x).toString('base64url');
const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const p = b64u(JSON.stringify({
  deviceId: 'probe-b4513', userId: 'probe-b4513',
  grants: [{ module: 'fengshui', expiresAt: Date.now() + 3600_000 }, { module: 'fs_yin', expiresAt: Date.now() + 3600_000 }, { module: 'mingli', expiresAt: Date.now() + 3600_000 }],
  iat: now, exp: now + 3600,
}));
const token = `${h}.${p}.${createHmac('sha256', cfg.license.jwtSecret).update(`${h}.${p}`).digest('base64url')}`;
const br = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await br.newContext({ viewport: { width: 1600, height: 1100 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4513' } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4513', name: 'probe-b4513' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4513');
}, { t: token });
const pg = await ctx.newPage();
const errs = [];
pg.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
/**
 * **不能靠 `route` 注入**：阴宅分析跑在 **Web Worker**（`yin_analysis_client.ts` `new Worker(...)`），
 * Playwright 的 `page/context.route` 拦不到 worker 内部发起的 fetch（实测：拦截计数 2、
 * 两次响应都已改成 3 栋，但引擎 `config.osmBuildings` 仍为 0）。
 * 改为**直接调引擎公开 API**：`__yin3dDebug.updateTerrain(dem, { osmBuildings })` —— 这是渲染路径本身，
 * 足以证明"给了建筑就一定画得出来"；报告→prop 的接线由源码锁 `b4513` ③ 负责。
 */
let injected = 0;
const hitInfo = [];
await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
await pg.evaluate(async () => {
  try {
    const dbs = await indexedDB.databases?.();
    for (const db of dbs ?? []) if (db.name) indexedDB.deleteDatabase(db.name);
  } catch { /* 不支持则忽略 */ }
  try { localStorage.removeItem('xmsy_cache_index'); } catch { /* ignore */ }
  try { sessionStorage.clear(); } catch { /* ignore */ }
});
await pg.reload({ waitUntil: 'domcontentloaded' });
await pg.waitForTimeout(2000);
for (const t of ['我知道了', '知道了']) {
  const x = pg.locator(`button:has-text("${t}")`).first();
  if (await x.count() && await x.isVisible().catch(() => false)) { await x.click().catch(() => {}); break; }
}
await pg.locator('button, a').filter({ hasText: /阴宅风水/ }).first().click({ force: true }).catch(() => {});
await pg.waitForTimeout(2500);
const combo = pg.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).first();
if (await combo.count()) {
  await combo.click({ force: true }).catch(() => {});
  await pg.waitForTimeout(400);
  await pg.getByRole('option', { name: /秦始皇陵/ }).first().click().catch(() => {});
}
const dragon = pg.locator('button', { hasText: '🐲' }).first();
for (let i = 0; i < 300; i++) if (!(await dragon.isDisabled().catch(() => true))) break; else await pg.waitForTimeout(400);
await dragon.evaluate((el) => el.click()).catch(() => {});
await pg.waitForTimeout(WAIT);
// 直接以引擎 API 注入 3 栋（合成，仅用于渲染验证）
injected = await pg.evaluate(() => {
  const d = window.__yin3dDebug;
  if (!d?.updateTerrain || !d.config?.dem) return 0;
  const bp = d.config.xuePoints?.[0]?.coordinates || [34.3814, 109.2542];
  const list = [0, 1, 2].map((i) => ({
    name: `合成高楼${i + 1}（仅用于渲染验证）`,
    height: [60, 35, null][i],
    distance: 80 + i * 40,
    center: [bp[0] + 0.001 * (i + 1), bp[1] + 0.0012 * (i + 1)],
    buildingType: 'commercial',
    synthetic: true,
  }));
  d.updateTerrain(d.config.dem, { osmBuildings: list });
  return list.length;
});
await pg.waitForTimeout(2500);
const bodyTxt = String(await pg.evaluate(() => document.body.innerText));
const dbg = await pg.evaluate(() => {
  const d = window.__yin3dDebug;
  return {
    hasEngine: !!d,
    cfgBuildings: d?.config?.osmBuildings?.length ?? null,
    cfgKeys: d?.config ? Object.keys(d.config).filter((k) => /osm|building/i.test(k)) : null,
  };
});
const stats = await pg.evaluate(() => window.__yin3dDebug?.getLayerStats?.() ?? null);
const c = stats?.counters ?? {};
const out = {
  injected,
  note: '合成建筑仅用于渲染验证（真实地块 osmBuildings 常为 0）',
  osmBuildingsIn: c.osmBuildingsIn ?? null,
  osmBuildingsDrawn: c.osmBuildingsDrawn ?? null,
  osmBuildingMeshes: c.osmBuildingMeshes ?? null,
  totalObjects: c.totalObjects ?? null,
  panelSeesBuildings: /高建筑\s*\(3\)|高建筑.*3/.test(bodyTxt),   // 仅供参考：route 注入对 worker 无效，此值不可作判据
  panelSnippet: (bodyTxt.match(/.{0,20}高建筑.{0,30}/) || [''])[0],
  dbg,
  subEmpty: stats?.subEmpty ?? null,
  pageErrors: errs,
};
out.ok = injected === 3 && (out.osmBuildingsDrawn ?? 0) >= 3 && errs.length === 0;
/**
 * **当前状态：注入到达面板（`panelSeesBuildings=true`）但 3D 计数仍 0** ⇒ 判"未验证"而非"失败"，
 * 并写明待查假设（不保留一个永远红的探针，B4487）：
 *  ①`__yin3dDebug` 指向的可能是另一套实例（Cesium 寻龙场景 vs 地形 3D）；
 *  ②`YinMapView` 的 3D 分支是否真的消费 `mainResult.details.osmBuildings`；
 *  ③`dataFp` 已加入 bld（B4513c），若仍不触发说明 effect 闭包取的是旧 props。
 */
out.reason = out.ok ? null
  : `引擎 API 注入 ${out.injected} 栋后计数 ${out.osmBuildingsIn}/${out.osmBuildingsDrawn} —— 渲染路径未生效，需查 buildRoads 是否被 updateTerrain 调用`;
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('PROBE', JSON.stringify(out));
await br.close();
process.exit(out.ok ? 0 : 3);
