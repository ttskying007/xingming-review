#!/usr/bin/env node
/**
 * **B5651 —— 人生 K 线「有效系统 N/7」端到端（B5649 的 UI 面）**
 *
 * 背景：B5649 给 `YearPoint` 加了 `coverage`，悬停面板显示「有效系统 N/7（回填 M）」。
 * 源码锁只能证明"写了这段代码"，证明不了"用户悬停时真的能看到" —— 这正是仓库反复踩的
 * 「源码有 ≠ 产物有 ≠ 真机渲染有」（B4274/B4275/B4289）。
 *
 * 本探针：
 *  ① 自签带 mingli 授权的令牌（登录 token 不带模块授权，会停在「需要激活」门 —— B5244 的教训）；
 *  ② 跑一次默认排盘，切到「K线」面板；
 *  ③ 在图表 SVG 上**真实移动鼠标**触发 hover，断言工具提示里出现
 *     `有效系统` + `N/7`，且整页没有 `NaN` 文本（B5647 的 NaN 护栏的可视面）。
 *
 * 用法：`node scripts/probe_b5651_lifekline_coverage.mjs`
 * 输出：`docs/evidence/_tmp_b5651_lifekline_coverage.json` + 一行 PROBE_ASSERT
 * 退出码：0 通过；1 断言失败；3 环境不可用（找不到入口/面板没切过去）
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createHmac } from 'node:crypto';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b5651_lifekline_coverage.json';
const WAIT = Number(process.env.PROBE_WAIT_MS || 180_000);

function readSecret() {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'server', 'data', 'config.json'), 'utf8'));
    if (cfg?.license?.jwtSecret) return String(cfg.license.jwtSecret);
  } catch { /* 落 env */ }
  return process.env.LICENSE_SECRET ? String(process.env.LICENSE_SECRET) : '';
}
function signToken(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const pl = b64u(JSON.stringify({
    deviceId: 'probe-b5651', userId: 'probe-b5651',
    grants: [
      { module: 'mingli', expiresAt: Date.now() + 3_600_000 },
      { module: 'fengshui', expiresAt: Date.now() + 3_600_000 },
    ],
    iat: now, exp: now + 3600,
  }));
  return `${h}.${pl}.${b64u(createHmac('sha256', secret).update(`${h}.${pl}`).digest())}`;
}

const secret = readSecret();
if (!secret) { console.error('[b5651] 拿不到 license.jwtSecret'); process.exit(3); }
const token = signToken(secret);

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
let code = 0;
const out = { at: new Date().toISOString(), panel: 'K线', hover: null, pageErrors: [] };
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5651', name: 'probe' }));
    localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b5651' }));
  }, { t: token });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => out.pageErrors.push(String(e).slice(0, 160)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(4000);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.getByRole('button', { name: t });
    if (await b.count()) { await b.first().click().catch(() => {}); break; }
  }

  // 排盘（默认输入即可；#calculate_btn 在自签令牌下 ~4s 才挂出来 —— 必须轮询）
  const btn = page.locator('#calculate_btn');
  let ready = false;
  for (let i = 0; i < 40; i += 1) { if (await btn.count()) { ready = true; break; } await page.waitForTimeout(1000); }
  if (!ready) { console.error('[b5651] 找不到 #calculate_btn'); code = 3; }
  if (!code) {
    await btn.first().evaluate((el) => el.click());
    const t0 = Date.now();
    while (Date.now() - t0 < WAIT) {
      const busy = await page.evaluate(() => document.querySelector('#calculate_btn')?.disabled ?? false);
      if (!busy) break;
      await page.waitForTimeout(1500);
    }

    // 切到 K线（侧栏/顶栏都是文字按钮；点前点后取 h1..h3 marker，防"没切过去"）
    const marker = () => page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3')]
      .slice(0, 2).map((e) => (e.textContent || '').trim()).join('|'));
    const before = await marker();
    const nav = page.getByText('K线', { exact: true }).first();
    if (!(await nav.count())) { console.error('[b5651] 侧栏没有「K线」入口'); code = 3; }
    if (!code) {
      await nav.evaluate((n) => n.click()).catch(() => {});
      await page.waitForTimeout(2500);
      const after = await marker();
      const svg = page.locator('[data-report-capture*="人生K线"] svg').first();
      if (!(await svg.count())) { console.error('[b5651] K线面板没有图表 SVG（可能没切过去）'); code = 3; }
      if (!code) {
        // 真实鼠标移动触发 onMouseMove ⇒ hover 状态 ⇒ 生成工具提示
        const box = await svg.boundingBox();
        if (!box) { console.error('[b5651] 图表不可见'); code = 3; }
        else {
          await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.5);
          await page.mouse.move(box.x + box.width * 0.46, box.y + box.height * 0.5);
          await page.waitForTimeout(800);
          const cov = page.locator('[data-testid="lifekline-coverage"]');
          const hasCov = await cov.count();
          const covText = hasCov ? (await cov.first().innerText()).trim() : '';
          // B5651b：缺项清单在 `title`（悬停原生提示）里 —— 读出来断言，别只看 N/7
          const covTitle = hasCov ? String((await cov.first().getAttribute('title')) || '') : '';
          const panelText = await page.evaluate(() => {
            const el = document.querySelector('[data-report-capture*="人生K线"]');
            return (el?.textContent || '').replace(/\s+/g, ' ').trim();
          });
          out.hover = { markerBefore: before, markerAfter: after, found: !!hasCov, text: covText, title: covTitle };
          out.nanInPanel = /NaN|Infinity/.test(panelText);
          const okCoverage = hasCov && /有效系统/.test(await page.evaluate(() => {
            const el = document.querySelector('[data-testid="lifekline-coverage"]');
            return (el?.parentElement?.textContent || '');
          })) && /\d+\/7/.test(covText);
          if (!okCoverage) { console.error(`[b5651] 悬停未显示「有效系统 N/7」（cov=${covText || '无'}）`); code = 1; }
          /**
           * 回填 >0 时，`title` 必须列出**缺哪几系**（B5651：只说 N/7 读者还得猜）。
           * 反证：回填 = 0 时不该出现"缺数据："。
           */
          const m2 = /(\d+)\/7/.exec(covText);
          const backfilled = covText.includes('回填') || !!(m2 && Number(m2[1]) < 7);
          if (backfilled) {
            if (!/缺数据：/.test(covTitle) || !/(皇极|八字|紫微|铁板|邵子|大定|七政)/.test(covTitle)) {
              console.error(`[b5651] 回填>0 但 title 没列缺项：${covTitle || '（无 title）'}`); code = 1;
            }
          } else if (/缺数据：/.test(covTitle)) {
            console.error('[b5651] 七系齐全却写了「缺数据：」'); code = 1;
          }
          if (out.nanInPanel) { console.error('[b5651] 面板文本出现 NaN/Infinity'); code = 1; }
          if (out.pageErrors.length) { console.error(`[b5651] pageerror ${out.pageErrors.length} 条`); code = 1; }
        }
      }
    }
  }
} finally {
  try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); } catch { /* 证据落盘失败不改退出码 */ }
  await browser.close();
}
if (code === 0) {
  console.log(`PROBE_ASSERT ok [b5651-lifekline-coverage] 有效系统="${out.hover?.text}" 缺项=${JSON.stringify(out.hover?.title || '')} NaN=${out.nanInPanel} pageerror=${out.pageErrors.length}`);
}
process.exit(code);
