/**
 * B4074 — 实机验证 B4072（八宅「门主灶」三要可选采集）
 *
 * B4072 改了输入面板（三下拉）、结果面板（未采集提示）、引擎（details 透传）。
 * **单测看不见"下拉有没有渲染、提示有没有出现、选值后盘上有没有标记"** ⇒ 必须浏览器实机。
 *
 * 断言（内容级，配"等内容出现"轮询，B4038/B4039 口径）：
 *   ① 输入区有「门主灶三要（可选）」与三个下拉；
 *   ② 三下拉默认值都是空串（= 未采集）；
 *   ③ 分析后八宅盘显示「未采集「门主灶」方位」提示；
 *   ④ 选值（门=巽/主=坎/灶=乾）后重新分析 ⇒ 提示消失。
 *
 * 用法：node scripts/probe_b4074_yang_sanyao_ui.mjs（默认 :3000）
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.PROBE_CHROME || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4074_yang_sanyao_ui.json';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4074' }),
  });
  const j = await r.json();
  if (!j.token) throw new Error('login failed');
  return j;
};

const waitFor = async (fn, ms = 60000, step = 500) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await fn().catch(() => false)) return true;
    await new Promise((r) => setTimeout(r, step));
  }
  return false;
};

const cred = await login();
const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1680, height: 1000 } });
await ctx.addInitScript(({ token, user }) => {
  localStorage.setItem('xmsy_license_token', token);
  localStorage.setItem('xmsy_license_user', JSON.stringify(user));
  localStorage.setItem('xmsy_license_device', 'probe-b4074');
}, { token: cred.token, user: cred.user });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
/**
 * B4074b — **网络请求是"动作真的发生"的硬证据**（AGENTS 探针纪律 3）。
 * 首版只看「综合评分」文本就判 `analysisDone`，而该文本可能在分析**之前**就存在 ⇒ 假绿。
 */
const apiCalls = [];
page.on('response', (r) => {
  const u = r.url();
  if (u.includes('/api/')) apiCalls.push(`${r.status()} ${u.split('?')[0].replace(BASE, '').slice(-40)}`);
});
const yangReq = { fired: false, status: 0, count: 0 };
page.on('response', async (r) => {
  if (r.url().includes('/api/fengshui/yang')) { yangReq.fired = true; yangReq.status = r.status(); yangReq.count += 1; }
});
const out = { base: BASE, errors, steps: {} };

