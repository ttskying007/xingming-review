#!/usr/bin/env node
/**
 * B4780 —— 阴宅 2D「九星水法扇形 / 随龙·元辰水」**视觉证据**（B4365 口径：视觉改动必须补截图）。
 *
 * 为什么需要：`probe_b4642_yin2d_elements.mjs` 证明的是"对象画出来了"（计数/自证），
 * 证明不了"看上去是对的"（扇形是否落在穴周、是否被其它层盖住、颜色是否可辨）。
 * 本探针只做一件事：跑一次真实分析 → 截**地图画布** → 断言非空白 + 自证计数。
 *
 * 退出码：0 通过；1 画布空白/自证不符；3 不适用（无地图/无报告）。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import { installOfflineProbeAuth, resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT_PNG = process.env.PROBE_SHOT || 'docs/evidence/_tmp_b4780_yin2d_ninestar.png';
const OUT_JSON = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4780_yin2d_ninestar.json';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
installOfflineProbeAuth();
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-b4780', modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4780' }, viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4780', name: 'probe-b4780' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4780');
}, { t: cred.token });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
let report = null;
page.on('response', async (res) => {
  if (!res.url().includes('/api/fengshui/yin') || res.status() !== 200) return;
  try { report = await res.json(); } catch { /* ignore */ }
});
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2200);
for (const t of ['我知道了', '知道了']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
await page.evaluate(async () => {
  try { const dbs = (await indexedDB.databases?.()) ?? []; for (const d of dbs) if (d?.name) indexedDB.deleteDatabase(d.name); } catch { /* ignore */ }
});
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
for (let i = 0; i < 180 && !report; i += 1) await page.waitForTimeout(1000);
if (!report) { console.log('PROBE SKIP: 无报告'); await browser.close(); process.exit(3); }
await page.waitForTimeout(6000);

/**
 * 先**收起「要素清单」浮层**：它默认展开并盖住穴场中心，
 * 不收起的话截图里只看到面板（第一次实拍就是这个问题）。
 */
await page.evaluate(() => {
  // 「要素清单」浮层没有 testid ⇒ 按"根容器的首段文字"定位后隐藏（只影响截图，不动业务状态）
  const all = Array.from(document.querySelectorAll('div'));
  for (const d of all) {
    if (!d.className || typeof d.className !== 'string') continue;
    if (!/absolute/.test(d.className) || !/right-2/.test(d.className)) continue;
    if ((d.textContent || '').trim().startsWith('要素清单')) { d.style.display = 'none'; }
  }
});
await page.waitForTimeout(800);

// 只截**地图画布**（不是整个 UI：外壳会稀释对比）
const box = await page.evaluate(() => {
  const el = window.__yin2dDebug?.map?.getContainer?.();
  const r = el?.getBoundingClientRect?.();
  return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
});
if (!box || box.width < 300 || box.height < 200) { console.log('PROBE SKIP: 地图不可见'); await browser.close(); process.exit(3); }
fs.mkdirSync(OUT_PNG.replace(/\/[^/]+$/, ''), { recursive: true });
/**
 * 只截**左半幅**：右侧「寻龙结果」与「要素清单」是浮层，会盖住穴场。
 * 左半幅能同时看到穴周（九星扇形/随龙水都在穴周 520m 内）。
 */
/**
 * 先把视野**拉到穴周**（z17，约 1km 宽）：九星扇形半径 520m，只有在这个尺度才看得清四瓣。
 * 用 `__yin2dDebug.xue`（B4453 已登记主图实例）定位；取不到就保持原视野（不臆造坐标）。
 */
const zoomed = await page.evaluate(() => {
  const d = window.__yin2dDebug;
  const m = d?.map;
  const x = d?.xue || d?.drawnXue || null;
  if (!m || !x) return false;
  try { m.setView(x, 17, { animate: false }); return true; } catch { return false; }
});
await page.waitForTimeout(1500);
const clip = { x: box.x + 8, y: box.y + 8, width: Math.round(box.width * 0.52), height: Math.round(box.height * 0.86) };
await page.screenshot({ path: OUT_PNG, clip });

const dbg = await page.evaluate(() => {
  const d = window.__yin2dDebug || {};
  return {
    nineStarSectors: d.nineStarSectors ?? null,
    nineStarAus: d.nineStarAus ?? null,
    suiLongWaterInput: d.suiLongWaterInput ?? null,
    yuanChenWaterInput: d.yuanChenWaterInput ?? null,
    groupCounts: d.groupCounts ?? null,
    labelCollision: d.labelCollision ?? null,
  };
});
const bytes = fs.statSync(OUT_PNG).size;
const out = { at: new Date().toISOString(), png: OUT_PNG, bytes, box, zoomed, ...dbg, pageErrors: errors };
fs.writeFileSync(OUT_JSON, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));

await browser.close();
if (errors.length) process.exit(1);
if (bytes < 20_000) { console.error(`✗ 截图疑似空白（${bytes} 字节）`); process.exit(1); }
if (dbg.nineStarSectors !== 8) { console.error(`✗ 九星扇形应为 8，实际 ${dbg.nineStarSectors}`); process.exit(1); }
console.log('✅ 九星水法扇形已渲染（截图非空白）');
