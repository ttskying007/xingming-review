/**
 * B3453 实机复验：阳宅风水 → 导出风水报告（补 B3452 的实机缺口）
 *
 * 流程：阳宅风水 → 地图中心点选 → 开始分析 → 等结果 → 点「📄 导出风水报告」→ 打印窗口
 * 断言：打印页含「阳宅」、含 1 张 JPEG 地图（B3452 压缩生效）、pageerror 0。
 *
 * 进度（B3453，2026-10-22）：✅ 地图挂载 → 中心点选 → 开始分析（30s）→ 结果区生成（`综合评分` 在位）；
 * ❌ 未找到「📄 导出风水报告」按钮（`exportBtn=0`）。下一步：结果在 `EdgeDrawer`（右 rail）内、
 * 且按钮位于「保存与导出」区，疑需切换 `activeTab` 或 ATTENTION：抽屉滚动到底才渲染。
 *
 * 用法：node scripts/probe_b3453_yang_print_export.mjs（默认 :3000）
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3453_yang_print.json';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3453' }),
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
    localStorage.setItem('xmsy_license_device', 'probe-b3453');
    window.print = () => {};
  }, { token: cred.token, user: cred.user });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  const apiFails = [];
  const apiCalls = [];
  page.on('response', (r) => {
    const u = r.url();
    if (u.includes('/api/')) {
      apiCalls.push(`${r.status()} ${u.split('?')[0].slice(-46)}`);
      if (r.status() >= 400) apiFails.push(`${r.status()} ${u.split('?')[0].slice(-48)}`);
    }
  });
  const consoleErrs = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(m.text().slice(0, 120)); });

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }
  // B3453 修正：点导航后必须**断言面板标题**，否则会在错误面板上盲操作（实测曾落到「开业择日」）
  const navYang = page.locator('button, a').filter({ hasText: /^阳宅风水$/ }).first();
  await navYang.waitFor({ state: 'visible', timeout: 30000 });
  await navYang.click();
  let onYang = false;
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(500);
    if (await page.getByText('阳宅风水分析', { exact: false }).count()) { onYang = true; break; }
  }
  if (!onYang) {
    // 兜底：再点一次（持久化面板状态/首次点击被抽屉遮挡时常见）
    // B4812：点击失败不许吞（吞掉后就只剩"看文本"，看不出点没点到）
    try { await navYang.click({ timeout: 5000 }); } catch { await navYang.dispatchEvent('click').catch(() => {}); }
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(500);
      if (await page.getByText('阳宅风水分析', { exact: false }).count()) { onYang = true; break; }
    }
  }
  // 地图是 lazy（TerrainMapLazy），需等 leaflet 容器真正挂载
  const map = page.locator('.leaflet-container').first();
  await map.waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(1200);

  const out = { base: BASE, errors, steps: {} };
  out.steps.onYangPanel = onYang;
  if (!onYang) {
    // fail-fast：不在阳宅面板就不继续（避免把别的面板数据当结果）
    out.ok = false;
    writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
    console.log(JSON.stringify({ ok: false, reason: 'panel-not-yang', steps: out.steps }));
    await browser.close();
    process.exit(1);
  }
  out.steps.mapFound = await map.count();
  if (out.steps.mapFound) {
    const box = await map.boundingBox();
    if (box) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(2500);
    }
  }
  // 坐向（可选）
  const facing = page.locator('input[aria-label^="朝向角度"]').first();
  if (await facing.count()) { await facing.fill('180').catch(() => {}); }

  // B3453 硬证据：以 /api/fengshui/yang 请求判定「分析真的触发」
  const bodyBeforeStart = await page.locator('body').innerText();
  out.steps.pointSelected = /3[0-9]\.\d{3,}|经度|纬度|坐标/.test(bodyBeforeStart);
  const start = page.locator('button', { hasText: /开始分析/ }).first();
  out.steps.startBtn = await start.count();
  const reqPromise = page
    .waitForRequest((r) => r.url().includes('/api/fengshui/yang') || r.url().includes('/api/analyze'), { timeout: 25000 })
    .catch(() => null);
  if (out.steps.startBtn) {
    out.steps.startEnabled = await start.isEnabled().catch(() => false);
    // 选中点后按钮可能短暂 disabled 或被子抽屉遮挡 → 轮询启用后强制点击
    for (let i = 0; i < 20; i++) {
      if (await start.isEnabled().catch(() => false)) break;
      await page.waitForTimeout(500);
    }
    // 直接派发 DOM click（绕过遮挡/坐标命中问题），确保 React onClick 真的执行
    await start.evaluate((el) => el.click());
    let req = await reqPromise;
    if (!req) {
      // 兜底：坐标点击
      const again = page.waitForRequest((r) => r.url().includes('/api/fengshui/yang'), { timeout: 15000 }).catch(() => null);
      await start.click({ force: true }).catch(() => {});
      req = await again;
    }
    out.steps.analyzeRequest = !!req;
    if (!req) {
      out.ok = false;
      out.reason = 'no-analyze-request（分析未触发：疑选点未生效或点错按钮）';
      writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
      console.log(JSON.stringify({ ok: false, reason: out.reason, steps: out.steps }));
      await browser.close();
      process.exit(1);
    }
    await page.waitForTimeout(3000);
    const t0 = Date.now();
    while (Date.now() - t0 < 180_000) {
      const txt = await start.innerText().catch(() => '');
      if (!/分析中/.test(txt)) break;
      await page.waitForTimeout(2000);
    }
    out.steps.analysisMs = Date.now() - t0;
  }
  const body = await page.locator('body').innerText();
  out.steps.hasResult = /综合评分|评分/.test(body);
  // 诊断（B3453 第二迭代）：右 rail / 抽屉 / tab 按钮
  out.steps.hasExportSection = body.includes('保存与导出');
  out.steps.hasResultDrawer = body.includes('分析结果');
  out.steps.hasBazhaiTab = body.includes('八宅游星图') || body.includes('飞星九宫格');
  out.steps.drawerCount = await page.locator('div[style*="z-index"]').count().catch(() => -1);
  out.steps.textSample = body.replace(/\s+/g, ' ').slice(-400);
  out.steps.apiFails = apiFails.slice(0, 8);
  out.steps.errorSpan = await page.locator('span.text-red-400').first().innerText().catch(() => null);
  out.steps.apiAll = apiCalls.slice(0, 10);
  out.steps.consoleErrs = consoleErrs.slice(0, 5);
  out.steps.errorHints = body.split(String.fromCharCode(10)).filter((l) => /失败|错误|无法|请稍后|重试/.test(l)).slice(0, 5).map((l) => l.trim().slice(0, 60));
  const allBtn = await page.locator('button').allInnerTexts();
  out.steps.tabLike = allBtn.filter((t) => /八宅|玄空|三要|外煞|流年|宅运|房间|楼层|命宅|报告|导出/.test(t))
    .slice(0, 12).map((t) => t.replace(/\s+/g, ' ').slice(0, 18));
  out.steps.rightRailText = await page.evaluate(() => {
    const el = document.querySelector('[class*="drawer"], aside');
    return el ? (el.innerText || '').replace(/\s+/g, ' ').slice(0, 160) : null;
  });

  const btn = page.locator('button', { hasText: '导出风水报告' }).first();
  for (let i = 0; i < 10; i++) { await page.evaluate(() => window.scrollBy(0, 800)); await page.waitForTimeout(200); }
  /**
   * B3856：**宅盘速览卡**是否真的渲染（"功能存在 ≠ 功能可见"——B3843 审计发现
   * 宅卦/命卦/河洛卦线只活在流派「通用表格」里，面板里连"宅卦"字样都搜不到）。
   * 判据：卡片存在 + 至少"坐向"一项 + 若八宅/河洛有值则对应项也在。
   */
  out.steps.coreSummary = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="yang-core-summary"]');
    if (!el) return { present: false, items: [] };
    const items = Array.from(el.querySelectorAll('[data-core-item]')).map((n) => ({
      key: n.getAttribute('data-core-item'),
      text: (n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    }));
    return { present: true, items };
  });
  out.steps.exportBtn = await btn.count();
  if (out.steps.exportBtn) {
    const [popup] = await Promise.all([
      page.waitForEvent('popup', { timeout: 60000 }).catch(() => null),
      btn.click(),
    ]);
    if (popup) {
      await popup.waitForLoadState('domcontentloaded').catch(() => {});
      await popup.waitForTimeout(2000);
      const html = await popup.content().catch(() => '');
      out.steps.htmlLen = html.length;
      out.steps.dataImage = (html.match(/data:image\//g) || []).length;
      out.steps.jpeg = (html.match(/data:image\/jpeg/g) || []).length;
      out.steps.hasTitle = html.includes('阳宅');
      await popup.close().catch(() => {});
    }
  }
  out.ok = errors.length === 0 && out.steps.exportBtn > 0 && (out.steps.htmlLen || 0) > 20000
    && out.steps.hasTitle === true && (out.steps.jpeg || 0) >= 1;
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify({ ok: out.ok, steps: out.steps, errors: errors.length }));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
