#!/usr/bin/env node
/**
 * B4427 —— 帝陵墓位低分的归因：**龙脉到底有没有经过墓位**（此前从未量过）
 *
 * 背景（B4409/B4413/B4122/B4410 四批）：
 * - 墓位分 21–50 远低于"半径内最优候选"（best 78–80）；
 * - 坐标假设已否证（B4413：宝顶再评一次并没有更好）；三盘归一化已做（B4410）；地形判据三处已修（B4412）。
 * 剩下两个候选解释：①**龙脉没经过墓位**（几何）②30m DEM 对人工封土表达有限（数据）。
 *
 * 本探针只回答①：取 `details.dragonVeins[].path`（WGS84 经纬度数组），算**墓位到最近龙脉点的水平距离**，
 * 并给出该龙脉的长度与强度。若距离普遍数百米以上 ⇒ "龙脉没到穴"是结构性原因，
 * 不是评分判据的问题（**不许以总分低为由来改权重**）。
 *
 * ⚠️ 字段名**必须**以投影为准（B4106/B4427）：`details.dragonVeins[]` 的实际键是
 * `path/level/strength/ridgeContinuity/sinuosity/pathFidelity/turnPoints/strengthGrade/veinType/
 * gorges/gorgeWidthRatio/kaizhangAngle/pathLength/lengthMeters` —— **没有** `meanElevationPercentile`、
 * 也**没有** `isMain`（本轮第一版就是按这两个假字段写的，分位列全 0.000、主脉永不显示）。
 * 高程分位由 `scripts/audit_yin3d_element_accuracy.mjs` 自己从 DEM 现算，不随报告透出。
 *
 * 用法：node scripts/probe_b4427_tomb_vein_distance.mjs [--limit N] [--radius 2] [--json]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const args = process.argv.slice(2);
const num = (flag, d) => { const i = args.indexOf(flag); return i >= 0 ? Number(args[i + 1]) : d; };
const LIMIT = num('--limit', 8);
const RADIUS = num('--radius', 2);

const TOMBS = [
  ['汉茂陵', 34.3433, 108.5667], ['汉阳陵', 34.3736, 108.7075],
  ['唐乾陵', 34.5667, 108.2167], ['唐昭陵', 34.6, 108.4667],
  ['宋陵', 34.75, 112.98], ['明孝陵', 32.0583, 118.8333],
  ['明长陵', 40.2547, 116.2417], ['清东陵裕陵', 40.1883, 117.6400],
  ['黄帝陵', 35.5847, 109.2633], ['成吉思汗陵', 39.3717, 109.7800],
];

const hav = (lat1, lng1, lat2, lng2) => {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (lat2 - lat1) * toR, dLng = (lng2 - lng1) * toR;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

const login = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-probe-name': 'probe-b4427' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4427' }),
})).json();
if (!login?.token) { console.error('登录失败'); process.exit(3); }
const H = { 'content-type': 'application/json', 'x-probe-name': 'probe-b4427', authorization: `Bearer ${login.token}` };

const rows = [];
for (const [name, lat, lng] of TOMBS.slice(0, LIMIT)) {
  const cos = Math.cos((lat * Math.PI) / 180);
  const body = {
    latitude: lat, longitude: lng, radiusKm: RADIUS,
    bbox: [lng - RADIUS / (111 * cos), lat - RADIUS / 111, lng + RADIUS / (111 * cos), lat + RADIUS / 111],
    facing: 180, sitting: 0, gridSize: 'standard', evaluatePoint: { coord: [lat, lng] },
  };
  const t0 = Date.now();
  const j = await (await fetch(`${BASE}/api/fengshui/yin`, { method: 'POST', headers: H, body: JSON.stringify(body) })).json();
  const det = j?.results?.[0]?.details ?? {};
  const veins = det.dragonVeins ?? [];
  // 最近的龙脉点
  let best = null;
  for (const v of veins) {
    for (const pt of (v.path ?? [])) {
      const d = hav(lat, lng, pt[0], pt[1]);
      if (!best || d < best.d) best = { d, vein: v, pt };
    }
  }
  const bp = det.bestPoints?.[0];
  rows.push({
    name, ms: Date.now() - t0,
    score: bp?.score, raw: bp?.rawWeightedScore,
    dims: bp?.scores,
    veinCount: veins.length,
    nearestVeinM: best ? Math.round(best.d) : null,
    nearestVeinLenM: best ? Math.round(best.vein.lengthMeters ?? 0) : null,
    // 真实字段：`strength`（0–100）与 `level`（main/branch…）；高程分位不在投影里
    nearestVeinStrength: best ? best.vein.strength ?? null : null,
    nearestVeinLevel: best ? best.vein.level ?? null : null,
    veto: bp?.veto?.details?.map((d) => `${d.reason}: ${d.detail}`) ?? [],
  });
  console.log(`${name.padEnd(8)} score ${String(bp?.score ?? '-').padStart(3)} 龙脉 ${String(veins.length).padStart(2)} 条 ｜ 最近 ${String(best ? Math.round(best.d) : '-').padStart(5)}m（长 ${best ? Math.round(best.vein.lengthMeters ?? 0) : '-'}m，强度 ${best ? best.vein.strength ?? '-' : '-'}，${best?.vein?.level ?? '-'}）｜ 五维 ${bp?.scores ? `龙${bp.scores.dragon}/砂${bp.scores.sand}/水${Math.round(bp.scores.water)}/穴${Math.round(bp.scores.xue)}/向${Math.round(bp.scores.facing)}` : '-'} ｜ veto ${bp?.veto?.vetoed ? bp.veto.reasons.join('+') : '无'} ｜ ${Date.now() - t0}ms`);
  await new Promise((r) => setTimeout(r, 300));
}

const ds = rows.map((r) => r.nearestVeinM).filter((x) => x !== null).sort((a, b) => a - b);
const med = ds.length ? ds[Math.floor(ds.length / 2)] : null;
console.log(`\n墓位到最近龙脉：min ${ds[0] ?? '-'}m ｜ median ${med ?? '-'}m ｜ max ${ds[ds.length - 1] ?? '-'}m（n=${ds.length}）`);
const far = rows.filter((r) => (r.nearestVeinM ?? 0) > 200);
console.log(`距龙脉 >200m 的墓：${far.length}/${rows.length}（${far.map((r) => `${r.name} ${r.nearestVeinM}m`).join('、') || '无'}）`);

const out = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4427_tomb_vein_distance.json';
if (out && out !== '0') {
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), radiusKm: RADIUS, rows, medianM: med }, null, 2));
  console.log(`证据：${out}`);
}
process.exit(0);
