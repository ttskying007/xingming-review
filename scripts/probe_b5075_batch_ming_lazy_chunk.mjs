/**
 * B5075 探针：**惰性 chunk 在真实产物里真的能加载**（`批命` 首屏拆包后的可达性）
 *
 * 由来（B5074）：为把首屏 1,650.96 kB 降到 641.78 kB，`LifeChart`（recharts）改成了
 * `React.lazy(() => import('./components/LifeChart.tsx'))`、`jspdf`/`html2canvas` 改成 handler 内动态 import。
 * 单测与 `vite build` **都只能证明"构建产出独立 chunk"**，证明不了"浏览器真的能把它取下来"——
 * 而 Vite 的 `base`/hash/`import.meta.url` 一旦错，产物看起来正常、点开才白屏（B3508/B3509 同族）。
 *
 * 断言（真浏览器）：
 *   ① 首屏**不**请求 `LifeChart-*.js`（拆包生效）；
 *   ② 点「推演历史」→ 点一条记录（触发 `setCandles`）⇒ 浏览器**真的去取** `LifeChart-*.js` 且 200；
 *   ③ 图表容器里出现 `recharts` 的 `<svg>`；
 *   ④ 全程无 pageerror。
 *
 * exit 0 绿 / 1 失败 / 3 不适用（无 dist 或无 playwright）。
 */
import fs from 'fs';
import http from 'http';
import path from 'path';

const DIST = path.resolve('批命/dist');
const fail = (m) => { console.error('❌ ' + m); process.exit(1); };
const skip = (m) => { console.log('⚠ N/A: ' + m); process.exit(3); };

if (!fs.existsSync(path.join(DIST, 'index.html'))) skip('批命/dist 不存在（先 cd 批命 && npm run build）');
const { chromium } = await import('playwright').catch(() => ({}));
if (!chromium) skip('未安装 playwright');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
};
const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = path.join(DIST, p === '/' ? 'index.html' : p);
  if (!file.startsWith(DIST) || !fs.existsSync(file)) { res.statusCode = 404; return res.end('nf'); }
  res.setHeader('content-type', MIME[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

/** 一条**结构合法**的历史记录（`isHistoryRecordLike` 要求 candles 数组 / analysis 字符串 / metadata.pillars 数组） */
const RECORD = {
  id: 'probe-b5075',
  timestamp: 1795500000000,
  name: 'B5075 探针记录',
  metadata: {
    gender: 'male',
    firstLuckYear: 1993,
    pillars: [
      { stem: '庚', branch: '午' },
      { stem: '辛', branch: '巳' },
      { stem: '甲', branch: '子' },
      { stem: '庚', branch: '午' },
    ],
  },
  timeFrame: 'dayun',
  candles: [
    { age: 1, open: 50, close: 55, high: 58, low: 48, volatility: 10 },
    { age: 2, open: 55, close: 52, high: 60, low: 50, volatility: 10 },
    { age: 3, open: 52, close: 61, high: 63, low: 51, volatility: 10 },
  ],
  events: [],
  analysis: '探针：仅用于验证惰性图表 chunk 可达。',
  feedbackHistory: [],
};

const browser = await chromium.launch({ headless: true });
const out = {};
const errs = [];
try {
  const page = await browser.newPage();
  const pageErrs = [];
  const reqs = [];
  const status = new Map();
  page.on('pageerror', (e) => pageErrs.push(String(e)));
  page.on('request', (r) => reqs.push(r.url()));
  page.on('response', (r) => { if (r.url().includes('LifeChart-')) status.set(r.url(), r.status()); });

  await page.addInitScript((rec) => {
    try { delete window.aistudio; } catch { /* 独立部署无宿主 shim */ }
    localStorage.setItem('lifeKline_history_list', JSON.stringify([rec]));
  }, RECORD);

  await page.goto(base, { waitUntil: 'networkidle', timeout: 30000 });

  // ① 首屏不许预取 LifeChart（拆包生效）
  out.initialLifeChartRequests = reqs.filter((u) => u.includes('LifeChart-')).length;

  // ② 切到「推演历史」并点记录（触发 setCandles）
  await page.getByText('推演历史', { exact: true }).first().click();
  await page.waitForTimeout(300);
  await page.getByText('B5075 探针记录', { exact: false }).first().click();

  // ③ 等图表出现（惰性 chunk → recharts 渲染 svg）
  await page.waitForSelector('svg.recharts-surface', { timeout: 20000 });

  out.lifeChartRequests = reqs.filter((u) => u.includes('LifeChart-'));
  out.lifeChartStatus = [...status.values()];
  out.svgCount = await page.locator('svg.recharts-surface').count();
  out.pageErrors = pageErrs;
  out.ok =
    out.initialLifeChartRequests === 0 &&
    out.lifeChartRequests.length > 0 &&
    out.lifeChartStatus.every((s) => s === 200) &&
    out.svgCount > 0 &&
    pageErrs.length === 0;
} catch (e) {
  out.error = String(e?.message || e);
  out.ok = false;
} finally {
  await browser.close();
  server.close();
}

const ev = 'docs/evidence/_tmp_b5075_batch_ming_lazy_chunk.json';
try { fs.writeFileSync(ev, JSON.stringify({ at: new Date().toISOString(), ...out }, null, 1)); } catch { /* 证据落盘失败不改变退出码 */ }
console.log(JSON.stringify(out, null, 1));

if (!out.ok) fail(
  `惰性 chunk 未按预期工作：首屏请求 ${out.initialLifeChartRequests}（应 0）｜` +
  `切记录后请求 ${out.lifeChartRequests?.length ?? 0}（应 >0）｜状态 ${JSON.stringify(out.lifeChartStatus)}｜` +
  `svg ${out.svgCount ?? 0}｜pageErrors ${JSON.stringify(out.pageErrors)}｜${out.error ?? ''}`,
);
console.log(`✅ 惰性 chunk 可达：首屏 0 请求 → 点记录后取到 ${out.lifeChartRequests.length} 个（200），recharts svg ×${out.svgCount}，0 pageerror`);
