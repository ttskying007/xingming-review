#!/usr/bin/env node
/**
 * B5674（复审 MAP-02 的浏览器红例）—— **同点数换坐标，3D 必须重算几何**。
 *
 * 复审要求：冻结 DEM/相机/朝向/选择/强度，把同 ID 水线中点向东移两格（点数不变），
 * 断言场景顶点确实更新（不是停在旧位置）。本探针直接在真机引擎上做：
 *   1. 打开阴宅 3D，取 `window.__yin3dDebug` 引擎与 water 图层几何；
 *   2. 用 `engine.updateTerrain(engine.config.dem, {...config, waterFeatures: shifted})` 注入**同点数**新坐标；
 *   3. 比较注入前后 water 图层首个几何的顶点数组（必须在容差外变化）；
 *   4. 同样对候选穴（xuePoints）做北移一格。
 *
 * 说明：这一层验证「引擎收到同点数新坐标会不会重算」；React 指纹层由 b5659 单测覆盖。
 * 用法：node scripts/probe_b5674_yin3d_revision.mjs
 * 退出码：0 通过；1 断言失败；3 环境不可用
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createHmac } from 'node:crypto';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b5674_yin3d_revision.json';

function readSecret() {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'server', 'data', 'config.json'), 'utf8'));
    if (cfg?.license?.jwtSecret) return String(cfg.license.jwtSecret);
  } catch { /* env */ }
  return process.env.LICENSE_SECRET ? String(process.env.LICENSE_SECRET) : '';
}
function signToken(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const pl = b64u(JSON.stringify({
    deviceId: 'probe-b5674', userId: 'probe-b5674',
    grants: [{ module: 'fengshui', expiresAt: Date.now() + 3_600_000 }],
    iat: now, exp: now + 3600,
  }));
  return `${h}.${pl}.${b64u(createHmac('sha256', secret).update(`${h}.${pl}`).digest())}`;
}

