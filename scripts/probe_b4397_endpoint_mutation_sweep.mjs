#!/usr/bin/env node
/**
 * B4397 —— **入参变异扫描（可复用）**：先发一份**有效基线**，再逐字段替换成坏值。
 *
 * 为什么要这样：B4394 的第一版直接发"只有目标字段"的 body，18 条**全 400** ——
 * 但那些 400 大多来自"缺必填"，**根本没测到字段级校验**（看着全绿其实什么也没测）。
 * 加上基线之后，同一天就在阴宅/阳宅/luopan/terrain/qi-flow 上找出 **4 个真 500 + 12 处"越界照算"**。
 *
 * 判据（分三档，都会打印）：
 *   · **5xx**：我们的 bug（不许出现）；
 *   · **200**：坏值被接受 ⇒ 必须能说出理由（`expect200` + reason），否则算失败；
 *   · **4xx**：预期行为（缺省 `expect: 4xx`）。
 *
 * 用法：
 *   node scripts/probe_b4397_endpoint_mutation_sweep.mjs [--url ...] [--only <path关键字>] [--json]
 *   `--gate`：有 5xx 或非白名单 200 ⇒ exit 1；全部通过 ⇒ exit 0；登录失败 ⇒ exit 3（不适用）。
 * 环境：`MUTATION_EVIDENCE`（落盘路径）、`MUTATION_MAX_MS`（单请求超时，默认 30000）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const argv = process.argv.slice(2);
const pick = (f, d) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : d; };
const BASE = pick('--url', process.env.PROBE_BASE || 'http://127.0.0.1:3000');
const ONLY = pick('--only', '');
const AS_JSON = argv.includes('--json');
const GATE = argv.includes('--gate');
const MAX_MS = Number(process.env.MUTATION_MAX_MS ?? 30000);
const OUT = process.env.MUTATION_EVIDENCE || 'docs/evidence/_tmp_b4397_mutation_sweep.json';
const IDENT = process.env.PROBE_USER || '13800002700';
const PASS = process.env.PROBE_PASS || 'Probe2757#ok';

const BBOX = [109.25, 34.36, 109.29, 34.4];
const YIN = { latitude: 34.38, longitude: 109.27, radiusKm: 2, bbox: BBOX, facing: 180, sitting: 0, gridSize: 'standard' };
const YANG = { sitting: '坎', facing: '离', latitude: 30.28, longitude: 120.15, floor: 3, buildYear: 2010 };
const FP = { dimensions: { width: 800, height: 600 }, walls: [], doors: [], windows: [], furniture: [], rooms: [] };

/** 每个条目：基线 + 变异（expect 缺省 4xx；需要允许 200 的必须写 reason） */
const PLANS = [
  {
    path: '/api/fengshui/luopan', baseline: { degree: 180 }, skip: ['baseline'],
    mutations: [
      { name: 'degree -90', body: { degree: -90 } },
      { name: 'degree 999', body: { degree: 999 } },
      { name: 'degree 字符串', body: { degree: '180' } },
    ],
  },
  {
    path: '/api/fengshui/terrain', baseline: { bbox: [110.1, 34.1, 110.2, 34.2], resolution: 200 }, skip: ['baseline'],
    mutations: [
      { name: 'bbox 字符串项', body: { bbox: ['110.1', '34.1', '110.2', '34.2'], resolution: 200 } },
      { name: 'bbox 反序', body: { bbox: [110.2, 34.2, 110.1, 34.1], resolution: 200 } },
      { name: 'resolution 0', body: { bbox: [110.1, 34.1, 110.2, 34.2], resolution: 0 } },
      { name: 'resolution 99999', body: { bbox: [110.1, 34.1, 110.2, 34.2], resolution: 99999 } },
    ],
  },
  {
    path: '/api/fengshui/qi-flow', baseline: { floorPlan: FP, sitting: '子', facing: '午' }, skip: ['baseline'],
    mutations: [
      { name: 'width 负数', body: { floorPlan: { ...FP, dimensions: { width: -800, height: 600 } } } },
      { name: 'doors 元素非法', body: { floorPlan: { ...FP, doors: [{ x: 'a', y: 0, width: 90 }] } } },
      { name: 'stairsPositions 非数组', body: { floorPlan: FP, stairsPositions: 5 } },
      { name: 'facing 乱值', body: { floorPlan: FP, facing: 'abc' } },
    ],
  },
  {
    path: '/api/fengshui/yang', baseline: YANG, skip: ['baseline'],
    mutations: [
      { name: 'latitude 999', body: { ...YANG, latitude: 999 } },
      { name: 'buildYear 99999', body: { ...YANG, buildYear: 99999 } },
      { name: 'floor -2（合法：地下层）', body: { ...YANG, floor: -2 }, expect200: '地下室用负数，属合法' },
      { name: 'gender 乱值', body: { ...YANG, gender: 'x' } },
      { name: 'longitude 数字字符串（coerce 合法）', body: { ...YANG, longitude: '120' }, expect200: 'coerceNumber 显式接受数字字符串' },
    ],
  },
  {
    path: '/api/fengshui/yin', baseline: YIN, skip: ['baseline'],
    mutations: [
      { name: 'facing -5', body: { ...YIN, facing: -5 } },
      { name: 'bbox 反序', body: { ...YIN, bbox: [109.29, 34.4, 109.25, 34.36] } },
      { name: 'bbox 3 项', body: { ...YIN, bbox: [109.25, 34.36, 109.29] } },
      { name: 'radiusKm -3', body: { ...YIN, radiusKm: -3 } },
    ],
  },
  {
    path: '/api/geo/amap-proxy', baseline: { lat: 34.38, lng: 109.27, radius: 1000 }, skip: ['baseline'],
    mutations: [
      { name: 'lat 999', body: { lat: 999, lng: 109.27, radius: 1000 } },
      { name: 'radius 0', body: { lat: 34.38, lng: 109.27, radius: 0 } },
      { name: 'radius 999999', body: { lat: 34.38, lng: 109.27, radius: 999999 } },
      { name: '缺字段', body: {} },
    ],
  },
  {
    /**
     * B4401：命理主链 `/api/analyze`（**最贵的一条**：基线一次完整排盘 8s 左右）。
     * 变异命中校验时都是毫秒级 400，只有"坏值被接受"才会付费再算一遍 —— 那正是要抓的。
     */
    path: '/api/analyze',
    baseline: { birthDateTime: '1990-05-12 08:30', latitude: 30.28, longitude: 120.15, gender: 'male', timeZone: 'Asia/Shanghai' },
    skip: ['baseline'],
    mutations: [
      { name: 'timeZone 乱值（原 500）', body: { birthDateTime: '1990-05-12 08:30', latitude: 30.28, longitude: 120.15, timeZone: 'Mars/Base' } },
      { name: 'gender 乱值（原 200）', body: { birthDateTime: '1990-05-12 08:30', latitude: 30.28, longitude: 120.15, gender: 'x' } },
      { name: 'latitude 999', body: { birthDateTime: '1990-05-12 08:30', latitude: 999, longitude: 120.15 } },
      { name: 'birthDateTime 非法', body: { birthDateTime: 'not-a-date', latitude: 30.28, longitude: 120.15 } },
    ],
  },
  {
    /** B4402：奇门四柱分量（基线 29ms，便宜）——`hour:99 / month:13 / day:0` 原先都 200 */
    path: '/api/analyze/qimen',
    baseline: { year: 1990, month: 5, day: 12, hour: 8 },
    skip: ['baseline'],
    mutations: [
      { name: 'hour 99', body: { year: 1990, month: 5, day: 12, hour: 99 } },
      { name: 'month 13', body: { year: 1990, month: 13, day: 12, hour: 8 } },
      { name: 'day 0', body: { year: 1990, month: 5, day: 0, hour: 8 } },
      { name: '2月30日', body: { year: 2023, month: 2, day: 30, hour: 8 } },
      { name: 'year 字符串', body: { year: '1990', month: 5, day: 12, hour: 8 } },
    ],
  },
  {
    /** B4403：交叉验证（基线 25ms）—— `report:'x'` / `knownEvents:'x'` 原先都 200 并返回"验证结果" */
    path: '/api/analyze/cross-validation',
    baseline: { report: { baziScoring: { ok: 1 }, ziweiChart: { ok: 1 } }, birthData: { birthDateTime: '1990-05-12 08:30' }, knownEvents: [] },
    skip: ['baseline'],
    mutations: [
      { name: 'report 字符串（原 200）', body: { report: 'x' } },
      { name: 'report 数组（原 200）', body: { report: [1, 2] } },
      { name: 'report 空对象（无体系）', body: { report: {} } },
      { name: 'knownEvents 非数组（原 200）', body: { report: { baziScoring: {} }, knownEvents: 'x' } },
      { name: 'knownEvents.year 字符串', body: { report: { baziScoring: {} }, knownEvents: [{ year: 'abc' }] } },
    ],
  },
  {
    /** B4404：空报告不许拿到"结论"（verify 曾 200+23.5s、diagnose 曾 200 且 result 全 'pass'） */
    path: '/api/verify',
    baseline: { report: { baziScoring: { ok: 1 } } },
    baselineOk: [200, 503],
    skip: ['baseline'],
    mutations: [
      { name: 'report 字符串（原 200）', body: { report: 'x' } },
      { name: 'report 空对象（原 200）', body: { report: {} } },
    ],
  },
  {
    path: '/api/diagnose',
    baseline: { report: { baziScoring: { ok: 1 } } },
    baselineOk: [200, 503],
    skip: ['baseline'],
    mutations: [
      { name: 'report 数组（原 200）', body: { report: [1, 2] } },
      { name: 'report 空对象（原 200，且 result 全 pass）', body: { report: {} } },
    ],
  },
  {
    /**
     * B4405：/api/chat —— `message:42` 原为 **500**、`message:['x']` 原为 200（被拼成字符串送去模型）。
     * 基线会真调一次 AI（约 14s）⇒ `baselineOk` 允许 503（上游未配置/额度耗尽）。
     */
    path: '/api/chat',
    baseline: { message: '你好', context: {} },
    baselineOk: [200, 503],
    skip: ['baseline'],
    mutations: [
      { name: 'message 数字（原 500）', body: { message: 42, context: {} } },
      { name: 'message 数组（原 200）', body: { message: ['x'], context: {} } },
      { name: 'message 空白串', body: { message: '   ', context: {} } },
      { name: 'message 超长', body: { message: 'x'.repeat(8001), context: {} } },
      { name: 'context 字符串（原有校验）', body: { message: 'hi', context: 'x' } },
    ],
  },
  {
    path: '/api/fengshui/floorplan/ai-recognize',
    // 1×1 PNG（合法图片、但不是户型图）⇒ 基线允许 422（UnrecognizableImageError）或 503（模型未就绪）
    baseline: { image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' },
    baselineOk: [200, 422, 503],
    mutations: [
      { name: '垃圾 base64（原 500）', body: { image: 'x'.repeat(400) } },
      { name: '含非法字符', body: { image: '!!!not-base64!!!'.repeat(12) } },
      { name: 'image 太短', body: { image: 'x' } },
      { name: 'image 非字符串', body: { image: 123 } },
    ],
  },
];

const post = async (p, body) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), MAX_MS);
  const t0 = Date.now();
  try {
    const r = await fetch(BASE + p, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-probe-name': 'b4397-mutation', ...HEADERS },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const txt = (await r.text()).slice(0, 200).replace(/\s+/g, ' ');
    return { status: r.status, ms: Date.now() - t0, body: txt };
  } catch (e) {
    return { status: 'ERR', ms: Date.now() - t0, body: String(e).slice(0, 140) };
  } finally {
    clearTimeout(timer);
  }
};

