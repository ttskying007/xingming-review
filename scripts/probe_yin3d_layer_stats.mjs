/**
 * B3802 — 3D 图层**自证面**探针：每层画出来多少对象、有没有"有数据却空着"的层
 *
 * 起因：B3799 发现「洼地积水面」上线以来 `waterQuadsKept 0` —— 对象数、fps、pageError 全都看不出来。
 * 本探针把 `engine.getLayerStats()` 打出来，任何一层 `emptyIntended` 非空即 exit 1。
 *
 * 用法：node scripts/probe_yin3d_layer_stats.mjs [--url http://127.0.0.1:3000]
 */
import { chromium } from 'playwright';
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
import fs from 'node:fs';
import { resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
// B4467：离线现签优先（探针账号授权过期时面板不渲染、页面 0 错误 ⇒ 整轮假红）
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-layerstats', modules: ['fengshui','mingli'] });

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
  localStorage.setItem('xmsy_license_device', 'probe-layerstats');
}, cred.token);

/**
 * B4719 —— 可选注入：`PROBE_INJECT_KAIZHANG=1` 时给 `/api/fengshui/yin` 响应补一个合成开帐点，
 * 用来验证「3D 开帐兜底」与自证计数（`kaizhangPointsIn / kaizhangRings`）。
 * **只在显式开关下生效**，默认零副作用；证据文件会标注"合成"。
 */
let injectedKaizhang = false;
/**
 * B4742 —— **3D 侧也留档取数条件**（2D 在 B4728 已做）：3D 的图层计数会随 OSM 降级而"归零"，
 * 而没有降级字段时无法区分"这块地没有"与"这次没取到"（实测同一座陵 2D 总数 797 / 161 / 804 三次）。
 * 只**旁听**响应（不改 body），把 dataQuality 写进证据文件。
 */
let dataQuality = null;
page.on('response', async (res) => {
  if (!res.url().includes('/api/fengshui/yin') || res.status() !== 200) return;
  try {
    const j = await res.json();
    const det = j?.results?.[0]?.details;
    if (!det) return;
    dataQuality = {
      osmDegraded: det.osmDegraded ?? null,
      osmDegradedDetail: det.osmDegradedDetail ?? null,
      osmFailedParts: det.osmFailedParts ?? null,
      demSource: det.dem?.metadata?.source ?? null,
      demEffectiveResolutionM: det.dem?.effectiveResolutionM ?? null,
    };
  } catch { /* ignore */ }
});
if (process.env.PROBE_INJECT_KAIZHANG === '1') {
  await page.route('**/api/fengshui/yin', async (route) => {
    const resp = await route.fetch();
    const body = await resp.json().catch(() => null);
    const d = body?.results?.[0]?.details;
    if (!d) return route.fulfill({ response: resp });
    const c = d.bestPoints?.[0]?.coordinates ?? [34.3817, 109.2785];
    d.dragonClassification = d.dragonClassification ?? {};
    d.dragonClassification.kaizhang = [{ position: [c[0] + 0.004, c[1] + 0.004], spanMeters: 520, symmetry: 0.8, confidence: 0.7 }];
    injectedKaizhang = true;
    await route.fulfill({ response: resp, body: JSON.stringify(body), headers: { ...resp.headers(), 'content-type': 'application/json' } });
  });
}

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
const ok = page.locator('text=我知道了').first();
if (await ok.count()) await ok.click().catch(() => {});
await page.locator('text=阴宅风水').first().click();
await page.waitForTimeout(1500);
await page.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).click();
await page.waitForTimeout(400);
/**
 * B4513：场景可选（默认秦始皇陵）。要看"高建筑盒体"这类**只有城区地块才有**的图层，
 * 需换 `PROBE_TOMB=关林` 之类的城区名墓（秦始皇陵那块 `osmBuildingsIn` 恒 0，测不出是否画出）。
 */
const TOMB = process.env.PROBE_TOMB || '秦始皇陵';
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
// 分析等待：默认 70s；smoke/preflight 里可用 PROBE_WAIT_MS 调短（不是"少等就更快"，而是按场景预算）
const WAIT_MS = Number(process.env.PROBE_WAIT_MS || 70000);
await page.waitForTimeout(WAIT_MS);

