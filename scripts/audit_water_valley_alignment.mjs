#!/usr/bin/env node
/**
 * B4164 — **水系是否走谷底**（不依赖 3D UI，纯 node 侧算）
 *
 * 由来（B4104/B4161-B2）：`audit_yin3d_element_accuracy.mjs` 的地块来自"历史名墓下拉"，
 * 只能测名墓；而**判据（DEM 推演水系应走谷底 <0.40 分位）需要任意地块**才能验证。
 * 该探针还要 3D 场景（前端渲染）才能算分位 ⇒ 本脚本改成：
 *   `POST /api/fengshui/yin`（拿报告 + `waterFeaturesList` 的 path 与 `source`）
 *   + `POST /api/dem/copernicus`（拿 DEM 网格）
 *   ⇒ 在 node 侧按**同一套**分位算法算 → 分层输出（osm / dem_inferred 分开）。
 *
 * 判据：`dem_inferred` 的路径高程分位应 **< 0.40**（走谷底）；`osm` 真实河道**不适用**该判据。
 *
 * 用法：node scripts/audit_water_valley_alignment.mjs [--lat 31.30 --lng 120.35 --radius 2]
 */
import fs from 'node:fs';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份
installOfflineProbeAuth();

const BASE = process.env.AUDIT_BASE || 'http://127.0.0.1:3000';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? Number(process.argv[i + 1]) : d; };
const LAT = arg('--lat', 31.30);
const LNG = arg('--lng', 120.35);
const RK = arg('--radius', 2);
const OUT = process.env.ALIGN_EVIDENCE || path.join('docs', 'evidence', '_tmp_b4164_water_valley.json');

const login = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { ...probeHeaders('b5169-audit_water_valley_alignment'), 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4164' }),
}).then((r) => r.json());
const auth = { 'content-type': 'application/json', authorization: `Bearer ${login.token}` };

const cosLat = Math.cos((LAT * Math.PI) / 180);
const bbox = [LNG - RK / (111 * cosLat), LAT - RK / 111, LNG + RK / (111 * cosLat), LAT + RK / 111];

// ① 报告（含 waterFeaturesList 的 path + source）
const rep = await fetch(`${BASE}/api/fengshui/yin`, {
  method: 'POST', headers: auth,
  body: JSON.stringify({ latitude: LAT, longitude: LNG, radiusKm: RK, bbox }),
}).then((r) => r.json());
const det = rep.results?.[0]?.details ?? {};
const list = det.waterFeaturesList ?? [];

/**
 * ② DEM（与引擎同源：Copernicus）。
 * **注意：这是 GET + query**（`west/south/east/north/width/height`），不是 POST+body ——
 * B4164 首版写成 POST 拿到 404 `Not Found`（8ms），与"端点挂了"完全不同的信号。
 * 返回：`{ ok, bbox, width, height, elevations[], validRate, coverage, cache }`。
 */
/**
 * B4168 — **分辨率必须可调**：实测同一地块（秦始皇陵）主脉分位
 * 在新脚本（128² Copernicus 重采样）是 **0.316**，而 3D 探针（176² 引擎 DEM）是 **0.995**。
 * ⇒ "分位判据"对 DEM 分辨率敏感，**比较不同工具/不同分辨率的结果是没有意义的**。
 * 默认提到 256（重采样损失更小）。
 */
const GRID = arg('--grid', 256);
const q = new URLSearchParams({
  west: String(bbox[0]), south: String(bbox[1]), east: String(bbox[2]), north: String(bbox[3]),
  width: String(GRID), height: String(GRID),
});
const dem = await fetch(`${BASE}/api/dem/copernicus?${q}`, { headers: auth }).then((r) => r.json()).catch(() => null);

if (!dem || !dem.ok || !Array.isArray(dem.elevations)) {
  console.log(JSON.stringify({ error: 'DEM 不可用', status: dem?.ok, keys: dem ? Object.keys(dem) : null, detail: dem?.error ?? null }));
  process.exit(3);
}

const data = dem.elevations;
const width = dem.width;
const height = dem.height;
const demBbox = dem.bbox ?? bbox;
const [minLng, minLat, maxLng, maxLat] = demBbox;

/** 双线性采样（与前端同一口径：经纬度 → 网格坐标 → 双线性） */
function sampleElev(lat, lng) {
  const x = ((lng - minLng) / (maxLng - minLng)) * (width - 1);
  const y = ((maxLat - lat) / (maxLat - minLat)) * (height - 1);
  if (!(x >= 0 && x <= width - 1 && y >= 0 && y <= height - 1)) return null;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(width - 1, x0 + 1), y1 = Math.min(height - 1, y0 + 1);
  const fx = x - x0, fy = y - y0;
  const v = (r, c) => (Number.isFinite(data[r * width + c]) ? data[r * width + c] : null);
  const a = v(y0, x0), b = v(y0, x1), c2 = v(y1, x0), d = v(y1, x1);
  if ([a, b, c2, d].some((q) => q === null)) return null;
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c2 * (1 - fx) + d * fx) * fy;
}

