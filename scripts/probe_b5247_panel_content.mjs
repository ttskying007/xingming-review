#!/usr/bin/env node
/**
 * **B5247 —— 面板"内容级"盘点（覆盖命理之外的那一片）**
 *
 * 背景：`probe_mingli_panels_content.mjs`（B4244）只断言 八字/紫微/果老/神数 四块的内容；
 * 而 **大定 / K线 / 百年批算 / 综合报告 / 姓名学 / 阳宅风水 / 阴宅风水 / 迁坟计算 /
 * 住宅布局 / 门店布局 / 开业择日** 这 11 块只有"能渲染、无 pageerror"级（`smoke_prod`/`probe_panels_all`）。
 *
 * 本探针**先做盘点**（不猜断言）：逐面板记录
 *  - 正文可见字符数、数字 token 数（"有没有真数据"的粗代理）
 *  - 前 5 行文本（人可读，便于下一步写精确断言）
 *  - 空状态命中（暂无/未计算/请先/需要激活）
 *  - 与上一面板相比正文是否**完全相同**（= 没切过去，B5245 的教训）
 *
 * 用法：`node scripts/probe_b5247_panel_content.mjs`
 * 输出：`docs/evidence/_tmp_b5247_panel_content.json` + 一行 PROBE_ASSERT
 * 退出码：0 全部面板有内容；4 有面板"像空壳"；3 环境不可用
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createHmac } from 'node:crypto';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b5247_panel_content.json';
const WAIT = Number(process.env.PROBE_WAIT_MS || 180_000);

const PANELS = (process.env.PROBE_PANELS
  || '大定,K线,百年批算,综合报告,姓名学,阳宅风水,阴宅风水,迁坟计算,住宅布局,门店布局,开业择日')
  .split(',').map((s) => s.trim()).filter(Boolean);

/** 空状态字样（这些出现多 = 面板像空壳） */
const EMPTY_HINTS = ['暂无', '未计算', '请先', '需要激活', '数据不足', '无数据'];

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
    deviceId: 'probe-b5247', userId: 'probe-b5247',
    grants: [
      { module: 'mingli', expiresAt: Date.now() + 3_600_000 },
      { module: 'fengshui', expiresAt: Date.now() + 3_600_000 },
    ],
    iat: now, exp: now + 3600,
  }));
  return `${h}.${pl}.${b64u(createHmac('sha256', secret).update(`${h}.${pl}`).digest())}`;
}

const secret = readSecret();
if (!secret) { console.error('[b5247] 拿不到 license.jwtSecret'); process.exit(3); }
const token = signToken(secret);

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5247', name: 'probe' }));
    localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b5247' }));
  }, { t: token });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(4000);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.getByRole('button', { name: t });
    if (await b.count()) { await b.first().click().catch(() => {}); break; }
  }

  const btn = page.locator('#calculate_btn');
  let ready = false;
  for (let i = 0; i < 30; i += 1) { if (await btn.count()) { ready = true; break; } await page.waitForTimeout(1000); }
  if (!ready) { console.error('[b5247] 找不到 #calculate_btn'); process.exit(3); }
  await btn.first().evaluate((el) => el.click());
  const t0 = Date.now();
  while (Date.now() - t0 < WAIT) {
    const busy = await page.evaluate(() => document.querySelector('#calculate_btn')?.disabled ?? false);
    if (!busy) break;
    await page.waitForTimeout(1500);
  }

  /** 读主内容区（aside 之外）的可见文本 */
  const readMain = () => page.evaluate(() => {
    const main = document.querySelector('main') ?? document.body;
    const txt = (main.innerText || '').replace(/\s+/g, ' ').trim();
    const nums = (txt.match(/[0-9]+(?:[.,][0-9]+)?/g) ?? []).length;
    const empties = ['暂无', '未计算', '请先', '需要激活', '数据不足', '无数据'].filter((k) => txt.includes(k));
    const head = [...document.querySelectorAll('main h1, main h2, main h3')].slice(0, 2)
      .map((e) => (e.textContent || '').trim().slice(0, 24)).join('|');
    /**
     * **B5247 —— "空壳"必须与"等我输入"分开。**
     *
     * 实测：`姓名学` 正文只有 157 字、数字 0 个 —— 但它有 3 个 input（姓氏/名字/喜用神）
     * 和「开始姓名分析」按钮；`住宅布局` 需要上传户型图（含「请先」）；`迁坟计算` 需要目标坐标。
     * 用"字数/数字少"当空壳判据会把这三种**都误判成缺陷**。
     */
    const inputs = main.querySelectorAll('input,select,textarea').length;
    const actions = [...main.querySelectorAll('button')]
      .map((b) => (b.textContent || '').trim())
      .filter((t) => /开始|计算|生成|上传|选择|绘制|分析|排盘/.test(t)).length;
    const asksInput = /请先|请选择|请输入|待输入|待上传/.test(txt);
    return { txt, len: txt.length, nums, empties, head, inputs, actions, asksInput,
      lines: txt.split('。').slice(0, 3).map((s) => s.slice(0, 60)) };
  });

  const perPanel = [];
  let prevTxt = '';
  for (const name of PANELS) {
    const before = await readMain();
    const el = page.getByText(name, { exact: true }).first();
    const found = await el.count();
    if (found) await el.evaluate((n) => n.click()).catch(() => {});
    await page.waitForTimeout(2500);
    const m = await readMain();
    const same = m.txt === prevTxt || m.txt === before.txt;
    /**
     * 三分类：
     *  - `content`   —— 有数（nums ≥ 3）且没有空状态字样；
     *  - `needsInput`—— 有输入框/动作按钮/明确"请先…"提示（**不是缺陷**，等用户喂数据）；
     *  - `hollow`    —— 既没数也没入口（**这才是缺陷**）。
     */
    const needsInput = m.inputs > 0 || m.actions > 0 || m.asksInput;
    /**
     * **B5247b**：`综合报告` 9,951 字 / 511 个数字，只因为**某几个子块**写着「暂无/数据不足」
     * 就被判空壳 —— 局部空状态不等于整页空壳。判据改为**先看信息量**（nums ≥ 20 直接算有数），
     * 再退回"入口/输入"，最后才是空壳。
     */
    const kind = m.nums >= 20 ? 'content'
      : needsInput ? 'needsInput'
      : m.nums >= 3 ? 'content' : 'hollow';
    perPanel.push({
      panel: name,
      found,
      switched: !same,
      kind,
      len: m.len,
      nums: m.nums,
      inputs: m.inputs,
      empties: m.empties.length ? m.empties : undefined,
      head: m.head,
      sample: m.lines,
    });
    prevTxt = m.txt;
  }

  const measured = perPanel.filter((p) => p.switched);
  const hollow = measured.filter((p) => p.kind === 'hollow');
  const needsInput = measured.filter((p) => p.kind === 'needsInput');
  const payload = { at: new Date().toISOString(), pageErrors: pageErrors.length, perPanel };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(payload, null, 1), 'utf8');
  console.log(`PROBE_ASSERT ${hollow.length === 0 ? 'ok' : 'warn'} [b5247] 面板=${measured.length}/${perPanel.length} `
    + `有数=${measured.filter((p) => p.kind === 'content').length} 待输入=${needsInput.length}`
    + `（${needsInput.map((p) => p.panel).join(',') || '无'}）`
    + ` 空壳=${hollow.length}${hollow.length ? '（' + hollow.map((h) => h.panel).join(',') + '）' : ''} `
    + `pageErrors=${pageErrors.length}`);
  process.exit(hollow.length > 0 ? 4 : 0);
} finally {
  await browser.close();
}
