#!/usr/bin/env node
/**
 * **B5249 —— 「待输入」第二块：开业择日端到端（11→16 流派综合评分）**
 *
 * 背景（B5247/B5248 的续）：6 块"待输入"面板里，择日是**纯前端**（AGENTS §九），
 * 能端到端跑而不产生服务端计算。本探针点「📅 开始择日」，断言**结果有分化**：
 *
 *  - 至少 3 个候选日期；
 *  - 评分**不全相同**（B5208 在引擎标量层量到过"择日输出恒定"的退化形态，
 *    这里从**用户可见**这一层再确认一次：页面上的候选分数必须分化）；
 *  - 每个候选带「干支日」与「N 分」；
 *  - 无 pageerror。
 *
 * 用法：`node scripts/probe_b5249_zeri_input.mjs`
 * 输出：`docs/evidence/_tmp_b5249_zeri.json` + 一行 PROBE_ASSERT
 * 退出码：0 通过；3 环境不可用；4 断言失败
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createHmac } from 'node:crypto';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b5249_zeri.json';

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
    deviceId: 'probe-b5249', userId: 'probe-b5249',
    grants: [{ module: 'mingli', expiresAt: Date.now() + 3_600_000 }, { module: 'fengshui', expiresAt: Date.now() + 3_600_000 }],
    iat: now, exp: now + 3600,
  }));
  return `${h}.${pl}.${b64u(createHmac('sha256', secret).update(`${h}.${pl}`).digest())}`;
}

const secret = readSecret();
if (!secret) { console.error('[b5249] 拿不到 license.jwtSecret'); process.exit(3); }
const browser = await chromium.launch({ executablePath: EXEC, headless: true });
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5249', name: 'probe' }));
    localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b5249' }));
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

  const nav = page.getByText('开业择日', { exact: true }).first();
  if (!(await nav.count())) { console.error('[b5249] 找不到「开业择日」入口'); process.exit(3); }
  await nav.evaluate((n) => n.click());
  await page.waitForTimeout(2500);

  /**
   * B5652 —— **把"目标年份/月份范围"显式设成整年**。
   *
   * 现场（2026-12-20 复跑）：默认目标年=当前年、范围 1–12，展示层把"已过去"的候选过滤掉（B4601），
   * 于是 12 月下旬只剩 **1 个**候选 ⇒ 探针的"≥3 个候选 / 分数有分化"变成**日历依赖**（B 类假红）。
   * 设为"明年整年"后与运行日期无关（2027 全年都在未来）。
   */
  {
    const nums = page.locator('main input[type="number"]');
    if ((await nums.count()) >= 3) {
      await nums.nth(0).fill(String(new Date().getFullYear() + 1));   // 目标年份
      await nums.nth(1).fill('1');                                    // 月份起
      await nums.nth(2).fill('12');                                   // 月份止
      await page.waitForTimeout(300);
    }
  }

  const run = page.getByRole('button', { name: /开始择日/ }).first();
  if (!(await run.count())) { console.error('[b5249] 找不到「开始择日」'); process.exit(3); }
  await run.click();
  await page.waitForTimeout(6000);

  /**
   * 取候选行：形如 `2026-07-09五月廿五甲申日67分(+3)`。
   * 只认带「干支日」+「N 分」的那一行（其余是外层容器，文字重复会灌水）。
   */
  const rows = await page.evaluate(() => {
    const main = document.querySelector('main') ?? document.body;
    const out = [];
    for (const el of main.querySelectorAll('*')) {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length < 8 || t.length > 200 || el.children.length > 2) continue;
      const m = /(20\d{2}-\d{2}-\d{2})\s*([^\s]{1,10}日)\s*(\d{1,3})\s*分/.exec(t);
      if (!m) continue;
      out.push({ date: m[1], ganzhi: m[2], score: Number(m[3]) });
    }
    // 去重（同一行可能被父子容器各收一次）
    const seen = new Set();
    return out.filter((r) => {
      const k = r.date + r.ganzhi + r.score;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  });

  const scores = [...new Set(rows.map((r) => r.score))];
  const ok = rows.length >= 3 && scores.length >= 2 && pageErrors.length === 0;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), pageErrors: pageErrors.length, rows, distinctScores: scores }, null, 1), 'utf8');
  console.log(`PROBE_ASSERT ${ok ? 'ok' : 'fail'} [b5249] 候选=${rows.length} `
    + `分数=${rows.slice(0, 5).map((r) => r.score).join('/')} 不同分=${scores.length} pageErrors=${pageErrors.length}`);
  process.exit(ok ? 0 : 4);
} finally {
  await browser.close();
}