// 全体高程分布（用于分位）
const all = [];
for (let i = 0; i < data.length; i++) if (Number.isFinite(data[i])) all.push(data[i]);
all.sort((a, b) => a - b);
const pctOf = (e) => {
  if (e === null || all.length === 0) return null;
  let lo = 0, hi = all.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (all[mid] < e) lo = mid + 1; else hi = mid; }
  return lo / (all.length - 1);
};

/**
 * B4166 — **同族普查：龙脉「走山脊」判据（>0.60）是否也有适用域？**
 * B4102 测得秦始皇陵（hilly）主脉 0.995 ⇒ 山龙成立；
 * 但**平原的龙脉是"水龙"**（以水定龙，`veinType: '水龙'`）—— 它不该走山脊。
 * ⇒ 与 B4164 同族：**按 `veinType` 分层**才算公平。
 */
const veins = (det.dragonVeins ?? []).map((v) => {
  const pts = (v.path ?? []).map(([la, ln]) => sampleElev(la, ln)).filter((x) => x !== null);
  const pcts = pts.map(pctOf).filter((x) => x !== null);
  const mean = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null;
  return { level: v.level, veinType: v.veinType ?? 'unknown', n: pcts.length, meanPct: mean };
});
/**
 * **必须按 `level` 分层**（B4166 首版踩的坑）：
 * 首版只按 `veinType` 分层，得到苏州"山龙 34 条 0.543" ⇒ 判"不走山脊"。
 * 但那 34 条含**支脉与砂**（`level: branch/sand`）—— 它们本来就不走山脊。
 * B4102 的 0.995 是**主脉**（`level: main`）单独算的。
 * ⇒ 判据的对象是 `main`，其余只作参考。
 */
const by = (pred) => {
  const arr = veins.filter(pred);
  const vals = arr.map((v) => v.meanPct).filter((x) => x !== null);
  return { count: arr.length, meanPct: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null };
};
const veinSummary = {
  'main(山龙)': by((v) => v.level === 'main' && v.veinType === '山龙'),
  'main(水龙)': by((v) => v.level === 'main' && v.veinType === '水龙'),
  'branch': by((v) => v.level === 'branch'),
  'sand': by((v) => v.level === 'sand'),
};
// 山龙**主脉**应 > 0.60（走山脊）；水龙不适用
const mainMountain = veinSummary['main(山龙)'];
const mountainOk = mainMountain.meanPct == null ? null : mainMountain.meanPct > 0.60;

const rows = list.map((w) => {
  const pts = (w.path ?? []).map(([la, ln]) => sampleElev(la, ln)).filter((v) => v !== null);
  const pcts = pts.map(pctOf).filter((v) => v !== null);
  const mean = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null;
  return { flowType: w.flowType, source: w.source ?? 'unknown', n: pcts.length, meanPct: mean };
});

const bySrc = {};
for (const r of rows) (bySrc[r.source] ??= []).push(r);
const summary = Object.fromEntries(Object.entries(bySrc).map(([k, arr]) => {
  const vals = arr.map((r) => r.meanPct).filter((v) => v !== null);
  return [k, { count: arr.length, meanPct: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null }];
}));

const out = {
  at: new Date().toISOString(), batch: 'B4164',
  site: { lat: LAT, lng: LNG, radiusKm: RK, terrain: rep.terrainType, overall: rep.overallScore },
  dem: { width, height, bbox: demBbox, valid: all.length },
  breakdown: det.waterSourceBreakdown ?? null,
  summary,
  // 判据：dem_inferred 应 < 0.40
  demInferredOk: summary['dem_inferred']?.meanPct == null ? null : summary['dem_inferred'].meanPct < 0.40,
  // B4166：龙脉按 level+veinType 分层（山龙**主脉** >0.60 走山脊；水龙不适用）
  veinSummary,
  mountainOk,
  /**
   * B4167 — **数据质量随结果一起留档**（同 B4108 的 `dataQuality`）。
   *
   * 实测：本脚本对秦始皇陵曾返回 `dragonVeins = null`，而间隔 3s 直接查同一地块两次都是 **20 条**
   * （`main 1 / branch 15 / sand 4`，`degraded=false`）⇒ 那次 null 是**连续请求撞 OSM 冷却**的瞬时降级，
   * 不是龙脉提取不稳定。把 `degraded` 显式写出来，下次看到 null 就不会误判。
   */
  dataQuality: {
    osmDegraded: !!det.osmDegraded,
    osmDegradedDetail: det.osmDegradedDetail ?? null,
    demSource: det.osmTimings?.demSource ?? null,
    demSynthetic: !!det.osmTimings?.demSynthetic,
    veinsCount: (det.dragonVeins ?? []).length,
    waterListCount: list.length,
  },
  rows,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1), 'utf8');
console.log(JSON.stringify({ site: out.site, breakdown: out.breakdown, water: summary, demInferredOk: out.demInferredOk, veinSummary, mountainOk, dataQuality: out.dataQuality }));
