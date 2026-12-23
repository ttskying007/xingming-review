/**
 * B4288 探针：批命**静态 CSS 真的生效**（且不再请求 Tailwind CDN）
 *
 * 步骤：HTTP 静态服务 `批命/dist` → Playwright 打开 → 
 *   ① 断言存在 `<link href="/assets/index-*.css">` 且该文件 200；
 *   ② 断言某个带 Tailwind 类的元素**计算样式**符合该类（display:flex / border-radius 等）；
 *   ③ 断言**没有**任何请求发往 cdn.tailwindcss.com（网络日志）。
 * exit 0 = 全绿；exit 1 = 失败；exit 3 = 不适用（无 dist / 无 chromium）。
 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createRequire } from 'module';

const DIST = path.resolve('批命/dist');
const requireMain = createRequire(import.meta.url);

function fail(msg) { console.error('❌ ' + msg); process.exit(1); }
function skip(msg) { console.log('⚠ N/A: ' + msg); process.exit(3); }

if (!fs.existsSync(path.join(DIST, 'index.html'))) skip('批命/dist 不存在（先 npm run build）');

const { chromium } = await import('playwright').catch(() => ({}));
if (!chromium) skip('未安装 playwright');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(DIST)) { res.statusCode = 403; return res.end('forbidden'); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('content-type', MIME[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const cdnHits = [];
page.on('request', (r) => { if (r.url().includes('cdn.tailwindcss.com')) cdnHits.push(r.url()); });

const cssResponses = [];
page.on('response', (r) => { if (r.url().endsWith('.css')) cssResponses.push({ url: r.url(), status: r.status() }); });

await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle', timeout: 30000 });

const linkHref = await page.evaluate(() => {
  const l = document.querySelector('link[rel="stylesheet"]');
  return l ? l.getAttribute('href') : null;
});

// 找一个同时带 flex 与 rounded-lg 的元素，读计算样式
const sample = await page.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const el = els.find((e) => e.classList && e.classList.contains('flex') && e.classList.contains('rounded-lg'));
  if (!el) return null;
  const cs = getComputedStyle(el);
  return { cls: el.className.slice(0, 80), display: cs.display, radius: cs.borderRadius };
});

// 再找一个带 text-[11px] 的元素（任意值类），确认编译进去了
const arbitrary = await page.evaluate(() => {
  const els = [...document.querySelectorAll('*')];
  const el = els.find((e) => e.classList && [...e.classList].some((c) => c.includes('[11px]')));
  if (!el) return null;
  return { cls: el.className.slice(0, 80), fontSize: getComputedStyle(el).fontSize };
});

await browser.close();
server.close();

const errs = [];
if (!linkHref || !/\/assets\/index-.*\.css$/.test(linkHref)) errs.push(`未引用构建 CSS（link href=${linkHref}）`);
if (!cssResponses.some((c) => c.status === 200)) errs.push('CSS 请求未返回 200：' + JSON.stringify(cssResponses));
if (cdnHits.length) errs.push(`仍在请求 Tailwind CDN：${cdnHits.length} 次`);
if (!sample) errs.push('找不到 class 含 flex+rounded-lg 的元素（无法验证计算样式）');
else {
  if (sample.display !== 'flex') errs.push(`flex 元素 display=${sample.display}（期望 flex）`);
  if (!sample.radius || sample.radius === '0px') errs.push(`rounded-lg 元素 border-radius=${sample.radius}（期望非 0）`);
}
if (arbitrary && arbitrary.fontSize !== '11px') errs.push(`text-[11px] 元素 font-size=${arbitrary.fontSize}（期望 11px）`);

const out = { linkHref, cssResponses, cdnHits: cdnHits.length, sample, arbitrary, ok: errs.length === 0 };
fs.mkdirSync('docs/evidence', { recursive: true });
fs.writeFileSync('docs/evidence/_tmp_b4288_batch_ming_css.json', JSON.stringify(out, null, 2), 'utf8');
console.log(JSON.stringify(out));

if (errs.length) fail(errs.join(' | '));
console.log('✅ 静态 CSS 生效：flex/rounded-lg/text-[11px] 计算样式正确，且无 CDN 请求');
process.exit(0);
