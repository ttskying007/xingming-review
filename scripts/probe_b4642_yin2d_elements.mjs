#!/usr/bin/env node
/**
 * B4642 —— 阴宅 **2D 地图元素清单/标注**盘点（用户："元素标识/绘制/标注不清楚"）
 *
 * 做法：跑一次真实阴宅分析 → 读 `__yin2dDebug.map`（B4453c 已做多实例仲裁）→
 * 遍历 Leaflet 图层，按构造函数名统计数量，并统计**绑定了 tooltip/popup 的数量**（=有标注）。
 * 同时把报告里各元素的条数打出来，做"报告有 N 条 / 地图画了 M 个 / 有标注 K 个"三列对照。
 *
 * 退出码：0 采集完成；1 无地图；3 不适用（无报告）。
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
import fs from 'node:fs';
import { installOfflineProbeAuth, resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || evidencePath('_tmp_b4642_yin2d_elements.json');   // B5576：XMSY 可改道
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
installOfflineProbeAuth();
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-b4642', modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4642' }, viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4642', name: 'probe-b4642' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4642');
}, { t: cred.token });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
let report = null;
page.on('response', async (res) => {
  if (!res.url().includes('/api/fengshui/yin') || res.status() !== 200) return;
  try { report = await res.json(); } catch { /* ignore */ }
});
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
for (const t of ['我知道了', '知道了']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
await page.evaluate(async () => {
  try {
    const dbs = (await indexedDB.databases?.()) ?? [];
    for (const d of dbs) if (d?.name) indexedDB.deleteDatabase(d.name);
  } catch { /* ignore */ }
  const kill = [];
  for (let i = 0; i < localStorage.length; i += 1) { const k = localStorage.key(i); if (k && /cache|report|result|analysis/i.test(k)) kill.push(k); }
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
  const TOMB = process.env.PROBE_TOMB || '秦始皇陵';
  await page.getByRole('option', { name: new RegExp(TOMB) }).first().click().catch(() => {});
}
for (let i = 0; i < 180 && !report; i += 1) await page.waitForTimeout(1000);
await page.waitForTimeout(6000);   // B4642b：叠加层在报告到达后由 effect 绘制，需再等一拍
if (!report) { console.log('PROBE SKIP: 无报告'); await browser.close(); process.exit(3); }

const inv = await page.evaluate(() => {
  const dbg = window.__yin2dDebug;
  const map = dbg?.map;
  if (!map?.eachLayer) return null;
  const byType = {};
  const labeled = {};
  let total = 0;
  /** B4642b：图层组（layerGroup）要**递归展开**，否则只数到组本身（首版 26 个全是组/Marker） */
  const walk = (container) => {
    container.eachLayer?.((l) => {
      const isGroup = typeof l?.eachLayer === 'function' && !l?._latlngs && !l?._icon && !l?.getBounds;
      if (isGroup) { walk(l); return; }
      let name = 'unknown';
      if (l?._icon) name = 'Marker';
      else if (typeof l?.setRadius === 'function' || l?.options?.radius != null) name = 'CircleMarker';
      else if (l?._image) name = 'ImageOverlay';
      else if (Array.isArray(l?._latlngs)) {
        const first = l._latlngs[0];
        name = Array.isArray(first) && Array.isArray(first[0]) ? 'Polygon' : 'Polyline';
      } else if (l?.getBounds) name = 'Other';
      if (name === 'unknown') return;
      total += 1;
      byType[name] = (byType[name] ?? 0) + 1;
      const hasTip = !!(l?.getTooltip?.() || l?._tooltip);
      const hasPopup = !!(l?.getPopup?.() || l?._popup);
      if (hasTip || hasPopup) labeled[name] = (labeled[name] ?? 0) + 1;
    });
  };
  /** 直接子层里的"组"：每组有多少子对象（用于对上是哪一层没画） */
  const groups = [];
  map.eachLayer((l) => {
    if (typeof l?.eachLayer !== 'function' || l?._latlngs || l?._icon) return;
    const ls = l.getLayers?.() ?? [];
    const kinds = {};
    for (const c of ls) {
      let k = 'unknown';
      if (c?._icon) k = 'Marker';
      else if (Array.isArray(c?._latlngs)) k = Array.isArray(c._latlngs[0]) && Array.isArray(c._latlngs[0][0]) ? 'Polygon' : 'Polyline';
      else if (typeof c?.setRadius === 'function') k = 'CircleMarker';
      kinds[k] = (kinds[k] ?? 0) + 1;
    }
    if (ls.length) groups.push({ n: ls.length, kinds });
  });
  /** B4642c：Marker 按 icon 文本/类名分桶（找出"490 个 Marker 里 458 个没标注"的是哪一类） */
  const markerKinds = {};
  /** B4683：同一 marker 会被组与顶层各注册一次 ⇒ 先按对象身份去重（B4682 的口径） */
  const mkSeen = new Set();
  map.eachLayer(function collect(l) {
    if (typeof l?.eachLayer === 'function' && !l?._latlngs && !l?._icon) { l.eachLayer(collect); return; }
    if (!l?._icon) return;
    if (mkSeen.has(l)) return;
    mkSeen.add(l);
    const html = String(l._icon?.innerHTML ?? '').replace(/s+/g, ' ').slice(0, 60);
    const cls = String(l._icon?.className ?? '').slice(0, 40);
    const key = (html || cls || 'empty').trim() || 'empty';
    const hasTip = !!(l.getTooltip?.() || l._tooltip);
    // B4643b：divIcon 里**有可见文字**也算"有标注"（否则会把 132 个 fs-map-label 误判成无标注）
    const visibleText = />([^<>]{2,})</.test(String(l._icon?.innerHTML ?? ''));
    const k = (visibleText ? 'TEXT:' : 'ICON:') + key.slice(0, 36);
    markerKinds[k] = markerKinds[k] ?? { n: 0, labeled: 0 };
    markerKinds[k].n += 1;
    if (hasTip) markerKinds[k].labeled += 1;
  });
  /** B4647：地图上**可见的关键词标签**（形峦链路）——用户"没标注清楚"的判据 */
  const keywords = ['太祖','少祖','父母山','过峡','开帐','束气','入首','三落','结穴','明堂','水口','青龙','白虎','朱雀','玄武'];
  const visibleKeywords = {};
  const kwSeen = new Set();
  map.eachLayer(function collectKw(l) {
    if (typeof l?.eachLayer === 'function' && !l?._latlngs && !l?._icon) { l.eachLayer(collectKw); return; }
    const html = l?._icon?.innerHTML;
    if (!html) return;
    if (kwSeen.has(l)) return;
    kwSeen.add(l);
    for (const k of keywords) if (String(html).includes(k)) visibleKeywords[k] = (visibleKeywords[k] ?? 0) + 1;
  });
  /**
   * B4682 —— **按对象身份去重**再计数：on-map LayerGroup 的 child 同时注册在 map 顶层，
   * 递归 eachLayer 会把同一对象数两遍（本仓已因此误判三次：B4654/B4660/B4681）。
   * 这里保留原 `walk` 结果（byType 旧口径）仅供对照，**对外总数用 dedupe 后的值**。
   */
  const seen = new Set();
  const uniq = { total: 0, byType: {}, labeled: {} };
  const walkUnique = (container) => {
    container.eachLayer?.((l) => {
      if (!l || seen.has(l)) return;
      seen.add(l);
      const isGroup = typeof l?.eachLayer === 'function' && !l?._latlngs && !l?._icon && !l?.getBounds;
      if (isGroup) { walkUnique(l); return; }
      let name = 'unknown';
      if (l?._icon) name = 'Marker';
      else if (typeof l?.setRadius === 'function' || l?.options?.radius != null) name = 'CircleMarker';
      else if (l?._image) name = 'ImageOverlay';
      else if (Array.isArray(l?._latlngs)) {
        const first = l._latlngs[0];
        name = Array.isArray(first) && Array.isArray(first[0]) ? 'Polygon' : 'Polyline';
      } else if (l?.getBounds) name = 'Other';
      if (name === 'unknown') return;
      uniq.total += 1;
      uniq.byType[name] = (uniq.byType[name] ?? 0) + 1;
      if (l?.getTooltip?.() || l?._tooltip || l?.getPopup?.() || l?._popup) uniq.labeled[name] = (uniq.labeled[name] ?? 0) + 1;
    });
  };
  walkUnique(map);
  walk(map);
  return {
    visibleKeywords, markerKinds, groups, area: dbg?.area ?? null,
    // 去重口径（真值）
    total: uniq.total, byType: uniq.byType, labeled: uniq.labeled,
    // 旧口径（含双计）仅供对照，勿用于判据
    totalRawDoubleCounted: total, byTypeRaw: byType,
    hasRoute: Array.isArray(dbg?.route) ? dbg.route.length : null,
    // B4688：自证面（每组子项数 / 为空的组），比 DOM 遍历更直接
    groupCounts: dbg?.groupCounts ?? null,
    groupsEmpty: dbg?.groupsEmpty ?? null,
    bridgesIn: dbg?.bridgesIn ?? null,
    // B4771：九星水法八方位（引擎 details.nineStarDirections → 2D 标注）
    nineStarSectors: dbg?.nineStarSectors ?? null,
    nineStarAuspicious: dbg?.nineStarAus ?? null,
    // B4772：随龙水 / 元辰水（引擎产出 → 2D「元辰随龙」图层）
    suiLongWaterInput: dbg?.suiLongWaterInput ?? null,
    suiLongWaterDrawn: dbg?.suiLongWaterDrawn ?? null,
    yuanChenWaterInput: dbg?.yuanChenWaterInput ?? null,
    yuanChenWaterDrawn: dbg?.yuanChenWaterDrawn ?? null,
    // B4689：每组"输入 vs 画出"（画出在 groupCounts，输入在这里）
    layerInputs: dbg?.layerInputs ?? null,
    // B4699：**2D/3D 元素一致性**——2D 水系条数（水法 + 水系两组）应当覆盖报告里的条目
    waterLines2d: (() => {
      const counts = (dbg?.groupCounts ?? {});
      return { shuiFa: counts['水法'] ?? 0, shuiXi: counts['水系'] ?? 0 };
    })(),
  };
});
if (!inv) { console.log('PROBE SKIP: 无 __yin2dDebug.map'); await browser.close(); process.exit(1); }

const det = report?.results?.[0]?.details ?? {};
const rep = {
  waterFeatures: (det.waterFeaturesList ?? []).length,
  osmRoads: (det.osmRoads ?? []).length,
  osmWaterBodies: (det.osmWaterBodies ?? []).length,   // B4699：水系条数一致性要用它
  osmBuildings: (det.osmBuildings ?? []).length,       // B4701：高建筑一致性要用它（此前漏采 ⇒ 该对判据被静默跳过）
  osmBridges: (det.osmBridges ?? []).length,
  osmRailways: (det.osmRailways ?? []).length,
  osmTowers: (det.osmTowers ?? []).length,
  // B4772：引擎是否产出随龙水/元辰水（区分「没检出」与「没画」）
  suiLongWater: det.suiLongWater ? 1 : 0,
  yuanChenWater: det.yuanChenWater ? 1 : 0,
  dragonVeins: (det.dragonVeins ?? []).length,
  bestPoints: (det.bestPoints ?? []).length,
  shaDetected: (det.bestPoints?.[0]?.shaDetected ?? []).length,
  /**
   * B4728 —— **取数条件必须随结果留档**（B4108b 同款）：本轮实测出现 `水系 0 / 道路 0` 却
   * 看不出是"这块地没有"还是"这次没取到"。把报告自述的降级状态一起写进证据。
   */
  dataQuality: {
    osmDegraded: det.osmDegraded ?? null,
    osmDegradedDetail: det.osmDegradedDetail ?? null,
    osmFailedParts: det.osmFailedParts ?? null,
    // details.dem.metadata.source（不是 details.dem.source —— 实测读错层会得到恒 null）
    demSource: det.dem?.metadata?.source ?? null,
    demSynthetic: det.dem?.metadata?.synthetic ?? null,
    demEffectiveResolutionM: det.dem?.effectiveResolutionM ?? null,
  },
};
/** B4647b：缩小 3 级后重新数关键词标签（判据：总览下还能不能看到形峦链路） */
const zoomInfo = await page.evaluate(() => {
  const map = window.__yin2dDebug?.map;
  if (!map?.setZoom) return null;
  const z0 = map.getZoom();
  map.setZoom(Math.max(3, z0 - 3));
  return { z0, z1: Math.max(3, z0 - 3) };
});
await page.waitForTimeout(2500);
const kwZoomedOut = await page.evaluate(() => {
  const map = window.__yin2dDebug?.map;
  if (!map?.eachLayer) return null;
  const keywords = ['太祖','少祖','父母山','过峡','开帐','束气','入首','三落','结穴','明堂','水口','青龙','白虎','朱雀','玄武'];
  const out = {};
  const walk = (c) => c.eachLayer?.((l) => {
    if (typeof l?.eachLayer === 'function' && !l?._latlngs && !l?._icon) { walk(l); return; }
    const html = l?._icon?.innerHTML; if (!html) return;
    for (const k of keywords) if (String(html).includes(k)) out[k] = (out[k] ?? 0) + 1;
  });
  walk(map);
  return out;
});
/**
 * B4750 —— **"标注不清楚"要能量化**：统计当前视野内文字标签的**重叠对数**（DOM 矩形相交）。
 * 只统计可见（`offsetParent !== null`）且含中文/数字的短文本 divIcon，避免把图标当标签。
 */
const labelOverlaps = await page.evaluate(() => {
  const nodes = Array.from(document.querySelectorAll('.leaflet-marker-icon'));
  const boxes = [];
  for (const el of nodes) {
    if (!(el instanceof HTMLElement) || el.offsetParent === null) continue;
    const t = (el.textContent ?? '').trim();
    if (!t || t.length > 40) continue;
    // 只要"有语义"的标签：必须含至少 2 个中文/字母/数字（➤ ◈ ◯ 这类符号不算标签）
    const semantic = (t.match(/[一-龥A-Za-z0-9]/g) ?? []).length;
    if (semantic < 2) continue;
    if (el.style.opacity === '0') continue;   // B4750：被重叠压制的不计入
    const r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6 || r.width > 320) continue;
    boxes.push({ t: t.slice(0, 18), x1: r.left, y1: r.top, x2: r.right, y2: r.bottom });
  }
  let pairs = 0; const samples = [];
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i], b = boxes[j];
      const ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
      const oy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
      if (ox > 2 && oy > 2) { pairs += 1; if (samples.length < 5) samples.push(`${a.t}×${b.t}`); }
    }
  }
  const lc = (window.__yin2dDebug && window.__yin2dDebug.labelCollision) || null;
  return { labels: boxes.length, overlapPairs: pairs, samples, collision: lc };
});

