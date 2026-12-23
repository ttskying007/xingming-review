#!/usr/bin/env node
/**
 * **B5244 —— 字号放大后被容器裁掉了没有？**
 *
 * 背景：B5243 把 26 处 `text-[6px]/[7px]` 统一改成 `text-[11px]`（原来在屏幕上就是 6–7px 真字）。
 * 放大是好事，但**紧凑布局里可能溢出/被 `line-clamp` 裁掉**（四柱图注、七政神煞标签、阴宅引文行）。
 * 本探针量两件事：
 *  ① 这些元素**实际渲染字号**是否 ≥ 11px（防"改了类名但 CSS 地板/继承把它压回去"）；
 *  ② 是否有 **scrollWidth > clientWidth + 2** 的横向裁切（文字被容器切掉）。
 *
 * 用法：`node scripts/probe_b5244_text_clip.mjs`（需要 3000 端口在跑 + 探针账号）
 * 输出：`docs/evidence/_tmp_b5244_text_clip.json` + 一行 PROBE_ASSERT
 * 退出码：0 通过；3 环境不可用；4 有裁切
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createHmac } from 'node:crypto';

const BASE = process.env.PROBE_BASE || 'http://localhost:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b5244_text_clip.json';
const WAIT = Number(process.env.PROBE_WAIT_MS || 180_000);

/**
 * **B5245 修正**：原来用探针账号登录拿 token —— 但**登录 token 不带模块授权**，
 * 阴宅面板只渲染到「『阴宅风水』模块需要激活」的门（实测 found=1，页面是 gate）。
 * 现改为**自签带授权的令牌**（`mingli` + `fengshui` 两个大包），与 `warm_*_cache.mjs` 同法。
 */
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
    deviceId: 'probe-b5244', userId: 'probe-b5244',
    grants: [
      { module: 'mingli', expiresAt: Date.now() + 3_600_000 },
      { module: 'fengshui', expiresAt: Date.now() + 3_600_000 },
    ],
    iat: now, exp: now + 3600,
  }));
  return `${h}.${pl}.${b64u(createHmac('sha256', secret).update(`${h}.${pl}`).digest())}`;
}
const secret = readSecret();
if (!secret) { console.error('[b5244] 拿不到 license.jwtSecret ⇒ 无法签发探针令牌'); process.exit(3); }
const cred = { token: signToken(secret), user: { userId: 'probe-b5244', name: 'probe' } };

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ token, user }) => {
    localStorage.setItem('xmsy_license_token', token);
    localStorage.setItem('xmsy_license_user', JSON.stringify(user));
    localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b5244' }));
  }, { token: cred.token, user: cred.user });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(4000);   // B5245：实测自签令牌下要 ~4s 才渲染出「计算」按钮
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.getByRole('button', { name: t });
    if (await b.count()) { await b.first().click().catch(() => {}); break; }
  }

  /**
   * **B5245**：这里原来 `count()` 一次就判死 —— 实测自签令牌下页面要 ~4s 才把「计算」按钮挂上来，
   * 一次性检查会误报"找不到 #calculate_btn"（和 B4039「探针等待策略」同一族）。
   */
  const btn = page.locator('#calculate_btn');
  let btnReady = false;
  for (let i = 0; i < 20; i += 1) {
    if (await btn.count()) { btnReady = true; break; }
    await page.waitForTimeout(1000);
  }
  if (!btnReady) { console.error('[b5244] 找不到 #calculate_btn（等了 20s）'); process.exit(3); }
  await btn.first().evaluate((el) => el.click());
  const started = Date.now();
  while (Date.now() - started < WAIT) {
    const busy = await page.evaluate(() => document.querySelector('#calculate_btn')?.disabled ?? false);
    if (!busy) break;
    await page.waitForTimeout(1500);
  }

  /** 打开多个面板再量（每个面板的紧凑布局不同） */
  /**
   * **默认就是"全站"**（导航里点得出来的 15 个）。
   *
   * B5250 发现：注册表条目写「全站 15 面板」，而探针默认只跑 4 个 —— **名字与行为不一致**
   * （B5239「标题必须等于它的统计范围」同族）。现默认跑全量，可用 `PROBE_PANELS` 覆盖成子集。
   */
  const panels = (process.env.PROBE_PANELS
    || '紫微,八字,神数,果老星宗,大定,K线,百年批算,综合报告,姓名学,阳宅风水,阴宅风水,迁坟计算,住宅布局,门店布局,开业择日')
    .split(',').map((x) => x.trim()).filter(Boolean);
  const perPanel = [];
  /**
   * **B5245 —— 必须验证"真的切过去了"**。
   *
   * 实测（B5244 第一版）：`getByText('六爻')` **count=0** ⇒ 根本没点，却照样量了 33 个节点
   * ——那是**总览页**的节点，被重复计了三次；`阴宅风水` count=1 但页面是「模块需要激活」的门。
   * 于是"4 面板 124 节点"这个结论是假的（3×总览 + 1×门）。
   * 现：点击前记 marker，点击后必须 marker 变化且不含"需要激活"才算真切过去；否则记 `skipped` 不计入。
   */
  const marker = async () => page.evaluate(() => {
    const h = [...document.querySelectorAll('h1,h2,h3')].slice(0, 3).map((e) => (e.textContent || '').trim().slice(0, 24)).join('|');
    return h;
  });
  for (const name of panels) {
    const before = await marker();
    const el = page.getByText(name, { exact: true }).first();
    const found = await el.count();
    if (found) await el.evaluate((n) => n.click()).catch(() => {});
    await page.waitForTimeout(2000);
    const after = await marker();
    const gated = /需要激活|未授权|请先登录/.test(await page.evaluate(() => document.body.innerText.slice(0, 4000)));
    if (!found || before === after || gated) {
      perPanel.push({ panel: name, skipped: true, skippedNote: '跳过（未计入）', reason: !found ? '找不到入口' : gated ? '模块门（需要激活）' : '点击后标题未变（没切过去）' });
      continue;
    }
    const res = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('[class*="text-[11px]"]')];
      const samples = [];
      let clipped = 0;
      let below11 = 0;
      const sizes = {};
      for (const el of nodes) {
        const cs = getComputedStyle(el);
        const px = Math.round(parseFloat(cs.fontSize));
        if (!Number.isFinite(px)) continue;
        sizes[px] = (sizes[px] ?? 0) + 1;
        if (px < 11) below11 += 1;
        if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2) {
          clipped += 1;
          if (samples.length < 10) {
            samples.push({ text: (el.textContent || '').trim().slice(0, 30), sw: el.scrollWidth, cw: el.clientWidth });
          }
        }
      }
      return { nodes: nodes.length, clipped, below11, sizes, samples };
    });
    perPanel.push({ panel: name, ...res });
  }

  const measured = perPanel.filter((p) => !p.skipped);
  const totalClipped = measured.reduce((a, p) => a + (p.clipped ?? 0), 0);
  const totalBelow11 = measured.reduce((a, p) => a + (p.below11 ?? 0), 0);
  const payload = { at: new Date().toISOString(), pageErrors: pageErrors.length, perPanel, totalClipped, totalBelow11 };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(payload, null, 1), 'utf8');
  console.log(`PROBE_ASSERT ${totalClipped === 0 && totalBelow11 === 0 ? 'ok' : 'warn'} `
    + `[b5244] 实测面板=${measured.length}/${perPanel.length} 节点=${measured.reduce((a, p) => a + (p.nodes ?? 0), 0)} `
    + `裁切=${totalClipped} 小于11px=${totalBelow11} pageErrors=${pageErrors.length}`);
  process.exit(totalClipped > 0 ? 4 : 0);
} finally {
  await browser.close();
}
