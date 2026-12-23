/**
 * B3494 — 主链路 UI 端到端（真实分析 → 八字/摘要面板渲染）探针
 *
 * 为什么需要：B3484 改了**响应结构**（摘掉 `astrometricData.bazi.ancientReadings`）、
 * B3485 改了 `calculateBazi` 签名、B3483 把计算搬进 worker——这些只在 API 层与「空数据面板冒烟」
 * 验过，**没有一次「点按钮 → 出真实报告 → 面板渲染」的 UI 证据**。
 *
 * 断言（硬证据，不看按钮文案）：
 *   ① 点 `#calculate_btn` 后**必须真的发出** `POST /api/analyze`（网络请求为动作证据）
 *   ② 响应 200 且含 7 核心板块；记录 `baziChart.ancientReadings.length`（应 >0，证 B3484 未误删）
 *   ③ 页面出现该命例的**四柱文字**（从响应里取真值再断言，不写死）
 *   ④ `astrometricData.bazi` 只剩结构字段、无 ancientReadings（证瘦身生效且四柱仍在）
 *   ⑤ 0 pageerror / 0 console error
 *
 * 用法：PROBE_BASE=http://127.0.0.1:3108 node scripts/probe_b3494_main_report_ui.mjs
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';

/**
 * B3583 写保护闸门（我又踩了一次）：
 * 本探针会**点「排盘」**，而前端的 `useAnalysis` 会把结果存进服务端历史（一条 ≈11MB）。
 * 我却直接对着 `:3000`（生产）跑了一发 —— 生产随即多了一行 `mvl17atkh0727ycs`（已手工删除）。
 * 规则：**非本机地址**必须显式 `PROBE_ALLOW_WRITE=1` 才允许跑，否则直接退出（默认只读）。
 */
const IS_LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
if (!IS_LOCAL && process.env.PROBE_ALLOW_WRITE !== '1') {
  console.error(JSON.stringify({
    ok: false,
    reason: '拒绝对非本机地址执行**写操作**探针（会点排盘 → 前端会把结果存进服务端历史）',
    base: BASE,
    hint: '确实要跑就设 PROBE_ALLOW_WRITE=1；只想体检请用 scripts/probe_b3580_live_render.mjs（只读）',
  }, null, 2));
  process.exit(2);
}
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
// B3497：证据按目标环境分文件（本地 dist / 线上生产各一份），避免互相覆盖
// （B3441 教训：探针曾把别人的证据文件覆盖掉）
const HOST_TAG = /127\.0\.0\.1|localhost/.test(BASE) ? '' : '_live';
const OUT = `docs/evidence/_tmp_b3494_main_report_ui${HOST_TAG}.txt`;

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3494' }),
  });
  const j = await r.json();
  if (!j.token) throw new Error('login failed: ' + JSON.stringify(j).slice(0, 200));
  return j;
};

const cred = await login();
const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(({ token, user }) => {
  localStorage.setItem('xmsy_license_token', token);
  localStorage.setItem('xmsy_license_user', JSON.stringify(user));
  localStorage.setItem('xmsy_license_device', 'probe-b3494');
}, { token: cred.token, user: cred.user });

const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 200)));
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  const t = m.text();
  if (/Failed to load resource.*(404|403)/.test(t)) return;
  errors.push('console: ' + t.slice(0, 200));
});

const report = { url: BASE, analyzeRequests: [], analyzeStatus: 0, sections: [], readings: 0, pillars: '', astroSlim: null, pageHasPillars: false, tabs: [], errors, ok: false };

await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForTimeout(2500);
for (const t of ['我知道了', '知道了', '关闭']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}

// ① 点按钮 + 监听网络（动作硬证据）
// 注意：前端主链路走 /api/calculate（见 services/analysis_gateway.ts），
// 本地模式（license.enforce=false）则完全不发请求——两种都接受，但必须二选一有证据。
const isCalc = (u) => u.includes('/api/calculate') || u.includes('/api/analyze');
const respPromise = page.waitForResponse(
  (r) => isCalc(r.url()) && r.request().method() === 'POST',
  { timeout: 300000 },
).catch(() => null);
let calcBody = null, calcUrl = '';
page.on('request', (r) => {
  if (!isCalc(r.url()) || r.method() !== 'POST') return;
  report.analyzeRequests.push(r.method() + ' ' + r.url());
  try { calcBody = r.postData(); calcUrl = r.url(); } catch { /* 忽略 */ }
});

const btn = page.locator('#calculate_btn').first();
report.btnPresent = (await btn.count()) > 0;
if (!report.btnPresent) throw new Error('未找到 #calculate_btn');
await btn.evaluate((el) => el.click());   // B3453 教训：遮挡时用 evaluate 直点，避免 force:true 不触发 React onClick