let HEADERS = {};
const results = [];
let loginStatus = 0;

try {
  const login = await fetch(BASE + '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-probe-name': 'b4397-mutation' },
    body: JSON.stringify({ identifier: IDENT, password: PASS, deviceId: 'probe-b4397' }),
  });
  loginStatus = login.status;
  const j = await login.json().catch(() => ({}));
  if (j.token) HEADERS = { authorization: `Bearer ${j.token}` };
} catch (e) {
  console.log(`✗ 登录异常：${String(e).slice(0, 120)}`);
}

if (!HEADERS.authorization) {
  console.log(`✗ 无法登录（status=${loginStatus}）⇒ 不适用（exit 3）`);
  if (GATE) process.exit(3);
}

const plans = PLANS.filter((p) => !ONLY || p.path.includes(ONLY));
let bad = 0;
/** B4832：基线不可用而跳过的端点（NA，不计入 bad 也不算通过） */
const skipped = [];

for (const plan of plans) {
  if (!HEADERS.authorization) break;
  const base = await post(plan.path, plan.baseline);
  results.push({ path: plan.path, name: 'baseline', status: base.status, ms: base.ms, body: base.body });
  const okList = plan.baselineOk ?? [200];
  if (!okList.includes(base.status)) {
    /**
     * B4832 —— **基线不可用 ⇒ 该端点本次不判定（NA）**，而不是"继续跑变异 + 打一条 ⚠"。
     *
     * 现场：`/api/verify` 与 `/api/diagnose` 的基线会真调 LLM（B4460b 实测 16–28s），
     * 上游额度耗尽/变慢时基线直接 `AbortError` ⇒ 之后每条变异都回 400（**因为端点本身不可用**），
     * 屏幕上却显示一串"✓ 4xx"，读者会误以为"验证通过"。
     *
     * 口径（B4230）：**NA 是信息，不能冒充"通过"** —— 跳过并在汇总里单列。
     */
    const reason = base.status === 'ERR' ? '基线超时/网络失败' : `基线 ${base.status}`;
    console.log(`· ${plan.path} 跳过（${reason}）—— 本次不判定该端点`);
    skipped.push({ path: plan.path, reason, status: base.status, ms: base.ms });
    await new Promise((x) => setTimeout(x, 120));
    continue;
  }
  for (const m of plan.mutations) {
    const r = await post(plan.path, m.body);
    const is5xx = typeof r.status === 'number' && r.status >= 500;
    const is200 = r.status === 200;
    const unexpected200 = is200 && !m.expect200;
    results.push({ path: plan.path, name: m.name, status: r.status, ms: r.ms, body: r.body, expect200: m.expect200 ?? null });
    if (is5xx || unexpected200 || r.status === 'ERR') bad += 1;
    const flag = is5xx ? '❌ 5xx' : (unexpected200 ? '❌ 坏值被接受(200)' : (r.status === 'ERR' ? '❌ 请求失败' : (is200 ? 'ok(白名单)' : '✓ 4xx')));
    if (!AS_JSON) console.log(`  ${String(r.status).padEnd(4)} ${String(r.ms).padStart(6)}ms ${plan.path.padEnd(38)} ${m.name.padEnd(24)} ${flag}`);
    await new Promise((x) => setTimeout(x, 120));
  }
}

const evidence = { at: new Date().toISOString(), base: BASE, loginStatus, plans: plans.length, results, bad, skipped };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(evidence, null, 1), 'utf8');
if (AS_JSON) console.log(JSON.stringify({ bad, total: results.length, evidence: OUT }));
else {
  console.log(`\n合计 ${results.length} 次请求 ｜ 问题 ${bad} 处 ｜ 跳过 ${skipped.length} 个端点 ｜ 证据 ${OUT}`);
  for (const s0 of skipped) console.log(`  · 跳过 ${s0.path}（${s0.reason}）`);
}
process.exit(bad > 0 ? 1 : 0);
