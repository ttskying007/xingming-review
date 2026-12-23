#!/usr/bin/env node
/**
 * B4502 —— 紫微 / 八字 / 七政「新展示块」真机取证
 *
 * 起因：`audit:nested-fields` 显示 22 个二层键前端无读者，本批把 19 个补上屏
 * （紫微流年叠宫/十二神/借星、八字三元年命、七政邪星与 JD）。
 * 判据（内容级，不看"面板能打开"）：
 *   - 紫微 `[data-testid=ziwei_transit_overlay]` 含「本命·… → 大限·… → 流年·…」三层
 *   - 八字 `[data-testid=sanyuan_body]` 含「禄元」「命元」「身元」三行
 *   - 七政 `[data-testid=qizheng_jd]` 含「儒略日 JD」
 * 任一缺失 ⇒ exit 1；无 3D/无报告 ⇒ exit 3（不适用）。
 */
import { chromium } from 'playwright';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4502_display.json';
const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
const now = Math.floor(Date.now() / 1000);
const b64u = (x) => Buffer.from(x).toString('base64url');
const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const p = b64u(JSON.stringify({ deviceId: 'probe-b4502', userId: 'probe-b4502', grants: [{ module: 'mingli', expiresAt: Date.now() + 3600_000 }], iat: now, exp: now + 3600 }));
const token = `${h}.${p}.${createHmac('sha256', cfg.license.jwtSecret).update(`${h}.${p}`).digest('base64url')}`;

const br = await chromium.launch({
  executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe',
  headless: true,
});
const ctx = await br.newContext({ viewport: { width: 1500, height: 1100 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4502' } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4502', name: 'probe-b4502' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4502');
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
if (!(await calc.count())) { console.log('无排盘入口 ⇒ 不适用'); process.exit(3); }
await calc.click({ force: true }).catch(() => {});
await pg.waitForTimeout(1500);
await pg.waitForFunction(() => { const el = document.querySelector('#calculate_btn'); return !el || !el.disabled; }, { timeout: 300000 }).catch(() => {});

const probe = async (navRe, sel) => {
  // B4619：**只用侧栏/导航按钮**定位（原先把 body 里的任意 button/a 也算进来，
  // 会点到总览里的同名文字 ⇒ 面板没切过去，selector 自然 count 0）
  const nl = pg.locator('aside button, nav button').filter({ hasText: navRe }).first();
  const clicked = (await nl.count()) > 0;
  if (clicked) await nl.click({ force: true }).catch(() => {});
  await pg.waitForTimeout(3000);
  const loc = pg.locator(sel).first();
  const cnt = await loc.count();
  return { clicked, cnt, text: cnt ? String(await loc.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200) : null };
};
const out = { errs };
out.ziwei = await probe(/紫微/, '[data-testid="ziwei_transit_overlay"]');
// B4619：四块新锚点要在**还停在紫微面板时**统计（否则会被后面的导航切走）
out.extra = {
  twelveGods: (await pg.locator('[data-testid="ziwei_twelve_gods"]').count()) > 0,
  borrowStar: (await pg.locator('[data-testid="ziwei_borrow_star"]').count()) > 0,
  patterns: (await pg.locator('[data-testid="ziwei_patterns"]').count()) > 0,
  xiaoxianAll: (await pg.locator('[data-testid="ziwei_xiaoxian_all"]').count()) > 0,
};

out.bazi = await probe(/八字/, '[data-testid="sanyuan_body"]');
out.qizheng = await probe(/果老|七政/, '[data-testid="qizheng_jd"]');

out.checks = {
  ziweiThreeLayers: /本命·.*大限·.*流年·/.test(out.ziwei.text ?? ''),
  sanyuanThreeRows: ['禄元', '命元', '身元'].every((k) => (out.bazi.text ?? '').includes(k)),
  qizhengJd: (out.qizheng.text ?? '').includes('儒略日 JD'),
};
out.ok = out.checks.ziweiThreeLayers && out.checks.sanyuanThreeRows && out.checks.qizhengJd && errs.length === 0;
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('PROBE', JSON.stringify({ ok: out.ok, checks: out.checks, errs }));
await br.close();
process.exit(out.ok ? 0 : 1);
