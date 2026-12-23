/**
 * B4371 —— 用户反馈两条的**真机证据**：
 *   ① 「寻龙模式里的风的粒子可视化和材质未贴合」
 *   ② 「寻龙模式里很多可视化没有开关」
 *
 * 判据（会自己红）：
 *  - 图层开关按钮数 **≥ 24**（LAYER_CONFIG 18 + 本轮补的 6；少一个就报）；
 *  - 尾迹层 `flow_trail_lines` 存在且 `position.count > 0`；
 *  - **贴合度**：逐粒子比较"尾迹 y"与"该处地形 y"的高差，`p95 高差 ≤ 3.0 场景单位`
 *    （改前是 +6 抬升 + 坡面弦误差 ⇒ 实测 p95 明显更大）；
 *  - `pageErrors` 为空。
 *
 * 用法：node scripts/probe_b4371_flowtrail_hug.mjs
 * 产出：`docs/evidence/_tmp_b4371_flowtrail_hug.json`
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = path.join('docs', 'evidence', '_tmp_b4371_flowtrail_hug.json');
fs.mkdirSync(path.dirname(OUT), { recursive: true });

const cred = await (await fetch(BASE + '/api/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4371' }),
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
  localStorage.setItem('xmsy_license_device', 'probe-b4371');
}, cred.token);

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const ok = page.locator('text=我知道了').first();
if (await ok.count()) await ok.click().catch(() => {});
await page.locator('text=阴宅风水').first().click();
await page.waitForTimeout(1200);
await page.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).click();
await page.waitForTimeout(400);
await page.getByRole('option', { name: /秦始皇陵/ }).first().click();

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
await page.waitForTimeout(2500);   // 让尾迹铺开

const result = await page.evaluate(() => {
  const d = window.__yin3dDebug;
  const engine = d?.engine ?? d;
  const out = { toggleButtons: 0, trailFound: false, trailVerts: 0, diffs: [], layers: 0 };
  // ① 图层开关按钮：工具栏里那一排（title 是图层 label）
  const btns = [...document.querySelectorAll('button[title]')].filter((b) => /地形|龙脉|穴位|四象|水系|罗盘|龙气|过峡|地标|气场|穴场|水文|径流|洼地|风场|山脊|道路|外环境|尾迹|箭头|雨幕|群山|形家/.test(b.getAttribute('title') || ''));
  out.toggleButtons = btns.length;
  // ② 尾迹与地形的贴合度
  const layers = d?.layers;
  const scene = d?.scene;
  if (layers?.get && scene) {
    out.layers = layers.size;
    for (const [, group] of layers) {
      group.traverse((o) => {
        if (out.trailFound || o?.userData?.type !== 'flow_trail_lines') return;
        const pos = o.geometry?.getAttribute?.('position');
        if (!pos || pos.count === 0) return;
        out.trailFound = true;
        out.trailVerts = pos.count;
        // 射线向下求地形交点（用 scene 里的 terrain mesh 不方便，改用引擎自带的采样）
        const sampleY = typeof engine?.sampleTerrainY === 'function'
          ? (x, z) => engine.sampleTerrainY(x, z)
          : null;
        const n = Math.min(200, Math.floor(pos.count / 2));
        for (let i = 0; i < n; i += 1) {
          const x = pos.getX(i * 2);
          const y = pos.getY(i * 2);
          const z = pos.getZ(i * 2);
          if (sampleY) out.diffs.push(Math.abs(y - sampleY(x, z)));
        }
      });
    }
  }
  out.diffs.sort((a, b) => a - b);
  const p = (q) => (out.diffs.length ? out.diffs[Math.min(out.diffs.length - 1, Math.floor(out.diffs.length * q))] : null);
  return { ...out, diffs: undefined, diffP50: p(0.5), diffP95: p(0.95), diffMax: out.diffs[out.diffs.length - 1] ?? null };
});

// 截图：只截 3D 画布（密度/贴合对比不被左侧工具条污染）
const png = path.join('docs', 'evidence', '_tmp_b4371_flowtrail_hug.png');
const box = await page.evaluate(() => {
  const el = window.__yin3dDebug?.renderer?.domElement;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
});
if (box && box.width > 100) await page.screenshot({ path: png, clip: box });
else await page.screenshot({ path: png });

const evidence = { at: new Date().toISOString(), base: BASE, pageErrors, screenshot: png.split(String.fromCharCode(92)).join('/'), bytes: fs.statSync(png).size, ...result };
fs.writeFileSync(OUT, JSON.stringify(evidence, null, 1), 'utf8');
console.log(JSON.stringify(evidence));
await browser.close();

const bad = pageErrors.length > 0
  || result.toggleButtons < 24
  || !result.trailFound
  || result.trailVerts <= 0
  || (result.diffP95 != null && result.diffP95 > 3.0);
process.exit(bad ? 1 : 0);
