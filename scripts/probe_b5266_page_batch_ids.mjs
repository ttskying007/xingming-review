#!/usr/bin/env node
/**
 * **B5266 —— 真机扫"页面上有没有批次号"（`Bxxxx`）**
 *
 * 为什么不用静态扫描做最终判据：`src/engine` 里含 `Bxxxx` 的字符串有 **347 处**，
 * 但绝大多数在 `coverageNote` / 模块级 `summary` 这类**不被渲染**的字段里
 * （面板渲染的是 `rules[].reason`）。静态扫描会把它们全算成缺陷 ⇒ 噪声大于信号。
 *
 * 真机判据（唯一不会撒谎的那一层）：七个面板的**可见正文**里不许出现 `B\d{3,5}`。
 * 实测修完 B5265/B5266 后：八字 0 ｜ 紫微 0 ｜ 神数 0 ｜ 大定 0 ｜ K线 0 ｜ 百年批算 0 ｜ 综合报告 0。
 *
 * 用法：`node scripts/probe_b5266_page_batch_ids.mjs`
 * 输出：`docs/evidence/_tmp_b5266_page_batch_ids.json` + `PROBE_ASSERT`
 * 退出码：0 通过；3 环境不可用；4 有批次号
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createHmac } from 'node:crypto';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b5266_page_batch_ids.json';
const WAIT = Number(process.env.PROBE_WAIT_MS || 240_000);
const PANELS = (process.env.PROBE_PANELS || '八字,紫微,神数,大定,K线,百年批算,综合报告')
  .split(',').map((s) => s.trim()).filter(Boolean);

function readSecret() {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'server', 'data', 'config.json'), 'utf8'));
    if (cfg?.license?.jwtSecret) return String(cfg.license.jwtSecret);
  } catch { /* 落到环境变量 */ }
  return process.env.LICENSE_SECRET ? String(process.env.LICENSE_SECRET) : '';
}
function sign(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const pl = b64u(JSON.stringify({
    deviceId: 'probe-b5266', userId: 'probe-b5266',
    grants: [{ module: 'mingli', expiresAt: Date.now() + 3_600_000 }, { module: 'fengshui', expiresAt: Date.now() + 3_600_000 }],
    iat: now, exp: now + 3600,
  }));
  return `${h}.${pl}.${b64u(createHmac('sha256', secret).update(`${h}.${pl}`).digest())}`;
}

const secret = readSecret();
if (!secret) { console.error('[b5266] 拿不到 license.jwtSecret'); process.exit(3); }
const browser = await chromium.launch({ executablePath: EXEC, headless: true });
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5266', name: 'probe' }));
    localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b5266' }));
  }, { t: sign(secret) });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(4000);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.getByRole('button', { name: t });
    if (await b.count()) { await b.first().click().catch(() => {}); break; }
  }

  const btn = page.locator('#calculate_btn');
  let ready = false;
  for (let i = 0; i < 30; i += 1) { if (await btn.count()) { ready = true; break; } await page.waitForTimeout(1000); }
  if (!ready) { console.error('[b5266] 找不到 #calculate_btn'); process.exit(3); }
  await btn.first().evaluate((el) => el.click());
  const t0 = Date.now();
  while (Date.now() - t0 < WAIT) {
    const busy = await page.evaluate(() => document.querySelector('#calculate_btn')?.disabled ?? false);
    if (!busy) break;
    await page.waitForTimeout(1500);
  }

  const perPanel = {};
  for (const name of PANELS) {
    const nav = page.getByText(name, { exact: true }).first();
    const found = await nav.count();
    if (found) await nav.evaluate((n) => n.click());
    await page.waitForTimeout(2500);
    const txt = await page.evaluate(() => ((document.querySelector('main') ?? document.body).innerText || ''));
    const ids = [...new Set(txt.match(/\bB[0-9]{3,5}\b/g) ?? [])];
    perPanel[name] = { found, ids };
  }

  const leaked = Object.entries(perPanel).filter(([, v]) => v.ids.length > 0);
  const all = [...new Set(leaked.flatMap(([, v]) => v.ids))];
  const ok = all.length === 0 && pageErrors.length === 0;

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), pageErrors: pageErrors.length, perPanel, leakedIds: all }, null, 1), 'utf8');
  console.log(`PROBE_ASSERT ${ok ? 'ok' : 'fail'} [b5266] 面板=${PANELS.length} `
    + `页面批次号=${all.length}${all.length ? '（' + all.join(',') + '）' : ''} pageErrors=${pageErrors.length}`);
  process.exit(ok ? 0 : 4);
} finally {
  await browser.close();
}