const secret = readSecret();
if (!secret) { console.error('[b5674] 拿不到 license.jwtSecret'); process.exit(3); }

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const out = { at: new Date().toISOString(), water: null, xue: null, pageErrors: [] };
let code = 0;
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5674', name: 'probe' }));
    localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b5674' }));
  }, { t: signToken(secret) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => out.pageErrors.push(String(e).slice(0, 160)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(4000);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.getByRole('button', { name: t });
    if (await b.count()) { await b.first().click().catch(() => {}); break; }
  }

  // 先进阴宅风水面板（导航点击），再选历史名墓
  await page.locator('text=阴宅风水').first().click().catch(() => {});
  await page.waitForTimeout(1500);
  // 历史名墓 → 秦始皇陵（不用 .first()：第一个 combobox 是城市选择器）
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  if (!(await combo.count())) { console.error('[b5674] 找不到历史名墓下拉'); code = 3; }
  if (!code) {
    await combo.first().click();
    const opt = page.getByRole('option', { name: /秦始皇陵/ });
    if (!(await opt.count())) { console.error('[b5674] 找不到秦始皇陵'); code = 3; }
    else await opt.first().click();
  }
  if (!code) {
    // 等分析完成（寻龙按钮可用）
    const dragon = page.locator('button', { hasText: '🐲' }).first();
    await dragon.waitFor({ state: 'visible', timeout: 300_000 });
    for (let i = 0; i < 600; i += 1) {
      if (!(await dragon.isDisabled().catch(() => true))) break;
      await page.waitForTimeout(400);
    }
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('🐲'));
      btn && btn.click();
    });
    // 等引擎挂上
    let ready = false;
    for (let i = 0; i < 120; i += 1) {
      ready = await page.evaluate(() => !!window.__yin3dDebug && !!window.__yin3dDebug.config && !!window.__yin3dDebug.layers);
      if (ready) break;
      await page.waitForTimeout(1000);
    }
    if (!ready) { console.error('[b5674] 3D 引擎未就绪（__yin3dDebug）'); code = 3; }
  }
  if (!code) {
    // 等水系数据进引擎（分析晚到）
    for (let i = 0; i < 60; i += 1) {
      const n = await page.evaluate(() => (window.__yin3dDebug?.config?.waterFeatures ?? []).filter((w) => (w.path ?? []).length >= 3).length);
      if (n > 0) break;
      await page.waitForTimeout(1000);
    }
    const result = await page.evaluate(async () => {
      const eng = window.__yin3dDebug;
      const dem = eng.config.dem;
      /**
       * 取整层所有几何顶点的**指纹**（长度 + 加权和）。
       * 单取第一个 child 会撞上"箭头 InstancedMesh / 光晕"等不含路径顶点的对象（首跑 diff=0 就是这个坑）。
       */
      const layerFp = (layerName) => {
        const g = eng.layers.get(layerName);
        if (!g?.children?.length) return null;
        let len = 0, sum = 0, objs = 0;
        g.traverse((o) => {
          const arr = o?.geometry?.attributes?.position?.array;
          if (arr) {
            objs += 1;
            len += arr.length;
            for (let i = 0; i < arr.length; i += 97) sum += arr[i] * (i % 13 + 1);
          }
          // Sprite/标注的位置在 object.position（几何是共享平面）——必须一并计入
          const p = o?.position;
          if (p && Number.isFinite(p.x)) sum += (p.x + p.y * 3 + p.z * 7) * 1e-4;
        });
        return { len, sum: Number(sum.toFixed(6)), objs };
      };
      const fpDiff = (a, b) => {
        if (!a || !b) return null;
        return a.len !== b.len || Math.abs(a.sum - b.sum) > 1e-6;
      };
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const report = {};

      // ① 水线：同点数，中点向东移 0.0004°（≈30–40m，至少两格）
      const waters = (eng.config.waterFeatures ?? []).map((w) => ({ ...w, path: (w.path ?? []).map((p) => [p[0], p[1]]) }));
      const wi = waters.findIndex((w) => (w.path ?? []).length >= 3);
      if (wi < 0) {
        const n = (eng.config.waterFeatures ?? []).length;
        return { ok: false, reason: `没有 ≥3 点的水线（waterFeatures=${n}）` };
      }
      const beforeW = layerFp('water');
      const mid = Math.floor(waters[wi].path.length / 2);
      waters[wi].path[mid] = [waters[wi].path[mid][0], waters[wi].path[mid][1] + 0.0004];
      eng.updateTerrain(dem, { ...eng.config, waterFeatures: waters });
      await sleep(1200);
      const afterW = layerFp('water');
      report.water = { changed: fpDiff(beforeW, afterW), before: beforeW, after: afterW };

      // ② 候选穴：同数量，第一穴北移 0.0004°
      const xues = (eng.config.xuePoints ?? []).map((p) => ({ ...p, coordinates: [...p.coordinates] }));
      if (xues.length === 0) return { ok: false, reason: '没有候选穴', water: report.water };
      const beforeX = layerFp('xuePoints');
      xues[0].coordinates = [xues[0].coordinates[0] + 0.0004, xues[0].coordinates[1]];
      eng.updateTerrain(dem, { ...eng.config, xuePoints: xues });
      await sleep(1200);
      const afterX = layerFp('xuePoints');
      report.xue = { changed: fpDiff(beforeX, afterX), before: beforeX, after: afterX };
      return { ok: true, ...report };
    });
    out.water = result?.water ?? null;
    out.xue = result?.xue ?? null;
    if (!result?.ok) { console.error('[b5674] ' + (result?.reason || 'unknown')); code = result?.reason?.includes('没有') ? 3 : 1; }
    else {
      // 顶点数组长度相同且出现 >1e-3 的差异 ⇒ 几何确实按新坐标重算了
      const okW = out.water?.changed === true;
      const okX = out.xue?.changed === true;
      if (!okW) { console.error(`[b5674] 水线同点数换坐标未更新（${JSON.stringify(out.water)}）`); code = 1; }
      if (!okX) { console.error(`[b5674] 穴点同数量换坐标未更新（${JSON.stringify(out.xue)}）`); code = 1; }
    }
  }
  if (out.pageErrors.length) { console.error(`[b5674] pageerror ${out.pageErrors.length}`); code = 1; }
} finally {
  try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); } catch { /* ignore */ }
  await browser.close();
}
if (code === 0) {
  console.log(`PROBE_ASSERT ok [b5674-yin3d-revision] waterChanged=${out.water?.changed} xueChanged=${out.xue?.changed} pageerror=${out.pageErrors.length}`);
}
process.exit(code);
