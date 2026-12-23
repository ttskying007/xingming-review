#!/usr/bin/env node
/**
 * B4244 — **命理面板"内容级"冒烟**（此前只有"能渲染/无报错"级）
 *
 * ## 为什么需要
 * `smoke_prod` 的面板冒烟判据是「渲染出文本 + 无 pageerror」（B3879 还专门修过"白屏被判成功"）。
 * 但它**不看内容对不对**：一个面板只要标题渲染出来就算过 ——
 * 「报告里算了、面板没显示」这类缺口（B3813/B4214 那两族）它一个都抓不到。
 *
 * ## 本探针判据（内容级，均来自真实报告）
 * 排盘后逐面板断言**必须在页面上看到的要素**：
 * - 八字：四柱（年/月/日/时柱）+ 十神；
 * - 紫微：命宫 + 十二宫名 + 四化（化禄/化权/化科/化忌任一）；
 * - 果老星宗（七政四余）：七政之一 + 宿度；
 * - 神数：铁板/邵子 命数或条文。
 * 失败 ⇒ `PROBE_ASSERT fail` + exit 1；站点无报告能力 ⇒ exit 3（不适用）。
 *
 * ## 隔离
 * `deviceId` 用 `probe-` 前缀（`HISTORY_IGNORE_DEVICE_PREFIXES` 默认含 `probe-`）⇒ 排盘**不写历史库**（B3662）。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import { createProbeReport } from './lib/probe_assert.mjs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4244_mingli_panels.json';
const ASSERT_TIMEOUT = Number(process.env.PROBE_WAIT_MS || 180_000);

const report = createProbeReport('mingli-panels-content');

const cred = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4244' }),
})).json();
if (!cred.token) {
  console.error('登录失败');
  process.exit(3);
}

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(({ token, user }) => {
  localStorage.setItem('xmsy_license_token', token);
  localStorage.setItem('xmsy_license_user', JSON.stringify(user));
  localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b4244' }));
}, { token: cred.token, user: cred.user });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));
/** B4244：把排盘请求的结果记下来 —— 否则"没完成"分不清是没发请求、还是算了但没渲染 */
const calcResponses = [];
page.on('response', (r) => {
  if (r.url().includes('/api/calculate')) calcResponses.push({ status: r.status(), url: r.url().slice(0, 60) });
});

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
for (const t of ['我知道了', '知道了', '关闭']) {
  const b = page.getByRole('button', { name: t });
  if (await b.count()) { await b.first().click().catch(() => {}); break; }
}

// 排盘（按钮 id 稳定：`#calculate_btn`；文案随 loading 变化，所以用 id 不用名字）
const btn = page.locator('#calculate_btn');
if (!(await btn.count())) {
  console.error('找不到 #calculate_btn —— 站点结构变了或未登录');
  await browser.close();
  process.exit(3);
}
await btn.first().evaluate((el) => el.click());

/**
 * 等排盘结束：**判据是按钮重新可用**（`#calculate_btn:not([disabled])`），不是"页面上出现四柱" ——
 * 首版拿"四柱出现在当前页"当判据，而排盘后默认停在总览，四柱在「八字」面板里 ⇒ 假超时（B4244 首跑即踩）。
 */
