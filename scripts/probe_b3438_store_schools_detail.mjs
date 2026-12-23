/**
 * B3438 实机抽查：门店布局「流派详批（22 门派合参）」同款双层折叠核验
 *
 * 背景：B3437 在住宅侧坐实该区块为「面板层 renderSection + 组件层 SchoolsDetailSection.expanded」
 * 双层折叠；门店侧同一组件（FengshuiStoreLayoutPanel 也挂了 renderSection('🎓 流派详批…','schools')），
 * 需确认门店侧同样可展开并给出 22 派分数。
 *
 * 用法：node scripts/probe_b3438_store_schools_detail.mjs（默认 :3000）
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3438_store_schools_detail.json';
const OUT_PNG = 'docs/evidence/_tmp_b3438_store_schools_detail.png';
const SCHOOLS = [
  '八宅派', '玄空飞星', '奇门风水', '河洛风水', '三合派', '翻卦派', '金锁玉关', '形势派',
  '命理风水', '形象派', '形法派', '大三元', '杨公风水', '蒋氏玄空', '正五行', '九星飞泊',
  '廿四山头', '星宿派', '新三合派', '玄空大卦派', '八卦派', '阳宅三要派',
];

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3438' }),
  });
  const j = await r.json(); if (!j.token) throw new Error('login failed'); return j;
};

const run = async () => {
  const cred = await login();
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1680, height: 1000 } });
  await ctx.addInitScript(({ token, user }) => {
    localStorage.setItem('xmsy_license_token', token);
    localStorage.setItem('xmsy_license_user', JSON.stringify(user));
    localStorage.setItem('xmsy_license_device', 'probe-b3438');
  }, { token: cred.token, user: cred.user });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }
  await page.locator('button, a').filter({ hasText: /^门店布局$/ }).first().click();
  await page.getByText(/门店风水布局设计/).first().waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForTimeout(1200);

  // 与 probe_store_layout_recheck 同款入参
  const nums = page.locator('input[type=number]');
  const n = await nums.count();
  const wide = [];
  for (let i = 0; i < n; i++) {
    const w = await nums.nth(i).evaluate((el) => el.getBoundingClientRect().width).catch(() => 0);
    if (Math.round(w) >= 270) wide.push(i);
  }
  if (wide.length >= 2) { await nums.nth(wide[0]).fill('34.335'); await nums.nth(wide[1]).fill('108.940'); }
  const facing = page.locator('input[aria-label^="朝向角度"]').first();
  if (await facing.count()) await facing.fill('188');
  const sizeIdx = [];
  for (let i = 0; i < n; i++) {
    const w = await nums.nth(i).evaluate((el) => el.getBoundingClientRect().width).catch(() => 0);
    if (Math.round(w) >= 70 && Math.round(w) <= 95) sizeIdx.push(i);
  }
  for (let k = 0; k < Math.min(3, sizeIdx.length); k++) await nums.nth(sizeIdx[k]).fill(['10', '15', '3.5'][k]);
  const gen = page.locator('button', { hasText: /生成门店布局/ }).first();
  await gen.waitFor({ state: 'visible', timeout: 20000 });
  await gen.click();
  await page.waitForTimeout(9000);
  for (let i = 0; i < 14; i++) { await page.evaluate(() => window.scrollBy(0, 900)); await page.waitForTimeout(300); }

  const out = { base: BASE, errors, steps: {} };
  const btns = page.locator('button:has-text("流派详批")');
  out.steps.level1Buttons = await btns.count();
  if (out.steps.level1Buttons > 0) {
    await btns.nth(0).click();
    await page.waitForTimeout(1200);
    out.steps.level2Buttons = await btns.count();
    await btns.nth(out.steps.level2Buttons - 1).click();
    await page.waitForTimeout(9000);
  }
  const sect = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('流派详批'));
    const w = b && b.parentElement;
    return (w?.innerText || '').replace(/\s+/g, ' ');
  });
  out.steps.sectionChars = sect.replace(/ /g, '').length;
  out.steps.hasAvg = sect.includes('均分');
  out.steps.schools = SCHOOLS.filter((s) => sect.includes(s));
  out.steps.schoolsCount = out.steps.schools.length;
  out.textHead = sect.slice(0, 300);
  await page.screenshot({ path: OUT_PNG }).catch(() => {});
  out.screenshot = OUT_PNG;
  out.ok = errors.length === 0 && out.steps.hasAvg && out.steps.schoolsCount >= 20;
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify({ ok: out.ok, steps: { ...out.steps, schools: out.steps.schools.length }, errors: errors.length }));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
