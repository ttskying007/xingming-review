/**
 * B4295 探针：**用真 DEM** 复现"城区 40 秒分析"（合成地形会掩盖问题，见 B4294）
 *
 * 步骤：
 *   1. `GET /api/dem/copernicus?west/south/east/north/width/height` 取真 DEM（WGS84，与引擎同源）；
 *   2. 转成 `DEMGrid`（`data` → Float32Array）喂 `analyzeYinHouse(input, dem)`；
 *   3. 期间 `setInterval(50ms)` 采样事件循环延迟；输出 phases + 工作量（B4294 的四个数）。
 *
 * exit 0 = 取到真 DEM 且统计完成（**不设性能断言**：本探针目的是取证，不是门禁）；
 * exit 1 = 取 DEM 失败/计算异常；exit 3 = 不适用（服务未起/无 playwright 依赖时不适用）。
 */
import fs from 'fs';
import http from 'http';

const argOf = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const LAT = Number(argOf('lat', 39.9075));
const LNG = Number(argOf('lng', 116.3972));
const HALF_KM = Number(argOf('half', 2));      // 半宽（km），4km 跨度 ⇒ 2
const N = Number(argOf('n', 148));

const degPerKmLat = 1 / 111.32;
const dLat = HALF_KM * degPerKmLat;
const dLng = HALF_KM * degPerKmLat / Math.cos((LAT * Math.PI) / 180);
const bbox = [LNG - dLng, LAT - dLat, LNG + dLng, LAT + dLat];

const getJson = (p) => new Promise((res, rej) => {
  const req = http.get('http://127.0.0.1:3000' + p, (r) => {
    let d = ''; r.on('data', (c) => (d += c));
    r.on('end', () => { try { res({ status: r.statusCode, json: JSON.parse(d) }); } catch (e) { rej(new Error('非 JSON 响应: ' + d.slice(0, 200))); } });
  });
  req.on('error', rej);
  req.setTimeout(30000, () => { req.destroy(); rej(new Error('DEM 请求超时')); });
});

const q = `?west=${bbox[0]}&south=${bbox[1]}&east=${bbox[2]}&north=${bbox[3]}&width=${N}&height=${N}`;
let demRes;
try {
  demRes = await getJson('/api/dem/copernicus' + q);
} catch (e) {
  console.error('❌ 取 DEM 失败：' + e.message);
  process.exit(3);
}
const body = demRes.json || {};
if (demRes.status !== 200 || !Array.isArray(body.elevations)) {
  console.error('❌ DEM 响应不可用：status=' + demRes.status + ' keys=' + Object.keys(body).join(','));
  process.exit(3);
}

const { analyzeYinHouse } = await import('../src/engine/fengshui/yin/index.ts');

const dem = {
  width: body.width ?? N,
  height: body.height ?? N,
  data: Float32Array.from(body.elevations),
  bbox: body.bbox ?? bbox,
  resolution: body.resolution ?? (HALF_KM * 2000) / N,
  metadata: { source: body.source, coverage: body.coverage },
};

const probes = [];
const timer = setInterval(() => probes.push(Date.now()), 50);
const t0 = Date.now();
let report;
try {
  report = await analyzeYinHouse(
    { latitude: LAT, longitude: LNG, radiusKm: HALF_KM, schools: ['xingshi'] },
    dem,
    () => {},
  );
} catch (e) {
  clearInterval(timer);
  console.error('❌ 分析失败：' + (e?.message || e));
  process.exit(1);
}
const totalMs = Date.now() - t0;
clearInterval(timer);
const gaps = []; let prev = t0;
for (const t of probes) { gaps.push(t - prev); prev = t; }
gaps.push(Date.now() - prev);

const det = report?.results?.[0]?.details ?? {};
const t = det.osmTimings ?? {};
const out = {
  input: { LAT, LNG, HALF_KM },
  dem: { source: body.source, width: dem.width, height: dem.height, resolution: dem.resolution, coverage: body.coverage },
  totalMs,
  maxGapMs: Math.max(...gaps),
  phases: {
    demMs: t.demMs, terrainMs: t.terrainMs, osmMs: t.osmMs, analysisMs: t.analysisMs,
    candidates: t.candidates, evaluatedPoints: t.evaluatedPoints, veins: t.veins,
    analysisPerPointMs: t.analysisPerPointMs,
    passageMs: t.passageMs, passageEvidenceCount: t.passageEvidenceCount,
  },
};
fs.mkdirSync('docs/evidence', { recursive: true });
fs.writeFileSync('docs/evidence/_tmp_b4295_yin_real_dem.json', JSON.stringify(out, null, 2), 'utf8');
console.log(JSON.stringify(out));
process.exit(0);