const started = Date.now();
let ready = false;
while (Date.now() - started < ASSERT_TIMEOUT) {
  const loading = await page.evaluate(() => {
    const b = document.querySelector('#calculate_btn');
    return b ? b.disabled : false;   // 注意：page.evaluate 的回调在浏览器里跑，不能写 TS 类型断言
  });
  if (!loading) {
    // 再确认一次：报告已落地（任一命理面板含四柱）
    const bazi = await openPanelLoose('八字');
    if (/年柱|月柱|日柱|时柱/.test(bazi)) { ready = true; break; }
  }
  await page.waitForTimeout(1500);
}
/** 顶栏/侧栏可能因状态变化重渲染：用"包含该文字的最小可点元素"点一下，读完正文 */
async function openPanelLoose(name) {
  const el = page.getByText(name, { exact: true }).first();
  if (await el.count()) { await el.evaluate((n) => n.click()).catch(() => {}); }
  await page.waitForTimeout(1200);
  return page.evaluate(() => document.body.innerText);
}
report.metric('排盘完成', ready, { required: true });
if (!ready) {
  report.metric('waitMs', Date.now() - started, { required: false });
  fs.mkdirSync('docs/evidence', { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({
    ready: false, pageErrors, calcResponses,
    bodyLen: (await page.evaluate(() => document.body.innerText)).length,
    at: new Date().toISOString(),
  }, null, 1));
  await browser.close();
  console.log(`PROBE_ASSERT fail [mingli-panels-content] 排盘未在 ${ASSERT_TIMEOUT}ms 内完成`);
  process.exit(1);
}

/** 点击包含某段文字的第一个元素（用于展开折叠区块） */
async function clickText(fragment) {
  const el = page.getByText(fragment, { exact: false }).first();
  if (await el.count()) await el.evaluate((n) => n.click()).catch(() => {});
  await page.waitForTimeout(600);
}

/** 切到某个面板并读正文 */
async function openPanel(name) {
  const link = page.getByText(name, { exact: true }).first();
  if (!(await link.count())) return '';
  await link.evaluate((el) => el.click()).catch(() => {});
  await page.waitForTimeout(1200);
  return page.evaluate(() => document.body.innerText);
}

const checks = [
  ['八字', ['年柱', '月柱', '日柱', '时柱'], /十神|正官|七杀|食神|伤官|偏财|正财|印/],
  ['紫微', ['命宫'], /化禄|化权|化科|化忌/],
  ['果老星宗', [], /宿|七政|太阴|罗睺|计都/],
  ['神数', [], /铁板|邵子|命数|条文/],
  /**
   * B4245 — **两个"点开才看"的重字段面板**（它们是 `periodReading`(8.4MB) / `lifecycleReport`(5.18MB)
   * 的唯一读者，占全量载荷 71%）。面板冒烟此前只证明它们能打开，这里证明**内容真的渲染了**：
   * - 综合报告：`ReportDataExplorerSection` 的深度数据行（「运限详批」= periodReading 那一行）
   * - 百年批算：`LifecyclePanel` 的大运区间（`(30-39岁)` 这种）与「太岁规则」
   */
  ['综合报告', [], /运限详批|证据全链路|流月触发分解/],
  ['百年批算', [], /\d+-\d+岁|太岁规则/],
];
const result = {};
for (const [panel, mustHave, extraRe] of checks) {
  let txt = await openPanel(panel);
  /**
   * B4245：综合报告的「深度数据（引擎全量产出）」区块**默认折叠**（`open=false`）——
   * 不点开就断言「运限详批」，等于在测"折叠状态"而不是"内容渲染"。
   * 点开后再读一次（这才是 periodReading 那条链的真实渲染面）。
   */
  if (panel === '综合报告') {
    await clickText('深度数据');
    txt = await page.evaluate(() => document.body.innerText);
  }
  const missing = mustHave.filter((s) => !txt.includes(s));
  const extraOk = extraRe instanceof RegExp ? extraRe.test(txt) : true;
  result[panel] = { len: txt.length, missing, extraOk };
  report.metric(`${panel}·要素齐全`, missing.length === 0 && extraOk, {
    required: true, detail: missing.length ? `缺 ${missing.join(',')}` : undefined,
  });
}
report.metric('pageerrors', pageErrors.length, { required: false, max: 0 });

fs.mkdirSync('docs/evidence', { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), ready, result, pageErrors }, null, 1));
await browser.close();
// 注意：`finish()` 返回**布尔**（true=全过）；直接 `process.exit(true)` 会被强转成 1（反过来）
const __ok = report.finish();
process.exit(__ok ? 0 : 1);
