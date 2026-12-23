/**
 * B3637 探针：阴宅 3D「从点击到能看」到底慢在哪 —— **阶段时间线**（不是主观感受）
 *
 * 背景：用户反馈「阴宅 3D 十分缓慢」。B3631 修掉服务端瓦片绕代理（10.8×）、
 * B3630 修掉客户端并发/缓存，但 headless 里"首次贴图 ms"仍报到 9s 级。
 * 那是取图慢，还是场景构建/首次渲染慢？**必须分段量**才能决定下一步改什么。
 *
 * 做法（全部页面内真实时间戳，不做推断）：
 *   ① 注入 `console` 钩子，把引擎每条 `logger.info('Yin3D', …)` 连同 `performance.now()` 记下；
 *   ② 打点：点「寻龙」（分析请求发出）→ 分析完成 → 点「3D 视图」→ 场景初始化 → 卫星贴图合成 → 首帧稳定；
 *   ③ 记 `longtask`（>50ms 主线程阻塞），看是不是主线程被场景构建独占；
 *   ④ 记瓦片网络请求的开始/结束时间与块数。
 *
 * 只读：不点排盘、不写历史（阴宅分析走 /api/fengshui/yin，无库写入）。
 * 用法：node scripts/probe_b3637_yin3d_phases.mjs [--json]
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3637' }),
  });
  const j = await r.json();
  if (!j.token) throw new Error('login failed: ' + JSON.stringify(j).slice(0, 200));
  return j;
};

const run = async () => {
  const cred = await login();
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ token, user }) => {
    localStorage.setItem('xmsy_license_token', token);
    localStorage.setItem('xmsy_license_user', JSON.stringify(user));
    localStorage.setItem('xmsy_license_device', 'probe-b3637');
    localStorage.setItem('xmsy_perf_log', '1');   // B3639：打开选装性能打点（默认静默）
    // ① 日志钩子（覆盖 console 全部级别，记录页面相对时间）
    const logs = [];
    window.__probeLogs = logs;
    for (const level of ['log', 'info', 'warn', 'error']) {
      const orig = console[level].bind(console);
      console[level] = (...args) => {
        try {
          logs.push({ t: performance.now(), level, text: args.map((a) => {
            try { return typeof a === 'string' ? a : JSON.stringify(a); } catch { return String(a); }
          }).join(' ').slice(0, 300) });
        } catch { /* 忽略 */ }
        orig(...args);
      };
    }
    // ③ longtask（>50ms 主线程阻塞）
    const longtasks = [];
    window.__probeLong = longtasks;
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) longtasks.push({ t: e.startTime, dur: e.duration });
      }).observe({ entryTypes: ['longtask'] });
    } catch { /* 浏览器不支持则跳过 */ }
  }, { token: cred.token, user: cred.user });

  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });

  const marks = {};
  const mark = async (name) => { marks[name] = await page.evaluate(() => performance.now()); };
  const tiles = { started: [], done: 0 };
  page.on('request', (r) => { if (r.url().includes('/api/tiles/satellite/')) tiles.started.push(Date.now()); });
  page.on('requestfinished', (r) => { if (r.url().includes('/api/tiles/satellite/')) tiles.done += 1; });

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mark('t_goto');
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }
  const nav = page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first();
  await nav.waitFor({ state: 'visible', timeout: 30000 });
  await mark('t_nav_click');
  await nav.click();
  await page.waitForTimeout(1200);

  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  await combo.first().waitFor({ state: 'visible', timeout: 30000 });
  await combo.first().click();
  await page.waitForTimeout(400);
  // B3664：名墓可换（冷区首访测量用）——默认秦始皇陵，PROBE_GRAVE=汉茂陵 可测别的区域
  const grave = process.env.PROBE_GRAVE || '秦始皇陵';
  await page.getByRole('option', { name: new RegExp(grave) }).first().click();
  await page.waitForTimeout(1500);

  const findBtn = page.locator('button:has-text("寻龙")').first();
  await findBtn.waitFor({ state: 'visible', timeout: 60000 });
  for (let i = 0; i < 200; i += 1) {
    if (await findBtn.isEnabled().catch(() => false)) break;
    await page.waitForTimeout(1000);
  }
  await mark('t_click_analyze');
  await findBtn.click();

  // 等分析完成（结果区出现"龙脉 N 条"）
  for (let i = 0; i < 120; i += 1) {
    await page.waitForTimeout(1000);
    const t = await page.evaluate(() => document.body.innerText || '');
    if (/龙脉\s*\d+\s*条/.test(t) && !/分析中/.test(t)) break;
  }
  await mark('t_analysis_done');

  // 切 3D 视图
  const view3d = page.locator('button:has-text("寻龙")').filter({ hasNotText: '点穴' }).first();
  if (await view3d.count()) await view3d.click().catch(() => {});
  await mark('t_click_3d');

  // 等卫星贴图统计出现（说明首张纹理已合成），最多 120s
  let stats = null;
  for (let i = 0; i < 60; i += 1) {
    await page.waitForTimeout(1000);
    stats = await page.evaluate(() => {
      const d = window.__yin3dDebug;
      const inst = d && (d.__instance ?? d);
      try { return inst?.getSatelliteTileStats?.() ?? null; } catch { return null; }
    }).catch(() => null);
    if (stats && (stats.drawn > 0 || stats.failed > 0)) break;
  }
  await mark('t_texture_ready');
  // 再等两帧 + 500ms（让首帧真的上屏）
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(500);
  await mark('t_first_frame');

  const pageLogs = await page.evaluate(() => window.__probeLogs || []);
  const longtasks = await page.evaluate(() => window.__probeLong || []);

  const rel = (k) => (marks[k] == null ? null : Math.round(marks[k] - marks.t_click_analyze));
  const deltas = {
    analysis: rel('t_analysis_done') == null ? null : Math.round(marks.t_analysis_done - marks.t_click_analyze),
    to3dClick: marks.t_click_3d == null ? null : Math.round(marks.t_click_3d - marks.t_analysis_done),
    texture: marks.t_texture_ready == null ? null : Math.round(marks.t_texture_ready - marks.t_click_3d),
    firstFrame: marks.t_first_frame == null ? null : Math.round(marks.t_first_frame - marks.t_click_3d),
    totalFromClick: rel('t_first_frame'),
  };

  // 引擎关键日志（带页面相对时间，换算成"相对 3D 切换"）
  const perfLogs = pageLogs
    .filter((l) => l.text.includes('[XMSY][perf]'))
    .map((l) => ({ t: Math.round(l.t - (marks.t_click_analyze ?? 0)), text: l.text.replace('[XMSY][perf]', '').slice(0, 140) }));

  const keyLogs = pageLogs
    .filter((l) => /场景初始化完成|卫星贴图合成完成|卫星影像贴图已应用|DEM|水系|风场|罗盘|Ortho|正射|龙脉追踪/.test(l.text))
    .map((l) => ({ t: Math.round(l.t - (marks.t_click_3d ?? 0)), level: l.level, text: l.text.slice(0, 160) }))
    .slice(0, 40);

  // 分桶：长任务落在哪个阶段（这才是"慢在哪"的直接答案）
  const bucketOf = (t) => {
    if (marks.t_nav_click != null && t < marks.t_nav_click) return '0_load';
    if (marks.t_click_analyze != null && t < marks.t_click_analyze) return '1_nav_to_click';
    if (marks.t_analysis_done != null && t < marks.t_analysis_done) return '2_analyzing';
    if (marks.t_click_3d != null && t < marks.t_click_3d) return '3_after_analysis';
    if (marks.t_first_frame != null && t < marks.t_first_frame) return '4_3d_mount';
    return '5_after';
  };
  const buckets = {};
  for (const l of longtasks) {
    const b = bucketOf(l.t);
    buckets[b] = buckets[b] || { count: 0, totalMs: 0, maxMs: 0 };
    buckets[b].count += 1;
    buckets[b].totalMs += l.dur;
    buckets[b].maxMs = Math.max(buckets[b].maxMs, l.dur);
  }
  for (const b of Object.keys(buckets)) buckets[b].totalMs = Math.round(buckets[b].totalMs), buckets[b].maxMs = Math.round(buckets[b].maxMs);

  // 关键请求的真实耗时（resource timing：服务端处理 + 网络 + 浏览器排队）
  const resources = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter((e) => /\/api\/(fengshui|dem|geo|tiles)\//.test(e.name))
    .map((e) => ({ name: new URL(e.name).pathname, start: Math.round(e.startTime), dur: Math.round(e.duration), size: e.transferSize || 0 }))
    .sort((a, b) => b.dur - a.dur)
    .slice(0, 12));

  const longTop = longtasks
    .slice()
    .sort((a, b) => b.dur - a.dur)
    .slice(0, 12)
    .map((l) => ({ t: Math.round(l.t - (marks.t_click_3d ?? 0)), dur: Math.round(l.dur) }));
  const longTotal = Math.round(longtasks.reduce((s, l) => s + l.dur, 0));

  const out = {
    deltas,
    longBuckets: buckets,
    slowResources: resources,
    stats,
    tiles: { started: tiles.started.length, finished: tiles.done },
    longTasks: { count: longtasks.length, totalMs: longTotal, top: longTop },
    keyLogs,
    perfLogs,
    errors,
  };
  writeFileSync(`${EVID}/_tmp_b3637_yin3d_phases.json`, JSON.stringify(out, null, 1));
  await page.screenshot({ path: `${EVID}/_tmp_b3637_yin3d_phases.png` }).catch(() => {});
  if (asJson) console.log(JSON.stringify(out));
  else {
    console.log('== 阶段耗时（相对"点寻龙"）==');
    console.log(JSON.stringify(deltas));
    console.log('瓦片请求 ' + tiles.started.length + ' / 完成 ' + tiles.done);
    console.log('长任务 ' + longtasks.length + ' 次，合计 ' + longTotal + 'ms，Top: ' + JSON.stringify(longTop.slice(0, 5)));
    console.log('-- 长任务分桶 --');
    for (const [k, v] of Object.entries(buckets)) console.log(`  ${k}: ${v.count} 次 / ${v.totalMs}ms（最长 ${v.maxMs}ms）`);
    console.log('-- 最慢请求（resource timing）--');
    for (const r of resources.slice(0, 6)) console.log(`  ${String(r.dur).padStart(6)}ms  ${r.name}  ${(r.size / 1024).toFixed(0)}KB`);
    console.log('-- perf 打点（相对"点寻龙"，ms）--');
    for (const l of perfLogs) console.log(`  ${String(l.t).padStart(6)}ms  ${l.text}`);
    console.log('-- 引擎关键日志（相对 3D 切换，ms）--');
    for (const l of keyLogs) console.log(`  ${String(l.t).padStart(6)}ms  ${l.text}`);
    if (errors.length) console.log('错误 ' + errors.length + ': ' + errors.slice(0, 3).join(' | '));
  }
  await browser.close();
};

run().catch((e) => { console.error('PROBE_FAIL', e); process.exit(1); });