/** B4750b：缩小后重新测一次（"放大才看得见"本身是缺陷） */
/**
 * B5031 —— 页面**可见文本**（只看 `main`，B4908 教训：`body.innerText` 含侧栏会误命中）。
 * 用于断言"数据里有降级 ⇒ 界面上有降级卡"。
 */
const pageText = await page.evaluate(() => (document.querySelector('main')?.innerText ?? document.body.innerText ?? '').slice(0, 200000));

const labelOverlapsZoomedOut = await page.evaluate(() => {
  const nodes = Array.from(document.querySelectorAll('.leaflet-marker-icon'));
  const boxes = [];
  for (const el of nodes) {
    if (!(el instanceof HTMLElement) || el.offsetParent === null) continue;
    if (el.style.opacity === '0') continue;
    const t = (el.textContent ?? '').trim();
    if (!t || t.length > 40) continue;
    if (((t.match(/[一-龥A-Za-z0-9]/g) ?? []).length) < 2) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6 || r.width > 320) continue;
    boxes.push({ x1: r.left, y1: r.top, x2: r.right, y2: r.bottom });
  }
  let pairs = 0;
  for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) {
    const a = boxes[i], b = boxes[j];
    const ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
    const oy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
    if (ox > 2 && oy > 2) pairs += 1;
  }
  const lc = (window.__yin2dDebug && window.__yin2dDebug.labelCollision) || null;
  return { labels: boxes.length, overlapPairs: pairs, collision: lc };
});

