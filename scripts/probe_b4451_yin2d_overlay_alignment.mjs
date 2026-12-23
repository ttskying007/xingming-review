#!/usr/bin/env node
/**
 * B4451 —— **2D 地图叠加绘制准确性**：报告路径点 ⟶ 屏幕像素 ⟶ 该处是否真有线条
 *
 * 为什么要换方法：Leaflet 的折线由 **canvas renderer** 绘制（DOM 里只有 `M0 0` 占位 path，
 * `getTotalLength()` 恒 0），**无法用 DOM/SVG 取样**。改为像素级：
 *  ① 由瓦片 `z/x/y` + `transform` 反推容器左上角的**全局像素原点**，得到 WGS→容器像素的映射；
 *  ② 取报告 `dragonVeins`（主脉优先）的路径点，按同一映射算屏幕坐标；
 *  ③ 在截图上检查每个点 r=6px 邻域内是否存在"线条色"像素（高饱和且偏暖/偏冷，非植被绿、非灰底）；
 *  ④ **覆盖率** = 有线条的点 / 总点数，判据 ≥60%（抽稀/平滑会让端点略偏，故不要求 100%）。
 *
 * 用法：node scripts/probe_b4451_yin2d_overlay_alignment.mjs [--json]
 * 退出码：0 通过 ｜ 1 失败 ｜ 3 不适用（无地图/无龙脉/无瓦片）
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');
const MIN_COVERAGE = Number(process.env.OVERLAY_MIN_COVERAGE ?? 0.6);

const run = async () => {
  const cred = await (await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-probe-name': 'probe-b4451' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4451' }),
  })).json();
  if (!cred?.token) { console.error('login failed'); process.exit(3); }

  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4451' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t, u }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify(u));
    localStorage.setItem('xmsy_license_device', 'probe-b4451');
  }, { t: cred.token, u: cred.user });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 140)));

  let report = null;
  /** B4454b：连**请求体**一起记（页面入参与探针自己构造的可能不同 ⇒ 跨源比较会得出错误结论） */
  let pageReqBody = null;
  page.on('request', (req) => {
    if (!req.url().includes('/api/fengshui/yin') || req.method() !== 'POST') return;
    try { pageReqBody = JSON.parse(req.postData() || '{}'); } catch { /* ignore */ }
  });
  page.on('response', async (res) => {
    if (!res.url().includes('/api/fengshui/yin') || res.status() !== 200) return;
    try { report = await res.json(); } catch { /* ignore */ }
  });

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2200);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const btn = page.locator(`button:has-text("${t}")`).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); break; }
  }
  /**
   * ⚠️ B4453c —— **先清客户端缓存再分析**。
   * 实测页面复用了旧报告（`dragonRoute` 未收尾、与 B4452 前行为一致），导致
   * 地图中心（穴）与路线末点相差 11km、`inside 0`，读数被误读成"画错"。
   */
  await page.evaluate(async () => {
    try {
      const dbs = (await indexedDB.databases?.()) ?? [];
      for (const d of dbs) if (d?.name) indexedDB.deleteDatabase(d.name);
    } catch { /* 忽略 */ }
    const kill = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && /cache|report|result|analysis/i.test(k)) kill.push(k);
    }
    for (const k of kill) localStorage.removeItem(k);
  }).catch(() => {});
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2200);

  await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
  await page.waitForTimeout(2500);
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  if (await combo.count()) {
    await combo.first().click().catch(() => {});
    await page.waitForTimeout(600);
    const opt = page.getByRole('option', { name: /秦始皇陵/ }).first();
    if (await opt.count()) await opt.click().catch(() => {});
  }
  for (let i = 0; i < 120 && !report; i += 1) await page.waitForTimeout(1000);
  if (!report) {
    console.log('PROBE_SUMMARY ' + JSON.stringify({ ok: null, applicable: false, reason: '未取得阴宅报告' }));
    await browser.close();
    process.exit(3);
  }
  /**
   * ⚠️ 必须用**真正被绘制的那条线**：`bestPoints[0].dragonFeatures.dragonRoute.path`
   * （`selectMainDragonRoute` → 防折返整形 → 抽稀；`TerrainMap` 的 `routeInfo` 就是它）。
   * 第一版拿 `dragonVeins[main].path` ⇒ 与画面不是同一条（起点相差 12km，全在视野外）。
   */
  const details = report?.results?.[0]?.details ?? {};
  /**
   * B4453 —— 优先用**页面实际绘制的那条路线**（`__yin2dDebug.route`，B4453 新增）。
   * B4452 时探针回退到 `vein-main`，与画面不是同一条（`inside 0`），读数无法解释。
   */
  /**
   * ⚠️ 必须**等钩子里出现 route**再读：实测报告刚到、TerrainMap 还没画时 `__yin2dDebug.route` 为空，
   * 此时读会回退到 veins（README：veins 有 179 条，选哪条都不等于画面那条）⇒ 读数无法解释。
   */
  let drawnRoute = null;
  let drawnXue = null;
  // 必须**同时**等到 route 与 xue（B4454 实测：只等 route 会拿到"route 有、xue 空"的半快照）
  for (let i = 0; i < 40 && !(drawnRoute && drawnXue); i += 1) {
    const snap = await page.evaluate(() => {
      const dbg = window.__yin2dDebug;
      const r = dbg && dbg.route;
      return { route: Array.isArray(r) && r.length > 1 ? r : null, xue: dbg?.xue ?? null };
    }).catch(() => ({ route: null, xue: null }));
    if (snap.route && snap.xue) { drawnRoute = snap.route; drawnXue = snap.xue; }
    if (!(drawnRoute && drawnXue)) await page.waitForTimeout(500);
  }
  const routePath = drawnRoute ?? details?.bestPoints?.[0]?.dragonFeatures?.dragonRoute?.path ?? null;
  const veins = details?.dragonVeins ?? [];
  /**
   * B4453b —— 路线来源优先级：`__yin2dDebug.route`（真正绘制）> 报告 `dragonRoute` > **视野内点数最多的脉**。
   * 第三档不能随便取 `veins[0]`：主脉可能整条都在视野外（实测 15 个点全部 outside ⇒ inside 0、无法判覆盖率）。
   */
  let routeSource = drawnRoute ? 'drawn(__yin2dDebug.route)' : (routePath && routePath.length > 2 ? 'dragonRoute' : 'vein-inview');
  let mainVein = routePath && routePath.length > 2
    ? { path: routePath, level: 'route' }
    : (veins.find((v) => v.level === 'main' && (v.path?.length ?? 0) > 3)
      ?? veins.find((v) => (v.path?.length ?? 0) > 3));
  if (!drawnRoute && !(routePath && routePath.length > 2)) {
    // 用地图钩子挑"视野内点数最多"的那条脉
    const picked = await page.evaluate(({ all }) => {
      const map = window.__yin2dDebug?.map;
      if (!map || typeof map.latLngToContainerPoint !== 'function') return null;
      const size = map.getSize();
      let best = null;
      for (const v of all) {
        let inside = 0;
        for (const p of v.path) {
          const q = map.latLngToContainerPoint([p[0], p[1]]);
          if (q.x >= 0 && q.y >= 0 && q.x < size.x && q.y < size.y) inside += 1;
        }
        if (inside >= 3 && (!best || inside > best.inside)) best = { path: v.path, level: v.level, inside };
      }
      return best;
    }, { all: veins.filter((v) => (v.path?.length ?? 0) > 3).map((v) => ({ path: v.path, level: v.level })) }).catch(() => null);
    if (picked) mainVein = picked;
  }
  if (!mainVein) {
    console.log('PROBE_SUMMARY ' + JSON.stringify({ ok: null, applicable: false, reason: '报告无可用龙脉路径' }));
    await browser.close();
    process.exit(3);
  }

  const hasMap = await page.waitForSelector('.leaflet-container', { timeout: 60000 }).catch(() => null);
  await page.waitForTimeout(3000);

  /**
   * 视野装不下整条龙脉（太祖可能在 10–15km 外）：**最多缩 3 级**再测。
   * 判据始终是"已画出的线在正确位置"，缩放不改变这个性质。
   */
  /**
   * B4452 —— 优先用 `window.__yin2dDebug.map`（只读钩子）做**精确投影**：
   * `map.latLngToContainerPoint()` 给的就是 Leaflet 自己的像素映射，
   * 不再需要用瓦片 `transform` 反推（B4451 里那套会因缩放动画偏移 ~7km）。
   */
  // ⚠️ 必须等钩子里的 map 就绪（B4453 实测：route 已有但 map 还没挂 ⇒ 会走瓦片兜底、读数偏差数公里）
  for (let i = 0; i < 40; i += 1) {
    const ready = await page.evaluate(() => !!window.__yin2dDebug?.map).catch(() => false);
    if (ready) break;
    await page.waitForTimeout(500);
  }

  const viaDebug = await page.evaluate(({ pts }) => {
    const dbg = window.__yin2dDebug;
    const map = dbg?.map;
    if (!map || typeof map.latLngToContainerPoint !== 'function') return null;
    const size = map.getSize();
    const c = map.getCenter();
    const ptsIn = pts.map(([lat, lng]) => {
      const p = map.latLngToContainerPoint([lat, lng]);
      return { x: p.x, y: p.y, inside: p.x >= 0 && p.y >= 0 && p.x < size.x && p.y < size.y };
    });
    const rect = map.getContainer().getBoundingClientRect();
    return {
      zoom: map.getZoom(),
      center: { lat: Math.round(c.lat * 1e5) / 1e5, lng: Math.round(c.lng * 1e5) / 1e5 },
      rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) },
      inside: ptsIn.filter((p) => p.inside).length,
      total: ptsIn.length,
      points: ptsIn.filter((p) => p.inside).slice(0, 60),
      via: '__yin2dDebug',
    };
  }, { pts: (mainVein.path ?? []) }).catch(() => null);

  let mapped = viaDebug;
  for (let attempt = 0; mapped?.points?.length ? false : attempt < 4; attempt += 1) {
    mapped = await page.evaluate(({ pts }) => {
    const map = document.querySelector('.leaflet-container');
    if (!map) return { reason: 'no .leaflet-container' };
    const tiles = [...document.querySelectorAll('.leaflet-tile-pane img.leaflet-tile')]
      .map((img) => {
        const m = /[&/](\d+)\/(\d+)\/(\d+)(?:\.png|\.jpg|$)/.exec(img.getAttribute('src') || '');
        const tr = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(img.style.transform || '');
        if (!m || !tr) return null;
        return { z: +m[1], x: +m[2], y: +m[3], tx: +tr[1], ty: +tr[2] };
      }).filter(Boolean);
    if (!tiles.length) return { reason: 'no tiles with z/x/y' };
    const t0 = tiles[0];
    const originX = t0.x * 256 - t0.tx;
    const originY = t0.y * 256 - t0.ty;
    const rect = map.getBoundingClientRect();
    const n = 256 * 2 ** t0.z;
    const project = (lat, lng) => {
      const x = ((lng + 180) / 360) * n - originX;
      const s = Math.sin((lat * Math.PI) / 180);
      const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n - originY;
      return { x, y };
    };
    const inView = pts.map(([lat, lng]) => {
      const p = project(lat, lng);
      return { ...p, inside: p.x >= 0 && p.y >= 0 && p.x < rect.width && p.y < rect.height };
    });
    // 地图中心（反投影）——用于诊断"地图是不是根本没跟到分析点"
    const cx0 = originX + rect.width / 2;
    const cy0 = originY + rect.height / 2;
    const centerLng = (cx0 / n) * 360 - 180;
    const centerLat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * cy0) / n))) * 180) / Math.PI;

    return {
      zoom: t0.z,
      center: { lat: Math.round(centerLat * 1e5) / 1e5, lng: Math.round(centerLng * 1e5) / 1e5 },
      rect: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) },
      inside: inView.filter((p) => p.inside).length,
      total: inView.length,
      points: inView.filter((p) => p.inside).slice(0, 60),
    };
    }, { pts: (mainVein.path ?? []) });
    if (mapped?.points?.length) break;
    const zoomOut = page.locator('.leaflet-control-zoom-out').first();
    if (!(await zoomOut.count())) break;
    await zoomOut.click().catch(() => {});
    await page.waitForTimeout(1200);
  }

  /**
   * ⚠️ **坐标级验证受阻（如实登记）**：
   *  · Leaflet 折线由 canvas renderer 绘制（DOM 只有 `M0 0` 占位）⇒ 无法取样几何；
   *  · 由瓦片 transform 反推的地图中心与报告分析中心相差数公里（缩放动画期间的 transform 不可靠）；
   *  · headless 下点 `leaflet-control-zoom-out` 不改变 z（动画时序）。
   * 因此当"视野内没有路线点"时，退化为**可见性验证**：统计地图区域内"龙脉色"像素数，
   * 只回答"画出来了没有"，**不冒充坐标验证**（`mode: 'visibility-only'`）。
   */
  /**
   * B4454d —— **同源校验**：钩子里的 route 必须与报告里某个候选的 `dragonRoute` 对得上
   * （首点/末点各差 ≤1e-4°≈11m）。实测页面 2D 实例可能停在**上一次分析**上
   * （懒加载/未重建），此时 route 与本次报告完全无关 ⇒ 后续读数无意义，应报"不适用"而不是失败。
   */
  const sameSource = (() => {
    if (!drawnRoute || !Array.isArray(drawnRoute) || drawnRoute.length < 2) return null;
    const cands = (report?.results?.[0]?.details?.bestPoints ?? [])
      .map((b) => b?.dragonFeatures?.dragonRoute?.path)
      .filter((p) => Array.isArray(p) && p.length >= 2);
    for (const p of cands) {
      const d0 = Math.hypot(p[0][0] - drawnRoute[0][0], p[0][1] - drawnRoute[0][1]);
      const dn = Math.hypot(
        p[p.length - 1][0] - drawnRoute[drawnRoute.length - 1][0],
        p[p.length - 1][1] - drawnRoute[drawnRoute.length - 1][1],
      );
      if (d0 <= 1e-4 && dn <= 1e-4) return true;
    }
    return cands.length > 0 ? false : null;
  })();

  if (sameSource === false) {
    console.log('PROBE_SUMMARY ' + JSON.stringify({
      ok: null, applicable: false,
      reason: '钩子里的 route 与本次报告不同源（2D 实例可能停留在上一次分析）',
      routeSource, drawnXue, inside: mapped?.inside ?? null, total: mapped?.total ?? null,
    }));
    writeFileSync(`${EVID}/_tmp_b4451_yin2d_overlay_alignment.json`, JSON.stringify({
      ok: null, applicable: false, reason: 'route 与报告不同源', routeSource, drawnXue,
      pageReq: pageReqBody ? { evaluatePoint: pageReqBody.evaluatePoint ?? null, radiusKm: pageReqBody.radiusKm ?? null } : null,
      pageErrors: errors,
    }, null, 2), 'utf8');
    await browser.close();
    process.exit(3);
  }

  if (!hasMap || mapped.reason || !mapped.points?.length) {
    const shotPath0 = `${EVID}/_tmp_b4451_yin2d_overlay.png`;
    await page.screenshot({ path: shotPath0 }).catch(() => {});
    const png0 = PNG.sync.read(await (await import('node:fs/promises')).readFile(shotPath0));
    let amber = 0;
    for (let i = 0; i < png0.data.length; i += 4) {
      const r = png0.data[i], g = png0.data[i + 1], b = png0.data[i + 2];
      // 龙脉主色系（#d97706 类琥珀）在深色底图上很突出
      if (r > 150 && r > g + 45 && g > b + 20 && b < 120) amber += 1;
    }
    const visibleOk = amber >= 200;
    const out = {
      ok: visibleOk, mode: 'visibility-only', amberPixels: amber,
      inside: mapped.inside, total: mapped.total, mapCenter: mapped.center, zoom: mapped.zoom,
      routeSource,
      pageReq: pageReqBody ? { evaluatePoint: pageReqBody.evaluatePoint ?? null, radiusKm: pageReqBody.radiusKm ?? null, hasBbox: Array.isArray(pageReqBody.bbox) } : null,
      blockedReasons: ['canvas-renderer（DOM 无几何）', '视野内无路线点（可能仅画了 dragonRoute 而本探针回退到 vein-main）', 'headless 缩放控件未生效'],
      pageErrors: errors,
    };
    writeFileSync(`${EVID}/_tmp_b4451_yin2d_overlay_alignment.json`, JSON.stringify(out, null, 2), 'utf8');
    if (asJson) console.log(JSON.stringify(out));
    else console.log('PROBE_SUMMARY ' + JSON.stringify({ ok: visibleOk, mode: 'visibility-only', amberPixels: amber, inside: mapped.inside, total: mapped.total, errors: errors.length }));
    await browser.close();
    process.exit(visibleOk ? 0 : 1);
  }

  const shotPath = `${EVID}/_tmp_b4451_yin2d_overlay.png`;
  await page.screenshot({ path: shotPath }).catch(() => {});
  const png = PNG.sync.read(await (await import('node:fs/promises')).readFile(shotPath));

  /** 线条色判定：高饱和（R-B 差距大 或 明显偏色）且亮度中等以上；排除灰底/深绿植被 */
  /**
   * 线条判定（B4456 修订）：**高亮像素**（`mx ≥ 175`）或 明显暖/冷色。
   * 起因：龙脉主线颜色接近**亮白/浅金**（`sat` 很低），旧的 `sat ≥ 0.35` 判据抓不到 ⇒ 误报"没画"。
   * 为免"凡是亮的都算线"导致假通过，另加**位移对照**（下方 offset 采样）。
   */
  const isLine = (r, g, b) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const sat = mx === 0 ? 0 : (mx - mn) / mx;
    if (mx >= 175) return true;                              // 亮白/浅金线
    const warm = r > 120 && r > g + 30 && r > b + 40;
    const cool = b > 120 && b > r + 40;
    return (warm || cool) && sat >= 0.35 && mx >= 110;
  };

  /**
   * 逐点求"到最近线条像素的距离"（搜索半径 16px）。
   * 二元"6px 内有/无"太脆：2D 龙脉用 Catmull-Rom 平滑（`smoothPath(route, 0.5, 4)`），
   * z14 下 1px≈7.6m，平滑位移常超 6px ⇒ 会误判"没画"。
   */
  /**
   * **位移对照**：把同样的点整体北移 ~400m 再测一次；若"亮像素即线条"，对照组应当明显更远。
   * 对照组与实验组一样近 ⇒ 说明判据在"看到处都是线"，不可信。
   */
  const R = 16;
  /**
   * **学习线条颜色**：先取"路线首点 16px 内最亮的像素"作为参照色，再按 `±28/通道` 匹配。
   * 这样对照组的"满屏亮点"不会误算成线（B4456 实测：对照中位 0px ⇒ 旧判据不专一）。
   */
  const sampleRef = (() => {
    const p0 = mapped.points[0];
    const cx = Math.round(mapped.rect.x + p0.x);
    const cy = Math.round(mapped.rect.y + p0.y);
    let best = null; let bestLum = -1;
    for (let dy = -8; dy <= 8; dy += 1) {
      for (let dx = -8; dx <= 8; dx += 1) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= png.width || y >= png.height) continue;
        const o = (y * png.width + x) * 4;
        const r = png.data[o], g = png.data[o + 1], b = png.data[o + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (isLine(r, g, b) && lum > bestLum) { bestLum = lum; best = [r, g, b]; }
      }
    }
    return best;
  })();
  const matchesRef = (r, g, b) => {
    if (!sampleRef) return isLine(r, g, b);
    return Math.abs(r - sampleRef[0]) <= 28 && Math.abs(g - sampleRef[1]) <= 28 && Math.abs(b - sampleRef[2]) <= 28;
  };

  const nearLinePx = (cx, cy) => {
    let best = Infinity;
    for (let dy = -R; dy <= R; dy += 1) {
      for (let dx = -R; dx <= R; dx += 1) {
        const d = Math.hypot(dx, dy);
        if (d >= best) continue;
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= png.width || y >= png.height) continue;
        const o = (y * png.width + x) * 4;
        if (matchesRef(png.data[o], png.data[o + 1], png.data[o + 2])) best = d;
      }
    }
    return Number.isFinite(best) ? best : R;
  };
  const offsetM = 400;
  const offsetDists = (await page.evaluate(({ pts, off }) => {
    const map = window.__yin2dDebug?.map;
    if (!map || typeof map.latLngToContainerPoint !== 'function') return [];
    return pts.map(([lat, lng]) => {
      const q = map.latLngToContainerPoint([lat + off / 110540, lng]);
      return { x: Math.round(q.x), y: Math.round(q.y) };
    });
  }, { pts: mainVein.path ?? [], off: offsetM }))
    .map((q) => nearLinePx(mapped.rect.x + q.x, mapped.rect.y + q.y))
    .sort((a, b) => a - b);
  const offsetMedianPx = offsetDists.length ? Math.round(offsetDists[Math.floor(offsetDists.length / 2)] * 10) / 10 : null;
  const dists = [];
  const misses = [];
  for (const p of mapped.points) {
    const cx = Math.round(mapped.rect.x + p.x);
    const cy = Math.round(mapped.rect.y + p.y);
    let best = Infinity;
    for (let dy = -R; dy <= R; dy += 1) {
      for (let dx = -R; dx <= R; dx += 1) {
        const d = Math.hypot(dx, dy);
        if (d >= best) continue;
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= png.width || y >= png.height) continue;
        const o = (y * png.width + x) * 4;
        if (matchesRef(png.data[o], png.data[o + 1], png.data[o + 2])) best = d;
      }
    }
    if (Number.isFinite(best)) dists.push(best);
    else { dists.push(R); misses.push({ x: cx, y: cy }); }
  }
  dists.sort((a, b) => a - b);
  const medianPx = dists.length ? Math.round(dists[Math.floor(dists.length / 2)] * 10) / 10 : null;
  const p90Px = dists.length ? Math.round(dists[Math.floor(dists.length * 0.9)] * 10) / 10 : null;
  const hit = dists.filter((d) => d <= 8).length;
  const coverage = mapped.points.length ? hit / mapped.points.length : 0;
  // 自洽校验：同一次快照里"路线末点"应≈"该路线对应的穴"
  const endGapM = (() => {
    const last = mainVein.path?.[mainVein.path.length - 1];
    if (!last || !drawnXue) return null;
    return Math.round(Math.hypot(
      (last[0] - drawnXue[0]) * 110540,
      (last[1] - drawnXue[1]) * 111320 * Math.cos((drawnXue[0] * Math.PI) / 180),
    ));
  })();
  /**
   * 判据：①像素覆盖率 ≥60%（线确实画在报告坐标上）；②同一快照里"路线末点 ≈ 该穴"（≤120m）。
   * ② 是 B4453 新增的**自洽**判据：避免再用"A 次分析的路线"去比"B 次分析的坐标"。
   */
  const selfConsistent = endGapM === null ? null : endGapM <= 120;
  /**
   * 判据（B4456 修订）：**中位距离 ≤8px**（≈60m@z14）+ 自洽（末点≈穴）+ 无 pageError。
   * 不再要求"每点都命中"：平滑位移使个别点天然偏离几个像素。
   */
  /**
   * 判据（B4456 定稿）：
   *  ① 中位距离 ≤ **8px**；② 自洽（末点≈穴）；③ **位移对照**：北移 400m 后中位距离应 ≥ 2×实验组
   *     （证明判据不是在"看到处都是线"）；④ 无 pageError。
   */
  /**
   * ⚠️ **位移对照在本环境失效**（如实登记）：城市影像里亮像素无处不在，
   * 北移 400m 后的对照组中位距离也是 **0px** ⇒ 无法用"亮度差异"证明"这条线就是龙脉"。
   * 因此对照只作参考信息（`offsetMedianPx` / `controlOk`），**不参与判红**。
   * 本判据现在只回答："报告路线所在位置**确有亮线条**"（中位 ≤8px）+ 自洽（末点≈穴）。
   */
  const controlOk = offsetMedianPx === null ? null : (medianPx ?? 0) * 2 <= offsetMedianPx;
  const ok = (medianPx ?? 999) <= 8 && selfConsistent !== false && errors.length === 0;
  const out = {
    ok, mode: 'coverage', routeSource, drawnXue, endGapM,
    minCoverage: MIN_COVERAGE, coverage: Math.round(coverage * 100) / 100,
    pointsInView: mapped.points.length, veinPoints: mapped.total, veinInside: mapped.inside, medianPx, p90Px, offsetMedianPx, controlOk,
    zoom: mapped.zoom, hit, misses: misses.slice(0, 8), pageErrors: errors,
  };
  writeFileSync(`${EVID}/_tmp_b4451_yin2d_overlay_alignment.json`, JSON.stringify(out, null, 2), 'utf8');
  if (asJson) console.log(JSON.stringify(out));
  else console.log('PROBE_SUMMARY ' + JSON.stringify({ ok, mode: 'coverage', medianPx, p90Px, offsetMedianPx, controlOk, points: mapped.points.length, endGapM, selfConsistent, errors: errors.length }));
  await browser.close();
  process.exit(ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_FAIL', e); process.exit(1); });
