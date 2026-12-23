#!/usr/bin/env node
/**
 * B4409 —— **穴点识别精度**：名墓"真实宝顶"得分 vs 引擎选出的"范围内最高分"
 *
 * 由来（用户指令：寻龙点穴识别准确性）：实测 6 座名墓的主穴**偏移 213–1900m**（半径 2km），
 * 说明 `audit:tomb-scores` 一直量的是"**半径内最好点**"，**不是"墓本身"**。
 * 两者是不同的东西：
 *   · `bestScore` = 给我 2km，你能找到多好的地（越大越容易"刷分"）；
 *   · `centerScore` = 你**对这座真实古墓**的评价（`evaluatePoint` 走同一条 龙/砂/水/穴/向 计算链）。
 *
 * 判据（本探针只采集，不判失败）：
 *   ① 每个点都取到 `bestScore` 与 `centerScore`（任一缺失 ⇒ 记 null，不臆造）；
 *   ② 打印 `offsetM`（主穴 ↔ 真实墓位）与两者分差；
 *   ③ `centerScore > bestScore` ⇒ **排序/取点有问题**（最高分就该被选中），单独标 ⚠。
 *
 * 用法：node scripts/probe_b4409_tomb_center_vs_best.mjs [--limit N] [--radius 2] [--json]
 * 环境：`TOMB_CB_OUT` 证据路径；`PROBE_USER/PROBE_PASS`。
 */
import fs from 'node:fs';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const args = process.argv.slice(2);
const pick = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const BASE = pick('--url', process.env.PROBE_BASE || 'http://127.0.0.1:3000');
const RADIUS = Number(pick('--radius', '2'));
const LIMIT = Number(pick('--limit', '8'));
const AS_JSON = args.includes('--json');
const OUT = process.env.TOMB_CB_OUT || 'docs/evidence/_tmp_b4409_tomb_center_vs_best.json';

/** 名墓（真实宝顶/陵寝坐标） */
const SITES = [
  ['秦始皇陵', 34.3815, 109.2545],
  ['明长陵', 40.2461, 116.2344],
  ['明孝陵', 32.0583, 118.8345],
  ['清东陵裕陵', 40.1872, 117.6333],
  ['曲阜孔林', 35.6067, 116.9967],
  ['杭州岳飞墓', 30.2458, 120.1354],
  ['南京中山陵', 32.0647, 118.8486],
  ['洛阳关林', 34.6167, 112.4667],
].slice(0, LIMIT);

const login = await fetch(BASE + '/api/auth/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-probe-name': 'b4409-tomb' },
  body: JSON.stringify({
    identifier: process.env.PROBE_USER || '13800002700',
    password: process.env.PROBE_PASS || 'Probe2757#ok',
    deviceId: 'probe-b4409',
  }),
});
if (!login.ok) { console.log(`✗ 登录失败 ${login.status} ⇒ 不适用（exit 3）`); process.exit(3); }
const { token } = await login.json();
const H = { 'content-type': 'application/json', 'x-probe-name': 'b4409-tomb', authorization: `Bearer ${token}` };