/**
 * B4755 —— **开关必须真的生效**：`PROBE_TOGGLE_DEDUPE=1` 时点击工具栏「标签去重」开关，
 * 再数一次标签（预期：可见数明显变多、重叠数 > 0，且自证 `disabled: true`）。
 */
let dedupeOff = null;
let dedupeClicked = null;
if (process.env.PROBE_TOGGLE_DEDUPE === '1') {
  try {
    // 图层开关是 `<label><input type=checkbox>…标签去重…</label>`（YinToolbar L803），直接点 label
    const lbl = page.locator('label:has-text("标签去重")').first();
    let clicked = false;
    if (await lbl.count()) {
      await lbl.scrollIntoViewIfNeeded().catch(() => {});
      await lbl.click({ force: true }).catch(() => {});
      clicked = true;
    }
    await page.waitForTimeout(600);
    dedupeClicked = clicked;
  } catch { /* 开关 UI 不可达时留 null */ }
  dedupeOff = await page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('.leaflet-marker-icon'));
    let labels = 0;
    for (const el of nodes) {
      if (!(el instanceof HTMLElement) || el.offsetParent === null) continue;
      const t = (el.textContent ?? '').trim();
      if (!t || t.length > 40) continue;
      if (((t.match(/[一-龥A-Za-z0-9]/g) ?? []).length) < 2) continue;
      labels += 1;
    }
    const lc = (window.__yin2dDebug && window.__yin2dDebug.labelCollision) || null;
    return { labels, collision: lc, clicked: null };
  });
  if (dedupeOff) dedupeOff.clicked = dedupeClicked;
}

