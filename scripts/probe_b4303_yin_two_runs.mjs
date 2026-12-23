/**
 * B4303 探针：真机**连跑两次**阴宅（同一名墓），看第二次的 `clientTimings`
 *   - 第 1 次：DEM/OSM 冷（浏览器侧要取数）
 *   - 第 2 次：命中服务端缓存 ⇒ 台账写 `cacheHit:true` 的行（B4302），其中 `client.effectiveMs` 就是**用户真实等待**
 * 判据：只取证不设性能门槛（性能结论依赖网络），输出 `docs/evidence/_tmp_b4303_two_runs.json`。
 * exit 0 绿 / 1 失败 / 3 不适用（无 dist / 无 playwright）
 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份

const DIST = path.resolve('dist');
const fail = (m) => { console.error('❌ ' + m); process.exit(1); };
const skip = (m) => { console.log('⚠ N/A: ' + m); process.exit(3); };
if (!fs.existsSync(path.join(DIST, 'index.html'))) skip('dist 不存在');
const { chromium } = await import('playwright').catch(() => ({}));
if (!chromium) skip('未安装 playwright');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const raw = req.url || '/';
  const p = decodeURIComponent(raw.split('?')[0]);
  // /api/* 必须转发到真实服务（否则 SPA 回退会把 index.html 当成登录 JSON —— 首版就栽在这里）
  if (p.startsWith('/api/')) {
    const up = http.request({ host: '127.0.0.1', port: 3000, path: raw, method: req.method, headers: req.headers },
      (r) => { res.writeHead(r.statusCode || 502, r.headers); r.pipe(res); });
    up.on('error', () => { res.statusCode = 502; res.end('{"error":"upstream"}'); });
    req.pipe(up);
    return;
  }
  let file = path.join(DIST, p === '/' ? 'index.html' : p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html'); // SPA 回退
  res.setHeader('content-type', MIME[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));

// 真登录（探针账号）
const login = await fetch(base + 'api/auth/login', {
  method: 'POST', headers: { ...probeHeaders('b5169-probe_b4303_yin_two_runs'), 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4303' }),
}).then((r) => r.json());
if (!login?.token) fail('登录失败：' + JSON.stringify(login).slice(0, 120));

await page.addInitScript((tok) => {
  localStorage.setItem('xmsy_license_token', tok.token);
  localStorage.setItem('xmsy_license_user', JSON.stringify(tok.user));
  localStorage.setItem('xmsy_license_device', 'probe-b4303');
}, login);

await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(2000);
// 关公告（"我知道了"），否则会挡住导航
{
  const ack = page.getByText('我知道了', { exact: false });
  if (await ack.count()) await ack.first().click().catch(() => {});
}
await page.getByText('阴宅风水', { exact: true }).first().click();
await page.waitForTimeout(2500);

// 选历史名墓（秦始皇陵）——分析范围确定后才会发起 /api/fengshui/yin
{
  const combo = page.getByText('选择历史名墓…', { exact: false });
  if (await combo.count()) {
    await combo.first().click();
    await page.waitForTimeout(600);
    const opt = page.getByRole('option', { name: /秦始皇陵/ });
    if (await opt.count()) await opt.first().click();
    await page.waitForTimeout(1200);
  }
}

/** 点「🐲 寻龙」并等一次 /api/fengshui/yin 200，返回墙钟毫秒 */
async function runOnce() {
  const t0 = Date.now();
  const waitResp = page
    .waitForResponse((r) => r.url().includes('/api/fengshui/yin') && r.request().method() === 'POST', { timeout: 180000 })
    .catch(() => null);
  await page.getByText('🐲 寻龙', { exact: false }).first().click();
  const resp = await waitResp;
  const status = resp ? resp.status() : null;
  // 再给渲染留一点时间（3D 挂载）
  await page.waitForTimeout(3000);
  return { ms: Date.now() - t0, status };
}

const run1 = await runOnce();
await page.waitForTimeout(2000);
const run2 = await runOnce();
const totalText = await page.evaluate(() => document.body.innerText.length);

await browser.close();
server.close();

const out = { run1, run2, pageErrors, bodyTextLen: totalText, note: 'B4303：两次运行墙钟 + 台账行（含 veinPathPoints 与 analysisPerPointMs）在 server/data/yin_perf-*.jsonl' };
fs.mkdirSync('docs/evidence', { recursive: true });
fs.writeFileSync('docs/evidence/_tmp_b4303_two_runs.json', JSON.stringify(out, null, 2), 'utf8');
console.log(JSON.stringify(out));
if (pageErrors.length) fail('pageerror: ' + pageErrors.join(' | '));
console.log('✅ 两次运行完成（性能结论见台账，本探针只取证）');
process.exit(0);
