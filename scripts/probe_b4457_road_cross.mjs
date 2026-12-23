#!/usr/bin/env node
/**
 * B4457 —— 道路 OSM × 影像交叉校验的**真机取证**
 *
 * 为什么要有这个探针：单测只能证明"函数四态映射对、接线字符串在"，不能证明
 * ①`/api/imagery/analyze` 真的给出 `roads.totalSegments`；②引擎真的把它读成 `details.roadCrossValidation`；
 * ③`recommendations` 真的带上那一行（面板与导出都渲染该通道）。
 *
 * 判据（任一不满足 ⇒ exit 1）：
 *   ① 每个点位都有 `roadCrossValidation`（不是 null/undefined）；
 *   ② `osmRoads` 与 `details.osmRoads.length` 一致（证"目录里数出来的就是报告里那批"）；
 *   ③ `imagerySegments` 与影像接口的 `roads.totalSegments` 一致（证"读的是那个字段"）；
 *   ④ 状态与阈值自洽（用同一判据复算一遍）；
 *   ⑤ `both_sparse` 之外必须能在 `recommendations` 找到「道路交叉校验」；
 * 缺影像/缺字段 ⇒ 记 null 并 `exit 3`（**不适用**，不当失败，也不冒充成功）。
 *
 * 用法：node scripts/probe_b4457_road_cross.mjs [--lat 34.4427 --lng 108.9410 --radius 2]
 *      `PROBE_OUT` 覆盖证据路径；`PROBE_BASE` 覆盖服务地址；`--json` 只打 JSON。
 */
import fs from 'node:fs';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const args = process.argv.slice(2);
const pick = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const BASE = process.env.PROBE_BASE || pick('--url', 'http://127.0.0.1:3000');
const AS_JSON = args.includes('--json');
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4457_road_cross.json';

/** 三类地块：乡村（汉阳陵）、城区（西安钟楼）、林区（秦岭）—— 期望分别覆盖 confirm/部分/稀疏 */
const SITES = (() => {
  const lat = pick('--lat', null);
  const lng = pick('--lng', null);
  if (lat && lng) return [['指定点位', Number(lat), Number(lng)]];
  return [
    ['汉阳陵', 34.4427, 108.9410],
    ['西安钟楼', 34.2608, 108.9539],
    ['秦岭林区', 33.9500, 108.8500],
  ];
})();
const RADIUS = Number(pick('--radius', '2'));

const recomputeStatus = (osm, seg) => {
  if (seg === null) return null;
  if (osm > 0 && seg >= 3) return 'confirm';
  if (osm > 0 && seg > 0 && seg < 3) return 'partial';
  if (osm > 0 && seg === 0) return 'osm_only';
  if (osm === 0 && seg >= 10) return 'imagery_only';
  return 'both_sparse';
};

async function login() {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: process.env.PROBE_USER || '13800002700',
      password: process.env.PROBE_PASS || 'Probe2757#ok',
      deviceId: 'probe-b4457',
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error(`login ${r.status}`);
  const j = await r.json();
  if (!j.token) throw new Error('login 未返回 token');
  return j.token;
}

