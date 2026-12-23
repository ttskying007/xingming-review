/**
 * B3558b — 账号面板「已归档 N 条 / 找回」的**真实 UI 端到端**（Playwright + dist 产物）
 *
 * 单测（jsdom + mock fetch）只能证明组件逻辑；这里证明：
 *   ① 真服务端返回的归档能被面板渲染出来（文案「已归档 N 条」）；
 *   ② 点「找回」**真的发**了 `POST /api/history/archived/:id/restore`（以网络请求为动作证据）；
 *   ③ 找回后归档区块消失、该条出现在「云端历史」列表里；
 *   ④ 0 pageerror / 0 console error。
 *
 * 隔离：临时 store + 临时归档（HISTORY_DATA_FILE/HISTORY_ARCHIVE_FILE），令牌**离线签发**
 * （不登录、不碰真实 license 数据），localStorage 三键注入登录态。
 *
 * 用法：node scripts/probe_b3558b_archived_ui.mjs
 */
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = Number(process.env.PROBE_PORT ?? 3162);
const USER = 'u-ui-archived';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = 'docs/evidence/_tmp_b3558b_archived_ui.json';

const dir = mkdtempSync(join(tmpdir(), 'b3558b-'));
const store = join(dir, 'history_data.json');
const archive = `${store}.archive.jsonl`;
const row = (id, createdAt, title) => ({ id, userId: USER, type: 'bazi', title, birthData: {}, config: {}, resultFull: { pad: 'x'.repeat(1024) }, summary: {}, createdAt, updatedAt: createdAt });
writeFileSync(store, JSON.stringify({ history: [row('hot1', 100, '命×热库里的那条')], updatedAt: 100 }), 'utf8');
appendFileSync(archive, `${JSON.stringify({ archivedAt: 900, reason: 'volume', row: row('arch1', 200, '命×被归档的那条') })}\n`, 'utf8');

const cfg = JSON.parse(readFileSync(join(process.cwd(), 'server', 'data', 'config.json'), 'utf8'));
const secret = cfg?.license?.jwtSecret;
const { signToken } = await import('../server/license_core.ts');
const token = signToken({ deviceId: 'probe-b3558b', grants: [], userId: USER }, secret);

const child = spawn(process.execPath, ['dist/server.cjs'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production', HISTORY_DATA_FILE: store, HISTORY_ARCHIVE_FILE: archive, ENGINE_WORKERS: '1', ERROR_LOG: '0' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let boot = '';
child.stdout.on('data', (d) => { boot += String(d); });
child.stderr.on('data', (d) => { boot += String(d); });
// B3458 约定：支持 PROBE_BASE（指向已起好的实例）
const BASE = process.env.PROBE_BASE || `http://127.0.0.1:${PORT}`;

const result = { at: new Date().toISOString(), base: BASE, steps: {}, errors: [] };
let browser;
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${BASE}/api/health`)).ok) { result.steps.ready = true; break; } } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  if (!result.steps.ready) throw new Error('服务未就绪');

  browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1500, height: 1000 } });
  await ctx.addInitScript(([t, u]) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify(u));
    localStorage.setItem('xmsy_license_device', 'b3558b-dev');
  }, [token, { userId: USER, name: '归档探针' }]);   // LicenseUser 只认 {userId,name}（B3558b 实测：用 id 字段会导致 store 视为未登录）
  const page = await ctx.newPage();
  const reqs = [];
  page.on('request', (r) => { if (r.url().includes('/api/history')) reqs.push(`${r.method()} ${new URL(r.url()).pathname}`); });
  page.on('pageerror', (e) => result.errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') result.errors.push(`console: ${m.text().slice(0, 120)}`); });

  await page.goto(BASE, { waitUntil: 'networkidle' });
  // 先关公告弹窗（会遮挡点击），再点左侧导航「账户」
  const ack = page.getByRole('button', { name: /我知道了/ }).first();
  if (await ack.count()) await ack.click({ force: true }).catch(() => {});
  const navBtn = page.getByRole('button', { name: /账户/ }).first();
  await navBtn.click({ force: true });
  await page.waitForTimeout(2000);

  result.steps.archivedBadge = await page.getByText(/已归档 \d+ 条/).first().isVisible().catch(() => false);
  result.steps.badgeText = await page.getByText(/已归档 \d+ 条/).first().textContent().catch(() => null);
  const restoreBtn = page.getByRole('button', { name: /找回/ }).first();
  result.steps.restoreBtnVisible = await restoreBtn.isVisible().catch(() => false);

  if (result.steps.restoreBtnVisible) {
    // 面板底部区域可能被容器遮挡 → 按 AGENTS §13.4：遮挡时用 DOM 直接 click()
    await restoreBtn.click({ force: true, timeout: 3000 }).catch(async () => {
      await restoreBtn.evaluate((el) => el.click());
    });
    await page.waitForTimeout(2500);
  }
  result.steps.requests = reqs;
  result.steps.restoreRequested = reqs.some((r) => r === `POST /api/history/archived/arch1/restore`);
  result.steps.archivedGoneAfter = !(await page.getByText(/已归档 \d+ 条/).first().isVisible({ timeout: 1000 }).catch(() => false));
  result.steps.hotListedAfter = await page.getByText('命×被归档的那条').first().isVisible().catch(() => false);
  result.steps.diskIds = JSON.parse(readFileSync(store, 'utf8')).history.map((h) => h.id).sort();
  await page.screenshot({ path: 'docs/evidence/_tmp_b3558b_archived_ui.png', fullPage: false });
} catch (e) {
  result.errors.push(`fatal: ${e?.message ?? e}`);
} finally {
  try { await browser?.close(); } catch { /* ignore */ }
  child.kill('SIGKILL');
  await new Promise((r) => setTimeout(r, 300));
  rmSync(dir, { recursive: true, force: true });
}

const s = result.steps;
result.verdict = (s.ready && s.archivedBadge && s.restoreBtnVisible && s.restoreRequested && s.archivedGoneAfter && s.hotListedAfter && s.diskIds?.join(',') === 'arch1,hot1' && result.errors.length === 0) ? 'PASS' : 'FAIL';
writeFileSync(OUT, JSON.stringify(result, null, 2), 'utf8');
console.log(JSON.stringify(result, null, 2));
process.exit(result.verdict === 'PASS' ? 0 : 1);
