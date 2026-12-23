/**
 * B4365 —— B4364（尾迹按跨度补偿）的**截图证据**
 *
 * 为什么需要：B4364 改的是"看上去稀不稀"，而所有自证计数（particles 1372→3430）只能证明
 * **发出去的粒子变多了**，不能证明"看上去变好了"。本探针把 3D 视图截一张图存到 `docs/evidence/`，
 * 人（或后续会话）可以直接看，而不是只信数字。
 *
 * 用法：node scripts/probe_b4365_trails_shot.mjs [--name 秦始皇陵]
 * 产出：`docs/evidence/_tmp_b4365_trails_<场景>.png` + `..._<场景>.json`（计数）
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const TOMB = (() => {
  const i = process.argv.indexOf('--name');
  return i > 0 ? String(process.argv[i + 1]) : (process.env.PROBE_TOMB || '秦始皇陵');
})();
const OUT_DIR = process.env.PROBE_EVIDENCE_DIR || path.join('docs', 'evidence');
/**
 * B4367：可指定**寻龙范围档位**（`--range 5km|10km|20km|40km`；UI 标签是"边长约 X km"，半宽 = X/2）。
 * 中距（5km）最敏感：B4320/B4321 的分级半径在此切换"水系跟范围 / 道路守近场"，
 * 而 B4364 的密度补偿在 5km 处**刚好触顶 2.5×** ⇒ 需要一档实测确认不是"整体变密"。
 */
const RANGE = (() => {
  const i = process.argv.indexOf('--range');
  const raw = i > 0 ? String(process.argv[i + 1]) : (process.env.PROBE_RANGE || '');
  return ['5km', '10km', '20km', '40km'].includes(raw) ? raw : '';
})();
fs.mkdirSync(OUT_DIR, { recursive: true });

const cred = await (await fetch(BASE + '/api/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4365' }),
})).json();

const browser = await chromium.launch({
  executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe',
  headless: true,
});
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1500, height: 950 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));

await page.addInitScript((t) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4365');
}, cred.token);

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const ok = page.locator('text=我知道了').first();
if (await ok.count()) await ok.click().catch(() => {});
await page.locator('text=阴宅风水').first().click();
await page.waitForTimeout(1200);
// B4367：切换寻龙范围档位（按钮文案是两段文字，按 title 定位最稳）
if (RANGE) {
  const btn = page.locator(`button[title*="边长约${RANGE}"]`).first();
  if (await btn.count()) {
    await btn.click().catch(() => {});
    await page.waitForTimeout(600);
  } else {
    console.error(`⚠ 找不到范围档位按钮（边长约${RANGE}）——按默认范围继续`);
  }
}

await page.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).click();
await page.waitForTimeout(400);
await page.getByRole('option', { name: new RegExp(TOMB) }).first().click();


const dragon = page.locator('button', { hasText: '🐲 寻龙' }).first();
await dragon.waitFor({ state: 'visible', timeout: 300000 });
for (let i = 0; i < 600; i++) {
  if (!(await dragon.isDisabled().catch(() => true))) break;
  await page.waitForTimeout(400);
}
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('🐲'));
  btn && btn.click();
});
await page.waitForTimeout(Number(process.env.PROBE_WAIT_MS || 60000));
// 让尾迹跑一会儿再截（初始帧粒子还没铺开）
await page.waitForTimeout(3000);

const stats = await page.evaluate(() => window.__yin3dDebug?.getLayerStats?.() ?? null);
const counters = stats?.counters ?? {};
const safe = TOMB.replace(/[^\w\u4e00-\u9fa5-]/g, '_') + (RANGE ? `_${RANGE}` : '');
const png = path.join(OUT_DIR, `_tmp_b4365_trails_${safe}.png`);
// 只截 3D 画布（画布 + 左侧工具条不在图里，便于对比粒子密度）
const box = await page.evaluate(() => {
  const el = window.__yin3dDebug?.renderer?.domElement;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
});
if (box && box.width > 100) await page.screenshot({ path: png, clip: box });
else await page.screenshot({ path: png });

const evidence = {
  at: new Date().toISOString(),
  tomb: TOMB,
  range: RANGE || '(默认)',
  pageErrors,
  spanKm: counters.flowTrailSpanKm ?? null,
  densityMul: counters.flowTrailDensityMul ?? null,
  particles: counters.flowTrailParticles ?? null,
  segments: counters.flowTrailSegments ?? null,
  objects: counters.totalObjects ?? null,
  waterRenderPaths: counters.waterRenderPaths ?? null,
  screenshot: png.replace(/\\/g, '/'),
  bytes: fs.existsSync(png) ? fs.statSync(png).size : 0,
};
const json = png.replace(/\.png$/, '.json');
fs.writeFileSync(json, JSON.stringify(evidence, null, 1), 'utf8');

console.log(JSON.stringify(evidence));
await browser.close();

const bad = pageErrors.length > 0 || !(evidence.particles > 0) || evidence.bytes < 20000;
process.exit(bad ? 1 : 0);
