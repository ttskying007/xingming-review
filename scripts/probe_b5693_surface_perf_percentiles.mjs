#!/usr/bin/env node
/**
 * B5693（复审 §07/§08 的"性能分位"第一版）—— **同一地块、重复 N 轮，出 P50/P95**。
 *
 * 口径（写清边界，不冒充验收）：
 *   · 环境：本机 headless chromium（SwiftShader），单设备、单地块（秦始皇陵预设）、每轮新 context（冷存储）；
 *   · 阶段：A 选名墓→报告到达（/api/fengshui/yin 200）｜B 点「🐲 寻龙」→引擎就绪且图层非空｜C 点「🗺️ 2D」→2D 主图绘制（≥400 图元）
 *   · 取 P50/P95 用 nearest-rank（n 小时 P95≈最大值，如实标注 n）；
 *   · 这不是验收门槛（验收要固定设备/网速/30 轮）；只是**可复跑的分位基线**。
 *
 * 用法：`PROBE_RUNS=5 node scripts/probe_b5693_surface_perf_percentiles.mjs [--json]`
 * 输出：`docs/evidence/_tmp_b5693_perf_percentiles.json` + 一行 PROBE_ASSERT
 * 退出码：0 全部轮成功；1 有轮失败/超时；3 环境不可用
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { evidencePath } from './lib/out_path.mjs';
import { installOfflineProbeAuth, resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const RUNS = Math.max(1, Math.min(30, Number(process.env.PROBE_RUNS || 5)));
/**
 * B5694（复审 §08）—— **网络档**：`none`（默认，本机不经限速）｜`weak`（4 Mbps 下行 / 0.75 Mbps 上行 / 150 ms RTT，
 * 经 CDP `Network.emulateNetworkConditions` 注入）。弱网要单独出分位、单独与自身基线比（不与普通网混算）。
 */
const THROTTLE = (process.env.PROBE_THROTTLE || 'none').toLowerCase() === 'weak' ? 'weak' : 'none';
const LABEL = process.env.PERF_LABEL || (THROTTLE === 'weak' ? '弱网 4Mbps/150ms' : '普通网（不限速）');
const OUT = process.env.PROBE_OUT || evidencePath('_tmp_b5693_perf_percentiles.json');
const asJson = process.argv.includes('--json');
installOfflineProbeAuth();
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-b5693', modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const rounds = [];
const errs = [];
let code = 0;

const now = () => Date.now();
const count2d = (page) => page.evaluate(() => {
  const map = window.__yin2dDebug?.map;
  if (!map?.eachLayer) return 0;
  const seen = new Set();
  let total = 0;
  const walk = (c) => c.eachLayer?.((l) => {
    if (!l || seen.has(l)) return; seen.add(l);
    const isGroup = typeof l.eachLayer === 'function' && !l._latlngs && !l._icon && !l.getBounds;
    if (isGroup) { walk(l); return; }
    if (l._icon || l._image || Array.isArray(l._latlngs) || typeof l.setRadius === 'function' || l.getBounds) total += 1;
  });
  walk(map);
  return total;
});
const dragonStats = (page) => page.evaluate(() => {
  const e = window.__yin3dDebug;
  if (!e?.getLayerStats) return null;
  const s = e.getLayerStats();
  const names = Object.keys(s.layers ?? {});
  let objects = 0, nonEmpty = 0;
  for (const n of names) { const o = s.layers[n].objects ?? 0; objects += o; if (o > 0) nonEmpty += 1; }
  return { layers: names.length, nonEmpty, objects };
});

