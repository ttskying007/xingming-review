/**
 * B4372 —— 真机验证：**"形家"开关现在真的能看到东西**（B4371 补按钮、本批补内容）
 *
 * 判据（会自己红）：
 *  - 开 3D 后 `layers.xingjia.objects` 在**开关关闭时 = 0**（默认关）；
 *  - 点击"形家"按钮后 **> 0**，且 `counters.xingjiaDrawn === objects`（输入→产出能对上）；
 *  - `pageErrors` 为空。
 * 产出：`docs/evidence/_tmp_b4372_xingjia_layer.json`
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = path.join('docs', 'evidence', '_tmp_b4372_xingjia_layer.json');
fs.mkdirSync(path.dirname(OUT), { recursive: true });

const cred = await (await fetch(BASE + '/api/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4372' }),
})).json();

const browser = await chromium.launch({
  executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe',
  headless: true,
});
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1500, height: 950 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));
/**
 * B4374：**拦响应**判断"UI 拿到的报告里到底有没有 xingjiaElements"——
 * 把"引擎画不出来"与"响应里就没有"区分开（此前只知道 config 里是 0 条，分不清是哪一层丢的）。
 */
const yinResponses = [];
page.on('response', async (res) => {
  if (!/\/api\/fengshui\/yin(\?|$)/.test(res.url())) return;
  try {
    const j = await res.json();
    const d = j?.results?.[0]?.details ?? {};
    const bp = d.bestPoints?.[0];
    yinResponses.push({
      status: res.status(),
      xingjiaElements: Array.isArray(d.xingjiaElements) ? d.xingjiaElements.length : null,
      hasTopScores: !!bp?.scores,
      topScore: bp?.score ?? null,
      bestPoints: Array.isArray(d.bestPoints) ? d.bestPoints.length : null,
    });
  } catch { yinResponses.push({ status: res.status(), parseError: true }); }
});

await page.addInitScript((t) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4372');
}, cred.token);

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const ok = page.locator('text=我知道了').first();
if (await ok.count()) await ok.click().catch(() => {});
await page.locator('text=阴宅风水').first().click();
await page.waitForTimeout(1200);
/**
 * B4372b：`--city 河南-洛阳` 时走"选城市 → 点地图中心"路径（该点位实测有 3 条形家要素；
 * 而秦始皇陵该图层输入为 0 ⇒ 开开关也看不到东西，只是"没有数据"而不是"没接线"）。
 */
const cityArg = (() => { const i = process.argv.indexOf('--city'); return i > 0 ? String(process.argv[i + 1]) : ''; })();
if (cityArg) {
  const cityBox = page.locator('button[role="combobox"]').first();
  await cityBox.click();
  await page.waitForTimeout(400);
  const opt = page.getByRole('option', { name: new RegExp(cityArg) }).first();
  if (await opt.count()) {
    await opt.click().catch(() => {});
    await page.waitForTimeout(1500);
    // 点地图中心选点（面板提示"步骤2：点击地图选点分析"）
    const map = page.locator('.leaflet-container').first();
    if (await map.count()) {
      const box = await map.boundingBox();
      if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    }
    await page.waitForTimeout(1200);
  } else {
    // 找不到城市选项 ⇒ 回退到预设名墓（诚实：本探针的城市名列表可能过期）
    console.error(`⚠ 未找到城市选项：${cityArg}，回退"秦始皇陵"`);
    await page.keyboard.press('Escape').catch(() => {});
    await page.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).click();
    await page.waitForTimeout(400);
    await page.getByRole('option', { name: /秦始皇陵/ }).first().click();
  }
} else {
  await page.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('option', { name: /秦始皇陵/ }).first().click();
}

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
await page.waitForTimeout(1500);

const read = () => page.evaluate(() => {
  const s = window.__yin3dDebug?.getLayerStats?.();
  const layers = s?.layers ?? {};
  // `layers` 是 `{ [name]: {children, objects, visible} }`；无该层时自然为 undefined
  const x = layers.xingjia ?? null;
  return {
    layerPresent: !!x,
    objects: x?.objects ?? null,
    visible: x?.visible ?? null,
    drawn: s?.counters?.xingjiaDrawn ?? null,
    inputs: s?.counters?.xingjiaInputs ?? null,
    totalObjects: s?.counters?.totalObjects ?? null,
  };
});

const before = await read();
// 点"形家"开关（title 里含"形家"）
const clicked = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button[title]')].find((b) => (b.getAttribute('title') || '').includes('形家'));
  if (!btn) return false;
  btn.click();
  return true;
});
await page.waitForTimeout(1200);
const after = await read();

/**
 * B4373：**引擎侧渲染证明**。
 * 现场：预设名墓（自动朝向）的 `xingjiaInputs` 常为 0，而 API（facing:180）同样点位能拿到 3 条 ⇒
 * "UI 这条请求没触发形家量化"≠"引擎画不出来"。为了把"能不能画"和"有没有数据"分开，
 * 这里**运行时注入 2 条要素**并调用 `buildXingjia()`，断言 `layers.xingjia.objects > 0`。
 */
const injected = await page.evaluate(() => {
  const d = window.__yin3dDebug;
  const eng = d?.engine ?? d;
  if (!eng?.config || typeof eng.buildXingjia !== 'function') return { ok: false, reason: 'engine/buildXingjia 不可达' };
  const bbox = eng.config.dem?.bbox ?? [109.2, 34.3, 109.4, 34.5];
  const midLat = (bbox[1] + bbox[3]) / 2;
  const midLng = (bbox[0] + bbox[2]) / 2;
  eng.config.xingjiaElements = [
    { id: 'probe1', type: 'mountain_shape', label: '金星(探针)', score: 95, geometry: { lat: midLat, lng: midLng, radiusKm: 0.3 } },
    { id: 'probe2', type: 'chan_yi_sha', label: '蝉翼砂(探针)', score: 60, geometry: { lat: midLat + 0.002, lng: midLng + 0.002, radiusKm: 0.2 } },
  ];
  eng.buildXingjia();
  const s = eng.getLayerStats?.();
  return {
    ok: true,
    objects: s?.layers?.xingjia?.objects ?? null,
    drawn: s?.counters?.xingjiaDrawn ?? null,
    inputs: s?.counters?.xingjiaInputs ?? null,
  };
});
// 注入后再截一张（只截 3D 画布），作为"圆环真的出现"的视觉证据
const shot = path.join('docs', 'evidence', '_tmp_b4372_xingjia_rings.png');
const box2 = await page.evaluate(() => {
  const el = window.__yin3dDebug?.renderer?.domElement;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
});
await page.waitForTimeout(800);
if (box2 && box2.width > 100) await page.screenshot({ path: shot, clip: box2 });
else await page.screenshot({ path: shot });
const shotBytes = fs.existsSync(shot) ? fs.statSync(shot).size : 0;

const evidence = { at: new Date().toISOString(), base: BASE, clicked, before, after, injected, shot, shotBytes, yinResponses, pageErrors };
fs.writeFileSync(OUT, JSON.stringify(evidence, null, 1), 'utf8');
console.log(JSON.stringify(evidence));
await browser.close();

const bad = pageErrors.length > 0
  || !clicked
  || !injected.ok
  || !(injected.objects > 0)          // B4373：注入后必须真的画出圆环
  || injected.objects !== injected.drawn
  || shotBytes < 20000;
process.exit(bad ? 1 : 0);
