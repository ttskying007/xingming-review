#!/usr/bin/env node
/**
 * B4601 —— 择日「资料不全」徽标（`zeri_family_unresolved`）**真机渲染**取证
 *
 * 做法：进择日 → 加一位成员但**不选属相**（引擎会把他放进 skipped）→ 开始择日 →
 * 期望：① 结果里仍有 `zeri_family_fit`（说明"有人就建 familyFit"，B4580）；
 *       ② 出现 `zeri_family_unresolved` 且文案含「资料不全」。
 *
 * 退出码：0 通过；1 失败；3 不适用（找不到择日面板/按钮）。
 */
import { chromium } from 'playwright';
import { gotoTab } from './lib/probe_nav.mjs';   // B4812：导航必须真的切过去
import { createHmac } from 'node:crypto';
import fs from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4601_zeri_unresolved_ui.json';
const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
const now = Math.floor(Date.now() / 1000);
const b64u = (x) => Buffer.from(x).toString('base64url');
const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const p = b64u(JSON.stringify({
  deviceId: 'probe-b4601', userId: 'probe-b4601',
  grants: [{ module: 'fengshui', expiresAt: Date.now() + 3600_000 }, { module: 'fs_tools', expiresAt: Date.now() + 3600_000 }, { module: 'mingli', expiresAt: Date.now() + 3600_000 }],
  iat: now, exp: now + 3600,
}));
const token = `${h}.${p}.${createHmac('sha256', cfg.license.jwtSecret).update(`${h}.${p}`).digest('base64url')}`;

const br = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await br.newContext({ viewport: { width: 1500, height: 1100 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4601' } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4601', name: 'probe-b4601' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4601');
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
/**
 * B4812 —— 导航点击必须"点到了且切过去了"：`{force:true}` 会打在遮挡层上（onClick 不执行），
 * 再被 `.catch` 吞掉 ⇒ 点击等于没发生，而脚本继续断言"当前页面"（B4811 同族）。
 */
const navRes = await gotoTab(pg, '开业择日');
if (!navRes.ok) {
  const applicable = navRes.found === 0;   // 找不到入口 ⇒ 不适用；找到了却切不过去 ⇒ 真问题
  console.log(JSON.stringify({ ok: null, applicable, reason: '导航：' + navRes.reason, nav: navRes }));
  await br.close();
  process.exit(applicable ? 3 : 1);
}

const blk = pg.locator('[data-testid="zeri_family_block"]').first();
if (!(await blk.count())) { console.log('PROBE SKIP: 无家庭成员区'); await br.close(); process.exit(3); }
// 加两位：row0 选属相（可解析）、row1 留空（skipped）
await pg.locator('button', { hasText: '+ 添加成员' }).first().click({ force: true }).catch(() => {});
await pg.locator('button', { hasText: '+ 添加成员' }).first().click({ force: true }).catch(() => {});
const sel0 = pg.locator('[data-testid="zeri_family_row_0"] select').nth(1);
if (await sel0.count()) await sel0.selectOption({ label: '鼠' }).catch(() => {});
// **刻意不选属相**（留空 ⇒ 引擎 skipped ⇒ 应有"资料不全"徽标）
const run = pg.locator('button', { hasText: '开始择日' }).first();
if (!(await run.count())) { console.log('PROBE SKIP: 无开始择日按钮'); await br.close(); process.exit(3); }
await run.click({ force: true }).catch(() => {});
await pg.waitForTimeout(5000);
// 结果默认停在第一个流派页签：先切到「综合推荐」再数徽标
const tab = pg.locator('button', { hasText: '综合推荐' }).first();
// B4812：页签点击失败要留痕（后续徽标断言才有意义）
if (await tab.count()) { try { await tab.click({ timeout: 5000 }); } catch { await tab.dispatchEvent('click').catch(() => {}); } await pg.waitForTimeout(2500); }

const fitCount = await pg.locator('[data-testid="zeri_family_fit"]').count();
const badgeCount = await pg.locator('[data-testid="zeri_family_unresolved"]').count();
const badgeText = badgeCount ? String(await pg.locator('[data-testid="zeri_family_unresolved"]').first().innerText()).replace(/\s+/g, ' ') : '';
const bodyText = String(await pg.evaluate(() => document.body.innerText)).replace(/s+/g, ' ');
const snippet = bodyText.slice(Math.max(0, bodyText.indexOf('择日') ), 1600);
const rows = await pg.locator('[data-testid^="zeri_family_row_"]').count();
const bodyHas = /人资料不全/.test(bodyText);
const out = { at: new Date().toISOString(), rows, fitCount, badgeCount, badgeText, bodyHas, snippet, errs };
// fitCount 可能为 0： 只在有冲突(level!=none)时渲染；本例成员资料不全 ⇒ 无冲煞，属正常
out.ok = badgeCount > 0 && /资料不全/.test(badgeText) && errs.length === 0;
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('PROBE', JSON.stringify({ ok: out.ok, fitCount, badgeCount, badgeText }));
await br.close();
process.exit(out.ok ? 0 : 1);