try {
  for (let r = 0; r < RUNS; r += 1) {
    const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
    await ctx.addInitScript(({ t }) => {
      localStorage.setItem('xmsy_license_token', t);
      localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5693', name: 'probe' }));
      localStorage.setItem('xmsy_license_device', 'probe-b5693');
    }, { t: cred.token });
    const page = await ctx.newPage();
    /**
     * B5694：CDP 限速要**在 page 创建后、首次导航前**注入；每轮新 context ⇒ 每轮各自设一次。
     */
    if (THROTTLE === 'weak') {
      try {
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Network.enable');
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false, latency: 150,
          downloadThroughput: (4 * 1024 * 1024) / 8,   // 4 Mbps → bytes/s
          uploadThroughput: (1024 * 1024) / 8,         // 1 Mbps
        });
      } catch (e) {
        errs.push(`throttle: ${String(e).slice(0, 100)}`);
      }
    }
    const errsRound = [];
    page.on('pageerror', (e) => errsRound.push(String(e).slice(0, 120)));
    let apiMs = null;
    page.on('response', (res) => {
      if (res.url().includes('/api/fengshui/yin') && res.status() === 200 && apiMs === null) apiMs = now();
    });
    const round = { round: r + 1, ok: false, analysisMs: null, yin3dMs: null, twoDMs: null, apiMs: null };
    try {
      await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      await page.waitForTimeout(1500);
      for (const t of ['我知道了', '知道了']) {
        const b = page.locator(`button:has-text("${t}")`).first();
        if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
      }
      await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
      // B5693b：懒加载面板/工具栏有时 >2s 才挂出下拉 ⇒ 轮询而非固定等待（首跑 2/5 轮 "no tomb combobox" 假失败）
      const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
      for (let i = 0; i < 40 && !(await combo.count()); i += 1) await page.waitForTimeout(500);
      if (!(await combo.count())) throw new Error('no tomb combobox');
      await combo.first().click();
      await page.waitForTimeout(400);
      const t0 = now();
      await page.getByRole('option', { name: /秦始皇陵/ }).first().click();
      // A：等报告（/api/fengshui/yin 200）
      const WAIT_A = THROTTLE === 'weak' ? 480 : 180;   // ≤120s / ≤45s
      for (let i = 0; i < WAIT_A && apiMs === null; i += 1) await page.waitForTimeout(250);
      if (apiMs === null) throw new Error('no /api/fengshui/yin 200');
      round.apiMs = apiMs - t0;
      round.analysisMs = apiMs - t0;
      await page.waitForTimeout(1500);
      // B：点「🐲 寻龙」→ 引擎就绪（layers 非空 ≥ 10）
      const tB = now();
      const dragonBtn = page.locator('button', { hasText: '🐲 寻龙' }).first();
      if (!(await dragonBtn.count())) throw new Error('no 寻龙 view button');
      await dragonBtn.click();
      let st = null;
      for (let i = 0; i < (THROTTLE === 'weak' ? 400 : 160); i += 1) {
        await page.waitForTimeout(250);
        st = await dragonStats(page).catch(() => null);
        // B5693b：等"层基本画完"（nonEmpty ≥20）——首版阈值 10 在 29 对象就返回，读的是半成品
        if (st && st.layers >= 20 && st.nonEmpty >= 20) break;
      }
      if (!st || st.layers < 20 || st.nonEmpty < 20) throw new Error(`yin3d not ready: ${JSON.stringify(st)}`);
      round.yin3dMs = now() - tB;
      round.yin3d = st;
      // C：点「🗺️ 2D」→ 2D 主要图层画出来（≥400 图元）
      const tC = now();
      await page.locator('button', { hasText: '🗺️ 2D' }).first().click();
      let n2 = 0;
      for (let i = 0; i < (THROTTLE === 'weak' ? 640 : 120); i += 1) {   // 弱网等 2D 最多 160s
        await page.waitForTimeout(250);
        n2 = await count2d(page).catch(() => 0);
        if (n2 >= 400) break;
      }
      if (n2 < 400) throw new Error(`2D not drawn: ${n2}`);
      round.twoDMs = now() - tC;
      round.twoDCount = n2;
      round.ok = true;
    } catch (e) {
      round.error = String(e?.message ?? e).slice(0, 200);
      code = 1;
    }
    round.pageErrors = errsRound.length;
    if (errsRound.length) { errs.push(...errsRound.map((x) => `r${r + 1}:${x}`)); code = 1; }
    rounds.push(round);
    await ctx.close();
  }
} finally {
  await browser.close();
}

