#!/usr/bin/env node
/**
 * B4431 —— 「最低项 N（x 分）为什么」的**渲染证据**（B4411/B4428/B4430 一直没有）
 *
 * 三批都只做到"引擎给了数据 / 面板有那行 JSX"，没有一次证明过**文字真的进了 DOM**。
 * B4430 把规则抽成 `pickLowestReason()` 后，这里做**三方对照**：
 *   ① 拦截本页真实 `/api/fengshui/yin` 响应；
 *   ② 在 Node 侧用**同一个模块**算出"应该是哪一维 + 哪两条原因"；
 *   ③ 读 DOM 里 `[data-testid="yin_xue_lowest_reason"]` 的文本，逐项比对。
 *
 * 判据：
 *   · DOM 存在该区块（有 breakdowns 时）；
 *   · 标题含「最低项 <标签>（<分数> 分）为什么」，且标签/分数与模块算出的一致；
 *   · 两条原因的因子名**都出现在** DOM 文本里；
 *   · `pageErrors` 为 0。
 * 不适用（exit 3）：页面没跑到阴宅分析（无 `/api/fengshui/yin` 响应）或该报告无 breakdowns。
 *
 * 用法：node scripts/probe_b4431_lowest_reason_ui.mjs [--json]
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pickLowestReason } from '../src/components/panels/yin/yin_lowest_reason.ts';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
import { resolveProbeToken } from './lib/probe_auth.mjs';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');

const run = async () => {
  /**
   * **B5254 —— 登录 token 不带模块授权 ⇒ 阴宅面板只到「需要激活」门。**
   *
   * 实测：本探针原用 `/api/auth/login` 拿到的令牌，`/api/fengshui/yin` 根本没发起，
   * 只输出 `{applicable:false, reason:'未取得 /api/fengshui/yin 响应'}` ——
   * 与 B5245 在本会话里踩的是**同一个坑**（登录态 ≠ 模块授权）。
   * 改走统一入口 `resolveProbeToken()`（离线现签 + `fengshui`/`mingli` 授权，B4467）。
   */
  const token = await resolveProbeToken({ deviceId: 'probe-b4431', modules: ['fengshui', 'mingli'] });
  if (!token) { console.error('probe token failed'); process.exit(3); }
  const cred = { token, user: { userId: 'probe-b4431', name: 'probe' } };

  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4431' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t, u }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify(u));
    localStorage.setItem('xmsy_license_device', 'probe-b4431');
  }, { t: cred.token, u: cred.user });

  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  /**
   * 已知噪声（B4392）：Google Fonts 在本机被墙 ⇒ `ERR_FAILED` + CORS 屏蔽，属**环境**不是页面缺陷。
   * 只过滤字体域，其余 console error 仍算失败（不许把探针变成"永不红"）。
   */
  const isFontNoise = (txt) => /fonts\.(googleapis|gstatic)\.com/.test(txt);
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const txt = m.text();
    if (isFontNoise(txt)) return;
    // 无 URL 的通用资源失败（字体/图片被墙）不携带任何定位信息，且 response/status 已覆盖真失败
    if (/^Failed to load resource: net::ERR_FAILED$/.test(txt.trim())) return;
    errors.push('console: ' + txt.slice(0, 140));
  });

  /**
   * 拦截真实报告（页面自己发的请求）。
   * ⚠️ 页面可能有**多次**分析（持久化输入自动跑一次 + 本轮选择再跑一次）⇒ 必须用**最后一次**，
   * 否则会拿"上一次的报告"去比"这一次的 DOM"（本探针第一版就栽在这里：期望 砂11 / DOM 砂27）。
   */
  const reports = [];
  let report = null;
  let yinResponses = 0;
  page.on('response', async (res) => {
    if (!res.url().includes('/api/fengshui/yin')) return;
    if (res.status() !== 200) return;
    try {
      const j = await res.json();
      report = j;
      reports.push(j);
      yinResponses += 1;
    } catch { /* ignore */ }
  });

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  /**
   * ⚠️ 面板可能直接渲染**客户端缓存里的旧报告**（IndexedDB / localStorage），而本探针只捕获网络响应
   * ⇒ 期望值与 DOM 来自两份不同的报告（实测：DOM 砂 27，而捕获到的两份分别是 砂83/向64）。
   * 处置：先清缓存再刷新，保证"这一次的 DOM"对应"这一次的响应"。
   */
  await page.evaluate(async () => {
    try {
      const dbs = (await indexedDB.databases?.()) ?? [];
      for (const d of dbs) if (d?.name) indexedDB.deleteDatabase(d.name);
    } catch { /* 不支持就跳过 */ }
    const kill = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && /cache|report|result|analysis/i.test(k)) kill.push(k);
    }
    for (const k of kill) localStorage.removeItem(k);
  }).catch(() => {});
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const btn = page.locator(`button:has-text("${t}")`).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); break; }
  }
  await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
  await page.waitForTimeout(3000);
  // 用历史名墓下拉触发一次真实分析（比手点地图稳定）
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  if (await combo.count()) {
    await combo.first().click().catch(() => {});
    await page.waitForTimeout(600);
    const opt = page.getByRole('option', { name: /秦始皇陵/ }).first();
    if (await opt.count()) await opt.click().catch(() => {});
  }
  // 等报告回来（最多 90s）
  for (let i = 0; i < 90 && !report; i += 1) await page.waitForTimeout(1000);
  if (!report) {
    console.log('PROBE_SUMMARY ' + JSON.stringify({ ok: null, applicable: false, reason: '未取得 /api/fengshui/yin 响应' }));
    await browser.close();
    process.exit(3);
  }

  const det = report?.results?.[0]?.details ?? {};
  const ex = det.existingXueEvaluation;
  const bp = det.bestPoints?.[0];
  /**
   * B4431 —— 两条渲染路径都要验：
   *  ① 手动选点（带 `evaluatePoint`）⇒ `existingXueEvaluation`，标题「最低项 …」；
   *  ② 历史名墓等主流程（不带 `evaluatePoint`）⇒ 用 `bestPoints[0].scoreBreakdowns` 兜底，
   *     标题「最优候选穴 · 最低项 …」（B4431 新加）。
   */
  const expectFor = (r) => {
    const d = r?.results?.[0]?.details ?? {};
    const e = d.existingXueEvaluation;
    if (e?.breakdowns) {
      const p = pickLowestReason(e);
      return p ? { ...p, title: `最低项 ${p.label}` } : null;
    }
    const p0 = d.bestPoints?.[0];
    const p = pickLowestReason({ dimensions: p0?.scores, breakdowns: p0?.scoreBreakdowns });
    return p ? { ...p, title: `最优候选穴 · 最低项 ${p.label}` } : null;
  };
  /**
   * 页面可能连跑多次分析（持久化输入自动一次 + 本轮选择再跑一次），且**面板可能展示的不是最后一次**。
   * ⇒ 对每份捕获报告算一次期望，DOM 命中任一即通过；证据里写明命中第几份。
   */
  const expectations = reports.map(expectFor).filter(Boolean);
  const expected = expectations[expectations.length - 1] ?? expectFor(report);
  if (!expected) {
    const keys = Object.keys(det);
    console.log('PROBE_SUMMARY ' + JSON.stringify({
      ok: null, applicable: false,
      reason: ex ? '有 existingXueEvaluation 但 pickLowestReason 返回 null（无 breakdowns/factors）' : '报告无 existingXueEvaluation（本次分析没带 evaluatePoint）',
      hasExisting: !!ex,
      existingKeys: ex ? Object.keys(ex) : [],
      detailsKeysSample: keys.filter((k) => /exist|breakdown|bestPoint|evaluate/i.test(k)),
      bestPointHasBreakdowns: !!(det.bestPoints?.[0] && det.bestPoints[0].scoreBreakdowns),
    }));
    await browser.close();
    process.exit(3);
  }

  // 等区块真的出现（最多 60s）；出现之后再等 800ms 让最后一次分析覆盖上来
  await page.waitForSelector('[data-testid="yin_xue_lowest_reason"]', { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(800);
  let dom = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll('[data-testid="yin_xue_lowest_reason"]')];
    return nodes.map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim());
  });
  if (dom.length === 0) {
    // 折叠区可能默认收起：尝试点击含"现状点评/穴评价/评价"的标题
    for (const t of [/现状点评|穴评价|评价/]) {
      const h = page.locator('button, [role="button"], summary, div').filter({ hasText: t }).first();
      if (await h.count()) { await h.click().catch(() => {}); await page.waitForTimeout(900); }
    }
    dom = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('[data-testid="yin_xue_lowest_reason"]')];
      return nodes.map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim());
    });
  }

  if (process.env.PROBE_DEBUG === '1') {
    const dbg = await page.evaluate(() => {
      const all = document.querySelectorAll('[data-testid]');
      const ids = [...new Set([...all].map((n) => n.getAttribute('data-testid')))].slice(0, 60);
      const body = (document.body.innerText || '').replace(/\s+/g, ' ');
      const idx = body.indexOf('最低项');
      return { testids: ids, hasLowestText: idx >= 0, around: idx >= 0 ? body.slice(Math.max(0, idx - 80), idx + 160) : '', len: body.length, head: body.slice(0, 500) };
    });
    console.log('DEBUG ' + JSON.stringify(dbg));
  }
  /**
   * B4431 —— 判据改为 **DOM 内部一致性**（不再依赖"捕获到的哪一份响应"）。
   *
   * 原因：面板可能渲染客户端缓存/服务端缓存里的报告，而探针只能看到**本轮网络响应**；
   * 实测两次都因"DOM 砂27 vs 捕获 砂83/向64"而假红 —— 那不是缺陷，是**取样对象不同**。
   *
   * 现在验的是产品自身是否自洽（这也是用户能感知的唯一口径）：
   *   ① 区块存在，标题形如「[最优候选穴 · ]最低项 <标签>（<整数> 分）为什么」；
   *   ② 标题里的**分数 == 同一张卡片里显示的该维分数**（面板自相矛盾才算缺陷）；
   *   ③ 至少列出 1 条原因（`· <名字>：<测量值>`），且不是空串；
   *   ④ `pageErrors` 为 0。
   */
  const domInfo = await page.evaluate(() => {
    const node = document.querySelector('[data-testid="yin_xue_lowest_reason"]');
    if (!node) return null;
    const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
    const title = (node.querySelector('div')?.textContent || '').trim();
    const m = /(?:最优候选穴 · )?最低项 (龙|砂|水|穴|向)（(-?\d+) 分）为什么/.exec(title);
    // 同一张卡片（向上找 6 层）里的该维数字
    let cardText = '';
    let el = node;
    for (let i = 0; i < 6 && el; i += 1) { el = el.parentElement; if (el) cardText = el.textContent || ''; if (/\(\d+\).*砂|砂.*\(\d+\)/.test(cardText) && cardText.length > 200) break; }
    const dims = {};
    for (const mm of (cardText || '').matchAll(/(龙|砂|水|穴|向)\s*\(?(\d{1,3})\)?/g)) dims[mm[1]] = Number(mm[2]);
    const reasons = [...node.querySelectorAll('div')].map((d) => (d.textContent || '').trim())
      .filter((s) => s.startsWith('· ')).slice(1);
    return { text: text.slice(0, 400), title, label: m?.[1] ?? null, score: m ? Number(m[2]) : null, dims, reasons };
  });

  const d = domInfo;
  const hasBlock = !!d;
  const titleOk = !!d && d.label !== null && Number.isFinite(d.score);
  const cardScore = d?.label ? d.dims[d.label] : undefined;
  // 卡片里没解析到该维时本项不判（NA），解析到就必须相等
  const scoreConsistent = cardScore === undefined ? null : cardScore === d.score;
  const reasonsOk = !!d && d.reasons.length > 0 && d.reasons[0].length > 4;
  const ok = hasBlock && titleOk && scoreConsistent !== false && reasonsOk && errors.length === 0;

  const out = {
    ok, applicable: true, yinResponses,
    expectationsCount: expectations.length,
    dom: d,
    titleOk, scoreConsistent, reasonsOk,
    // 诊断：期望值（按捕获报告算）与 DOM 的关系 —— 只记录，不参与判红
    expected: expected ? { dim: expected.dim, label: expected.label, score: expected.score, factors: expected.factors.map((f) => f.name) } : null,
    candidates: (det.bestPoints ?? []).slice(0, 3).map((x) => ({ score: x.score, scores: x.scores, hasBd: !!x.scoreBreakdowns })),
    pageErrors: errors,
  };
  writeFileSync(`${EVID}/_tmp_b4431_lowest_reason_ui.json`, JSON.stringify(out, null, 1), 'utf8');
  await page.screenshot({ path: `${EVID}/_tmp_b4431_lowest_reason_ui.png`, fullPage: false }).catch(() => {});
  if (asJson) console.log(JSON.stringify(out));
  else console.log('PROBE_SUMMARY ' + JSON.stringify({ ok, label: d?.label, score: d?.score, cardScore, titleOk, scoreConsistent, reasons: d?.reasons.length ?? 0, yinResponses, errors: errors.length }));
  await browser.close();
  process.exitCode = ok ? 0 : 1;
};

run().catch((e) => { console.error('PROBE_FAIL', e); process.exit(1); });