const rows = [];
for (const [name, lat, lng] of SITES) {
  const cos = Math.cos((lat * Math.PI) / 180);
  const body = {
    latitude: lat, longitude: lng, radiusKm: RADIUS,
    bbox: [lng - RADIUS / (111 * cos), lat - RADIUS / 111, lng + RADIUS / (111 * cos), lat + RADIUS / 111],
    facing: 180, sitting: 0, gridSize: 'standard',
    evaluatePoint: { coord: [lat, lng] },
  };
  /**
   * B4413 —— **先确认"这个坐标是不是宝顶"**。
   * 宝顶 = 封土堆 = 该处局部最高点。实测 6 座里 3 座坐标比 200m 内的最高点低 24–40m
   * （长陵 −24 / 明孝陵 −25 / 裕陵 −40）⇒ 取的多半是**陵门/神道**，用它算"墓位分"会系统性偏低。
   * 这里只做**报告**（不擅自改坐标），并在可疑时用"局部最高点"再评一次作对照。
   */
  let localHigh = null;
  try {
    const dLat = 200 / 110540;
    const dLng = 200 / (111320 * cos);
    const la = []; const lo = [];
    for (const dr of [-1, 0, 1]) for (const dc of [-1, 0, 1]) { la.push(lat + dr * dLat); lo.push(lng + dc * dLng); }
    const er = await fetch(BASE + '/api/dem/elevation', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-probe-name': 'b4409-tomb' },
      body: JSON.stringify({ latitude: la, longitude: lo }),
    });
    const ej = await er.json().catch(() => ({}));
    const el = Array.isArray(ej.elevation) ? ej.elevation : [];
    if (el.length === 9) {
      const centerElev = el[4];
      let maxIdx = 0;
      for (let i = 1; i < 9; i += 1) if (el[i] > el[maxIdx]) maxIdx = i;
      const dr = Math.floor(maxIdx / 3) - 1;
      const dc = (maxIdx % 3) - 1;
      localHigh = {
        centerElev: Math.round(centerElev),
        maxElev: Math.round(el[maxIdx]),
        deltaM: Math.round(centerElev - el[maxIdx]),
        highLat: la[maxIdx],
        highLng: lo[maxIdx],
        offsetM: Math.round(Math.hypot(dr * 200, dc * 200)),
      };
    }
  } catch { /* 采样失败不影响主判据 */ }

  const t = Date.now();
  let row = { name, lat, lng, status: 0, ms: 0, bestScore: null, offsetM: null, centerScore: null, centerLevel: null, dims: null, localHigh, coordSuspect: false, centerScoreAtHigh: null, note: null };
  try {
    const r = await fetch(BASE + '/api/fengshui/yin', { method: 'POST', headers: H, body: JSON.stringify(body) });
    row.status = r.status; row.ms = Date.now() - t;
    if (r.ok) {
      const j = await r.json();
      const top = j?.results?.[0]?.details?.bestPoints?.[0] ?? null;
      if (top?.coordinates) {
        const [plat, plng] = top.coordinates;
        const dN = (plat - lat) * 110540;
        const dE = (plng - lng) * 111320 * cos;
        row.bestScore = top.score ?? null;
        row.offsetM = Math.round(Math.hypot(dN, dE));
      }
      const ex = j?.results?.[0]?.details?.existingXueEvaluation ?? null;
      if (ex) {
        row.centerScore = ex.totalScore ?? null;
        row.centerLevel = ex.level ?? null;
        row.dims = ex.dimensions ?? null;
      }
    }
  } catch (e) {
    row.note = String(e).slice(0, 120);
  }
  row.coordSuspect = !!(localHigh && localHigh.deltaM <= -10);
  if (row.coordSuspect && localHigh) {
    try {
      const cos2 = Math.cos((localHigh.highLat * Math.PI) / 180);
      const body2 = {
        ...body,
        latitude: localHigh.highLat, longitude: localHigh.highLng,
        bbox: [
          localHigh.highLng - RADIUS / (111 * cos2), localHigh.highLat - RADIUS / 111,
          localHigh.highLng + RADIUS / (111 * cos2), localHigh.highLat + RADIUS / 111,
        ],
        evaluatePoint: { coord: [localHigh.highLat, localHigh.highLng] },
      };
      const r2 = await fetch(BASE + '/api/fengshui/yin', { method: 'POST', headers: H, body: JSON.stringify(body2) });
      if (r2.ok) {
        const j2 = await r2.json();
        const ex2 = j2?.results?.[0]?.details?.existingXueEvaluation ?? null;
        row.centerScoreAtHigh = ex2?.totalScore ?? null;
      }
    } catch { /* ignore */ }
  }

  rows.push(row);
  if (!AS_JSON) {
    const warn = (row.centerScore != null && row.bestScore != null && row.centerScore > row.bestScore) ? '  ⚠ 墓位分高于最优分（取点/排序有问题）' : '';
    console.log(
      `${name.padEnd(10)} ${String(row.status).padEnd(3)} ${String(row.ms).padStart(6)}ms ｜ `
      + `best ${String(row.bestScore ?? '-').padStart(3)} 偏移 ${String(row.offsetM ?? '-').padStart(5)}m ｜ `
      + `墓位 ${String(row.centerScore ?? '-').padStart(3)} (${row.centerLevel ?? '-'})`
      + (row.localHigh ? ` ｜ 局部最高 +${-row.localHigh.deltaM}m@${row.localHigh.offsetM}m` : '')
      + (row.coordSuspect ? ` ｜ ⚠坐标非宝顶${row.centerScoreAtHigh != null ? `（最高点处 ${row.centerScoreAtHigh} 分）` : ''}` : '')
      + warn,
    );
  }
  await new Promise((x) => setTimeout(x, 350));
}

const ok = rows.filter((r) => r.status === 200 && r.centerScore != null);
const med = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : null);
const summary = {
  sites: rows.length,
  centerScored: ok.length,
  medianBest: med(ok.map((r) => r.bestScore).filter((v) => v != null)),
  medianCenter: med(ok.map((r) => r.centerScore).filter((v) => v != null)),
  medianOffsetM: med(ok.map((r) => r.offsetM).filter((v) => v != null)),
  anomalies: ok.filter((r) => r.bestScore != null && r.centerScore > r.bestScore).map((r) => r.name),
  /** B4413：坐标比 200m 内最高点低 ≥10m ⇒ 多半不是宝顶（陵门/神道） */
  coordSuspects: ok.filter((r) => r.coordSuspect).map((r) => ({ name: r.name, deltaM: r.localHigh?.deltaM ?? null, atHigh: r.centerScoreAtHigh })),
  medianCenterAtHigh: med(ok.map((r) => r.centerScoreAtHigh).filter((v) => v != null)),
};
const evidence = { at: new Date().toISOString(), base: BASE, radiusKm: RADIUS, rows, summary };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(evidence, null, 1), 'utf8');
if (AS_JSON) console.log(JSON.stringify({ summary, out: OUT }));
else console.log(`\n${JSON.stringify(summary)}  ｜ 证据 ${OUT}`);
