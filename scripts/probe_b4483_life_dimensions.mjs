#!/usr/bin/env node
/**
 * B4483 —— 综合报告「人生维度评分」的**渲染证据**（此前三项恒"数据不足"、分数带浮点）
 *
 * 判据（页面内部自洽，不依赖"是哪一份报告"）：
 *  ① 六个维度标签全部出现（家庭/学业/事业/姻缘/财富/健康）；
 *  ② 有分数的维度 ≥4 个（旧实现恒为 3 个：学业/事业/健康，其余键名对不上）；
 *  ③ **无浮点泄漏**：不出现 `97.39999999999999` 这类长小数（正则 `\d{2}\.\d{5,}`）；
 *  ④ 不出现 `undefined`；
 *  ⑤ pageErrors 为 0（字体被墙噪声已过滤）。
 * 不适用（exit 3）：没进到综合报告面板 / 没有维度区。
 *
 * 用法：node scripts/probe_b4483_life_dimensions.mjs [--json]
 * 令牌：离线现签（`config.json` 的 `license.jwtSecret`，探针账号授权过期也不影响）。
 */
import { chromium } from 'playwright';
import { gotoTab } from './lib/probe_nav.mjs';   // B4812：导航必须真的切过去
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');

function offlineToken() {
  try {
    const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
    const secret = cfg?.license?.jwtSecret;
    if (!secret) return null;
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      deviceId: 'probe-b4483', userId: 'probe-b4483',
      grants: [{ module: 'mingli', expiresAt: Date.now() + 3600_000 }],
      iat: now, exp: now + 3600,
    };
    const b64u = (b) => Buffer.from(b).toString('base64url');
    const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = b64u(JSON.stringify(payload));
    return `${head}.${body}.${createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url')}`;
  } catch { return null; }
}

const token = offlineToken();
if (!token) { console.error('无法离线现签令牌'); process.exit(3); }

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4483' }, viewport: { width: 1500, height: 1000 } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4483', name: 'probe-b4483' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4483');
}, { t: token });

const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
const isNoise = (t) => /fonts\.(googleapis|gstatic)\.com/.test(t) || /ERR_FAILED/.test(t);
page.on('console', (m) => { if (m.type() === 'error' && !isNoise(m.text())) errors.push('console: ' + m.text().slice(0, 140)); });

await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);
for (const t of ['我知道了', '知道了', '关闭']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
// 先排盘（综合报告需要报告）
const calc = page.locator('#calculate_btn').first();
if (await calc.count()) { await calc.click({ force: true }).catch(() => {}); }
await page.waitForTimeout(1200);
await page.waitForFunction(() => {
  const t = document.querySelector('#calculate_btn');
  return !t || !t.disabled;
}, { timeout: 240000 }).catch(() => null);
await page.waitForTimeout(1500);

/**
 * B4812 —— 导航点击必须"点到了且切过去了"：{force:true} 会打在遮挡层上（onClick 不执行），
 * 再被 .catch 吞掉 ⇒ 点击等于没发生，而脚本继续断言"当前页面"（B4811 同族）。
 */
const navRes = await gotoTab(page, '综合报告');
if (!navRes.ok) {
  const applicable = navRes.found === 0;   // 找不到入口 ⇒ 不适用；找到了却切不过去 ⇒ 真问题
  console.log(JSON.stringify({ ok: null, applicable, reason: '导航：' + navRes.reason, nav: navRes }));
  await browser.close();
  process.exit(applicable ? 3 : 1);
}

const info = await page.evaluate(() => {
  const txt = (document.body.innerText || '').replace(/\s+/g, ' ');
  const labels = ['家庭', '学业', '事业', '姻缘', '财富', '健康'];
  const present = labels.filter((l) => txt.includes(l));
  const scored = (txt.match(/·\s*(大吉|小吉|平|带疾|证据不足)/g) ?? []).length;
  return {
    labelsPresent: present,
    scoreChips: (txt.match(/\d+分/g) ?? []).length,
    hasLongFloat: /\d{2}\.\d{5,}/.test(txt),
    hasUndefined: /undefined/.test(txt),
    excerpt: txt.slice(0, 240),
  };
});
const ok = info.labelsPresent.length === 6 && info.scoreChips >= 4 && !info.hasLongFloat && !info.hasUndefined && errors.length === 0;
const out = { at: new Date().toISOString(), ok, ...info, pageErrors: errors };
writeFileSync(`${EVID}/_tmp_b4483_life_dimensions.json`, JSON.stringify(out, null, 1), 'utf8');
console.log(asJson ? JSON.stringify(out) : 'PROBE_SUMMARY ' + JSON.stringify({
  ok, labels: info.labelsPresent.length, scoreChips: info.scoreChips, longFloat: info.hasLongFloat, undef: info.hasUndefined, errors: errors.length,
}));
await browser.close();
process.exit(ok ? 0 : 1);
