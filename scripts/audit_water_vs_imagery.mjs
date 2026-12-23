/**
 * B4346 —— **水系与卫星影像的一致性审计**（按 `source` 分组算"命中水体像素"的比例）
 *
 * 动机：用户反复说"水系不准确"。此前只能靠肉眼看截图。这里把它变成一个数：
 * 取 `/api/fengshui/yin` 报告里的 `details.waterFeaturesList`（每条带 `path` 与 `source`），
 * 在每条折线中点处采样卫星瓦片像素（z16，5×5 平均），判断该处是否"像水体"：
 *   - 亮度低（< 110）且 **蓝 ≥ 红**（水/阴影）；或
 *   - (g + b) / r > 1.25（偏青蓝的湿地区域）。
 * 输出：`osm` / `dem_inferred` 两组各自的命中率 + 样本数（**样本不足要明说**）。
 *
 * 用法：node scripts/audit_water_vs_imagery.mjs [--lat 34.3817 --lng 109.2785 --radius 10 --max 60]
 * 依赖：本机生产实例（:3000）+ 探针账号；输出落 docs/evidence/_tmp_b4346_water_imagery.json
 */
import fs from 'node:fs';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { evidenceDir } from './lib/out_path.mjs';   // B5576：证据目录可覆盖（测试不写仓库）
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份
installOfflineProbeAuth();

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const LAT = Number(arg('lat', '34.3817'));
const LNG = Number(arg('lng', '109.2785'));
const RADIUS = Number(arg('radius', '10'));
const MAX = Number(arg('max', '60'));
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const Z = 16;

const lon2x = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const lat2y = (la, z) => { const r = (la * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z; };

const tiles = new Map();
async function tilePng(z, x, y) {
  const key = `${z}/${x}/${y}`;
  if (tiles.has(key)) return tiles.get(key);
  const r = await fetch(`${BASE}/api/tiles/satellite/${z}/${x}/${y}.png`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) { tiles.set(key, null); return null; }
  const ct = r.headers.get('content-type') || '';
  const buf = new Uint8Array(await r.arrayBuffer());
  const img = ct.includes('png') ? PNG.sync.read(Buffer.from(buf)) : jpeg.decode(Buffer.from(buf), { useTArray: true });
  tiles.set(key, img);
  return img;
}

function sampleAt(img, px, py) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const X = Math.min(img.width - 1, Math.max(0, Math.round(px) + dx));
    const Y = Math.min(img.height - 1, Math.max(0, Math.round(py) + dy));
    const i = (img.width * Y + X) * 4;
    r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++;
  }
  return { r: r / n, g: g / n, b: b / n };
}
/**
 * B4346b —— 判据**按对照分布标定**，不是拍脑袋。
 *
 * 首版用"亮度<110 且 b≥r−4" ⇒ 同 bbox 的**随机对照点也 100% 命中**（判据没有鉴别力，结果全是噪声）。
 * 实测对照（120 点随机地形）分布：`b−r` p50=−5 / **p99=+6** / max=+23；`b−g` p50=−22 / p90=−8。
 * ⇒ 取 `b−r ≥ 10`（高于 p99）且 `b ≥ g−2`：对照期望 ≈0–2%，水体像素（真正偏蓝）才可能过。
 */
const looksWater = ({ r, g, b }) => (b - r >= 10) && (b >= g - 2);

