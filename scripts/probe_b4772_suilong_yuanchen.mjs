#!/usr/bin/env node
/**
 * B4772 —— 随龙水 / 元辰水 **真实引擎 + 真实 DEM** 端到端证据。
 *
 * 为什么单独一个探针：2D 面板探针（`probe_b4642`）走的是"历史名墓"的 20km bbox，
 * 该地块主脉沿线没有平行贴身水体 ⇒ 两条都是「无合格水体」（0），无法证明"有数据时会画"。
 * 本探针用 **radiusKm 路径（无 bbox）** 取同一座陵的 2km 尺度：该尺度下主脉与渭河支流平行贴身，
 * 两条判据都能命中（实测 `suiLong true / yuanChen true`）。
 *
 * 退出码：0 采集完成；1 引擎未产出（判据失效）；3 不适用（无报告/无主脉）。
 */
import fs from 'node:fs';
import { installOfflineProbeAuth, resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4772_suilong_yuanchen.json';
installOfflineProbeAuth();
const { token } = await resolveProbeToken({ base: BASE, deviceId: 'probe-b4772', modules: ['fengshui', 'mingli'] });

const res = await fetch(`${BASE}/api/fengshui/yin`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'x-probe': '1', 'x-probe-name': 'probe-b4772' },
  // 与 2D 面板探针同一座陵，但走 radius 路径（2km 尺度）
  body: JSON.stringify({ latitude: 34.3814, longitude: 109.2542, radiusKm: 2, facing: 180 }),
});
const json = await res.json().catch(() => ({}));
const det = json?.results?.[0]?.details ?? {};
const main = (det.dragonVeins || []).find((v) => v.level === 'main');
const out = {
  at: new Date().toISOString(),
  status: res.status,
  buildId: json?.buildId ?? null,
  waterFeatures: (det.waterFeaturesList || []).length,
  veinPoints: main?.path?.length ?? 0,
  suiLongWater: det.suiLongWater ?? null,
  yuanChenWater: det.yuanChenWater ?? null,
  /** B4775：报告正文（recommendations）必须同源 —— 否则"地图有、报告没有" */
  recommendations: (json?.results?.[0]?.recommendations ?? []).filter((x) => /随龙水|元辰水/.test(x)),
  ok: Boolean(det.suiLongWater && det.yuanChenWater),
};
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));

if (!main) process.exit(3);
if (out.ok && out.recommendations.length < 2) {
  console.error('✗ recommendations 未包含随龙水/元辰水（地图与报告不同源）');
  process.exit(1);
}
if (!out.ok) {
  console.error('✗ 引擎未产出随龙水/元辰水（判据可能失效）');
  process.exit(1);
}
console.log('✅ 随龙水 / 元辰水均产出（真实 DEM + 真实引擎）');