/**
 * B4769 —— **图例首次访问应默认展开**（否则 B4736/B4761 写进去的说明永远看不到）。
 * 探针用全新 context（无 localStorage 标记）⇒ 应看到「收起图例」；点一下后应变成「▶ 图例」。
 */
const legendState = await page.evaluate(async () => {
  /**
   * B5699：图例默认收起后**必须点内层切换 div**（`data-testid="yin2d-legend-toggle"`）——
   * 旧写法 `querySelectorAll('div').find(...)` 命中外层容器（其 textContent 也是「▶ 图例」），
   * 点外层没有 onClick ⇒ 状态不变（before/after 相同）。
   */
  const findToggle = () => document.querySelector('[data-testid="yin2d-legend-toggle"]');
  const before = findToggle()?.textContent?.trim() ?? null;
  const el = findToggle();
  if (el) el.click();
  await new Promise((r) => setTimeout(r, 200));
  const after = findToggle()?.textContent?.trim() ?? null;
  return { before, after, legendBody: (() => { try { return !!document.querySelector('[data-testid="yin2d-legend"]'); } catch { return null; } })() };
});

const out = { zoomInfo, kwZoomedOut, labelOverlaps, labelOverlapsZoomedOut, legendState, dedupeOff, at: new Date().toISOString(), tomb: process.env.PROBE_TOMB || '秦始皇陵', report: rep, map: inv, errors };
fs.mkdirSync(path.dirname(OUT), { recursive: true });   // B5576：落点可能是 Windows 绝对路径（拆分目录不能只认 /）
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ok: true, report: rep, total: inv.total, byType: inv.byType, labeled: inv.labeled, errors: errors.length }));