/**
 * B4751 —— **3D 也有"标注不清楚"**：把 Sprite 标签的屏幕投影统计出来
 * （可见数 / 两两近距对数；阈值与引擎 `updateLabelLOD` 的 0.09 NDC 一致）。
 * 只测量，不改渲染；若近距对数很多，说明引擎的 15 帧去重没有覆盖到。
 */
const labelStats = await page.evaluate(() => {
  const eng = window.__yin3dDebug;
  const list = eng?.labelSprites;
  if (!Array.isArray(list) || list.length === 0) return null;
  const cam = eng.camera;
  const v = list.filter((it) => it?.sprite?.visible).map((it) => it.sprite.position.clone().project(cam));
  let near = 0;
  for (let i = 0; i < v.length; i += 1) for (let j = i + 1; j < v.length; j += 1) {
    const dx = v[i].x - v[j].x, dy = v[i].y - v[j].y;
    if (Math.sqrt(dx * dx + dy * dy) < 0.09) near += 1;
  }
  return { sprites: list.length, visible: v.length, nearPairs: near };
});

const stats = await page.evaluate(() => window.__yin3dDebug?.getLayerStats?.() ?? null);

/**
 * B5631 —— **"有对象" ≠ "看得见"**：`getLayerStats().layers[].objects` 只数对象，
 * 不管 `visible` 链。用户反馈「很多阴宅元素不显示/不可见」时，旧自证面**只能证明对象存在**。
 * 这里补一层：每层的 group 可见性 + **沿父链真正可见**的渲染对象数（`shown`）。
 */
const visibility = await page.evaluate(() => {
  const eng = window.__yin3dDebug;
  const out = {};
  const layers = eng?.layers;
  if (!layers?.get) return out;
  for (const [name, group] of layers) {
    let total = 0, shown = 0, groupHidden = 0;
    const parent = group.parent;
    group.traverse((o) => {
      if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite)) return;
      total += 1;
      if (o.visible === false) groupHidden += 1;
      // 沿父链判可见（group.visible 单独统计，因为它是最常见的"整层关掉"）
      let p = o; let vis = true;
      while (p && p !== parent) { if (p.visible === false) { vis = false; break; } p = p.parent; }
      if (vis) shown += 1;
    });
    out[name] = { groupVisible: group.visible, total, shown, selfHidden: groupHidden };
  }
  return out;
});
/**
 * B3839b：**证据文件按场景分**。此前 `smoke_prod`（preflight 的 3D 自证面）会用**另一个场景**
 * 覆盖 `_tmp_b3802_layer_stats.json`，导致 `b3820`/`b3821`/`b3822` 读到的直方图是"空场景"
 * （`landmarks {}`、`compassClassic` 缺失）而误红。现在 smoke 传 `PROBE_EVIDENCE_SUFFIX=_smoke`。
 */
/**
 * B4719：把"是否注入合成开帐"与两个计数写进证据（供锁消费；缺键时如实缺省）。
 */
const kaizhangEvidence = {
  injectedKaizhang,
  kaizhangPointsIn: stats?.counters?.kaizhangPointsIn ?? null,
  kaizhangRings: stats?.counters?.kaizhangRings ?? null,
};

const EV_SUFFIX = process.env.PROBE_EVIDENCE_SUFFIX || '';

/**
 * B3819：**逐层对象类型直方图**（永久输出）。
 * B3818 就是靠这张直方图才发现"roads 层最大的一块不是缎带，而是 30 个 `osm_tower`"——
 * 只看 `byLayer` 的**对象数**永远看不出"里面是什么"，也就找不准下一个该合什么。
 */
const typeHistogram = await page.evaluate(() => {
  const d = window.__yin3dDebug;
  const out = {};
  const layers = d?.layers;
  if (!layers?.get) return out;
  for (const [name, group] of layers) {
    const h = {};
    group.traverse((o) => {
      const base = o?.userData?.type || o?.type || 'unknown';
      // B3821：未命名对象带上渲染类型（`landmark_untyped:BufferGeometry`），否则只知道"有一堆没名字的东西"
      const rt = o?.userData?.renderType;
      const section = o?.userData?.section;
      // B3822：继承自"有名子组"的对象带上 section（`deep_marks:出脉`），一眼看出是哪一类标注
      let t = base;
      if (section) t = base + ':' + section;
      else if (base === 'landmark_untyped' && rt) t = base + ':' + rt;
      h[t] = (h[t] ?? 0) + 1;
    });
    // 只保留"有对象"的层，且按数量降序（一眼看出大头在哪）
    const entries = Object.entries(h).filter(([k]) => k !== 'Group' && k !== 'Scene').sort((a, b) => b[1] - a[1]);
    if (entries.length) out[name] = Object.fromEntries(entries);
  }
  return out;
});
await page.screenshot({ path: evidencePath(`_tmp_b3802_layer_stats${EV_SUFFIX}.png`) });   // B5576：XMSY 可改道