await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2500);
for (const t of ['我知道了', '知道了', '关闭']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
const navYang = page.locator('button, a').filter({ hasText: /^阳宅风水$/ }).first();
await navYang.waitFor({ state: 'visible', timeout: 30000 });
await navYang.click();
out.steps.onYang = await waitFor(async () => (await page.getByText('阳宅风水分析', { exact: false }).count()) > 0, 20000);
if (!out.steps.onYang) { try { await navYang.click({ timeout: 5000 }); } catch { await navYang.dispatchEvent('click').catch(() => {}); } out.steps.onYang = await waitFor(async () => (await page.getByText('阳宅风水分析', { exact: false }).count()) > 0, 20000); }

// ① 三要区
out.steps.sanyaoSection = await waitFor(async () => (await page.getByText('门主灶三要（可选）', { exact: false }).count()) > 0, 30000);
out.steps.selectCount = await page.locator('[data-testid^="yang-"][data-testid$="-select"]').count();
out.steps.defaultValues = await page.$$eval('[data-testid^="yang-"][data-testid$="-select"]', (els) => els.map((e) => e.value));
out.steps.selectTestIds = await page.$$eval('[data-testid^="yang-"][data-testid$="-select"]', (els) => els.map((e) => e.getAttribute('data-testid')));

// ② 选值
// 按索引选值（testid 含中文时选择器写法不稳定；顺序 = 门位/主卧/灶位）
const sels = page.locator('[data-testid^="yang-"][data-testid$="-select"]');
out.steps.selectVisible = await page.$$eval('[data-testid^="yang-"][data-testid$="-select"]', (els) => els.map((e) => e.offsetParent !== null));
// 注意：24 山是具体山名（壬子癸…），**八卦名（坎/离/艮/坤）不在其中**（首版写 '坎' 导致该项设不上值）
const vals = ['巽', '子', '乾'];
/**
 * 一律走 DOM 派发（B4074 实测：`selectOption` 在这三个 select 上**全部超时**，
 * 元素 `offsetParent !== null` 却"不可操作"——浮层/滚动容器所致）。
 * React 受控组件必须用原型 setter 再派发 change，直接赋值 el.value 不会触发 onChange。
 */
out.steps.selectErrors = [];
for (let i = 0; i < Math.min(3, await sels.count()); i++) {
  await sels.nth(i).evaluate((el, v) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    setter.call(el, v);
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, vals[i]).catch((e) => { out.steps.selectErrors.push(String(e).slice(0, 100)); });
  await page.waitForTimeout(150);
}
out.steps.selectedValues = await page.$$eval('[data-testid^="yang-"][data-testid$="-select"]', (els) => els.map((e) => e.value));

// ③ 分析（点地图中心 → 开始分析）
const map = page.locator('.leaflet-container').first();
await map.waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
await page.waitForTimeout(1500);
/**
 * B4074b — **必须先选点**（AGENTS 探针纪律 2）。
 * 首版直接点"开始分析"：`handleAnalyze` 在 `selectedPoint` 为空时早退 ⇒ 一个请求都不发，
 * 而「综合评分」文本在分析**之前**就存在 ⇒ 被判成 `analysisDone`（假绿）。
 */
const box = await map.boundingBox();
if (box) {
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(1200);
}
// 选点成功的硬证据：面板顶部出现 "纬度°N, 经度°E"（FengshuiYangPanel 的 selectedPoint 展示）
out.steps.pointPicked = await waitFor(async () => (await page.getByText(/°N,\s*[\d.]+°E/).count()) > 0, 15000);
out.steps.pointText = out.steps.pointPicked
  ? (await page.getByText(/°N,\s*[\d.]+°E/).first().textContent().catch(() => ''))?.trim().slice(0, 40)
  : null;
// 八宅盘只在 activeTab==='bazhai' 渲染；`toggleSchool` 同时设置 activeTab ⇒ 分析前先选中"八宅"
const bazhaiSchoolBtn = page.locator('button').filter({ hasText: /^八宅/ }).first();
out.steps.hasBazhaiSchoolBtn = (await bazhaiSchoolBtn.count()) > 0;
if (out.steps.hasBazhaiSchoolBtn) await bazhaiSchoolBtn.evaluate((el) => el.click()).catch(() => {});
await page.waitForTimeout(300);
const analyzeBtn = page.locator('button').filter({ hasText: /开始分析|重新分析/ }).first();
out.steps.hasAnalyzeBtn = (await analyzeBtn.count()) > 0;
out.steps.analyzeBtnInfo = out.steps.hasAnalyzeBtn
  ? await analyzeBtn.evaluate((el) => ({ disabled: el.disabled, text: (el.textContent || '').trim().slice(0, 16), rect: el.getBoundingClientRect().toJSON() })).catch(() => null)
  : null;
if (out.steps.hasAnalyzeBtn) {
  await analyzeBtn.scrollIntoViewIfNeeded().catch(() => {});
  await analyzeBtn.evaluate((el) => el.click()).catch(() => {});
  await page.waitForTimeout(1500);
  out.steps.afterClickLoading = (await page.getByText('分析中...', { exact: false }).count()) > 0;
}
// 先等网络证据（≤90s），再等文本 —— 缺网络证据就不算分析完成
await waitFor(async () => yangReq.fired, 90000);
out.steps.yangApi = { ...yangReq };
// B4075b：结果区标题已不是「综合评分」，改用**结果结构要素**（阳宅三要块/宅运分析）作为"结果已渲染"
const resultRendered = await waitFor(async () =>
  (await page.getByText(/阳宅三要（门·主·灶）|宅运分析/).count()) > 0, 30000);
out.steps.analysisDone = yangReq.fired && yangReq.status === 200 && resultRendered;
out.steps.apiCalls = apiCalls.slice(-12);
// 八宅盘只在 activeTab==='bazhai' 时渲染 ⇒ 必须切 tab，否则"提示为 0"是假绿
// 结果面板在右 rail 的 EdgeDrawer 里（title="分析结果"）—— 抽屉未展开时整块不在视口内
// `EdgeDrawer` 的把手是 `title="展开分析结果"` / `"收起分析结果"`（组件内 L159），不是文字按钮
const drawerBtn = page.locator('button[title*="分析结果"]').first();
out.steps.hasResultDrawer = (await drawerBtn.count()) > 0;
out.steps.drawerTitle = out.steps.hasResultDrawer ? await drawerBtn.getAttribute('title') : null;
if (out.steps.hasResultDrawer) {
  if (String(out.steps.drawerTitle).startsWith('展开')) {
    await drawerBtn.evaluate((el) => el.click()).catch(() => {});
    await page.waitForTimeout(1200);
  }
  out.steps.drawerOpened = (await page.locator('button[title*="收起分析结果"]').count()) > 0;
}
/**
 * B4075 修正验证面：门主灶的**主要展示位**不是八宅盘，而是结果区的「🚪 阳宅三要（门·主·灶）」块
 * （`YangResultsPanel` L503+，读 `results.find(r => r.school==='yangzhai_sanyao_pai').details.{door,master,stove}`）。
 * 判据：块在位 + 未采集时显示「（按朝向推定）」等标注。
 */
out.steps.onBazhaiTab = await waitFor(async () => (await page.getByText('八宅游星图', { exact: false }).count()) > 0, 8000);
out.steps.sanyaoBlock = await waitFor(async () => (await page.getByText('阳宅三要（门·主·灶）', { exact: false }).count()) > 0, 20000);
if (!out.steps.onBazhaiTab) {
  // 结果区可能有自己的流派切换条：试所有含「八宅」的可点元素
  const cands = page.locator('button').filter({ hasText: /八宅/ });
  const n = await cands.count();
  out.steps.bazhaiBtnCandidates = n;
  out.steps.bazhaiBtnTexts = [];
  for (let i = 0; i < n; i++) {
    out.steps.bazhaiBtnTexts.push((await cands.nth(i).textContent().catch(() => ''))?.trim().slice(0, 24));
    await cands.nth(i).evaluate((el) => el.click()).catch(() => {});
    await page.waitForTimeout(500);
    if ((await page.getByText('八宅游星图', { exact: false }).count()) > 0) { out.steps.onBazhaiTab = true; break; }
  }
  // 结果区实际标题（诊断用）
  out.steps.resultHeadings = await page.$$eval('h2, h3, h4', (els) => els.map((e) => (e.textContent || '').trim()).filter(Boolean).slice(0, 12));
}
out.steps.uncollectedNoticeAfterFill = await page.locator('[data-testid="bazhai-sanyao-uncollected"]').count();
// 三向已填 ⇒ 不应出现任何"推定"标注
out.steps.assumedTagsAfterFill = await page.getByText(/（按朝向推定）|（按坐山推定）|（按灶压凶方推定）/).count();

// ④ 清空三向 → 重新分析 → 提示应出现
for (let i = 0; i < Math.min(3, await sels.count()); i++) {
  await sels.nth(i).evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    setter.call(el, '');
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }).catch(() => {});
  await page.waitForTimeout(150);
}
// 清空后必须**重新分析**才会重算（首版直接看结果 ⇒ 引用了"未重算"的旧报告）
const yangBefore = yangReq.count;
if (out.steps.hasAnalyzeBtn) await analyzeBtn.evaluate((el) => el.click()).catch(() => {});
await waitFor(async () => yangReq.count > yangBefore, 90000);
await page.waitForTimeout(2000);
out.steps.uncollectedNoticeAfterClear = await page.locator('[data-testid="bazhai-sanyao-uncollected"]').count();
out.steps.clearedValues = await page.$$eval('[data-testid^="yang-"][data-testid$="-select"]', (els) => els.map((e) => e.value));
out.steps.assumedTagsAfterClear = await page.getByText(/（按朝向推定）|（按坐山推定）|（按灶压凶方推定）/).count();
out.steps.pageErrors = errors.length;

