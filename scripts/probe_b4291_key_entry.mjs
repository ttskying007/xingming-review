/**
 * B4291 探针：密钥入口的**可达性**（真浏览器）
 *
 * 断言：
 *   ① 无本机密钥、无内联密钥 ⇒ 顶栏出现 `SELECT KEY`；
 *   ② 点击后（stub `window.prompt`）⇒ 密钥写入 `localStorage.lifeKline_api_key`，按钮**消失**（hasKey 变真）；
 *   ③ 预置本机密钥再打开 ⇒ 按钮**一开始就不显示**；
 *   ④ 全程无 pageerror。
 * exit 0 绿 / 1 失败 / 3 不适用（无 dist 或无 playwright）。
 */
import fs from 'fs';
import http from 'http';
import path from 'path';

const DIST = path.resolve('批命/dist');
const fail = (m) => { console.error('❌ ' + m); process.exit(1); };
const skip = (m) => { console.log('⚠ N/A: ' + m); process.exit(3); };

if (!fs.existsSync(path.join(DIST, 'index.html'))) skip('批命/dist 不存在');
const { chromium } = await import('playwright').catch(() => ({}));
if (!chromium) skip('未安装 playwright');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = path.join(DIST, p === '/' ? 'index.html' : p);
  if (!file.startsWith(DIST) || !fs.existsSync(file)) { res.statusCode = 404; return res.end('nf'); }
  res.setHeader('content-type', MIME[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ headless: true });
const errs = [];
const out = {};

async function open({ presetKey = null } = {}) {
  const page = await browser.newPage();
  const pageErrs = [];
  page.on('pageerror', (e) => pageErrs.push(String(e)));
  await page.addInitScript((key) => {
    // 独立部署：没有 AI Studio 宿主 shim
    try { delete window.aistudio; } catch { /* ignore */ }
    if (key) localStorage.setItem('lifeKline_api_key', key);
    else localStorage.removeItem('lifeKline_api_key');
    window.prompt = () => 'browser-test-key-123456';
  }, presetKey);
  await page.goto(base, { waitUntil: 'networkidle', timeout: 30000 });
  return { page, pageErrs };
}

// ① 无 key：按钮可见
{
  const { page, pageErrs } = await open();
  const hasBtn = await page.getByText('SELECT KEY', { exact: false }).count();
  out.noKey_buttonVisible = hasBtn > 0;
  if (!out.noKey_buttonVisible) errs.push('无 key 时未显示 SELECT KEY 按钮');

  // ② 点击 → 存 key → 按钮消失
  if (out.noKey_buttonVisible) {
    await page.getByText('SELECT KEY', { exact: false }).first().click();
    await page.waitForTimeout(300);
    out.savedKey = await page.evaluate(() => localStorage.getItem('lifeKline_api_key'));
    out.afterClick_buttonGone = (await page.getByText('SELECT KEY', { exact: false }).count()) === 0;
    if (out.savedKey !== 'browser-test-key-123456') errs.push(`点击后未写入本机密钥（实际 ${out.savedKey}）`);
    if (!out.afterClick_buttonGone) errs.push('录入后 SELECT KEY 仍显示（hasKey 未更新）');
  }
  out.firstRunPageErrors = pageErrs;
  if (pageErrs.length) errs.push('pageerror: ' + pageErrs.join(' | '));
  await page.close();
}

// ③ 预置 key：按钮一开始就不显示
{
  const { page, pageErrs } = await open({ presetKey: 'preset-key-abcdef123' });
  const cnt = await page.getByText('SELECT KEY', { exact: false }).count();
  out.presetKey_buttonHidden = cnt === 0;
  if (!out.presetKey_buttonHidden) errs.push('已存在本机密钥时仍显示 SELECT KEY');
  if (pageErrs.length) errs.push('pageerror(预置): ' + pageErrs.join(' | '));
  await page.close();
}

await browser.close();
server.close();

out.ok = errs.length === 0;
fs.mkdirSync('docs/evidence', { recursive: true });
fs.writeFileSync('docs/evidence/_tmp_b4291_key_entry.json', JSON.stringify(out, null, 2), 'utf8');
console.log(JSON.stringify(out));
if (errs.length) fail(errs.join(' | '));
console.log('✅ 密钥入口可达：无 key 显示按钮 → 点击存本机 → 按钮消失；预置 key 时不显示');
process.exit(0);