const nearest = (arr, p) => {
  const s = arr.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return null;
  const idx = Math.max(0, Math.min(s.length - 1, Math.ceil(p * s.length) - 1));
  return s[idx];
};
const summarize = (key) => {
  const v = rounds.filter((r) => r.ok).map((r) => r[key]);
  return v.length ? { n: v.length, min: Math.min(...v), p50: nearest(v, 0.5), p95: nearest(v, 0.95), max: Math.max(...v) } : null;
};
const out = {
  at: new Date().toISOString(),
  env: { base: BASE, headless: true, runs: RUNS, viewport: '1600x1000', device: 'chromium headless (software GL)',
    throttle: THROTTLE, label: LABEL,
    note: '单设备/单地块/每轮新 context（冷存储）；n<30 ⇒ P95≈最大值，非验收门槛；弱网经 CDP 4Mbps/150ms' },
  summary: {
    analysisMs: summarize('analysisMs'),
    yin3dMs: summarize('yin3dMs'),
    twoDMs: summarize('twoDMs'),
  },
  rounds,
  errors: errs.slice(0, 10),
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
/** B5693：同时落一份可读基线（每次跑覆盖同路径；含 n 与环境边界，不冒充验收门槛） */
try {
  const MD = process.env.PERF_MD_OUT || 'docs/性能分位基线_20261222.md';
  const row = (label, s2) => `| ${label} | ${s2 ? `${s2.p50}` : '—'} | ${s2 ? `${s2.p95}` : '—'} | ${s2 ? `${s2.max}` : '—'} | ${s2 ? s2.n : 0}/${RUNS} |`;
  const md = [
    `# 阴宅主流程 · 性能分位基线 · ${LABEL}（B5693/B5694 生成）`,
    '',
    `> 生成：${out.at} ｜ 环境：${BASE} · headless chromium（软件 GL）· 1600×1000 · 每轮新 context（冷存储）· 网络档：${LABEL}`,
    RUNS < 30
      ? `> 口径：n=${RUNS}（<30）⇒ **P95≈最大值**，仅作可复跑基线，**不是验收门槛**（验收要固定设备/网速/≥30 轮）。`
      : `> 口径：n=${RUNS}（≥30 轮）nearest-rank P50/P95；仍是本机基线（**不是验收门槛**：验收要固定设备/网速/数据版本/独立复核）。`,
    '',
    '| 阶段 | P50 (ms) | P95 (ms) | max (ms) | 成功/总 |',
    '|---|---:|---:|---:|---:|',
    row('A 选名墓 → 报告（/api/fengshui/yin 200）', out.summary.analysisMs),
    row('B 点🐲寻龙 → 引擎就绪且 ≥20 层非空', out.summary.yin3dMs),
    row('C 点🗺️2D → 主图绘制 ≥400 图元', out.summary.twoDMs),
    '',
    '## 每轮明细',
    '',
    '| 轮 | 成功 | 分析 ms | 寻龙 ms | 2D ms | 寻龙层 | 错误 |',
    '|---:|---|---:|---:|---:|---|---|',
    ...out.rounds.map((r) => `| ${r.round} | ${r.ok ? '✓' : '✗'} | ${r.analysisMs ?? '—'} | ${r.yin3dMs ?? '—'} | ${r.twoDMs ?? '—'} | ${r.yin3d ? `${r.yin3d.nonEmpty}/${r.yin3d.layers}` : '—'} | ${r.error ?? ''} |`),
    '',
    '## 复跑',
    '```',
    `${THROTTLE === 'weak' ? 'PROBE_THROTTLE=weak ' : ''}PROBE_RUNS=${RUNS} node scripts/probe_b5693_surface_perf_percentiles.mjs`,
    '```',
    '',
  ].join('\n');
  fs.writeFileSync(MD, md, 'utf8');
} catch { /* md 失败不影响结论 */ }
if (asJson) console.log(JSON.stringify(out.summary));
else {
  const f = (s) => (s ? `p50=${s.p50} p95=${s.p95} max=${s.max} (n=${s.n})` : '—');
  console.log(`解析=${f(out.summary.analysisMs)} ｜ 寻龙3D=${f(out.summary.yin3dMs)} ｜ 2D=${f(out.summary.twoDMs)}`);
}
const okRounds = rounds.filter((r) => r.ok).length;
if (code === 0) {
  const s = out.summary;
  console.log(`PROBE_ASSERT ok [b5693-perf][${THROTTLE}] runs=${okRounds}/${RUNS} analysisP50=${s.analysisMs?.p50} yin3dP50=${s.yin3dMs?.p50} twoDP50=${s.twoDMs?.p50} pageerror=${errs.length}`);
} else {
  console.error(`PROBE_ASSERT fail [b5693-perf][${THROTTLE}] ok=${okRounds}/${RUNS} errors=${errs.slice(0, 2).join(' | ')}`);
}
process.exit(code);
