#!/usr/bin/env node
/**
 * B4195 — **从真实报告 dump 全键**（别再靠猜字段名）
 *
 * 由来：B4183 猜 `pillars`/`dayun`/`nameAnalysis` 全错；B4194 猜 `patterns`/`liuQin` 全错
 * —— **同一段连踩 4 次**，每次都得出"功能没做"的假结论。
 * `scripts/lib/probe_keys.mjs` 的 `dumpKeys` 早就有了，但那是给探针**代码里**用的；
 * 这里做成**命令行**：跑一次真实 `/api/calculate`，把每个体系的键（含数组元素结构）打出来。
 *
 * 用法：
 *   node scripts/dump_report_keys.mjs                    # 默认生辰
 *   node scripts/dump_report_keys.mjs --birth "1990-05-12 10:30" --systems bazi,ziwei
 *   node scripts/dump_report_keys.mjs --json > keys.json
 *
 * 约定：**只读，不写库**（用探针账号登录；`/api/calculate` 不落历史）。
 */
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份
installOfflineProbeAuth();

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt;
};
const BASE = process.env.DUMP_BASE || 'http://127.0.0.1:3000';
const BIRTH = arg('birth', '1990-05-12 10:30');
const SYSTEMS = arg('systems', 'bazi,ziwei,qizheng,qimen,liuyao').split(',').map((s) => s.trim()).filter(Boolean);
const AS_JSON = process.argv.includes('--json');

/** 已知的体系 → 顶层键映射（**只用于展示分组**，不用于取数 —— 取不到就按"顶层同名键"找） */
const TOP_KEY_HINTS = {
  bazi: ['baziChart', 'baziAnnualReadings', 'baziScoring', 'comprehensiveBaziReport', 'liuqinDeepResult', 'liuqinShenfengResult'],
  ziwei: ['ziweiChart', 'ziweiDayunReports'],
  qizheng: ['xingqiResult'],
  qimen: ['qimenChart', 'qimenResult'],
  liuyao: ['liuyaoChart'],
};

const describe = (v, depth = 0) => {
  if (Array.isArray(v)) {
    const first = v[0];
    return {
      kind: 'array',
      length: v.length,
      element: first === undefined ? null : describe(first, depth + 1),
    };
  }
  if (v && typeof v === 'object') {
    if (depth >= 2) return { kind: 'object', keys: Object.keys(v).length };
    return { kind: 'object', keys: Object.keys(v) };
  }
  return { kind: typeof v };
};

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { ...probeHeaders('b5169-dump_report_keys'), 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: process.env.DUMP_USER || '13800002700', password: process.env.DUMP_PASS || 'Probe2757#ok', deviceId: 'probe-dump-report-keys' }),
  });
  if (!r.ok) throw new Error(`登录失败 HTTP ${r.status}`);
  return (await r.json()).token;
};

const main = async () => {
  const token = await login();
  const t0 = Date.now();
  const r = await fetch(`${BASE}/api/calculate`, {
    method: 'POST',
    headers: { ...probeHeaders('b5169-dump_report_keys'), 'content-type': 'application/json', authorization: `Bearer ${token }` },
    body: JSON.stringify({
      birthDateTime: BIRTH, gender: arg('gender', 'male'),
      city: arg('city', '北京'), longitude: 116.4, latitude: 39.9,
      systems: SYSTEMS,
    }),
    signal: AbortSignal.timeout(180000),
  });
  const txt = await r.text();
  if (r.status !== 200) { console.error(`HTTP ${r.status}: ${txt.slice(0, 300)}`); process.exit(1); }
  const j = JSON.parse(txt);
  const ms = Date.now() - t0;

  const topKeys = Object.keys(j);
  const out = {
    at: new Date().toISOString(), birth: BIRTH, systems: SYSTEMS,
    http: r.status, ms, bytes: txt.length, topKeyCount: topKeys.length,
    /** 每个体系：顶层键 + 该键的键/数组结构 */
    groups: {},
    /** 完整顶层键清单（防"我以为没有"） */
    allTopKeys: topKeys,
  };
  for (const sys of SYSTEMS) {
    const hints = TOP_KEY_HINTS[sys] ?? [];
    const found = hints.filter((k) => j[k] !== undefined);
    const group = {};
    for (const k of found) group[k] = describe(j[k]);
    out.groups[sys] = { foundKeys: found, keys: group };
  }

  if (AS_JSON) {
    console.log(JSON.stringify(out, null, 1));
    return;
  }
  console.log(`== ${BIRTH}  系统=${SYSTEMS.join(',')}  HTTP ${r.status}  ${ms}ms  ${(txt.length / 1048576).toFixed(2)}MB  顶层键 ${topKeys.length}`);
  for (const [sys, g] of Object.entries(out.groups)) {
    console.log(`\n-- ${sys}: 命中 ${g.foundKeys.length} 个顶层键`);
    for (const [k, d] of Object.entries(g.keys)) {
      if (d.kind === 'array') {
        const el = d.element;
        const elDesc = el?.kind === 'object' ? `首项键 ${el.keys.length} 个: ${el.keys.slice(0, 8).join(',')}` : `首项 ${el?.kind ?? '空'}`;
        console.log(`   ${k}: array[${d.length}]  ${elDesc}`);
      } else if (d.kind === 'object') {
        console.log(`   ${k}: object  ${d.keys.slice(0, 12).join(',')}${d.keys.length > 12 ? ' …' : ''}`);
      } else {
        console.log(`   ${k}: ${d.kind}`);
      }
    }
  }
  console.log('\n提示：**这份输出就是报告的真实字段面**。写探针前先跑一次，不要猜（B4183/B4194 共 4 次误判）。');
};

main().catch((e) => { console.error(String(e?.message ?? e)); process.exit(1); });
