/**
 * B3410 vite 7 全页面冒烟（构建链升级后的回归）
 *
 * 背景：B3409 升 vite 6.4.3 → 7.3.7，仅验证了 build/tsc/dev/门店地图，
 * 未逐面板点检。本探针遍历主面板标签，断言：
 *  - 导航点击后主内容区有渲染（非空白）
 *  - 无 pageerror / console error（忽略已知的资源 404 噪声）
 *  - 记录每个面板的首行可见文本作为证据
 */
import { chromium } from 'playwright';
// B3879：面板健康度判据（长度 + 失败文案）。此前只看 `mainText.length > 20`，
// 白屏（"⚠️ xxx加载失败 重试加载 刷新页面"≈40 字符）会被判成成功 —— 阳宅面板 TDZ 就是这么漏出去的。
import { isPanelHealthy } from './lib/panel_health.mjs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

// B3411：支持指向生产构建（PROBE_BASE=http://127.0.0.1:3100）
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
// B3410：导航实际文案（含图标前缀），用「包含」匹配而非精确等值
// B4008：覆盖度审计发现 SideNav 有 29 项、这里只测 14 项 ⇒ **8 个显示中的面板从未被点过**。
// 补 4 个内容面板（大定/K线/百年批算/开业择日）；「验证/导出报告/数据管理/账户」是功能页或管理页，
// 依赖报告上下文与权限，暂不在本探针范围（已在 docs/面板冒烟覆盖度_20261107.md 注明理由）。
const TABS = [
  '总览', '八字', '紫微', '果老星宗', '神数', '大定', '综合报告', '命例库', '姓名学',
  '阳宅风水', '阴宅风水', '迁坟计算', '住宅布局', '门店布局', '风水古籍',
  'K线', '百年批算', '开业择日',
  /**
   * B4811 —— 补齐「显示中但从未被点过」的 4 项。
   *
   * B4008 的排除理由是「依赖报告上下文与权限」——其中一半已不成立：
   * 探针现在会登录并注入 localStorage；四项在登录态下都能渲染
   * （无报告时给出占位说明，这也是该验的：占位不许白屏）。
   * 真正的障碍是导航选择器拿到了**隐藏的底部导航**（见 pickVisibleNav）。
   */
  '验证', '导出报告', '数据管理', '账户',
];

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3410' }),
  });
  const j = await r.json();
  if (!j.token) throw new Error('login failed');
  return j;
};

const cred = await login();
const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(({ token, user }) => {
  localStorage.setItem('xmsy_license_token', token);
  localStorage.setItem('xmsy_license_user', JSON.stringify(user));
  localStorage.setItem('xmsy_license_device', 'probe-b3410');
}, { token: cred.token, user: cred.user });

const page = await ctx.newPage();
const errors = [];
const warnings = []; // B4008：外部资源网络层噪声（不阻断）
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 160)));
page.on('console', (m) => {
  if (m.type() === 'error') {
    const t = m.text();
    // 忽略静态资源 404 / tile 噪声
    if (/Failed to load resource.*(404|403)/.test(t)) return;
    /**
     * B4008：**外部资源超时不算面板失败**。
     * 实测（2026-11-07 冒烟）：面板 18/18 全渲染、`failed=[]`，但整轮判失败，
     * 唯一原因是 `console: Failed to load resource: net::ERR_TIMED_OUT`（某个外部图片/字体超时）。
     * 判据：`net::` 类网络层错误 + 非本站资源 ⇒ 记 warning，不阻断；
     * 其余 console error（脚本异常/接口 4xx-5xx 的前端报错）仍算失败。
     */
    if (/Failed to load resource.*net::ERR_/.test(t)) {
      warnings.push('console(net): ' + t.slice(0, 160));
      return;
    }
    /**
     * B4361b —— **外部字体/样式源的 CORS 拦截也不算面板失败**（与上面 `net::ERR_` 同一政策）。
     *
     * 现场（2026-11-13 preflight）：红在“生产冒烟”，而 `失败面板: []`，
     * 唯一原因是 5 条 `Access to font at 'https://fonts.gstatic.com/…' … blocked by CORS policy`
     * —— 外部字体源在无外网/代理环境下被拦，属环境问题，不是页面坏了。
     */
    if (/fonts[.](gstatic|googleapis)[.]com|Access to (font|stylesheet).*blocked by CORS/i.test(t)) {
      warnings.push('console(external-font): ' + t.slice(0, 160));
      return;
    }
    errors.push('console: ' + t.slice(0, 160));
  }
});

await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForTimeout(2500);
for (const t of ['我知道了', '知道了', '关闭']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}

const results = [];
/**
 * B4131 — **每面板耗时**：B4130 出现过一次 89.8s 的冒烟失败（重跑即绿），
 * 但输出里只有"通过/失败"，**无法定位卡在哪个面板**。
 * 记录每步耗时 + 汇总最慢 3 个，让"偶发变慢"变成可定位的证据。
 */
const timing = {};

/**
 * B4811 —— **导航项可能有多个（SideNav + 隐藏的 BottomBar），必须取"可见的那个"**。
 *
 * 现场：本探针用 `.filter({hasText}).first()`，而 `验证/导出报告/数据管理/账户` 四项在 1600px 下
 * 只出现在**隐藏的底部导航**（`flex flex-col items-center`），SideNav 那份排在后面
 * ⇒ `.first()` 拿到隐藏元素 ⇒ `click()` 超时。
 * 旧代码把 click 错误 `.catch(() => {})` **吞掉**，再去读 `main` 文本 —— 读到的是**上一个面板**的内容，
 * 于是这些 tab 会"顺利通过"（假绿，B3879 同族）。
 */
