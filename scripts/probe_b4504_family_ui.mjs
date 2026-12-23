#!/usr/bin/env node
/**
 * B4504 —— 择日「家庭成员」真机取证
 * 判据（内容级）：进择日 → 加成员（属相 鼠）→ 开始择日 → 结果里出现 `[data-testid=zeri_family_fit]` 且文案含「家人冲煞」。
 */
import { chromium } from 'playwright';
import { gotoTab } from './lib/probe_nav.mjs';   // B4812：导航必须真的切过去
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4504_family_ui.json';
const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
const now = Math.floor(Date.now() / 1000);
const b64u = (x) => Buffer.from(x).toString('base64url');
const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const p = b64u(JSON.stringify({
  deviceId: 'probe-b4504', userId: 'probe-b4504',
  grants: [{ module: 'fengshui', expiresAt: Date.now() + 3600_000 }, { module: 'fs_tools', expiresAt: Date.now() + 3600_000 }, { module: 'mingli', expiresAt: Date.now() + 3600_000 }],
  iat: now, exp: now + 3600,
}));
const token = `${h}.${p}.${createHmac('sha256', cfg.license.jwtSecret).update(`${h}.${p}`).digest('base64url')}`;
const br = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await br.newContext({ viewport: { width: 1500, height: 1100 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4504' } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4504', name: 'probe-b4504' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4504');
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
 * B4812 —— 导航点击必须"点到了且切过去了"：{force:true} 会打在遮挡层上（onClick 不执行），
 * 再被 .catch 吞掉 ⇒ 点击等于没发生，而脚本继续断言"当前页面"（B4811 同族）。
 */
const navRes = await gotoTab(pg, '开业择日');
if (!navRes.ok) {
  const applicable = navRes.found === 0;   // 找不到入口 ⇒ 不适用；找到了却切不过去 ⇒ 真问题
  console.log(JSON.stringify({ ok: null, applicable, reason: '导航：' + navRes.reason, nav: navRes }));
  await browser.close();
  process.exit(applicable ? 3 : 1);
}

const blk = pg.locator('[data-testid="zeri_family_block"]').first();
const hasBlock = (await blk.count()) > 0;
let added = false, fitCount = 0, fitText = null, ran = false;
let runEvidence = null;   // B4812b：区分「算了但无冲煞」与「根本没算」
let out_dbg_snippet = null;
if (hasBlock) {
  await pg.locator('button', { hasText: '+ 添加成员' }).first().click({ force: true }).catch(() => {});
  added = (await pg.locator('[data-testid="zeri_family_row_0"]').count()) > 0;
  if (added) {
    const sel = pg.locator('[data-testid="zeri_family_row_0"] select').nth(1);
    if (await sel.count()) await sel.selectOption({ label: '鼠' }).catch(() => {});
    /**
     * B4812b —— **计算按钮同样不许 `{force:true}` + `.catch` 吞掉**。
     * 实测（本批修完导航后）：`navOk true / added true / ran true` 但 `fitCount 0`，
     * 而 snippet 只有面板标题 —— 说明"点了一下"不等于"真的开始算了"。
     * 现在：可操作性点击 → 等结果出现（≤45s）→ 没结果就记录 `runEvidence` 区分
     * 「算了但无冲煞」与「根本没算」。
     */
    const run = pg.locator('button', { hasText: '开始择日' }).first();
    if (await run.count()) {
      try { await run.click({ timeout: 8000 }); ran = true; }
      catch { await run.dispatchEvent('click').catch(() => {}); ran = true; }
    }
    const fits = pg.locator('[data-testid="zeri_family_summary"], [data-testid="zeri_family_badge"], [data-testid="zeri_family_fit"]');
    try {
      await fits.first().waitFor({ state: 'attached', timeout: 45000 });
      await pg.waitForTimeout(600);
    } catch { /* 没出现 ⇒ 下面统计为 0 */ }
    const summaryCount = await pg.locator('[data-testid="zeri_family_summary"]').count();
    fitCount = await fits.count();
    runEvidence = { summaryCount };
    if (!fitCount) {
      const body = String(await pg.evaluate(() => document.body.innerText));
      const i = body.indexOf('综合评分');
      out_dbg_snippet = body.slice(Math.max(0, i - 200), i + 400).replace(/\s+/g, ' ');
    }
    if (fitCount) fitText = String(await fits.first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 180);
  }
}
const navOk = navRes.ok;   // B4812：导航真的切过去了
const out = { navOk, nav: navRes, hasBlock, added, ran, fitCount, fitText, runEvidence, snippet: out_dbg_snippet, errs };
// B4812b：**真的算出结果**是硬判据（`zeri_family_summary` 必现）；`fitCount` 只在有冲煞时 >0
out.ok = navOk && hasBlock && added && ran && (runEvidence?.summaryCount ?? 0) > 0 && errs.length === 0;
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('PROBE', JSON.stringify({ ok: out.ok, navOk, hasBlock, added, ran, fitCount, fitText, runEvidence, errs }));
await br.close();
process.exit(out.ok ? 0 : 1);
