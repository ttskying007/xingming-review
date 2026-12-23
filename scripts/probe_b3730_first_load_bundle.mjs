/**
 * B3730 探针：**首屏到底加载了哪些 JS**（实机验证 B3729，而不是只信 bundle 锁）
 *
 * 由来：B3724/B3725 把 `error_fingerprint` 卷进 `engine-fengshui`，导致 entry 静态引 engine-fengshui，
 * 整个引擎级联（bazi/ziwei/qizheng/qimen/passages/three-vendor）变成首屏 eager（0.68MB → 10.57MB）。
 * bundle 级锁（b2969/b2970）能抓到，但它们读的是 dist 静态图；**这里从浏览器真实请求看**。
 *
 * 判据（相对，不用绝对毫秒）：
 *   ① **关键路径**（`load` 事件之前的 JS 请求）不得出现 engine 系、passages/clauses 数据、three-vendor、cesium；
 *   ② 关键路径 JS 总量 < 3MB（基线 ~0.9MB，留 3 倍余量防误报）；
 *   ③ 页面 0 pageerror。
 * **`load` 之后的请求单独统计、不作判据**：那是 `panel_prefetch` 的**空闲预热**（B2595 有意为之，
 * 换取后续面板首开更快）。把两者混在一起看会得出"首屏 10MB"的错觉——本探针第一版就是这样误判的。
 */
import { chromium } from 'playwright';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const BROWSER = process.env.PROBE_BROWSER || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const { token } = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3730' }),
})).json();

const browser = await chromium.launch({ executablePath: BROWSER });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const jsReqs = [];
page.on('response', async (res) => {
  const url = res.url();
  if (!/\.js(\?|$)/.test(url)) return;
  let bytes = 0;
  try { bytes = Number(res.headers()['content-length'] || 0); } catch { /* 忽略 */ }
  jsReqs.push({ name: url.split('/').pop().split('?')[0], bytes, status: res.status() });
});
// B3732：`PROBE_SAVE_DATA=1` 时把 navigator.connection.saveData 置 true，
// 用来实测"省流量模式不再空闲预热"（load 之后的请求应该几乎归零）
if (process.env.PROBE_SAVE_DATA === '1') {
  await page.addInitScript(() => {
    try {
      Object.defineProperty(navigator, 'connection', {
        configurable: true,
        get: () => ({ saveData: true, effectiveType: '3g' }),
      });
    } catch { /* 忽略 */ }
  });
}
await page.addInitScript((t) => {
  try {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
    localStorage.setItem('xmsy_license_device', 'probe-b3730');
  } catch { /* 忽略 */ }
}, token);

const t0 = Date.now();
await page.goto(`${BASE}/`, { waitUntil: 'load' });   // 只等 load，之前的请求算关键路径
const elapsedMs = Date.now() - t0;
// `load` 之后：空闲预热（panel_prefetch）会陆续拉面板与引擎 chunk —— 单独统计，不作判据
await page.waitForTimeout(4000);

// 真实体积用 Resource Timing 的 decodedBodySize（`content-length` 常因压缩/分块而缺失，
// 第一版就是因为读 header 得到 0MB —— 数字为 0 时先怀疑测量方式，而不是庆幸"很轻"）
const timing = await page.evaluate(() => {
  const load = performance.getEntriesByType('navigation')[0]?.loadEventEnd ?? 0;
  return performance.getEntriesByType('resource')
    .filter((e) => /\.js(\?|$)/.test(e.name))
    .map((e) => ({
      name: e.name.split('/').pop().split('?')[0],
      start: e.startTime,
      critical: e.startTime <= load,
      decoded: e.decodedBodySize || 0,
      transfer: e.transferSize || 0,
    }));
});
const criticalFromTiming = timing.filter((e) => e.critical);
const afterLoadTiming = timing.filter((e) => !e.critical);
const critical = jsReqs.filter((r) => criticalFromTiming.some((e) => e.name === r.name));
const afterLoad = jsReqs.filter((r) => afterLoadTiming.some((e) => e.name === r.name));
const banned = /^(engine-|fengshui-passages-data|fengshui-knowledge-data|tieban-clauses-data|shaozi-clauses-data|three-vendor|cesium-)/;
const sum = (arr) => arr.reduce((s, r) => s + (r.bytes || 0), 0);
const criticalBytes = timing.filter((e) => e.critical).reduce((s, e) => s + e.decoded, 0)
  || sum(critical);
const offending = critical.filter((r) => banned.test(r.name));
const result = {
  saveData: process.env.PROBE_SAVE_DATA === '1',
  elapsedMs,
  critical: { count: critical.length, mb: +(criticalBytes / 1048576).toFixed(2), names: critical.map((r) => r.name) },
  afterLoad: {
    count: afterLoad.length,
    mb: +(sum(afterLoad) / 1048576).toFixed(2),
    engineCount: afterLoad.filter((r) => banned.test(r.name)).length,
    engineNames: afterLoad.filter((r) => banned.test(r.name)).map((r) => r.name),
    names: afterLoad.map((r) => r.name),
  },
  offending: offending.map((r) => r.name),
  pageerrors: errors.length,
};
/**
 * B4905 —— **落证据**（B4111：探针结果要同时进 stdout 与证据文件，否则跑完就忘）。
 * `PROBE_OUT` 可覆盖；默认 `docs/evidence/_tmp_b3730_first_load.json`。
 */
try {
  const { writeFileSync, mkdirSync } = await import('node:fs');
  const { dirname, resolve } = await import('node:path');
  const { resolveOutPath } = await import('./lib/out_path.mjs');
  const target = resolve(resolveOutPath(process.env.PROBE_OUT || 'docs/evidence/_tmp_b3730_first_load.json'));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, JSON.stringify({ at: new Date().toISOString(), base: BASE, ok: offending.length === 0 && errors.length === 0 && criticalBytes < 3 * 1048576, ...result }, null, 1), 'utf8');
} catch { /* 落证据失败不影响退出码 */ }
console.log(JSON.stringify(result));
await browser.close();
if (errors.length) { console.error('❌ 首屏有 pageerror'); process.exit(1); }
if (offending.length) { console.error(`❌ 关键路径加载了引擎/条文大 chunk：${offending.map((r) => r.name).join(', ')}`); process.exit(1); }
if (criticalBytes > 3 * 1048576) { console.error(`❌ 关键路径 JS 总量 ${result.critical.mb}MB 超过 3MB`); process.exit(1); }
if (process.env.PROBE_SAVE_DATA === '1' && result.afterLoad.engineCount > 0) {
  console.error(`❌ 省流量模式下仍在空闲预热引擎 chunk（${result.afterLoad.engineCount} 个）——B3732 门控失效`);
  process.exit(1);
}
console.log(`✅ 关键路径只含入口与轻量 chunk（${result.critical.count} 个 / ${result.critical.mb}MB）；load 后空闲预热 ${result.afterLoad.count} 个（其中引擎系 ${result.afterLoad.engineCount} 个，属 B2595 有意行为）`);