async function pickVisibleNav(tab) {
  const loc = page.locator('nav button, aside button, button, a').filter({ hasText: tab });
  const n = await loc.count().catch(() => 0);
  for (let i = 0; i < n; i++) {
    const el = loc.nth(i);
    if (await el.isVisible().catch(() => false)) return { el, reason: '', present: true };
  }
  return { el: null, reason: n === 0 ? '导航项未找到' : `导航项不可见（${n} 个候选全部隐藏）`, present: n > 0 };
}

for (const tab of TABS) {
  const tTab = Date.now();
  const picked = await pickVisibleNav(tab);
  if (!picked.el) {
    timing[tab] = 0;
    results.push({ tab, ok: false, reason: picked.reason });
    continue;
  }
  const before = errors.length;
  /**
   * B4811 —— **点击失败不许静默**。
   * 被浮层遮住时 `click()` 会超时；退一步用 DOM 派发（B3453 同一招），
   * 两条都失败就**记为失败**——因为继续往下读 `main` 只会读到上一个面板，得到假绿。
   */
  let clickMode = 'actionability';
  let clickErr = '';
  try {
    await picked.el.click({ timeout: 5000 });
  } catch (e) {
    clickErr = String(e?.message ?? e).split('\n')[0].slice(0, 120);
    clickMode = 'dispatchEvent';
    try {
      await picked.el.dispatchEvent('click');
    } catch (e2) {
      timing[tab] = Date.now() - tTab;
      results.push({ tab, ok: false, reason: '导航点击失败：' + (clickErr || String(e2?.message ?? e2).slice(0, 80)), clickMode });
      continue;
    }
  }
  /**
   * B5063c —— **面板冒烟此前用固定 1.8 秒断言“机器多快”**。
   *
   * 现场（2026-11-24 连续两次冒烟，同一构建）：
   *   ① 失败 2 个（风水古籍/数据管理）  ② 失败 7 个（姓名学/阳宅/阴宅/住宅/门店/古籍/择日）
   *   两次的失败集合**不同**；而单独打开时同一面板只要 **438ms / 790ms** 就渲染出来
   *   ⇒ 真正的变量是“序列里主线程有多忙”，不是“面板坏了”。
   *   “加载面板中…”（Suspense fallback，20 字符）在固定 1.8s 时被读成“内容过短”= 假红。
   *
   * 口径：**等“内容出现”，不等“墙钟”** —— 每 150ms 轮询 `isPanelHealthy`
   * （它已经把“加载失败/重试加载/Cannot access/before initialization”判成不健康，B3879/B4244），
   * 上限 `PANEL_READY_TIMEOUT_MS`（默认 15000）。等到了就继续（并记录 `readyMs` 供观察漂移），
   * 等不到才判失败 —— 这样既不放过真白屏，也不再把“机器忙”记成“面板坏了”。
   */
  const READY_BUDGET_MS = Number(process.env.PANEL_READY_TIMEOUT_MS || 15000);
  const readyStart = Date.now();
  let mainText = '';
  let health = { ok: false };
  let readyMs = null;
  while (Date.now() - readyStart <= READY_BUDGET_MS) {
    mainText = await page.evaluate(() => {
      const main = document.querySelector('main') || document.body;
      return (main.innerText || '').replace(/\s+/g, ' ').trim();
    });
    health = isPanelHealthy(mainText);
    if (health.ok) { readyMs = Date.now() - readyStart; break; }
    await page.waitForTimeout(150);
  }
  /**
   * B4811 —— **"点了"还要"切过去了"**：侧栏给激活项打 `nav-item-active`。
   * 只按文本长度判健康度抓不到"没切换"（上一个面板照样有内容）。
   */
  const activeNav = await page.evaluate(() => {
    const el = document.querySelector('.nav-item-active');
    return (el?.textContent || '').replace(/s+/g, ' ').trim();
  });
  const switched = activeNav.includes(tab);
  timing[tab] = Date.now() - tTab;
  results.push({
    tab,
    ok: health.ok && switched,
    reason: !switched ? '未切换（激活项="' + activeNav.slice(0, 20) + '"）' + (health.reason ? ' 且 ' + health.reason : '')
      : (readyMs === null ? '超时未就绪（' + READY_BUDGET_MS + 'ms）：' + health.reason : health.reason),
    clickMode,
    activeNav: activeNav.slice(0, 20),
    chars: mainText.length,
    head: mainText.slice(0, 60),
    newErrors: errors.length - before,
    readyMs,
    ms: timing[tab],
  });
}

const failed = results.filter((r) => !r.ok);
const slowest = Object.entries(timing).sort((a, b) => b[1] - a[1]).slice(0, 3);
// B5063c：真正“等渲染”的耗时（不含固定 sleep），用来观察是否有面板在变慢
const readyList = results.filter((r) => typeof r.readyMs === 'number').map((r) => r.readyMs);
const readyStats = readyList.length
  ? { max: Math.max(...readyList), median: readyList.slice().sort((a, b) => a - b)[Math.floor(readyList.length / 2)] }
  : null;
const totalMs = Object.values(timing).reduce((a, b) => a + b, 0);
console.log(JSON.stringify({
  total: results.length, failed, errors, warnings, results,
  // B4131：总耗时 + 最慢 3 个面板（"偶发变慢"时一眼看出卡在哪）
  totalMs, slowest: slowest.map(([tab, ms]) => ({ tab, ms })), readyStats,
}, null, 1));
await browser.close();