writeFileSync(OUT, JSON.stringify(out, null, 1), 'utf8');
/**
 * B4074 判据分两段（诚实边界）：
 *   A. **输入侧已证**：三下拉在位 / 默认未采集 / 能设值（React onChange 生效）/ 分析完成 / 零 pageerror；
 *   B. **盘面侧未证**：`BazhaiGrid` 的「主/灶」标记是否真的画出来 —— 结果面板在右 rail 的 EdgeDrawer 内，
 *      本探针未能进入（抽屉入口是图标按钮，无文字锚点）。
 * ⇒ 绝不允许把 B 未验证折成 pass（B3659/B4072 的教训：断言要贴真实结构）。
 */
const passA =
  out.steps.onYang && out.steps.sanyaoSection && out.steps.selectCount === 3
  && out.steps.defaultValues.every((v) => v === '')
  && out.steps.selectedValues.join(',') === '巽,子,乾'
  && out.steps.analysisDone
  && out.errors.length === 0;
out.steps.verified = { inputSide: passA, sanyaoBlock: out.steps.sanyaoBlock, assumedTagsHiddenWhenFilled: out.steps.assumedTagsAfterFill === 0 };
// 未采集（清空后）应重新出现推定标注 —— 但清空+重算路径需回到输入面板，本轮不强制
out.steps.verified.assumedTagsShownWhenCleared = out.steps.assumedTagsAfterClear > 0;
out.warnings = [];
if (passA && !out.steps.sanyaoBlock) out.warnings.push('「阳宅三要」块未出现（结果抽屉或滚动位置）');
if (passA && !out.steps.verified.assumedTagsShownWhenCleared) out.warnings.push('清空三向后未观察到推定标注（可能未重算）');
writeFileSync(OUT, JSON.stringify(out, null, 1), 'utf8');
console.log(JSON.stringify({ pass: passA, ...out.steps, warnings: out.warnings, errors: out.errors.slice(0, 3) }));
await browser.close();
// 0 = 输入侧已证；3 = 不适用（未进入盘面）；1 = 输入侧失败
process.exit(passA ? 0 : 1);
