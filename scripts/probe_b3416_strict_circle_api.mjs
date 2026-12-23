/**
 * B3416 实机探针：strict 寻穴范围（小圆）在**生产产物**里的端到端行为
 *
 * 背景：B3416 把 strict 圆约束收口到 generateXueCandidates 返回前（回退采样/坡度兜底
 * 不再漏出圆外候选）。副作用是「小圆可能 0 候选」——必须确认报告组装不 500、
 * 返回的 bestPoints 全部在圆内（若为空则给出零穴兜底字段）。
 *
 * 用法：
 *   PORT=3100 NODE_ENV=production node dist/server.cjs      # 先起生产产物
 *   PROBE_BASE=http://127.0.0.1:3100 node scripts/probe_b3416_strict_circle_api.mjs
 *   （输出：stdout JSON；Windows 控制台建议重定向到 UTF-8 文件）
 */
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3100';
const OUT = process.env.PROBE_OUT || '_tmp_b3416_strict_api.json';
const ACCOUNT = { identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3416' };
const SITE = { latitude: 34.3812, longitude: 109.2545 }; // 秦始皇陵（山地参照点，历次探针基线）
const kLat = 110540, kLng = 111320 * Math.cos((SITE.latitude * Math.PI) / 180);
const distM = (lat, lng) => Math.hypot((lat - SITE.latitude) * kLat, (lng - SITE.longitude) * kLng);

// 合成 DEM（1.2km 见方，10m 格，中央南北脊线）——服务端无 DEM 时会走降级路径，
// 探针必须自带 DEM 才能验证「零穴报告组装」这段真实链路（真实客户端也是自己取 DEM 再上传）。
const DEM = (() => {
  const W = 120, H = 120, RES = 10;
  const bbox = [
    SITE.longitude - (W / 2) * RES / kLng, SITE.latitude - (H / 2) * RES / kLat,
    SITE.longitude + (W / 2) * RES / kLng, SITE.latitude + (H / 2) * RES / kLat,
  ];
  const data = new Array(W * H);
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) data[r * W + c] = 100 + Math.abs(c - W / 2) * 1.2;
  return { width: W, height: H, data, bbox, resolution: RES };
})();

const login = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { ...probeHeaders('b5169-probe_b3416_strict_circle_ap'), 'Content-Type': 'application/json' },
  body: JSON.stringify(ACCOUNT),
});
if (!login.ok) {
  console.error(`登录失败 HTTP ${login.status}`);
  process.exit(1);
}
const { token } = await login.json();
if (!token) {
  console.error('登录无 token');
  process.exit(1);
}

const runCase = async (radiusKm, mode) => {
  const t0 = Date.now();
  const resp = await fetch(`${BASE}/api/fengshui/yin`, {
    method: 'POST',
    headers: { ...probeHeaders('b5169-probe_b3416_strict_circle_ap'), 'Content-Type': 'application/json', Authorization: `Bearer ${token }` },
    body: JSON.stringify({
      ...SITE,
      searchRadiusKm: radiusKm,
      searchRangeMode: mode,
      facing: 180,
      dem: DEM,
    }),
    signal: AbortSignal.timeout(240000),
  });
  const text = await resp.text();
  let report = null;
  try {
    report = JSON.parse(text);
  } catch {
    return { radiusKm, mode, status: resp.status, ok: false, reason: 'JSON 解析失败', bodyHead: text.slice(0, 300) };
  }
  if (!resp.ok) {
    return { radiusKm, mode, status: resp.status, ok: false, reason: report.error || 'HTTP 失败' };
  }
  // 报告结构：bestPoints/searchRange 位于各门派 SchoolResult.details（峦头派为主），非顶层
  const schoolDetails = Array.isArray(report.results)
    ? report.results.map((r) => r?.details ?? {}).filter(Boolean)
    : [];
  const mainDetails = schoolDetails.find((d) => Array.isArray(d.bestPoints)) ?? schoolDetails[0] ?? {};
  const points = Array.isArray(mainDetails.bestPoints) ? mainDetails.bestPoints : [];
  const dists = points.map((p) => Math.round(distM(p.coordinates[0], p.coordinates[1])));
  const outside = dists.filter((d) => d > radiusKm * 1000 + 1);
  // strict：必须无圆外候选；prefer：允许出界（只要求 200 + 报告字段齐全）
  // 零穴用例（≤10m 圆）：必须 200 且 searchRange.noCave === true（不得 500 / 不得显示「出界 0m」）
  const noCave = mainDetails.searchRange?.noCave ?? null;
  const expectsNoCave = mode === 'strict' && radiusKm <= 0.01;
  const okByMode = mode === 'strict' ? outside.length === 0 && (!expectsNoCave || noCave === true) : true;
  return {
    radiusKm,
    mode,
    status: resp.status,
    ok: okByMode,
    ms: Date.now() - t0,
    candidateCount: points.length,
    maxDistM: dists.length ? Math.max(...dists) : null,
    outside,
    xueFilterStats: mainDetails.xueFilterStats ?? null,
    hasSearchRange: !!mainDetails.searchRange,
    searchRange: mainDetails.searchRange ?? null,
    noCave,
    terrainType: report.terrainType ?? null,
    demSource: mainDetails.demSource ?? null,
    plainDragon: mainDetails.plainDragon?.form ?? null,
    disclaimer: mainDetails.lowResCaveat ? 'lowResCaveat' : null,
    reportKeys: Object.keys(report).slice(0, 24),
    detailsKeys: Object.keys(mainDetails).slice(0, 24),
  };
};

const results = [];
for (const [radiusKm, mode] of [[0.005, 'strict'], [0.05, 'strict'], [0.2, 'strict'], [0.05, 'prefer']]) {
  results.push(await runCase(radiusKm, mode));
}
const ok = results.every((r) => r.ok);
const payload = { base: BASE, site: SITE, ok, results };
writeFileSync(OUT, JSON.stringify(payload, null, 1), 'utf8');
console.log(JSON.stringify(payload));
process.exit(ok ? 0 : 1);
