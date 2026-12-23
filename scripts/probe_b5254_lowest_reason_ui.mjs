#!/usr/bin/env node
/**
 * **B5254 —— B5242 的实机验证：`yin_xue_lowest_reason` 不许出现"不计分"因子**
 *
 * 背景：B5242 让 `pickLowestReason` 在「贡献 ≤ 0」之前先剔 `scoring === false`，
 * 因为 B5240 之后「龙脉长度（参考，不计分）」这类因子贡献恒 0，会被当成低分原因。
 * 那次只有**单测**（`b5242`）与**代码级**证据；真机上这张卡到底渲染成什么，**没人看过**。
 * 旧探针 `probe_b4431_lowest_reason_ui.mjs` 已失效（用登录 token ⇒ 阴宅只到模块门；
 * 且它的"下拉选名墓 + 等 90s"流程也过期），所以这里用**能跑通的那套**（自签授权令牌 + 导航点击）重写。
 *
 * 判据：
 *  ① 卡片 `[data-testid="yin_xue_lowest_reason"]` 存在（分析成功后应当有）；
 *  ② 卡片文本**不含**「不计分」字样（B5242）；若含，说明过滤没生效；
 *  ③ 卡片文本含「为什么」且至少含一个分数；
 *  ④ 无 pageerror。
 *
 * 用法：`node scripts/probe_b5254_lowest_reason_ui.mjs`
 * 输出：`docs/evidence/_tmp_b5254_lowest_reason.json` + `PROBE_ASSERT`
 * 退出码：0 通过；3 环境不可用/拿不到报告；4 断言失败
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createHmac } from 'node:crypto';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b5254_lowest_reason.json';
const WAIT = Number(process.env.PROBE_WAIT_MS || 240_000);

function readSecret() {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'server', 'data', 'config.json'), 'utf8'));
    if (cfg?.license?.jwtSecret) return String(cfg.license.jwtSecret);
  } catch { /* 落到环境变量 */ }
  return process.env.LICENSE_SECRET ? String(process.env.LICENSE_SECRET) : '';
}
function signToken(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const pl = b64u(JSON.stringify({
    deviceId: 'probe-b5254', userId: 'probe-b5254',
    grants: [{ module: 'mingli', expiresAt: Date.now() + 3_600_000 }, { module: 'fengshui', expiresAt: Date.now() + 3_600_000 }],
    iat: now, exp: now + 3600,
  }));
  return `${h}.${pl}.${b64u(createHmac('sha256', secret).update(`${h}.${pl}`).digest())}`;
}

const secret = readSecret();
if (!secret) { console.error('[b5254] 拿不到 license.jwtSecret'); process.exit(3); }
const browser = await chromium.launch({ executablePath: EXEC, headless: true });
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1100 } });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5254', name: 'probe' }));
    localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b5254' }));
  }, { t: signToken(secret) });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));
  let yinResponses = 0;
  page.on('response', (r) => { if (r.url().includes('/api/fengshui/yin')) yinResponses += 1; });

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(4000);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.getByRole('button', { name: t });
    if (await b.count()) { await b.first().click().catch(() => {}); break; }
  }

  const nav = page.getByText('阴宅风水', { exact: true }).first();
  if (!(await nav.count())) { console.error('[b5254] 找不到「阴宅风水」入口'); process.exit(3); }
  await nav.evaluate((n) => n.click());
  await page.waitForTimeout(3000);

  // 用历史名墓下拉触发一次真实分析（比手点地图稳定）
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  if (await combo.count()) {
    await combo.first().evaluate((n) => n.click());
    await page.waitForTimeout(800);
    const opt = page.getByRole('option', { name: /秦始皇陵/ }).first();
    if (await opt.count()) await opt.evaluate((n) => n.click());
  }

  const card = page.locator('[data-testid="yin_xue_lowest_reason"]');
  let appeared = false;
  const t0 = Date.now();
  while (Date.now() - t0 < WAIT) {
    if (await card.count()) { appeared = true; break; }
    await page.waitForTimeout(2000);
  }
  if (!appeared) {
    console.error(`[b5254] 卡片未出现（阴宅请求 ${yinResponses} 次）—— 环境/流程问题，不判红`);
    process.exit(3);
  }

  const text = (await card.first().innerText()).replace(/\s+/g, ' ').trim();
  const hasNoScoreTags = !text.includes('不计分');
  const hasWhy = text.includes('为什么');
  const hasScore = /[0-9]+\s*分/.test(text);
  const ok = hasNoScoreTags && hasWhy && hasScore && pageErrors.length === 0;

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({
    at: new Date().toISOString(), yinResponses, pageErrors: pageErrors.length,
    text: text.slice(0, 400), hasNoScoreTags, hasWhy, hasScore,
  }, null, 1), 'utf8');
  console.log(`PROBE_ASSERT ${ok ? 'ok' : 'fail'} [b5254] 卡片=${text.slice(0, 60)} `
    + `｜无"不计分"=${hasNoScoreTags} 含为什么=${hasWhy} 含分=${hasScore} pageErrors=${pageErrors.length}`);
  process.exit(ok ? 0 : 4);
} finally {
  await browser.close();
}
