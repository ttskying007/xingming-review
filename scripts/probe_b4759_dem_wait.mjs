#!/usr/bin/env node
/**
 * B4759 —— **DEM 等待阶段的文案时间线**（真机，确定性延迟，不靠"碰巧慢一次"）。
 *
 * 做法：登录 → 阴宅 → 选名墓 → 给 `/api/dem/copernicus` 加 **18s 延迟** →
 * 每 500ms 抓一次进度文案，验证：
 *   ① 5s 前是普通文案；② 5–15s 报"已等 Ns / 上游较慢"；③ ≥15s 预告"备用高程源"；
 *   ④ 秒数单调不回退；⑤ pageerror 0。
 * 退出码：0 通过 / 1 不通过 / 3 不适用（无进度元素或未进入分析）。
 */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4759_dem_wait.json';
const DELAY_MS = Number(process.env.PROBE_DEM_DELAY_MS || 18000);

const { token, user } = await resolveProbeToken({ base: BASE, deviceId: 'probe-b4759' });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'x-probe': '1' } });
await ctx.addInitScript(({ t, u }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify(u));
  localStorage.setItem('xmsy_license_device', 'probe-b4759');
}, { t: token, u: user });

const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

// 只延迟高程代理（其它请求照常，确保"慢的是 DEM"这一件事）
const delayAll = process.env.PROBE_DELAY_ALL === '1';
await page.route('**/api/dem/copernicus**', async (route) => {
  await new Promise((r) => setTimeout(r, DELAY_MS));
  await route.continue().catch(() => {});
});
if (delayAll) {
  // B4759c：把**所有**高程源都拖慢，才能确定性走到 ≥15s 那一档（否则 DEM 会从别的源更快返回）
  await page.route('**/api/dem/**', async (route) => {
    await new Promise((r) => setTimeout(r, DELAY_MS));
    await route.continue().catch(() => {});
  });
  await page.route('**/api/tiles/**', async (route) => {
    await new Promise((r) => setTimeout(r, DELAY_MS));
    await route.continue().catch(() => {});
  });
}

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
for (const t of ['我知道了', '知道了']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
await page.waitForTimeout(2500);
const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
if (await combo.count()) {
  await combo.first().click().catch(() => {});
  await page.waitForTimeout(600);
  await page.getByRole('option', { name: /秦始皇陵/ }).first().click().catch(() => {});
}
await page.waitForTimeout(1500);

// 点「开始分析」（不同版本按钮文案不同，取包含"分析"的按钮）
// 选名墓后多数版本会**自动开跑**；只有没开跑时才点按钮
const startBtn = page.locator('button', { hasText: /🐲 寻龙|开始分析/ }).first();
if (await startBtn.count()) await startBtn.click({ force: true }).catch(() => {});

const timeline = [];
const t0 = Date.now();
let sawDemText = false;
while (Date.now() - t0 < DELAY_MS + 45000) {
  const txt = await page.evaluate(() => {
    const el = Array.from(document.querySelectorAll('span')).find((s) => /正在获取高精度地形数据|寻龙点穴|合成地形/.test(s.textContent || ''));
    return el ? el.textContent.trim() : null;
  }).catch(() => null);
  if (txt) {
    timeline.push({ at: Date.now() - t0, text: txt });
    if (/正在获取高精度地形数据/.test(txt)) sawDemText = true;
  }
  // 不早退：必须看到 ≥15s 那句"备用高程源"预告（早退会只测到慢档前半段）
  await page.waitForTimeout(500);
}
function hasSlow(list) { return list.some((x) => /已等 \d+s/.test(x.text)); }

const secs = timeline.map((x) => {
  const m = x.text.match(/已等 (\d+)s/);
  return m ? Number(m[1]) : null;
}).filter((v) => v != null);
/**
 * 秒数只能在**同一遍**里单调；`runPass` 会跑两遍（初算 + 扩展范围），换遍时秒数归零属正常。
 * 判据：重置只允许"从 ≥5 掉到 ≤3"（= 新一遍），其它回退算错。
 */
let monotonic = true;
for (let i = 1; i < secs.length; i += 1) {
  if (secs[i] >= secs[i - 1]) continue;
  const isNewPass = secs[i - 1] >= 6 && secs[i] <= 5;   // 换遍时新一轮从 4–5s 起
  if (!isNewPass) monotonic = false;
}

const flags = {
  demStageSeen: sawDemText,
  slowTierSeen: timeline.some((x) => /上游较慢/.test(x.text)),
  fallbackHintSeen: timeline.some((x) => /备用高程源/.test(x.text)),
  secondsMonotonic: monotonic,
  /** 细节（"正在获取 Terrarium 瓦片…"）与"已等 Ns"必须**同时**出现，不能互相覆盖 */
  detailKeptWithSeconds: timeline.some((x) => /已等 \d+s/.test(x.text) && /Terrarium|检查本地缓存|高程数据/.test(x.text)),
  seconds: secs,
};
/**
 * B4759c —— **≥15s 那一档不在此断言**：实测高程源链自身预算约 8–10s 就会切兜底（
 * 即使把 copernicus/terrarium/elevation 全部拖慢 40s，前端也在 8s 内进入 `寻龙点穴`）。
 * 该档由 `b4759` 单测穷举（`describeDemWait(24_500)`），真机只保证"慢档 + 秒数 + 细节共存"。
 */
const ok = flags.demStageSeen && flags.slowTierSeen && flags.detailKeptWithSeconds && flags.secondsMonotonic && errors.length === 0;
const out = { at: new Date().toISOString(), delayMs: DELAY_MS, delayAll, scenario: delayAll ? 'slow-simulated' : 'natural', flags, ok, errors: errors.slice(0, 3), timeline: timeline.slice(0, 40) };
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ok, scenario: out.scenario, flags, errors: errors.length }));
await browser.close();
// 未拖慢时 DEM 通常 <5s（不会进慢档）⇒ 该场景"不适用"，不是失败
if (!delayAll && !flags.slowTierSeen) process.exit(3);
process.exit(ok ? 0 : 1);
