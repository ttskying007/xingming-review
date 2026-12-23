/**
 * B3641 探针：阴宅「点寻龙 → 结果出现」期间**主线程热点函数**（CDP CPU Profile 归因）
 *
 * 为什么需要它：B3637 的分段计时只告诉我们"分析阶段 44 个长任务合计 ~10s"，
 * 但**不知道是谁**在占用主线程（我猜过 DEM 水文提取，实测只有 60–94ms/次，被反证掉了）。
 * 猜错了就是白改，所以直接采 CPU profile，按 **self time** 排序给出函数级热点。
 *
 * 只读：不点排盘、不写历史（阴宅分析走 /api/fengshui/yin）。
 * 用法：node scripts/probe_b3641_yin3d_cpu_profile.mjs [--top 15]
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const topArg = Number((process.argv.find((a) => a.startsWith('--top=')) || '').split('=')[1] || 15);

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3641' }),
  });
  const j = await r.json();
  if (!j.token) throw new Error('login failed: ' + JSON.stringify(j).slice(0, 200));
  return j;
};

/** 把 CDP 的 profile 节点自耗时聚合（self time = hitCount × avg sample interval） */
const aggregate = (profile, topN) => {
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const interval = (profile.endTime - profile.startTime) / Math.max(1, profile.samples.length) / 1000; // ms
  const self = new Map(); // id -> samples
  for (const id of profile.samples || []) self.set(id, (self.get(id) || 0) + 1);
  const agg = new Map();
  for (const [id, count] of self) {
    const n = nodes.get(id);
    if (!n) continue;
    const f = n.callFrame || {};
    const url = (f.url || '').split('/').slice(-1)[0];
    const key = `${f.functionName || '(anonymous)'}${url ? ` @ ${url}` : ''}${f.lineNumber >= 0 ? `:${f.lineNumber + 1}` : ''}`;
    agg.set(key, (agg.get(key) || 0) + count * interval);
  }
  return [...agg.entries()]
    .map(([k, ms]) => ({ fn: k, ms: Math.round(ms) }))
    .sort((a, b) => b.ms - a.ms)
    .slice(0, topN);
};

const run = async () => {
  const cred = await login();
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ token, user }) => {
    localStorage.setItem('xmsy_license_token', token);
    localStorage.setItem('xmsy_license_user', JSON.stringify(user));
    localStorage.setItem('xmsy_license_device', 'probe-b3641');
    localStorage.setItem('xmsy_perf_log', '1');
  }, { token: cred.token, user: cred.user });

  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }
  const nav = page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first();
  await nav.waitFor({ state: 'visible', timeout: 30000 });
  await nav.click();
  await page.waitForTimeout(1200);
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  await combo.first().waitFor({ state: 'visible', timeout: 30000 });
  await combo.first().click();
  await page.waitForTimeout(400);
  await page.getByRole('option', { name: /秦始皇陵/ }).first().click();
  await page.waitForTimeout(1500);

  const findBtn = page.locator('button:has-text("寻龙")').first();
  await findBtn.waitFor({ state: 'visible', timeout: 60000 });
  for (let i = 0; i < 200; i += 1) {
    if (await findBtn.isEnabled().catch(() => false)) break;
    await page.waitForTimeout(1000);
  }

  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); // 1ms
  const t0 = Date.now();
  await cdp.send('Profiler.start');
  await findBtn.click();
  for (let i = 0; i < 120; i += 1) {
    await page.waitForTimeout(1000);
    const t = await page.evaluate(() => document.body.innerText || '');
    if (/龙脉\s*\d+\s*条/.test(t) && !/分析中/.test(t)) break;
  }
  const analysisMs = Date.now() - t0;
  const { profile } = await cdp.send('Profiler.stop');

  const hotspots = aggregate(profile, topArg);
  const out = { analysisMs, sampledMs: Math.round((profile.endTime - profile.startTime) / 1000), hotspots, errors };
  writeFileSync(`${EVID}/_tmp_b3641_yin3d_cpu_profile.json`, JSON.stringify(out, null, 1));
  console.log('PROFILE_SUMMARY ' + JSON.stringify({ analysisMs, sampledMs: out.sampledMs, errors: errors.length }));
  for (const h of hotspots) console.log(`  ${String(h.ms).padStart(6)}ms  ${h.fn}`);
  await browser.close();
};

run().catch((e) => { console.error('PROBE_FAIL', e); process.exit(1); });
