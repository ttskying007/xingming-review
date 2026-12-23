/**
 * B3437 实机抽查：住宅「流派详批（22 门派合参）」——解除 B3436 受阻
 *
 * B3436 受阻根因：该区块是**双层折叠**——
 *   ① 面板层 `renderSection('🎓 流派详批…','schools')`（FengshuiHomeLayoutPanel）
 *   ② 组件层 `SchoolsDetailSection.expanded`（默认 false，展开才 `analyzeYangHouse` 重算 22 派）
 * 只点一次只会出现「标题 + 标题」，看起来像空壳。本探针点两次并给足重算时间。
 *
 * 断言：出现「均分」+ ≥20 个门派名（含评分）+ 吉/凶计数、pageerror 0。
 *
 * 用法：node scripts/probe_b3437_schools_detail.mjs（默认 :3000）
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3437_schools_detail.json';
const OUT_PNG = 'docs/evidence/_tmp_b3437_schools_detail.png';

// 引擎 22 派显示名（SchoolsDetailSection 卡片标题）
const SCHOOLS = [
  '八宅派', '玄空飞星', '奇门风水', '河洛风水', '三合派', '翻卦派', '金锁玉关', '形势派',
  '命理风水', '形象派', '形法派', '大三元', '杨公风水', '蒋氏玄空', '正五行', '九星飞泊',
  '廿四山头', '星宿派', '新三合派', '玄空大卦派', '八卦派', '阳宅三要派',
];

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3437' }),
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
    localStorage.setItem('xmsy_license_device', 'probe-b3437');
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
  await page.locator('button, a').filter({ hasText: /^住宅布局$/ }).first().click();
  await page.getByText('住宅风水设计').first().waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForTimeout(500);
  await page.getByText('预设户型模板').first().click();
  await page.waitForTimeout(400);
  const plan = page.locator('button', { hasText: '两室一厅' }).first();
  await plan.waitFor({ state: 'visible', timeout: 20000 });
  await plan.click();
  await page.waitForTimeout(400);
  await page.locator('button', { hasText: '启动多维风水推算' }).first().click();
  await page.waitForTimeout(12000);
  for (let i = 0; i < 12; i++) { await page.evaluate(() => window.scrollBy(0, 900)); await page.waitForTimeout(300); }

  const out = { base: BASE, errors, steps: {} };
  const btns = page.locator('button:has-text("流派详批")');
  out.steps.level1Buttons = await btns.count();
  await btns.nth(0).click();            // ① 面板层展开
  await page.waitForTimeout(1200);
  out.steps.level2Buttons = await btns.count();
  await btns.nth(out.steps.level2Buttons - 1).click(); // ② 组件层展开（22 派重算）
  await page.waitForTimeout(9000);

  const sect = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('流派详批'));
    const w = b && b.parentElement;
    return (w?.innerText || '').replace(/\s+/g, ' ');
  });
  out.steps.sectionChars = sect.replace(/ /g, '').length;
  out.steps.hasAvg = sect.includes('均分');
  out.steps.schools = SCHOOLS.filter((s) => sect.includes(s));
  out.steps.schoolsCount = out.steps.schools.length;
  out.steps.badCount = (sect.match(/凶/g) || []).length;
  out.steps.goodCount = (sect.match(/吉/g) || []).length;
  out.textHead = sect.slice(0, 320);
  await page.screenshot({ path: OUT_PNG }).catch(() => {});
  out.screenshot = OUT_PNG;
  out.ok = errors.length === 0 && out.steps.hasAvg && out.steps.schoolsCount >= 22 && out.steps.badCount > 0 && out.steps.goodCount > 0;
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify({ ok: out.ok, steps: out.steps, errors: errors.length }));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
