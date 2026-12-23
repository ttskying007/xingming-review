/**
 * B3827 — **一次完整分析的内存代价**（冷/暖 × gzip/identity）
 *
 * 由来：B3825/B3826 把"缓存占多少"量出来了（≈47MB/条），但每分析 RSS 仍 +230~380MB。
 * 这批先把"过程性分配"也变成可复跑的数：同一份服务上分别用 gzip / identity 请求、
 * 冷（新生辰）与暖（同生辰），记录 RSS 前后与启动以来峰值。
 *
 * 用法：
 *   node scripts/probe_analyze_memory.mjs                 # 默认 gzip 冷 + identity 冷
 *   node scripts/probe_analyze_memory.mjs --url http://127.0.0.1:3000 --enc gzip
 *   node scripts/probe_analyze_memory.mjs --warm          # 额外跑一次同生辰（命中缓存）
 *
 * 说明：RSS 包含过程性分配，**不调用 GC**（无法从外部强制），所以"after"只表示"请求返回后的瞬时值"；
 * 真正可比的是"峰值"与"同口径的多次运行"。
 */
import fs from 'node:fs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份
installOfflineProbeAuth();

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const BASE = opt('--url', process.env.PROBE_BASE || 'http://127.0.0.1:3000');
const warm = argv.includes('--warm');
const onlyEnc = opt('--enc', null);

const cred = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { ...probeHeaders('b5169-probe_analyze_memory'), 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-analyzemem' }),
})).json();

const mem = async () => (await (await fetch(`${BASE}/api/health`)).json()).memory;

/** 每次用不同生辰保证"冷"；生辰间互不相干 */
function birthFor(tag) {
  if (tag === 'warm') return '1990-05-12T08:30:00';
  const seed = Date.now() % 100000;
  const y = 1970 + (seed % 40);
  const m = 1 + (seed % 12);
  const d = 1 + (seed % 28);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T${String(seed % 24).padStart(2, '0')}:30:00`;
}

async function runOne(kind, enc) {
  const before = await mem();
  const t0 = Date.now();
  const resp = await fetch(`${BASE}/api/analyze`, {
    method: 'POST',
    headers: { ...probeHeaders('b5169-probe_analyze_memory'), 'Content-Type': 'application/json', Authorization: `Bearer ${cred.token }`, 'Accept-Encoding': enc },
    body: JSON.stringify({ birthDateTime: birthFor(kind), gender: 'male', longitude: 116.4, latitude: 39.9 }),
  });
  const buf = await resp.arrayBuffer();
  const after = await mem();
  return {
    kind, enc, status: resp.status, ms: Date.now() - t0,
    bytes: buf.byteLength, contentEncoding: resp.headers.get('content-encoding'),
    rssBeforeMb: before.rssMb, rssAfterMb: after.rssMb,
    rssDeltaMb: after.rssMb - before.rssMb, peakRssMb: after.peakRssMb, peakHeapMb: after.peakHeapUsedMb,
  };
}

const runs = [];
const encs = onlyEnc ? [onlyEnc] : ['gzip', 'identity'];
for (const enc of encs) runs.push(await runOne('cold', enc));
if (warm) for (const enc of encs) runs.push(await runOne('warm', enc));

// 附上缓存占用（说明"留住"与"过程性"各多少）
const h = await (await fetch(`${BASE}/api/health`)).json();
const cachesMb = {
  engine: Math.round((h.caches?.engine?.bytes ?? 0) / 1048576),
  fengshui: Math.round((h.caches?.fengshui?.bytes ?? 0) / 1048576),
};
const out = { at: new Date().toISOString(), url: BASE, runs, cachesMb, memory: h.memory };
fs.writeFileSync('docs/evidence/_tmp_b3827_analyze_memory.json', JSON.stringify(out, null, 1));
for (const r of runs) {
  console.log(`${r.kind}/${r.enc}: ${r.ms}ms  ${(r.bytes / 1048576).toFixed(1)}MB  rss ${r.rssBeforeMb}→${r.rssAfterMb}MB (Δ${r.rssDeltaMb >= 0 ? '+' : ''}${r.rssDeltaMb})  peak ${r.peakRssMb}MB`);
}
console.log(`caches: engine ${cachesMb.engine}MB / fengshui ${cachesMb.fengshui}MB`);
