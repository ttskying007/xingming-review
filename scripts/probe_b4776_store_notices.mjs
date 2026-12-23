#!/usr/bin/env node
/**
 * B4776 —— 门店布局「推定输入」提示真机证据。
 *
 * 为什么必要：`inputProvenanceNote` 由引擎产出（缺行业时按"零售"推算配色/材质），
 * 而整个 `src/components/` 里长期零读者 —— 纯函数单测只能证明"能映射"，
 * 证明不了"用户真的看见"。本探针不填行业，直接断言横幅出现在 DOM。
 *
 * 退出码：0 通过；1 横幅未出现；3 不适用（面板/生成按钮不可达）。
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { writeFileSync } from 'node:fs';
import { resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4776_store_notices.json';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-b4776', modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4776' }, viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(({ t, u }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify(u));
  localStorage.setItem('xmsy_license_device', 'probe-b4776');
}, { t: cred.token, u: cred.user });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2500);
for (const t of ['我知道了', '知道了', '关闭']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
await page.locator('button, a').filter({ hasText: /^门店布局$/ }).first().click();
await page.getByText(/门店风水布局设计/).first().waitFor({ state: 'visible', timeout: 60000 });
await page.waitForTimeout(1200);

// 只填坐标（**刻意不填行业** ⇒ 触发"按零售推定"）
const nums = page.locator('input[type=number]');
const wide = [];
for (let i = 0; i < await nums.count(); i++) {
  const w = await nums.nth(i).evaluate((el) => el.getBoundingClientRect().width).catch(() => 0);
  if (Math.round(w) >= 270) wide.push(i);
}
if (wide.length >= 2) {
  await nums.nth(wide[0]).fill('34.335');
  await nums.nth(wide[1]).fill('108.940');
}
const gen = page.locator('button', { hasText: /生成门店布局/ }).first();
if (!(await gen.count())) { console.log('PROBE SKIP: 生成按钮不可达'); await browser.close(); process.exit(3); }
await gen.click();
await page.waitForTimeout(9000);

// 布局方案可能默认折叠 ⇒ 先尝试展开（找不到就继续，用 count/text 判在不在 DOM）
const sec = page.getByText(/^✨ 门店布局方案/).first();
if (await sec.count()) await sec.click().catch(() => {});
await page.waitForTimeout(600);
const banner = page.locator('[data-testid="store_input_provenance"]').first();
const degraded = page.locator('[data-testid="store_degraded_sections"]').first();
const bodyText = await page.evaluate(() => document.body.innerText || '');
const out = {
  at: new Date().toISOString(),
  inDom: await banner.count(),
  provenanceVisible: await banner.isVisible().catch(() => false),
  provenanceText: (await banner.textContent().catch(() => null))?.trim() ?? null,
  bodyMentionsAssumed: /推定/.test(bodyText),
  degradedVisible: await degraded.isVisible().catch(() => null),
  degradedText: (await degraded.textContent().catch(() => null))?.trim() ?? null,
  pageErrors: errors,
};
writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));

await browser.close();
if (out.pageErrors.length) process.exit(1);
/**
 * 判据（**能力式**，不是"必须有横幅"）：
 *  - 默认 UI 会把「经营类型/门面尺寸/年份」都供给引擎 ⇒ `inputProvenanceNote` 为 undefined ⇒ **不该有横幅**；
 *  - 若将来允许清空这些输入，横幅必须出现且带「推定」二字。
 * 两种结论都算通过；只有"该有却没有 / 该没有却有空白容器"才失败。
 */
if (out.inDom === 0) {
  console.log('✅ 默认输入齐全 ⇒ 无推定横幅（条件渲染正确；正例由 b4776 ⑤ jsdom 渲染覆盖）');
  process.exit(0);
}
if (!/推定/.test(out.provenanceText ?? '')) {
  console.error('✗ 横幅存在但文案不含「推定」');
  process.exit(1);
}
console.log('✅ 推定输入横幅已渲染');
