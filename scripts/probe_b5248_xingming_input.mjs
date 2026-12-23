#!/usr/bin/env node
/**
 * **B5248 —— 把"待输入"面板真的喂进去一次：姓名学端到端**
 *
 * 背景（B5247 的下一步）：11 块面板里 6 块是「待输入」（有输入框、无数据）。
 * 其中 **姓名学是纯前端**（AGENTS §九：姓名/择日不进聚合报告），
 * 所以它可以在**不产生任何服务端计算**的情况下端到端验证：
 * 填姓氏+名字 → 点「开始姓名分析」→ 断言 五格（天/人/地/外/总）都在、三才在、数字合理、无 pageerror。
 *
 * 这也是 B5085（81 数理定义域）/B5089（数字五行域）那两批的**用户可见回归**：
 * 越界数字曾经会 throw，现在应当正常显示。
 *
 * 用法：`node scripts/probe_b5248_xingming_input.mjs`
 * 输出：`docs/evidence/_tmp_b5248_xingming.json` + 一行 PROBE_ASSERT
 * 退出码：0 通过；3 环境不可用；4 断言失败
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createHmac } from 'node:crypto';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b5248_xingming.json';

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
  // deviceId 前缀 `probe-` ⇒ 不进历史库（HISTORY_IGNORE_DEVICE_PREFIXES）
  const pl = b64u(JSON.stringify({
    deviceId: 'probe-b5248', userId: 'probe-b5248',
    grants: [{ module: 'mingli', expiresAt: Date.now() + 3_600_000 }],
    iat: now, exp: now + 3600,
  }));
  return `${h}.${pl}.${b64u(createHmac('sha256', secret).update(`${h}.${pl}`).digest())}`;
}

const secret = readSecret();
if (!secret) { console.error('[b5248] 拿不到 license.jwtSecret'); process.exit(3); }
const browser = await chromium.launch({ executablePath: EXEC, headless: true });
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5248', name: 'probe' }));
    localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b5248' }));
  }, { t: signToken(secret) });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(4000);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.getByRole('button', { name: t });
    if (await b.count()) { await b.first().click().catch(() => {}); break; }
  }

  const nav = page.getByText('姓名学', { exact: true }).first();
  if (!(await nav.count())) { console.error('[b5248] 找不到「姓名学」入口'); process.exit(3); }
  await nav.evaluate((n) => n.click());
  await page.waitForTimeout(2500);

  // 填输入框：按 placeholder 定位（姓氏 / 名字）
  const surname = page.locator('input[placeholder*="王"], input[placeholder*="欧阳"]').first();
  const given = page.locator('input[placeholder*="小明"], input[placeholder*="子涵"]').first();
  if (!(await surname.count()) || !(await given.count())) { console.error('[b5248] 找不到姓氏/名字输入框'); process.exit(3); }
  await surname.fill('王');
  await given.fill('小明');

  const run = page.getByRole('button', { name: /开始姓名分析/ }).first();
  if (!(await run.count())) { console.error('[b5248] 找不到「开始姓名分析」'); process.exit(3); }
  await run.click();
  await page.waitForTimeout(2500);

  const res = await page.evaluate(() => {
    const main = document.querySelector('main') ?? document.body;
    const txt = (main.innerText || '').replace(/\s+/g, ' ');
    /**
     * **实测布局是「数字在前、标签在后」**（`5 天格 长辈·天运 🏔️ 土`），
     * 而详解区是「标签在前」（`天格 长辈·祖业 5 大吉`）—— 两种都要认，
     * 否则会像我第一版那样把五格全读成 null（判据错，不是数据错）。
     */
    const grab = (label) => {
      // 注意：这是**字符串**传给 RegExp，`\s` 必须是双反斜杠，否则退化成字母 s（B3656 抓到）
      const before = new RegExp('([0-9]{1,3})[ \t]*' + label).exec(txt);
      if (before) return Number(before[1]);
      const after = new RegExp(label + '[^0-9]{0,8}([0-9]{1,3})').exec(txt);
      return after ? Number(after[1]) : null;
    };
    return {
      txt: txt.slice(0, 1500),
      tian: grab('天格'), ren: grab('人格'), di: grab('地格'), wai: grab('外格'), zong: grab('总格'),
      hasSancai: /三才/.test(txt),
      hasWuge: /五格/.test(txt),
      nums: (txt.match(/[0-9]+/g) ?? []).length,
    };
  });

  const fiveOk = [res.tian, res.ren, res.di, res.wai, res.zong].every((n) => typeof n === 'number' && n > 0 && n <= 200);
  const ok = fiveOk && res.hasSancai && res.hasWuge && res.nums >= 10 && pageErrors.length === 0;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), pageErrors: pageErrors.length, ...res }, null, 1), 'utf8');
  console.log(`PROBE_ASSERT ${ok ? 'ok' : 'fail'} [b5248] 五格=${[res.tian, res.ren, res.di, res.wai, res.zong].join('/')} `
    + `三才=${res.hasSancai} 五格标题=${res.hasWuge} 数字=${res.nums} pageErrors=${pageErrors.length}`);
  process.exit(ok ? 0 : 4);
} finally {
  await browser.close();
}
