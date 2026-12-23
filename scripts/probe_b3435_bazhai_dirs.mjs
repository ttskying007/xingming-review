/**
 * B3435 实机复验：住宅布局「八宅吉凶方位」逐位核验（补 B3343/B3434 的探针限制）
 *
 * 背景：B3343 归档证据里 `eightDirs` 全 null —— 该区块是 `CollapsibleCard` 手风琴
 * （`renderSection('📊 八宅 + 紫白飞星综合分析','bazhai')`，默认收起），旧探针未展开，
 * 因此「八方位星值」一直未核验。本探针先点开，再按
 * 「方位 + 星名 + 分值」三元组逐位断言。
 *
 * 用法：node scripts/probe_b3435_bazhai_dirs.mjs（默认 :3000）
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3435_bazhai_dirs.json';
const OUT_PNG = 'docs/evidence/_tmp_b3435_bazhai_dirs.png';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3435' }),
  });
  const j = await r.json();
  if (!j.token) throw new Error('login failed');
  return j;
};

const run = async () => {
  const cred = await login();
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1680, height: 1000 } });
  await ctx.addInitScript(({ token, user }) => {
    localStorage.setItem('xmsy_license_token', token);
    localStorage.setItem('xmsy_license_user', JSON.stringify(user));
    localStorage.setItem('xmsy_license_device', 'probe-b3435');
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
  const nav = page.locator('button, a').filter({ hasText: /^住宅布局$/ }).first();
  await nav.waitFor({ state: 'visible', timeout: 30000 });
  await nav.click();
  await page.waitForTimeout(2000);

  const out = { base: BASE, errors, steps: {} };
  // 与 probe_home_layout_recheck 完全同款流程（导航 → 模板 → 启动推算 → 滚动揭示）
  await page.getByText('住宅风水设计').first().waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForTimeout(600);
  await page.getByText('预设户型模板').first().click();
  await page.waitForTimeout(500);
  const plan = page.locator('button', { hasText: '两室一厅' }).first();
  await plan.waitFor({ state: 'visible', timeout: 20000 });
  await plan.click();
  out.steps.preset = '两室一厅';
  await page.waitForTimeout(500);
  await page.locator('button', { hasText: '启动多维风水推算' }).first().click();
  await page.waitForTimeout(12000);
  for (let i = 0; i < 15; i++) {
    await page.evaluate(() => window.scrollBy(0, 900));
    await page.waitForTimeout(400);
    if (await page.getByText('八宅吉凶方位').count()) break;
  }

  // 展开八宅手风琴（默认收起）
  const toggle = page.locator('button', { hasText: '八宅 + 紫白飞星综合分析' }).first();
  out.steps.toggleFound = await toggle.count();
  // 可能默认已展开——先看有没有 header，只有没有才点（否则会把已展开的收起来）
  let headerVisible = await page.getByText('八宅吉凶方位').count();
  out.steps.headerBeforeClick = headerVisible;
  if (!headerVisible && out.steps.toggleFound) {
    await toggle.click();
    await page.waitForTimeout(900);
  }

  // 逐位解析（不用正则：innerText 折叠后按空白 token 顺序读 方位→星名→分值）
  const parsed = await page.evaluate(() => {
    const t = (document.body.innerText || '').replace(/\s+/g, ' ');
    const dirs = ['东北', '东南', '西北', '西南', '北', '东', '南', '西'];
    const stars = ['生气', '天医', '延年', '伏位', '六煞', '五鬼', '祸害', '绝命'];
    const idx = t.indexOf('八宅吉凶方位');
    // 只取「宅卦盘」段：到「命卦…吉凶方位对照」为止（避免被命卦盘同方位覆盖）
    let seg = idx >= 0 ? t.slice(idx, idx + 600) : '';
    const mingIdx = seg.indexOf('命卦');
    if (mingIdx > 0) seg = seg.slice(0, mingIdx);
    const tokens = seg.split(' ');
    const starSet = new Set(stars);
    const dirSet = new Set(dirs);
    const map = {};
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (dirSet.has(tok) && starSet.has(tokens[i + 1]) && !map[tok]) {
        map[tok] = { star: tokens[i + 1], score: tokens[i + 2] };
      }
    }
    return { map, hasHeader: idx >= 0, hasZibai: t.includes('玄空飞星九宫'), snippet: seg.slice(0, 260) };
  });
  out.steps.hasHeader = parsed.hasHeader;
  out.steps.hasZibai = parsed.hasZibai;
  out.dirs = parsed.map;
  out.snippet = parsed.snippet;

  const found = Object.values(parsed.map).filter(Boolean);
  out.steps.foundCount = found.length;
  const starNames = found.map((x) => x.star);
  out.steps.uniqueStars = Array.from(new Set(starNames)).length;
  // 八宅规则：八个星名各出现一次（宅卦盘）
  out.steps.starSetComplete = new Set(starNames).size === 8;
  // 吉星（生气/天医/延年/伏位）分值应为正，凶星为负（引擎口径）
  const AUSP = new Set(['生气', '天医', '延年', '伏位']);
  out.steps.signConsistent = found.every((x) => {
    const n = Number(String(x.score).replace('−', '-'));
    return AUSP.has(x.star) ? n > 0 : n < 0;
  });

  await page.screenshot({ path: OUT_PNG, fullPage: false }).catch(() => {});
  out.screenshot = OUT_PNG;
  out.ok = errors.length === 0 && out.steps.foundCount === 8 && out.steps.starSetComplete && out.steps.hasHeader;
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify({ ok: out.ok, steps: out.steps, dirs: out.dirs, errors: errors.length }));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
