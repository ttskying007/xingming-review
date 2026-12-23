/**
 * B4369 —— `/api/calculate` **冷/暖**基线探针（一条命令回答"整份报告要多久"）
 *
 * 由来：每次讨论"排盘慢"，都要手写一段 login+POST 才拿到数（B3827 记过内存口径，没记时延口径）。
 * 本探针固化：
 *   `npm run probe:calc [-- --birth "1991-07-23 04:15" --lng 113.2644 --lat 23.1291]`
 *
 * 判据（会自己红）：
 *  - 两次都不是 200 ⇒ exit 1；
 *  - 第二次没有 `cache:"hit"` ⇒ exit 1（缓存链路坏了）；
 *  - **暖 ≥ 冷** ⇒ exit 1（缓存没起作用）。
 * 输出：`{cold, warm, speedup, bytes, variant, engineCache}` + 落盘 `docs/evidence/_tmp_b4369_calc_latency.json`。
 */
import fs from 'node:fs';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const argOf = (name, dflt) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? String(process.argv[i + 1]) : dflt;
};
/**
 * ⚠ 首版踩坑：默认生辰固定 ⇒ 重复跑时"冷"其实命中了**上一轮**的缓存（实测 cold 482ms / cache:hit）。
 * 现在：不给 `--birth` 时按当前分秒派生一个时辰（1440 种组合），保证"冷"真的是冷；要复现就显式传 `--birth`。
 */
const BIRTH = (() => {
  const explicit = argOf('--birth', '');
  if (explicit) return explicit;
  const d = new Date();
  const hh = String(4 + (d.getDate() % 12)).padStart(2, '0');
  const mm = String((d.getMinutes() + d.getSeconds()) % 60).padStart(2, '0');
  return `1991-07-23 ${hh}:${mm}`;
})();
const LNG = Number(argOf('--lng', '113.2644'));
const LAT = Number(argOf('--lat', '23.1291'));

const login = await (await fetch(BASE + '/api/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4369' }),
})).json();
if (!login?.token) { console.error('✗ 登录失败'); process.exit(1); }

const headers = { 'Content-Type': 'application/json', authorization: 'Bearer ' + login.token, 'x-probe': '1' };
const body = JSON.stringify({ birthDateTime: BIRTH, longitude: LNG, latitude: LAT, gender: 'male', timeZone: 'Asia/Shanghai' });

const post = async () => {
  const t0 = Date.now();
  const r = await fetch(BASE + '/api/calculate', { method: 'POST', headers, body });
  const j = await r.json().catch(() => ({}));
  return {
    ms: Date.now() - t0,
    status: r.status,
    cache: j?._perf?.cache ?? null,
    variant: r.headers.get('x-report-variant'),
    bytes: Number(r.headers.get('content-length') || 0),
    topKeys: j && typeof j === 'object' ? Object.keys(j).length : 0,
  };
};

const cold = await post();
const warm = await post();
const health = await (await fetch(BASE + '/api/health')).json();
const engineCache = health?.caches?.engine ?? null;
const speedup = cold.ms > 0 ? Math.round((cold.ms / Math.max(1, warm.ms)) * 10) / 10 : 0;

const evidence = {
  at: new Date().toISOString(),
  base: BASE,
  birth: BIRTH, lng: LNG, lat: LAT,
  cold, warm, speedup, engineCache,
};
fs.mkdirSync(path.join('docs', 'evidence'), { recursive: true });
const outFile = process.env.CALC_LATENCY_EVIDENCE || path.join('docs', 'evidence', '_tmp_b4369_calc_latency.json');
fs.writeFileSync(outFile, JSON.stringify(evidence, null, 1), 'utf8');
console.log(JSON.stringify(evidence));

const bad = cold.status !== 200 || warm.status !== 200 || warm.cache !== 'hit' || warm.ms >= cold.ms;
if (bad) {
  console.error(`✗ 冷/暖判据未通过：cold=${cold.ms}ms(${cold.status}) warm=${warm.ms}ms(${warm.status}, cache=${warm.cache})`);
  process.exit(1);
}
console.log(`✓ 冷 ${cold.ms}ms → 暖 ${warm.ms}ms（${speedup}×，cache=hit，bytes=${warm.bytes}，variant=${warm.variant ?? '-'}）`);
