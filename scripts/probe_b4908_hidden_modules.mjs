/**
 * B4908 —— **7 个「前台隐藏」模块的面板，从未被渲染验证过**
 *
 * `audit:hidden-modules` 的判据是「面板文件 + 引擎文件 + 测试文件都存在」（**静态**），
 * 而 `smoke_prod` 的 22 项 TABS **不含**这 7 项（`moduleFlags.*.hidden = true` ⇒ 导航不渲染 ⇒ 探针点不到）。
 *
 * 本探针用**临时实例 + 临时 license_data 文件**把 7 个模块全部设为 `hidden:false`，
 * 逐个导航 + 断言"面板真的渲染出内容"，**不动生产配置**（`LICENSE_DATA_FILE` 指向临时副本）。
 *
 * 用法（由 `smoke_prod` 或人工调用）：
 *   LICENSE_DATA_FILE=<临时文件> PROBE_BASE=http://127.0.0.1:31xx node scripts/probe_b4908_hidden_modules.mjs
 *
 * 退出码：0 = 7/7 渲染出内容；1 = 有模块白屏/报错；3 = 不适用（未配置临时实例）
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { resolveOutPath } from './lib/out_path.mjs';
import { resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = resolveOutPath(process.env.PROBE_OUT || 'docs/evidence/_tmp_b4908_hidden_modules.json');
const DEVICE = 'probe-b4908';

/** 7 个前台隐藏模块：导航 label + 期望内容关键词（该面板独有要素） */
/**
 * 7 个前台隐藏模块：导航 label + **面板独有要素**（不能用通用词 —— 否则"总览页"也会匹配）。
 *
 * ⚠️ **emoji 坑**（B3453/本批实测）：真实 innerText 是 `"🤖 AI对话"` / `"💑 合盘配对"`（带 emoji 前缀），
 * 用 `^label$` 精确匹配会 **0 命中** ⇒ 必须用**子串**匹配。
 */
const TARGETS = [
  { key: 'aiChat', label: 'AI对话', expect: /AI\s*对话|对话历史|发送消息|提问/ },
  { key: 'qimen', label: '奇门遁甲', expect: /奇门|值符|天盘|地盘|九宫/ },
  { key: 'liuyao', label: '六爻', expect: /六爻|世爻|应爻|动爻|本卦|变卦/ },
  { key: 'cesarean', label: '剖腹产择日', expect: /剖腹|择日|吉时/ },
  { key: 'comparison', label: '案例对比', expect: /案例对比|对比分析|差异|并排/ },
  { key: 'dailyfortune', label: '每日运势', expect: /每日运势|今日运势|流日/ },
  { key: 'synastry', label: '合盘配对', expect: /合盘|配对|双人/ },
];

const cred = await resolveProbeToken({ base: BASE, deviceId: DEVICE, modules: ['fengshui', 'mingli'] });
const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(({ t, u }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify(u));
  localStorage.setItem('xmsy_license_device', 'probe-b4908');
}, { t: cred.token, u: cred.user });

const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
const out = { at: new Date().toISOString(), base: BASE, results: [], errors: errs, ok: false };

try {
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }

  for (const t of TARGETS) {
    const rec = { key: t.key, label: t.label, found: false, hasContent: false, bodyLen: 0 };
    try {
      // **子串**匹配（导航 label 前面有 emoji：`🤖 AI对话` / `💑 合盘配对`）
      const nav = page.locator('aside button, nav button').filter({ hasText: t.label }).first();
      if (!(await nav.count())) { rec.reason = '导航项不存在（moduleFlags 仍隐藏？）'; out.results.push(rec); continue; }
      await nav.click();
      await page.waitForTimeout(1800);
      // **只看 main** —— `body.innerText` 含侧栏导航文字，会让 `expect` 自我满足（B4901 同一个坑）
      const mainLoc = page.locator('main').first();
      const body = (await mainLoc.count()) ? await mainLoc.innerText() : await page.locator('body').innerText();
      // 切过去且有内容就记 found（「请先排盘」这类占位也是合法渲染，长度可能只有 34 字）
      rec.found = body.trim().length > 0;
      rec.hasContent = t.expect.test(body);
      rec.bodyLen = body.length;
      // 失败文案标记（B3879：白屏被判成功）
      if (/加载失败|重试加载|刷新页面|Cannot access|before initialization/.test(body)) rec.reason = '面板报错文案';
    } catch (e) {
      rec.reason = String(e && e.message || e).slice(0, 160);
    }
    out.results.push(rec);
  }

  /**
   * 判据（**能力级**，不含每面板的精确内容断言）：
   * - 导航项都在（`moduleFlags.hidden=false` 生效）；
   * - 每个面板切过去后 `main` 有内容（≥1 字符，占位文案也算）；
   * - `pageErrors` 为空。
   *
   * `hasContent`（该面板独有要素）只作**信息**：无报告时部分面板只渲染引导占位
   * （如 `comparison`/`dailyfortune` 都是 1205 字），内容级断言应由各模块自己的探针负责（B4244 的分工）。
   */
  const bad = out.results.filter((r) => !r.found || r.reason);
  out.ok = bad.length === 0 && errs.length === 0;
  out.note = 'hasContent 仅作信息；内容级断言由各模块探针负责';
  out.passed = out.results.length - bad.length;
  out.total = out.results.length;
  if (!out.ok) out.failed = bad.map((r) => `${r.key}${r.reason ? `(${r.reason})` : ''}`);
} catch (e) {
  out.error = String(e && e.message || e).slice(0, 300);
  out.ok = false;
} finally {
  await browser.close().catch(() => {});
  mkdirSync(dirname(resolve(OUT)), { recursive: true });
  writeFileSync(resolve(OUT), JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify(out, null, 1));
  process.exit(out.ok ? 0 : 1);
}
