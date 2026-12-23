/**
 * B4901 —— 「住宅布局」（`fengshuiHomeLayout`）实机复检
 *
 * **为什么新写**：`probe:panels` 的 `home` 是 `probe_home_layout_recheck.mjs`，
 * 它打开的是 **「住宅风水设计」（`fengshuiYang`）** —— 基于坐向的阳宅。
 * 而 **「住宅布局」（`fengshuiHomeLayout`，基于户型图）从未被任何探针覆盖**（B4901 实测确认）。
 *
 * 入口：SideNav `fengshuiHomeLayout` → label **「住宅布局」**（`fengshuiYang` 是「阳宅风水」，不重名）
 * 前置：必须选户型（`disabled={loading || !floorPlan}`）⇒ 点「预设户型模板」→「一室一厅」
 *
 * 判据（内容级，B4244 口径）：
 * - 布局方案卡片出现且**综合评分是数字**（不是 `NaN`/空）
 * - 至少一个**具体内容块**（缺角/八宅/房间吉凶…）
 * - `pageErrors` 为空
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { resolveOutPath, evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
import { resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = resolveOutPath(process.env.PROBE_OUT || evidencePath('_tmp_b4901_home_layout.json'));   // B5576：XMSY 可改道
const DEVICE = 'probe-b4901';

const cred = await resolveProbeToken({ base: BASE, deviceId: DEVICE, modules: ['fengshui', 'mingli'] });
const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(({ t, u }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify(u));
  localStorage.setItem('xmsy_license_device', 'probe-b4901');
}, { t: cred.token, u: cred.user });

const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
const out = { at: new Date().toISOString(), base: BASE, steps: [], errors: errs, ok: false };

try {
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }

  // ① 导航：**只取侧栏按钮**（B4619：任意 button/a 会点到同名文字，面板没切过去）
  const nav = page.locator('aside button, nav button').filter({ hasText: /^住宅布局$/ }).first();
  await nav.waitFor({ state: 'visible', timeout: 30_000 });
  await nav.click();
  out.steps.push({ s: 'nav', v: '住宅布局' });

  /**
   * B5296 —— **不许用固定 1.5s 判"进没进去"**。
   * 现场（B5294/B5295 两次 build 后首跑）：smoke 在「住宅布局」报「未找到启动多维风水推算」，
   * 原地重跑即绿 —— 冷启动时面板 chunk/引擎初始化 >1.5s，固定等待把"还没到"判成"没进去"（B4429 同族）。
   * 改为对目标按钮**条件等待**（30s），等待本身完成判定。
   */
  const startBtn = page.locator('button', { hasText: '启动多维风水推算' }).first();
  let navReady = true;
  try { await startBtn.waitFor({ state: 'visible', timeout: 30_000 }); } catch { navReady = false; }
  out.steps.push({ s: 'nav-ready', v: navReady ? 'button-visible' : 'timeout' });

  // ② 断言真的切过去了（标题在，且不是「住宅风水设计」）
  const pageText = await page.locator('body').innerText();
  out.isHomeLayoutPanel = navReady && pageText.includes('启动多维风水推算');
  out.isYangPanel = pageText.includes('住宅风水设计');
  if (!out.isHomeLayoutPanel) throw new Error('未进入住宅布局面板（未找到「启动多维风水推算」）');

  // ③ 选预设户型（卡片默认收起）
  const presetCard = page.getByText('预设户型模板').first();
  if (await presetCard.count()) { await presetCard.click().catch(() => {}); await page.waitForTimeout(500); }
  const plan = page.locator('button', { hasText: '一室一厅' }).first();
  await plan.waitFor({ state: 'visible', timeout: 20_000 });
  await plan.click();
  await page.waitForTimeout(600);
  out.steps.push({ s: 'preset', v: (await plan.innerText()).replace(/\n/g, ' ').slice(0, 40) });

  // ④ 推算
  const run = startBtn;
  await run.waitFor({ state: 'visible', timeout: 20_000 });
  await run.click();
  await page.waitForTimeout(15_000);

  const body = await page.locator('body').innerText();
  // 滚动触发 LazyReveal（B3654）
  for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 900); await page.waitForTimeout(400); }
  await page.waitForTimeout(1200);
  const full = await page.locator('body').innerText();

  // ⑤ 判据：布局方案 + 综合评分数字
  const scoreMatch = full.match(/布局方案[^\d]{0,12}(\d{1,3})\s*\/\s*100/);
  out.overallScore = scoreMatch ? Number(scoreMatch[1]) : null;
  out.hasDesignCard = /布局方案/.test(full);
  out.hasMissingCorner = /缺角|缺卦/.test(full);
  out.hasBazhai = /八宅|游年|生气/.test(full);
  out.hasRoomLuck = /房间|卧室|客厅/.test(full);
  out.bodyLen = full.length;

  const checks = {
    designCard: out.hasDesignCard,
    scoreNumber: Number.isFinite(out.overallScore) && out.overallScore > 0 && out.overallScore <= 100,
    someContent: out.hasMissingCorner || out.hasBazhai || out.hasRoomLuck,
    noPageError: errs.length === 0,
  };
  out.checks = checks;
  out.ok = Object.values(checks).every(Boolean);
  if (!out.ok) out.reason = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k).join(',');
} catch (e) {
  out.error = String(e && e.message || e).slice(0, 300);
  out.ok = false;
} finally {
  await browser.close().catch(() => {});
  mkdirSync(dirname(resolve(OUT)), { recursive: true });
  writeFileSync(resolve(OUT), JSON.stringify(out, null, 2), 'utf8');
  console.log(JSON.stringify(out, null, 2));
  process.exit(out.ok ? 0 : 1);
}
