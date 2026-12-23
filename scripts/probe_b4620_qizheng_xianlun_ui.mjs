#!/usr/bin/env node
/**
 * B4620 —— 七政「限运神煞」**面板侧**真机取证（引擎/报告/PDF 三面 B4586 已验，面板只因在"流年详批"页签里没被点开过）
 *
 * 判据（内容级）：进「果老星宗」→ 点「流年详批」→ 文本出现「限运神煞」且至少一条神煞名
 * （空中空/太岁冲/鬼见鬼/三灭关/煞迭煞），pageerror 0。
 *
 * 退出码：0 通过；1 失败；3 不适用（找不到面板/页签）。
 */
import { chromium } from 'playwright';
import { gotoTab } from './lib/probe_nav.mjs';   // B4812：导航必须真的切过去
import { createHmac } from 'node:crypto';
import fs from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4620_qizheng_xianlun_ui.json';
const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
const now = Math.floor(Date.now() / 1000);
const b64u = (x) => Buffer.from(x).toString('base64url');
const hh = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const pp = b64u(JSON.stringify({
  deviceId: 'probe-b4620', userId: 'probe-b4620',
  grants: [{ module: 'mingli', expiresAt: Date.now() + 3600_000 }],
  iat: now, exp: now + 3600,
}));
const token = `${hh}.${pp}.${createHmac('sha256', cfg.license.jwtSecret).update(`${hh}.${pp}`).digest('base64url')}`;

const br = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await br.newContext({ viewport: { width: 1500, height: 1100 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4620' } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4620', name: 'probe-b4620' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4620');
}, { t: token });
const pg = await ctx.newPage();
const errs = [];
pg.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
await pg.waitForTimeout(2000);
for (const t of ['我知道了', '知道了']) {
  const x = pg.locator(`button:has-text("${t}")`).first();
  if (await x.count() && await x.isVisible().catch(() => false)) { await x.click().catch(() => {}); break; }
}
const calc = pg.locator('#calculate_btn').first();
if (!(await calc.count())) { console.log('PROBE SKIP: 无排盘入口'); await br.close(); process.exit(3); }
await calc.click({ force: true }).catch(() => {});
await pg.waitForFunction(() => { const el = document.querySelector('#calculate_btn'); return !el || !el.disabled; }, { timeout: 300000 }).catch(() => {});
/**
 * B4812 —— 导航点击必须"点到了且切过去了"：`{force:true}` 会打在遮挡层上（onClick 不执行），
 * 再被 `.catch` 吞掉 ⇒ 点击等于没发生，而脚本继续断言"当前页面"（B4811 同族）。
 */
const navRes = await gotoTab(pg, '果老星宗');
if (!navRes.ok) {
  const applicable = navRes.found === 0;   // 找不到入口 ⇒ 不适用；找到了却切不过去 ⇒ 真问题
  console.log(JSON.stringify({ ok: null, applicable, reason: '导航：' + navRes.reason, nav: navRes }));
  await browser.close();
  process.exit(applicable ? 3 : 1);
}
await pg.waitForTimeout(3000);
const tab = pg.locator('button, [role="tab"]').filter({ hasText: /流年详批/ }).first();
if (!(await tab.count())) { console.log('PROBE SKIP: 无流年详批页签'); await br.close(); process.exit(3); }
// B4812：页签点击失败不许吞
try { await tab.click({ timeout: 8000 }); } catch { await tab.dispatchEvent('click').catch(() => {}); }
await pg.waitForTimeout(5000);
const body = String(await pg.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
const rules = ['空中空', '太岁冲', '鬼见鬼', '三灭关', '煞迭煞'].filter((k) => body.includes(k));
const out = { at: new Date().toISOString(), hasHeader: body.includes('限运神煞'), rules, errs };
out.ok = out.hasHeader && rules.length >= 1 && errs.length === 0;
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('PROBE', JSON.stringify({ ok: out.ok, hasHeader: out.hasHeader, rules }));
await br.close();
process.exit(out.ok ? 0 : 1);