const resp = await respPromise;
report.localMode = resp === null;   // 无网络请求 = 走浏览器本地引擎
if (resp) {
  report.analyzeStatus = resp.status();
  report.endpoint = resp.url();
}
// 响应体 ~18.6MB，Playwright inspector cache 会 evict（实测 Protocol error）→
// 不复用网络体：用同一份请求体在 node 侧重新取一次，做字段级断言（数据一致，且是同一服务端）。
let json = null;
if (calcBody) {
  const rr = await fetch(calcUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cred.token}` }, body: calcBody, signal: AbortSignal.timeout(300000) });
  report.fieldFetchStatus = rr.status;
  json = await rr.json();
}
const REQUIRED = ['baziChart', 'ziweiChart', 'tiebanResult', 'shaoziResult', 'huangjiResult', 'dadingResult', 'qimenChart'];
report.sections = json ? REQUIRED.filter((k) => json[k]) : [];
// B3583：B3582 起 `baziChart.ancientReadings` **默认不下发**（8.2MB 的纯载荷）→ 这里记录"是否存在"，
// 并由判定逻辑要求"默认缺失"，而不是老的"条数 > 0"。
report.readings = json?.baziChart?.ancientReadings?.length ?? 0;
report.readingsPresent = json?.baziChart?.ancientReadings !== undefined;
// 同时验证 `?include=readings` 能要回全量（回退通道仍可用）
try {
  // B3583：同一次请求换 `?include=readings`，验证回退通道能要回全量断语
  const includeUrl = `${calcUrl}${calcUrl.includes('?') ? '&' : '?'}include=readings`;
  report.includeUrl = includeUrl;
  report.calcBodyBytes = calcBody ? String(calcBody).length : 0;
  const inc = await fetch(includeUrl, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cred.token}` },
    body: calcBody,   // B3583：calcBody 本身已是 JSON 字符串，再 stringify 会双编码 → 服务端 400「不是合法 JSON」
  });
  const incText = await inc.text();
  report.includeStatus = inc.status;
  report.includeBytes = incText.length;
  report.includeBody = incText.slice(0, 200);
  try {
    const incJson = JSON.parse(incText);
    report.readingsWithInclude = incJson?.baziChart?.ancientReadings?.length ?? 0;
  } catch {
    report.readingsWithInclude = -1;
    report.includeParseError = incText.slice(0, 120);
  }
} catch (e) { report.readingsWithInclude = -1; report.includeError = String(e).slice(0, 120); }
const b = json?.astrometricData?.bazi;
report.pillars = b ? ['year', 'month', 'day', 'hour'].map((k) => `${b[k]?.gan ?? '?'}${b[k]?.zhi ?? '?'}`).join(' ') : '';
report.astroSlim = b ? { hasAncientReadings: 'ancientReadings' in b, keys: Object.keys(b).length } : null;

// 等 UI 渲染出报告（≤60s），再切面板
await page.waitForTimeout(1500);
let yearGZ = `${b?.year?.gan ?? ''}${b?.year?.zhi ?? ''}`;
let dayGZ = `${b?.day?.gan ?? ''}${b?.day?.zhi ?? ''}`;
if (!yearGZ || yearGZ.includes('undefined')) { yearGZ = ''; dayGZ = ''; }   // 本地模式：直接看面板是否出现任何干支四柱
// 面板渲染是异步的（报告 18MB 要在浏览器里 parse + React 渲染），固定 sleep 在网络环境下会假红
// （B3497 实测线上第二次跑：综合报告标签页仍停在 349 字符的骨架态）→ 改为轮询等待。
const PILLAR_RE = /[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]\s+[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]\s+[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]\s+[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]/;
const bodyText = () => page.locator('body').innerText().catch(() => '');
async function waitPillars(ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const body = await bodyText();
    if ((yearGZ && body.includes(yearGZ) && body.includes(dayGZ)) || PILLAR_RE.test(body)) return body;
    await page.waitForTimeout(500);
  }
  return await bodyText();
}

// B3508：扩到紫微/神数——B3484 摘的是 astrometricData.bazi.ancientReadings，
// 这两个面板不读它，但「不读」是我们 grep 的结论，得用实机渲染来证。
const TAB_ANCHORS = {
  八字: null,
  紫微: /命宫|主星|紫微|天府/,      // 紫微面板必须出现命宫/主星类文字
  神数: /铁板|邵子|皇极|大定/,      // 神数面板必须出现至少一个体系名
  综合报告: null,
  总览: null,
};
for (const tab of Object.keys(TAB_ANCHORS)) {
  const nav = page.locator('nav button, aside button, button, a').filter({ hasText: tab }).first();
  if (!(await nav.count())) { report.tabs.push(`${tab}:missing`); continue; }
  await nav.evaluate((el) => el.click()).catch(() => {});
  const body = await waitPillars(20000);
  const anchor = TAB_ANCHORS[tab];
  const anchorOk = anchor ? anchor.test(body) : null;
  report.tabs.push(`${tab}:len=${body.length}:yearGZ=${body.includes(yearGZ)}:dayGZ=${body.includes(dayGZ)}${anchor ? `:anchor=${anchorOk}` : ''}`);
  if (anchor && !anchorOk) report.anchorFail = (report.anchorFail || []).concat(tab);
  if ((yearGZ && body.includes(yearGZ) && body.includes(dayGZ)) || PILLAR_RE.test(body)) report.pageHasPillars = true;
}

await page.screenshot({ path: `docs/evidence/_tmp_b3494_main_report_ui${HOST_TAG}.png`, fullPage: false });
report.ok = (report.localMode
    // B3583：默认必须**没有** baziChart.ancientReadings（B3582 瘦身），且 include=readings 能要回 >0
    || (report.analyzeStatus === 200 && report.sections.length === 7
        && report.readingsPresent === false
        && (report.readingsWithInclude ?? 0) > 0
        && report.astroSlim?.hasAncientReadings === false))
  && report.pageHasPillars
  && (report.anchorFail ?? []).length === 0   // B3508：紫微/神数面板必须渲染出体系锚词
  && errors.length === 0;

writeFileSync(OUT, JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify(report, null, 2));
await browser.close();
process.exit(report.ok ? 0 : 1);
