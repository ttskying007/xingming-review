/**
 * B3634 — 构建期间的"线上可用性"观测器（发布自证的补强）
 *
 * 用法：
 *   node scripts/watch_site_during_build.mjs --seconds 240 --interval 50 --json
 *   # 另开一个窗口跑 npm run build，然后回来看结果
 *
 * 为什么需要它：B3608 只用 600ms 轮询证明"构建期间 GET / 311 次全 200"，而真实事故
 * （B3634 立案）是**亚毫秒**窗口里的一次请求 500 —— 采样太稀会得出"没有问题"的错觉。
 * 这里默认 50ms 一发，覆盖整个发布窗口，任何一次失败都记下**精确时间与耗时**。
 */
import { writeFileSync } from 'node:fs';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : dflt;
};
const BASE = process.env.WATCH_BASE || 'http://127.0.0.1:3000';
const SECONDS = Number(arg('seconds', '240'));
const INTERVAL = Number(arg('interval', '50'));
const asJson = process.argv.includes('--json');
const OUT = arg('out', '');

const deadline = Date.now() + SECONDS * 1000;
let n = 0; let bad = 0; let maxMs = 0; const failures = [];
const t0 = Date.now();
while (Date.now() < deadline) {
  const t = Date.now();
  try {
    const r = await fetch(`${BASE}/`, { signal: AbortSignal.timeout(5000) });
    const body = await r.text();
    n += 1;
    const ms = Date.now() - t;
    if (ms > maxMs) maxMs = ms;
    if (r.status !== 200 || !body.includes('<div id="root"')) {
      bad += 1;
      if (failures.length < 20) failures.push({ at: t - t0, status: r.status, len: body.length, ms });
    }
  } catch (e) {
    n += 1; bad += 1;
    if (failures.length < 20) failures.push({ at: Date.now() - t0, error: String(e).slice(0, 120), ms: Date.now() - t });
  }
  await new Promise((r) => setTimeout(r, INTERVAL));
}
const summary = { base: BASE, seconds: SECONDS, intervalMs: INTERVAL, requests: n, failures: bad, maxMs, detail: failures };
if (OUT) writeFileSync(OUT, JSON.stringify(summary, null, 2), 'utf8');
if (asJson) console.log(JSON.stringify(summary));
else {
  console.log(`观测 ${SECONDS}s / 每 ${INTERVAL}ms → 请求 ${n} 次，失败 ${bad} 次，最慢 ${maxMs}ms`);
  for (const f of failures) console.log('  ✗', JSON.stringify(f));
}