/**
 * B3812：把快照**上报给本机服务**（`POST /api/ops/3d-selfcheck`，仅回环或带 OPS_TOKEN），
 * 由 `/api/health.selfCheck3d` 暴露、`patrol:health` 据此告警。
 * 失败**不影响**本探针结论（上报是附加能力，不是判据）。
 */
let reported = false;
if (stats && process.env.SKIP_SELFCHECK_REPORT !== '1') {
  // 带上被自证的那个构建号（从 /api/health 读，便于"这条自证对应哪个版本"）
  let buildId = process.env.BUILD_ID || null;
  try {
    const hr = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(5000) });
    if (hr.ok) buildId = String((await hr.json())?.buildId ?? '') || buildId;
  } catch { /* 读不到就不带，不影响上报 */ }
  try {
    const r = await fetch(`${BASE}/api/ops/3d-selfcheck`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.OPS_TOKEN ? { 'x-ops-token': process.env.OPS_TOKEN } : {}),
      },
      body: JSON.stringify({
        counters: stats.counters,
        emptyIntended: stats.emptyIntended,
        subEmpty: stats.subEmpty,
        pageErrors: pageErrors.length,
        buildId,
        // B3852：把"3D 重建合计耗时 / 跳过地形次数"一起上报（性能回归也要能被看见）
        buildTotalMs: typeof stats.buildTotalMs === 'number' ? stats.buildTotalMs : undefined,
        terrainSkips: typeof stats.terrainSkips === 'number' ? stats.terrainSkips : undefined,
      }),
      signal: AbortSignal.timeout(8000),
    });
    reported = r.ok;
  } catch { reported = false; }
}
// 大头 Top5（跨层汇总），让"下一个该合什么"一眼可见（同时写进证据文件）
const flat = [];
for (const [layer, h] of Object.entries(typeHistogram)) {
  for (const [type, n] of Object.entries(h)) flat.push({ layer, type, n });
}
flat.sort((a, b) => b.n - a.n);
const topObjects = flat.slice(0, 5);

const out = { pageErrors: pageErrors.slice(0, 3), stats, typeHistogram, visibility, topObjects, kaizhang: kaizhangEvidence, dataQuality, labelStats };
fs.writeFileSync(evidencePath(`_tmp_b3802_layer_stats${EV_SUFFIX}.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify({
  pageErrors: pageErrors.length,
  topObjects,
  counters: stats?.counters,
  empty: stats?.emptyIntended,
  subEmpty: stats?.subEmpty, // B3803：层内为零（如 OSM 有输入但 0 个 Mesh）
  reported,                   // B3812：是否成功上报给 /api/ops/3d-selfcheck
  layers: stats ? Object.keys(stats.layers).length : 0,
  dataQuality,                // B4742：取数条件（stdout 也要有，别只写文件）
  labelStats,                 // B4751：3D 标签可见数/近距对数
  // B5631：有对象但一个都看不见的层（用户反馈「元素不显示/不可见」的可查面）
  invisibleLayers: Object.entries(visibility).filter(([, v]) => v.total > 0 && v.shown === 0).map(([k]) => k),
  layerVisibility: visibility,
}));
await browser.close();
if (!stats) {
  // 3D 实例没挂上（视图未切换/初始化失败）——这是"不适用"，与"图层画错"要分开（B3718 语义）
  console.log(JSON.stringify({ applicable: false, reason: 'no __yin3dDebug' }));
  process.exit(3);
}
const bad = (stats.emptyIntended?.length ?? 0) + ((stats.subEmpty?.length ?? 0));
process.exit(bad > 0 ? 1 : 0);
