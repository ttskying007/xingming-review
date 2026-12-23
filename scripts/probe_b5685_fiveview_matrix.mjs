#!/usr/bin/env node
/**
 * B5685（复审 §06）—— **五视图运行时矩阵**：同一份真实报告，逐个切视图，读该视图的运行期计数。
 *
 * 现有 `audit_yin_fourview_coverage` 只是**静态消费面**（源码谁读了字段）；
 * 本探针回答"切过去以后真的画了什么"：
 *   · 2D / 卫星 2D：`__yin2dDebug.map` 去重后的图元数（Marker/Polyline/Polygon/CircleMarker/ImageOverlay）+ 分组
 *   · 3D 地形（MapLibre）：`__yin3dTerrainDebug` 的图层数/图源数
 *   · 3D 寻龙（Three.js）：`__yin3dDebug.getLayerStats()` 的非空图层数 / 对象总数 / 23 层
 *   · 卫星 3D（Cesium）：`__yinCesiumDebug.getLayerDebugStats()` 的实体/标签/点合计
 *
 * 用法：`node scripts/probe_b5685_fiveview_matrix.mjs`
 * 输出：`docs/evidence/_tmp_b5685_fiveview_matrix.json` + 一行 PROBE_ASSERT
 * 退出码：0 五视图都有非零图元；1 某视图为零/报错；3 环境不可用（没报告/没切过去）
 */
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { evidencePath } from './lib/out_path.mjs';
import { installOfflineProbeAuth, resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || evidencePath('_tmp_b5685_fiveview_matrix.json');
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const WAIT_ANALYSIS = Number(process.env.PROBE_WAIT_MS || 180_000);
installOfflineProbeAuth();
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-b5685', modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const out = { at: new Date().toISOString(), views: {}, pageErrors: [] };
let code = 0;
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b5685' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5685', name: 'probe-b5685' }));
    localStorage.setItem('xmsy_license_device', 'probe-b5685');
  }, { t: cred.token });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => out.pageErrors.push(String(e).slice(0, 160)));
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
  // 干净缓存（同 b4642 的做法）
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
    await page.getByRole('option', { name: /秦始皇陵/ }).first().click().catch(() => {});
  }
  for (let i = 0; i < Math.floor(WAIT_ANALYSIS / 1000) && !report; i += 1) await page.waitForTimeout(1000);
  if (!report) { console.error('[b5685] 没有拿到 /api/fengshui/yin 报告'); code = 3; }
  if (!code) {
    const dragon = page.locator('button', { hasText: '🐲 寻龙' }).first();
    await dragon.waitFor({ state: 'visible', timeout: 120_000 }).catch(() => {});
    for (let i = 0; i < 300; i += 1) {
      if (!(await dragon.isDisabled().catch(() => true))) break;
      await page.waitForTimeout(400);
    }
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('🐲'));
      btn && btn.click();
    });
    await page.waitForTimeout(8000);
  }

  /** 2D / 卫星 2D：去重后的图元数（复用 b4642 的去重口径） */
  const collect2d = () => page.evaluate(() => {
    const dbg = window.__yin2dDebug;
    const map = dbg?.map;
    if (!map?.eachLayer) return null;
    const seen = new Set();
    const byType = {};
    let total = 0, labeled = 0;
    const walk = (container) => {
      container.eachLayer?.((l) => {
        if (!l || seen.has(l)) return;
        seen.add(l);
        const isGroup = typeof l?.eachLayer === 'function' && !l?._latlngs && !l?._icon && !l?.getBounds;
        if (isGroup) { walk(l); return; }
        let name = 'unknown';
        if (l?._icon) name = 'Marker';
        else if (typeof l?.setRadius === 'function' || l?.options?.radius != null) name = 'CircleMarker';
        else if (l?._image) name = 'ImageOverlay';
        else if (Array.isArray(l?._latlngs)) name = Array.isArray(l._latlngs[0]) && Array.isArray(l._latlngs[0][0]) ? 'Polygon' : 'Polyline';
        else if (l?.getBounds) name = 'Other';
        if (name === 'unknown') return;
        total += 1;
        byType[name] = (byType[name] ?? 0) + 1;
        if (l?.getTooltip?.() || l?._tooltip || l?.getPopup?.() || l?._popup) labeled += 1;
      });
    };
    walk(map);
    const gc = dbg?.groupCounts ?? {};
    return { total, labeled, byType, groups: Object.keys(gc).length, groupCounts: gc, route: Array.isArray(dbg?.route) ? dbg.route.length : null };
  });

  /** 切换视图（按钮文本在各线程视图里是固定 emoji+文字） */
  const clickView = async (label) => {
    const btn = page.locator('button', { hasText: label }).first();
    if (!(await btn.count())) return false;
    await btn.click().catch(() => {});
    return true;
  };

  /**
   * B5689（复审 §06 跨视图对齐）—— 取报告里 **穴 #1** 的坐标作为同一 featureId 的目标，
   * 在 2D / 3D地形 / 3D寻龙 / Cesium 四个视图里各自投影到画布，比对是否在视口内 + 同坐标对象存在。
   */
  const target = (() => {
    const det = report?.results?.[0]?.details ?? {};
    const bp = det.bestPoints?.[0];
    const c = bp?.coordinates;
    if (Array.isArray(c) && c.length >= 2) return { lat: Number(c[0]), lng: Number(c[1]), source: 'bestPoints[0].coordinates' };
    return null;
  })();
  out.alignment = { target, views: {}, targets: [], multi: {} };
  /**
   * B5691（复审 §06）—— **多要素**目标集：穴 #1 / 明堂中心 / 主脉首中尾 / 水口 / 四象四方（按 direction+distance 从穴推出）。
   * 同一个 id 在 2D / 3D地形 / 3D寻龙 / Cesium 各自投影 → 记录是否在视口内，并对公共点做
   * 相似变换（旋转+缩放+平移）拟合，报 RMS 像素残差（跨视图几何一致性）。
   */
  const multiTargets = (() => {
    const det = report?.results?.[0]?.details ?? {};
    const list = [];
    const bp = det.bestPoints?.[0]?.coordinates;
    if (Array.isArray(bp)) list.push({ id: 'xue1', lat: bp[0], lng: bp[1] });
    const mt = det.mingTang?.center;
    if (Array.isArray(mt) && Number.isFinite(mt[0]) && Number.isFinite(mt[1])) list.push({ id: 'mingtang', lat: mt[0], lng: mt[1] });
    const veins = Array.isArray(det.dragonVeins) ? det.dragonVeins : [];
    const main = veins.find((v) => v?.level === 'main') || veins[0];
    const vp = main?.path;
    if (Array.isArray(vp) && vp.length >= 3) {
      const mid = Math.floor(vp.length / 2);
      list.push({ id: 'vein_start', lat: vp[0][0], lng: vp[0][1] });
      list.push({ id: 'vein_mid', lat: vp[mid][0], lng: vp[mid][1] });
      list.push({ id: 'vein_end', lat: vp[vp.length - 1][0], lng: vp[vp.length - 1][1] });
    }
    const wg = det.waterGateInfo?.position;
    if (Array.isArray(wg) && Number.isFinite(wg[0]) && Number.isFinite(wg[1])) list.push({ id: 'watergate', lat: wg[0], lng: wg[1] });
    const fs4 = det.fourSymbols ?? {};
    if (Array.isArray(bp)) {
      for (const k of ['qinglong', 'baihu', 'zhuque', 'xuanwu']) {
        const f = fs4[k];
        if (f && Number.isFinite(f.direction) && Number.isFinite(f.distance)) {
          const br = (f.direction * Math.PI) / 180;
          list.push({
            id: k,
            lat: bp[0] + (Math.cos(br) * f.distance) / 110540,
            lng: bp[1] + (Math.sin(br) * f.distance) / (111320 * Math.max(0.01, Math.cos((bp[0] * Math.PI) / 180))),
          });
        }
      }
    }
    return list;
  })();
  out.alignment.targets = multiTargets;
  // B5692：把 fourSymbols 的 direction/distance/shape 摘要留下（为什么某方位没进目标集）
  {
    const fs4 = report?.results?.[0]?.details?.fourSymbols ?? {};
    out.alignment.fourSymbols = Object.fromEntries(['qinglong', 'baihu', 'zhuque', 'xuanwu'].map((k) => {
      const f = fs4[k] ?? {};
      return [k, { direction: f.direction ?? null, distance: f.distance ?? null, shape: f.shape ?? null, height: f.height ?? null, hasDir: Number.isFinite(f.direction), hasDist: Number.isFinite(f.distance) }];
    }));
  }

  // ① 2D（切回后图层重建，给足 10s；并等图元 >0 再读，最多 30s）
  if (!code) {
    await clickView('🗺️ 2D');
    // 等图层组全部落地并稳定（B5690：>=500 可能停在"道路+水法"已画、穴位还没画的中途 ⇒ 用 ≥780 或稳定两次）
    {
      let prev = -1, stable = 0;
      for (let i = 0; i < 45; i += 1) {
        await page.waitForTimeout(1000);
        const c = await collect2d();
        const n = c?.total ?? 0;
        if (n === prev) stable += 1; else { stable = 0; prev = n; }
        if (n >= 700 && stable >= 2) break;
      }
    }
    await page.waitForTimeout(1200);
    out.views['2d'] = await collect2d();
    if (target) {
      out.alignment.views['2d'] = await page.evaluate(({ lat, lng }) => {
        const map = window.__yin2dDebug?.map;
        if (!map?.latLngToContainerPoint) return null;
        let markerAt = false;
        map.eachLayer(function walk(l) {
          if (markerAt) return;
          if (l?._icon) {
            const ll = l.getLatLng?.();
            if (ll && Math.abs(ll.lat - lat) < 1e-6 && Math.abs(ll.lng - lng) < 1e-6) markerAt = true;
            return;
          }
          if (typeof l?.eachLayer === 'function') l.eachLayer(walk);
        });
        const pt = map.latLngToContainerPoint([lat, lng]);
        const size = map.getSize();
        return { x: Math.round(pt.x), y: Math.round(pt.y), inside: pt.x >= 0 && pt.y >= 0 && pt.x <= size.x && pt.y <= size.y, mapSize: [size.x, size.y], markerAt };
      }, target);
    }
    if (multiTargets.length) {
      out.alignment.multi['2d'] = await page.evaluate((ts) => {
        const map = window.__yin2dDebug?.map;
        if (!map?.latLngToContainerPoint) return null;
        const size = map.getSize();
        return ts.map((t) => {
          const p = map.latLngToContainerPoint([t.lat, t.lng]);
          return { id: t.id, x: Math.round(p.x), y: Math.round(p.y), inside: p.x >= 0 && p.y >= 0 && p.x <= size.x && p.y <= size.y };
        });
      }, multiTargets);
    }
    out.views['2d'].diag = await page.evaluate(() => {
      const dbg = window.__yin2dDebug; const map = dbg?.map;
      let top = 0; try { map?.eachLayer?.(() => { top += 1; }); } catch { /* ignore */ }
      return { top, leafletCount: document.querySelectorAll('.leaflet-container').length,
        mapIsAttached: (() => { try { return !!map?.getContainer?.()?.isConnected; } catch { return null; } })(),
        hasCanvas3d: !!document.querySelector('.maplibregl-canvas'),
        hasCesium: !!document.querySelector('.cesium-viewer'),
      };
    });
  }
  // ② 卫星 2D
  if (!code) {
    await clickView('🛰️ 卫星');
    {
      let prev = -1, stable = 0;
      for (let i = 0; i < 45; i += 1) {
        await page.waitForTimeout(1000);
        const c = await collect2d();
        const n = c?.total ?? 0;
        if (n === prev) stable += 1; else { stable = 0; prev = n; }
        if (n >= 700 && stable >= 2) break;
      }
    }
    await page.waitForTimeout(1200);
    out.views.satellite = await collect2d();
  }
  // ③ 3D 地形（MapLibre）——等 canvas 出现且 debug 有图层
  if (!code) {
    await clickView('🌐 3D');
    for (let i = 0; i < 45; i += 1) {
      await page.waitForTimeout(1000);
      const n = await page.evaluate(() => {
        try { return typeof window.__yin3dTerrainDebugGet === 'function' ? (window.__yin3dTerrainDebugGet().layerCount ?? 0) : 0; } catch { return 0; }
      });
      if (n >= 12) break;
    }
    await page.waitForTimeout(1500);
    out.views['3d'] = await page.evaluate(() => ({
      // B5687：按需读当前样式（各图层 effect 落地时间不同）
      debug: (typeof window.__yin3dTerrainDebugGet === 'function' ? window.__yin3dTerrainDebugGet() : window.__yin3dTerrainDebug) ?? null,
      hasCanvas: !!document.querySelector('.maplibregl-canvas'),
      nineStar: window.__yin3dViewDebug ?? null,
    }));
    if (target) {
      out.alignment.views['3d'] = await page.evaluate(({ lat, lng }) => {
        try { return typeof window.__yin3dTerrainDebugProject === 'function' ? window.__yin3dTerrainDebugProject(lng, lat) : null; } catch { return null; }
      }, target);
    }
    if (multiTargets.length) {
      out.alignment.multi['3d'] = await page.evaluate((ts) => {
        if (typeof window.__yin3dTerrainDebugProject !== 'function') return null;
        return ts.map((t) => {
          try {
            const p = window.__yin3dTerrainDebugProject(t.lng, t.lat);
            return { id: t.id, x: p?.x ?? -1, y: p?.y ?? -1, inside: p?.inside === true };
          } catch { return { id: t.id, x: -1, y: -1, inside: false }; }
        });
      }, multiTargets);
    }
  }
  // ④ 3D 寻龙（Three.js）
  if (!code) {
    await clickView('🐲 寻龙'); await page.waitForTimeout(6000);
    out.views['3d-dragon'] = await page.evaluate(() => {
      const eng = window.__yin3dDebug;
      if (!eng?.getLayerStats) return null;
      const s = eng.getLayerStats();
      const names = Object.keys(s.layers ?? {});
      const nonEmpty = names.filter((n) => (s.layers[n].objects ?? 0) > 0);
      const visible = names.filter((n) => s.layers[n].visible);
      let objects = 0; for (const n of names) objects += s.layers[n].objects ?? 0;
      const layers = {}; for (const n of names) layers[n] = { objects: s.layers[n].objects ?? 0, visible: !!s.layers[n].visible };
      return { layerCount: names.length, nonEmptyLayers: nonEmpty.length, visibleLayers: visible.length, objects, layers, counters: s.counters ?? {} };
    });
    if (target) {
      out.alignment.views['3d-dragon'] = await page.evaluate(({ lat, lng }) => {
        const e = window.__yin3dDebug;
        if (!e?.projectToScreen) return null;
        try { return e.projectToScreen(lat, lng, 0); } catch { return null; }
      }, target);
    }
    if (multiTargets.length) {
      out.alignment.multi['3d-dragon'] = await page.evaluate((ts) => {
        const e = window.__yin3dDebug;
        if (!e?.projectToScreen) return null;
        return ts.map((t) => {
          try {
            const p = e.projectToScreen(t.lat, t.lng, 0);
            return { id: t.id, x: p?.x ?? -1, y: p?.y ?? -1, inside: p?.inside === true };
          } catch { return { id: t.id, x: -1, y: -1, inside: false }; }
        });
      }, multiTargets);
    }
  }
  // ⑤ 卫星 3D（Cesium）——引擎 chunk ~10MB + WebGL 初始化；等最多 60s
  if (!code) {
    await clickView('🌏 卫星3D');
    for (let i = 0; i < 60; i += 1) {
      await page.waitForTimeout(1000);
      const ready = await page.evaluate(() => !!window.__yinCesiumDebug && !!document.querySelector('.cesium-viewer'));
      if (ready) break;
    }
    /**
     * B5688：Cesium 的绘制是 async 链（龙脉 await → 穴位 → 水法 → 道路 → 标注…）——
     * 首版只看 `.cesium-viewer` 再等 6s 时只剩 `标注` 一层（实际 19 层 214 实体）。
     * 改为**等计数稳定**（连续 3 次读数不变或 45s 上限）。
     */
    let last = -1, stable = 0;
    for (let i = 0; i < 45; i += 1) {
      await page.waitForTimeout(1000);
      const n = await page.evaluate(() => {
        const e = window.__yinCesiumDebug;
        if (!e?.getLayerDebugStats) return -1;
        const s = e.getLayerDebugStats();
        return Object.keys(s.layers ?? {}).length * 1000 + (s.totalEntities ?? 0);
      });
      if (n === last) stable += 1; else { stable = 0; last = n; }
      // 至少等 20s 且连续 5s 不变才算稳定（首轮实测有 84 / 348 两个平台，标注是晚到批次）
      if (i >= 20 && stable >= 5) break;
    }
    if (target) {
      out.alignment.views.cesium3d = await page.evaluate(({ lat, lng }) => {
        const e = window.__yinCesiumDebug;
        if (!e?.projectToScreen) return null;
        try { return e.projectToScreen(lat, lng); } catch { return null; }
      }, target);
    }
    if (multiTargets.length) {
      out.alignment.multi.cesium3d = await page.evaluate((ts) => {
        const e = window.__yinCesiumDebug;
        if (!e?.projectToScreen) return null;
        return ts.map((t) => {
          try {
            const p = e.projectToScreen(t.lat, t.lng);
            return { id: t.id, x: p?.x ?? -1, y: p?.y ?? -1, inside: p?.inside === true };
          } catch { return { id: t.id, x: -1, y: -1, inside: false }; }
        });
      }, multiTargets);
    }
    out.views.cesium3d = await page.evaluate(() => {
      const eng = window.__yinCesiumDebug;
      if (!eng?.getLayerDebugStats) return { hasViewer: !!document.querySelector('.cesium-viewer'), stats: null };
      const s = eng.getLayerDebugStats();
      return { hasViewer: !!document.querySelector('.cesium-viewer'), layerCount: Object.keys(s.layers ?? {}).length, totalEntities: s.totalEntities, totalLabels: s.totalLabels, totalPoints: s.totalPoints, viewerEntities: s.viewerEntities ?? null, layers: Object.keys(s.layers ?? {}), layerDetail: s.layers };
    });
  }

  /** 相似变换（旋转+统一缩放+平移）最小二乘拟合的 RMS 像素残差（跨视图几何一致性） */
  const simRms = (mk, mk2) => {
    const A = out.alignment.multi[mk], B = out.alignment.multi[mk2];
    if (!Array.isArray(A) || !Array.isArray(B)) return null;
    const bById = new Map(B.map((p) => [p.id, p]));
    const pairs = A.filter((p) => p.inside).map((p) => [p, bById.get(p.id)]).filter(([, q]) => q && q.inside);
    if (pairs.length < 3) return null;
    const n = pairs.length;
    const ax = pairs.reduce((s, [p]) => s + p.x, 0) / n;
    const ay = pairs.reduce((s, [p]) => s + p.y, 0) / n;
    const bx = pairs.reduce((s, [, q]) => s + q.x, 0) / n;
    const by = pairs.reduce((s, [, q]) => s + q.y, 0) / n;
    let re = 0, im = 0, sxx = 0, syy = 0;
    for (const [p, q] of pairs) {
      const zax = p.x - ax, zay = p.y - ay, zbx = q.x - bx, zby = q.y - by;
      re += zbx * zax + zby * zay;
      im += zby * zax - zbx * zay;
      sxx += zax * zax + zay * zay;
      syy += zbx * zbx + zby * zby;
    }
    if (!(sxx > 0) || !(syy > 0)) return null;
    const scale = Math.sqrt(syy / sxx);
    const th = Math.atan2(im, re);
    const cos = Math.cos(th), sin = Math.sin(th);
    let acc = 0;
    for (const [p, q] of pairs) {
      const zax = p.x - ax, zay = p.y - ay;
      const px = bx + scale * (cos * zax - sin * zay);
      const py = by + scale * (sin * zax + cos * zay);
      acc += (px - q.x) ** 2 + (py - q.y) ** 2;
    }
    return { n, rms: Number(Math.sqrt(acc / n).toFixed(2)) };
  };
  out.alignment.multiSummary = {
    counts: Object.fromEntries(Object.entries(out.alignment.multi ?? {}).map(([k, arr]) => [k, { inside: (arr ?? []).filter((p) => p.inside).length, total: (arr ?? []).length }])),
    residuals: {
      '2d-vs-dragon': simRms('2d', '3d-dragon'),
      '2d-vs-cesium': simRms('2d', 'cesium3d'),
      '2d-vs-terrain3d': simRms('2d', '3d'),
    },
  };

  const v = out.views;
  const ok2d = (v['2d']?.total ?? 0) > 0;
  const okSat = (v.satellite?.total ?? 0) > 0;
  const ok3d = ((v['3d']?.debug?.layerCount ?? 0) > 0);
  const okDragon = (v['3d-dragon']?.nonEmptyLayers ?? 0) >= 10;
  const okCesium = ((v.cesium3d?.totalEntities ?? 0) + (v.cesium3d?.totalLabels ?? 0) + (v.cesium3d?.totalPoints ?? 0)) > 0;
  const al = out.alignment?.views ?? {};
  const alInside = ['2d', '3d', '3d-dragon', 'cesium3d'].map((k) => (al[k]?.inside === true));
  const okAlignment = target ? alInside.every(Boolean) : true;
  /**
   * 跨视图几何一致性：**不要求各视图的"在视口内"比例相同**（2D 缩放与 Cesium 2500m 视锥本来覆盖不同范围）；
   * 判据取 **2D vs 3D寻龙 的公共在视口点**（同一俯视语义），相似变换拟合 RMS ≤ 20 px。
   * 其余视图的 inside 计数与 Cesium 透视下的拟合残差**只作记录**。
   */
  const ms = out.alignment.multiSummary?.counts ?? {};
  const res = out.alignment.multiSummary?.residuals ?? {};
  const okMulti = multiTargets.length === 0 ? true
    : ((res['2d-vs-dragon']?.n ?? 0) >= 3 && (res['2d-vs-dragon']?.rms ?? 999) <= 20);
  const result = { ok2d, okSat, ok3d, okDragon, okCesium, okAlignment, okMulti };
  out.checks = result;
  if (!Object.values(result).every(Boolean)) {
    const bad = Object.entries(result).filter(([, x]) => !x).map(([k]) => k);
    console.error(`[b5685] 视图计数为 0/不足：${bad.join(',')} | ${JSON.stringify(result)}`);
    code = 1;
  }
  if (out.pageErrors.length) { console.error(`[b5685] pageerror ${out.pageErrors.length}`); code = 1; }
  if (code === 0) {
    console.log(`PROBE_ASSERT ok [b5685-fiveview] 2d=${v['2d']?.total} 卫星2d=${v.satellite?.total} 3dlayers=${v['3d']?.debug?.layerCount} 寻龙非空层=${v['3d-dragon']?.nonEmptyLayers}/${v['3d-dragon']?.layerCount} cesium=${(v.cesium3d?.totalEntities ?? 0)}+${(v.cesium3d?.totalLabels ?? 0)}+${(v.cesium3d?.totalPoints ?? 0)} 对齐=${okAlignment} 多要素=${okMulti} pageerror=${out.pageErrors.length}`);
  }
} finally {
  try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); } catch { /* ignore */ }
  await browser.close();
}
process.exit(code);
