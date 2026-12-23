#!/usr/bin/env node
/**
 * B4784 —— 武夷山「明堂不纳气」硬否决：**是地形事实，还是粗 DEM 伪影？**
 *
 * 背景（B4161 B③ 挂账）：「山区明堂'不纳气'是否过严」长期无数据裁定。
 * B4065 的教训是"用 1km 的尺子量 10km 的格局"，所以先验"是不是分辨率问题"。
 *
 * 做法：同一坐标跑 1km / 2km 两档（DEM 原生 30m，1km 档 67×67、2km 档 133×133），
 * 记录 `mingTang` 的面积/开阔度/坡度与 `resolved`。
 *
 * 退出码：0 采集完成；1 读数与预期不符（判据可能变了）；3 不适用（无报告）。
 */
import fs from 'node:fs';
import { installOfflineProbeAuth, resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4784_wuyishan_mingtang.json';
const LAT = 27.73;
const LNG = 117.67;
installOfflineProbeAuth();
const { token } = await resolveProbeToken({ base: BASE, deviceId: 'probe-b4784', modules: ['fengshui', 'mingli'] });

const rows = [];
for (const r of [1, 2]) {
  const halfLat = r / 111;
  const halfLng = r / (111 * Math.cos((LAT * Math.PI) / 180));
  const bbox = [LNG - halfLng, LAT - halfLat, LNG + halfLng, LAT + halfLat];
  const res = await fetch(`${BASE}/api/fengshui/yin`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'x-probe': '1', 'x-probe-name': 'probe-b4784' },
    body: JSON.stringify({ latitude: LAT, longitude: LNG, radiusKm: r, bbox }),
  });
  const j = await res.json().catch(() => ({}));
  const d = j?.results?.[0]?.details ?? {};
  const mt = d.bestPoints?.[0]?.features?.mingTang ?? d.mingTang ?? null;
  rows.push({
    radiusKm: r,
    dem: d.dem ? { width: d.dem.width, height: d.dem.height, resolution: d.dem.resolution } : null,
    mingTang: mt,
    vetoReasons: d.bestPoints?.[0]?.veto?.reasons ?? [],
    overall: j?.results?.[0]?.score ?? null,
  });
}
const out = { at: new Date().toISOString(), site: '武夷山', lat: LAT, lng: LNG, rows };
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));

if (rows.every((x) => !x.mingTang)) { console.error('PROBE SKIP: 无明堂数据'); process.exit(3); }
// 判据：两档都必须 resolved 且 openness 为 0（"地形事实"），否则说明判据变了、本台账要重写
const bad = rows.filter((x) => !x.mingTang?.resolved || x.mingTang?.openness !== 0);
if (bad.length) { console.error(`✗ 读数与台账不符：${JSON.stringify(bad.map((b) => b.mingTang))}`); process.exit(1); }
console.log('✅ 两档均 resolved 且 openness=0（地形事实，非分辨率伪影）');