async function main() {
  // 登录（探针账号）
  const lg = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { ...probeHeaders('b5169-audit_water_vs_imagery'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4346' }),
  });
  if (!lg.ok) throw new Error(`login ${lg.status}`);
  const { token } = await lg.json();

  const body = { latitude: LAT, longitude: LNG, radiusKm: RADIUS, schools: ['xingshi'] };
  const rep = await fetch(`${BASE}/api/fengshui/yin`, {
    method: 'POST',
    headers: { ...probeHeaders('b5169-audit_water_vs_imagery'), 'Content-Type': 'application/json', Authorization: `Bearer ${token }` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180000),
  });
  if (!rep.ok) throw new Error(`yin ${rep.status}`);
  const j = await rep.json();
  const det = (j.results?.[0]?.details) ?? {};
  const list = (det.waterFeaturesList ?? []).filter((w) => Array.isArray(w.path) && w.path.length > 0);

  const out = { at: new Date().toISOString(), lat: LAT, lng: LNG, radiusKm: RADIUS, z: Z, total: list.length, groups: {} };
  let sampled = 0;
  for (const w of list) {
    if (sampled >= MAX) break;
    const mid = w.path[Math.floor(w.path.length / 2)];
    const lat = Array.isArray(mid) ? mid[0] : null;
    const lng = Array.isArray(mid) ? mid[1] : null;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const x = Math.floor(lon2x(lng, Z)), y = Math.floor(lat2y(lat, Z));
    const px = (lon2x(lng, Z) - x) * 256, py = (lat2y(lat, Z) - y) * 256;
    const img = await tilePng(Z, x, y).catch(() => null);
    if (!img) continue;
    sampled += 1;
    const px1 = sampleAt(img, px, py);
    const src = w.source === 'osm' ? 'osm' : 'dem_inferred';
    const g = (out.groups[src] ??= { n: 0, hit: 0, samples: [] });
    g.n += 1;
    const hit = looksWater(px1);
    if (hit) g.hit += 1;
    if (g.samples.length < 5) g.samples.push({ lat: +lat.toFixed(5), lng: +lng.toFixed(5), r: Math.round(px1.r), g: Math.round(px1.g), b: Math.round(px1.b), hit });
  }
  /**
   * **对照校准（必须做）**：在同 bbox 内随机取 `MAX/2` 个点，用**同一个** `looksWater` 判据。
   * 若对照命中率也很高 ⇒ 判据没有鉴别力，本审计的"命中率"就是噪声。实测首版就是 100%/100%（假结果）。
   */
  {
    const bbox = det.bbox ?? null;
    const latSpan = bbox ? Math.abs(bbox[3] - bbox[1]) : (RADIUS / 111.32) * 2;
    const lngSpan = bbox ? Math.abs(bbox[2] - bbox[0]) : latSpan;
    const ctrl = { n: 0, hit: 0 };
    for (let i = 0; i < Math.floor(MAX / 2); i++) {
      const lat = LAT + (Math.random() - 0.5) * latSpan;
      const lng = LNG + (Math.random() - 0.5) * lngSpan;
      const x = Math.floor(lon2x(lng, Z)), y = Math.floor(lat2y(lat, Z));
      const img = await tilePng(Z, x, y).catch(() => null);
      if (!img) continue;
      const px1 = sampleAt(img, (lon2x(lng, Z) - x) * 256, (lat2y(lat, Z) - y) * 256);
      ctrl.n += 1;
      if (looksWater(px1)) ctrl.hit += 1;
    }
    out.control = { n: ctrl.n, hit: ctrl.hit, rate: ctrl.n ? Math.round((ctrl.hit / ctrl.n) * 100) : null };
  }
  out.sampled = sampled;
  for (const [k, g] of Object.entries(out.groups)) out.groups[k] = { n: g.n, hit: g.hit, rate: g.n ? Math.round((g.hit / g.n) * 100) : null, samples: g.samples };
  /**
   * B4346c —— **鉴别力判定（不打印无意义的命中率）**。
   *
   * 实测两种情况都出现过：
   *  - 宽判据（亮度<110 且 b≥r−4）⇒ 对照 **100%**、水体也是 100% ⇒ 判据把地形当水；
   *  - 严判据（`b−r ≥ 10`，取自对照 p99）⇒ 对照 **0%**、水体也 **0%** ⇒ 该影像里河道多为浑水/灰色，
   *    RGB 三通道没有可区分的"水色"。
   * ⇒ 只要「对照命中率 > 10%」或「两组水体命中率都为 0」，本次审计**没有鉴别力**：
   *   `process.exit(3)`（不适用），并在证据里写清原因。**不许把 0%/100% 当结论。**
   */
  const ctrlRate = out.control?.rate ?? null;
  const rates = Object.values(out.groups).map((g) => g.rate).filter((v) => typeof v === 'number');
  const noPower = (ctrlRate !== null && ctrlRate > 10) || (rates.length > 0 && rates.every((r) => r === 0));
  out.discriminative = !noPower;
  out.noPowerReason = noPower
    ? (ctrlRate !== null && ctrlRate > 10
      ? `对照点命中率 ${ctrlRate}%（>10%）⇒ 判据把地形当水体`
      : '所有水体组命中率均为 0% ⇒ 该影像里没有可区分的"水色"（浑水/低分辨率）')
    : null;
  const evDir = evidenceDir('B4346_EVIDENCE_DIR');
  fs.mkdirSync(evDir, { recursive: true });
  fs.writeFileSync(evDir + '/_tmp_b4346_water_imagery.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify({
    sampled, control: out.control,
    groups: Object.fromEntries(Object.entries(out.groups).map(([k, v]) => [k, { n: v.n, hit: v.hit, rate: v.rate }])),
    discriminative: out.discriminative, noPowerReason: out.noPowerReason,
  }));
  if (noPower) {
    console.error(`・ 不适用（exit 3）：${out.noPowerReason}`);
    process.exit(3);
  }
}
main().catch((e) => { console.error('✗', e.message); process.exit(1); });