async function main() {
  const token = await login();
  const rows = [];
  const problems = [];
  let notApplicable = 0;

  for (const [name, lat, lng] of SITES) {
    const qs = new URLSearchParams({ lat: String(lat), lng: String(lng), zoom: '17', grid: '3' });
    const imgRes = await fetch(`${BASE}/api/imagery/analyze?${qs}`, { signal: AbortSignal.timeout(180000) });
    const imagery = imgRes.ok ? await imgRes.json() : null;
    const segFromImagery = (() => {
      const v = imagery?.roads?.totalSegments;
      return typeof v === 'number' && Number.isFinite(v) ? v : null;
    })();

    const yinRes = await fetch(`${BASE}/api/fengshui/yin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'x-probe': '1' },
      body: JSON.stringify({
        latitude: lat, longitude: lng, radiusKm: RADIUS, schools: ['xingshi'],
        imageryAnalysis: imagery ?? undefined,
      }),
      signal: AbortSignal.timeout(240000),
    });
    const yin = yinRes.ok ? await yinRes.json() : null;
    const details = yin?.results?.[0]?.details ?? {};
    const recs = (yin?.results?.[0]?.recommendations ?? []).filter((s) => typeof s === 'string');
    const rcv = details.roadCrossValidation ?? null;
    const osmLen = Array.isArray(details.osmRoads) ? details.osmRoads.length : null;
    const rec = recs.find((s) => s.includes('道路交叉校验')) ?? null;

    const osmDegraded = details.osmDegraded === true;
    const osmFailedParts = Array.isArray(details.osmFailedParts) ? details.osmFailedParts : [];
    const roadsFetchFailed = osmDegraded && (osmFailedParts.includes('道路') || osmFailedParts.includes('全部'));
    const row = {
      name, lat, lng, radiusKm: RADIUS,
      imageryStatus: imgRes.status, imagerySegments: segFromImagery,
      yinStatus: yinRes.status, osmRoadsInReport: osmLen,
      osmDegraded, osmFailedParts,
      roadCross: rcv, recommendation: rec,
      expectStatus: roadsFetchFailed ? 'osm_unavailable' : recomputeStatus(osmLen ?? 0, segFromImagery),
    };
    rows.push(row);

    if (!yinRes.ok) problems.push(`${name}: /api/fengshui/yin ${yinRes.status}`);
    else if (!rcv) { notApplicable += 1; problems.push(`${name}: 无 roadCrossValidation（影像缺失？imagerySegments=${segFromImagery}）`); }
    else {
      if (rcv.osmRoads !== osmLen) problems.push(`${name}: osmRoads ${rcv.osmRoads} ≠ details.osmRoads.length ${osmLen}`);
      if (rcv.imagerySegments !== segFromImagery) problems.push(`${name}: imagerySegments ${rcv.imagerySegments} ≠ 影像接口 ${segFromImagery}`);
      if (rcv.status !== row.expectStatus) problems.push(`${name}: 状态 ${rcv.status} ≠ 复算 ${row.expectStatus}`);
      if (rcv.status !== 'both_sparse' && !rec) problems.push(`${name}: ${rcv.status} 但 recommendations 无「道路交叉校验」`);
      // 通道降级时**不许**说成"地图没有路"（B4197 三态：没抓到 ≠ 没有）
      if (osmDegraded && rcv.status === 'imagery_only' && osmFailedParts.length === 0) {
        problems.push(`${name}: osmDegraded 但 FailedParts 为空，无法归因`);
      }
    }
  }

  const out = {
    at: new Date().toISOString(),
    base: BASE,
    engineCacheVersionHint: 'bump 54（B4457）',
    rows,
    problems,
    notApplicable,
    ok: problems.length === 0,
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1));

  if (AS_JSON) console.log(JSON.stringify(out, null, 1));
  else {
    for (const r of rows) {
      const rc = r.roadCross;
      console.log(`${r.name}: 影像 ${r.imagerySegments} 段 / OSM ${r.osmRoadsInReport} 条 ⇒ ${rc ? rc.status : 'null'}` +
        `（OSM 降级=${r.osmDegraded} 失败部件=[${r.osmFailedParts.join(',')}]）`);
      if (rc) console.log(`   ${rc.note}`);
      if (r.recommendation) console.log(`   建议行：${r.recommendation}`);
    }
    console.log(`\n证据：${OUT}`);
    if (problems.length) { console.log(`\n❌ 问题 ${problems.length}：`); for (const p of problems) console.log('  - ' + p); }
  }

  if (problems.length === 0) process.exit(0);
  process.exit(notApplicable === rows.length ? 3 : 1);
}

main().catch((e) => { console.error('探针异常：', e); process.exit(1); });