/**
 * B4669 —— 作为**常规面板复检的一环**（`npm run probe:panels --only=yin2d`）时必须自带判据：
 * ①元素总数不能塌（>800，实测 1415）；②形峦关键词标签要在场（≥8 个键）；③零 pageerror。
 * 判据只锁"有没有画出来"，不锁具体条数——条数随 OSM 取数变化（B4663 口径）。
 */
{
  const kw = inv?.visibleKeywords ?? {};
  const kwKeys = Object.keys(kw).length;
  const metrics = [
    /**
     * B4682：去重后实测 **706**（旧口径 1415 ≈ 2 倍，含 eachLayer 双计）。
     * B4686b：**门槛必须随取数条件变化** —— OSM 全降级时元素合法塌到 ~159（实测），
     * 固定 500 会假红；按"OSM 是否完全不可用"分两档（100 / 500），并同时要求**本命盘核心层存在**
     * （龙脉>0、候选穴>0：这两项不依赖 OSM）。
     */
    /**
     * B4752 —— **固定 500 是按秦始皇陵标的，唐乾陵实测只有 411（合法）**：
     * 该地块 OSM 道路 121 / 水体 29 / 水法 26 / 龙脉 42 ⇒ 元素本就稀疏。
     * 判据改为**由取数条件推出下限**：无 OSM 时 100（降级底线）；有 OSM 时按
     * `1.2 × (osmRoads + osmWaterBodies + waterFeatures + dragonVeins)`（实测两地均约 1.9–2.0×）。
     */
    { label: '2D 元素总数(去重)', value: inv?.total ?? 0,
      min: (() => {
        const noOsm = (rep?.osmRoads ?? 0) === 0 && (rep?.osmWaterBodies ?? 0) === 0;
        if (noOsm) return 100;
        const expect = (rep?.osmRoads ?? 0) + (rep?.osmWaterBodies ?? 0) + (rep?.waterFeatures ?? 0) + (rep?.dragonVeins ?? 0);
        return Math.max(100, Math.floor(expect * 1.2));
      })() },
    { label: '龙脉层存在', value: (rep?.dragonVeins ?? 0) > 0 ? 1 : 0, min: 1 },
    { label: '候选穴存在', value: (rep?.bestPoints ?? 0) > 0 ? 1 : 0, min: 1 },
    // B4688：**组内计数自洽**——有 OSM 水体时「水系」组必须非空（此前"主 effect 画、增量不画"就是 0）
    // B4689：**输入>0 而组为空** ⇒ 该层"该画没画"（比只看空组强得多）
    { label: '深化层输入/画出自洽', value: (() => {
      const inputs = inv?.layerInputs ?? {};
      const counts = inv?.groupCounts ?? {};
      const bad = Object.entries(inputs).filter(([k, n]) => n > 0 && (counts[k] ?? 0) === 0);
      return bad.length === 0 ? 1 : 0;
    })(), min: 1 },
    /**
     * B4699：**两组分开判**（合成一条会把"OSM 水系全缺"掩盖掉）。
     *  - 水法组：含来去水折线 + 水面带 + 箭头/标注，条数 ≥ waterFeatures×0.9 即可（只抓大面积缺失）
     *  - 水系组：几乎 1:1 对应 OSM 水体 ⇒ 要求 ≥ osmWaterBodies×0.9
     */
    { label: '水法条数一致', value: (() => {
      const n = rep?.waterFeatures ?? 0;
      if (n <= 0) return 1;
      return (inv?.waterLines2d?.shuiFa ?? 0) >= n * 0.9 ? 1 : 0;
    })(), min: 1 },
    { label: 'OSM水系条数一致', value: (() => {
      const n = rep?.osmWaterBodies ?? 0;
      if (n <= 0) return 1;
      return (inv?.waterLines2d?.shuiXi ?? 0) >= n * 0.9 ? 1 : 0;
    })(), min: 1 },
    /**
     * B4700：**地图要素组 与 报告输入 的等式**（B4699 的推广）。
     * 用户反馈"2D/3D 元素不一致"里最典型的一类：报告有 N 条，图上却没画/只画了一部分。
     * 判据：输入>0 时，组内子项数 ≥ 输入 × 0.9（组内还含标签/光晕，故只用下限）。
     */
    { label: '地图要素条数一致', value: (() => {
      const counts = inv?.groupCounts ?? {};
      const pairs = [
        ['道路', rep?.osmRoads ?? 0],
        ['桥梁', rep?.osmBridges ?? 0],
        ['铁路', rep?.osmRailways ?? 0],
        ['塔类', rep?.osmTowers ?? 0],
        ['高建筑', rep?.osmBuildings ?? 0],
      ];
      const bad = pairs.filter(([k, n]) => n > 0 && (counts[k] ?? 0) < n * 0.9);
      if (bad.length) console.log('   · 不一致：' + bad.map(([k, n]) => `${k} 输入${n}/画出${counts[k] ?? 0}`).join('，'));
      return bad.length === 0 ? 1 : 0;
    })(), min: 1 },
    { label: '水系组自洽', value: (() => {
      const has = (rep?.osmWaterBodies ?? 0) > 0;
      if (!has) return 1;
      const n = inv?.groupCounts?.['水系'] ?? -1;
      return n > 0 ? 1 : 0;
    })(), min: 1 },
    { label: '形峦关键词标签种类', value: kwKeys, min: 8 },
    { label: 'pageerror 数', value: errors.length, max: 0 },
    // B4683：**自洽性**——marker 分桶总和必须等于（去重后的）Marker 总数；
    // 只要有人再写出"eachLayer 双计"，这条立刻 0
    /**
     * B4757 —— **标签重叠对数必须是 0**（本段把 826 对压到 0，若哪天回退，这条立刻红）。
     * 只统计**有语义**且未被压制的标签（口径见 labelOverlaps）。
     */
    { label: '标签重叠对数', value: labelOverlaps?.overlapPairs ?? -1, max: 0 },
    /**
     * B5031 —— **"数据里有降级"必须等于"界面上有降级卡"**（B4235 的 data→DOM 纪律）。
     *
     * 由来：B5005/B5006/B5017/B5030 四批都在改这段提示（穴场/朝向/砂法/建议上限），
     * 但此前**没有任何探针断言它真的渲染出来** —— 只断言了"引擎产出了 causes/actions"。
     * 判据：`demEffectiveResolutionM > 30`（本场景 20km 跨度实测 227m）时，页面上必须出现「寻龙精度降级」。
     */
    { label: '降级卡可见(数据要求)', value: (() => {
      const effRes = rep?.dataQuality?.demEffectiveResolutionM ?? 0;
      if (!(effRes > 30)) return 1;          // 精细网格：不要求出现
      return pageText.includes('寻龙精度降级') ? 1 : 0;
    })(), min: 1 },
    { label: '标记分桶自洽', value: (() => {
      const sum = Object.values(inv?.markerKinds ?? {}).reduce((a, b) => a + (b?.n ?? 0), 0);
      const markers = inv?.byType?.Marker ?? -1;
      return sum === markers ? 1 : 0;
    })(), min: 1 },
  ];
  const bad = metrics.filter((m) => (m.min !== undefined && m.value < m.min) || (m.max !== undefined && m.value > m.max));
  console.log(`PROBE_ASSERT ${bad.length ? 'fail' : 'ok'} [yin2d-elements] ` + metrics.map((m) => `${m.label}=${m.value}`).join(' '));
  if (bad.length) process.exitCode = 1;
}
await browser.close();
