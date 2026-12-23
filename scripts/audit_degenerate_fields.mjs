#!/usr/bin/env node
/**
 * B4493 —— **跨盘恒定字段**审计：把 B4492 的手工扫法做成命令
 *
 * 背景：B4482/4483/4488/4489/4490/4491 六批都是"字段存在、值不随盘变化"（恒 `C/60/可断`、恒 98 分、恒 0 分）。
 * 这类缺陷单跑任何一条都不会红（字段有值、页面也渲染得出来），只能**跨盘比对**才看得见。
 *
 * 判据分三档（B4492）：
 *   - `defect`：零方差 / 顶格（≥98）/ 0 哨兵 / 结论字符串跨盘全同 ⇒ **报**
 *   - `structural`（结构使然）/ `evidence-driven`（证据驱动）⇒ 进 `KNOWN_STRUCTURAL` **并给理由**
 *
 * 用法：
 *   node scripts/audit_degenerate_fields.mjs                 # 4 个生辰，只报告
 *   node scripts/audit_degenerate_fields.mjs --gate          # 有未登记恒定项 ⇒ exit 1
 *   node scripts/audit_degenerate_fields.mjs --births 6 --json
 *   node scripts/audit_degenerate_fields.mjs --base http://127.0.0.1:3000
 */
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import {
  detectDegenerate, auditKnownReasons, KNOWN_STRUCTURAL, KNOWN_GAPS,
  findExtraRegistrations, flattenScalars,   // B4874：「多余登记」检查 + 复算扫到的键
} from './lib/degenerate_fields.mjs';

const USAGE = 'node scripts/audit_degenerate_fields.mjs [--births N] [--gate] [--json] [--base URL]';
assertKnownFlags(process.argv.slice(2), ['--births', '--gate', '--json', '--base'], USAGE);

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? String(args[i + 1] ?? def) : def;
};
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');
const BASE = opt('--base', process.env.PROBE_BASE || 'http://127.0.0.1:3000');
const WANT = Math.max(2, Math.min(6, Number(opt('--births', '4')) || 4));

/** 生辰目录（与 `audit_calc_segments` 同源思路：跨年/月/日/时/性别，避免同构） */
/**
 * B4882 —— **普查时用 `--births 6`**（默认 4 是为了冒烟快）。
 *
 * 实测（本人 2026-11-22）：4 生辰 `1945`→`1899` 键 / 恒定 `21`→`19` / 零方差 `10`→`6`
 * —— **样本越多，恒定项越少**（这是"跨盘比较"的正常方向）。
 * 两个样本数下都是"未登记 0"，所以默认值不改（速度优先），但**想更严就传 6**（6 个覆盖 1962–2001 + 男女交替）。
 */
const CATALOGUE = [
  ['1990-05-12 10:30:00', '男'],
  ['1985-02-03 23:10:00', '女'],
  ['1978-11-25 06:40:00', '男'],
  ['2001-07-04 14:20:00', '女'],
  ['1962-03-18 02:05:00', '男'],
  ['1995-12-31 18:45:00', '女'],
];

function signToken(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify({
    deviceId: 'probe-degenerate', userId: 'probe-degenerate',
    grants: [{ module: 'mingli', expiresAt: Date.now() + 7200_000 }], iat: now, exp: now + 7200,
  }));
  return `${h}.${p}.${b64u(createHmac('sha256', secret).update(`${h}.${p}`).digest())}`;
}

const secret = (() => {
  try {
    const cfg = path.join(process.cwd(), 'server', 'data', 'config.json');
    return JSON.parse(readFileSync(cfg, 'utf8')).license?.jwtSecret ?? process.env.LICENSE_SECRET ?? '';
  } catch { return process.env.LICENSE_SECRET ?? ''; }
})();
if (!secret) { console.error('拿不到 license.jwtSecret（读 server/data/config.json 或设 LICENSE_SECRET）'); process.exit(2); }
const token = signToken(secret);

const bad = auditKnownReasons(KNOWN_STRUCTURAL);
if (bad.length) {
  console.error('❌ KNOWN_STRUCTURAL 白名单理由不合格（B3860 口径）：');
  for (const b of bad) console.error(`   · ${b.path}: ${b.why} — "${b.reason}"`);
  process.exit(1);
}

const reports = [];
for (let i = 0; i < WANT; i++) {
  const [birthDateTime, gender] = CATALOGUE[i % CATALOGUE.length];
  const body = JSON.stringify({ birthDateTime, longitude: 116.4, latitude: 39.9, timeZone: 'Asia/Shanghai', gender });
  const t0 = Date.now();
  let res, json = null;
  try {
    res = await fetch(`${BASE}/api/calculate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'x-probe': '1', 'x-probe-name': 'probe-b4493' },
      body,
    });
    json = await res.json();
  } catch (e) {
    console.error(`❌ 请求失败（${birthDateTime}）：${e?.message ?? e}`);
    process.exit(3);
  }
  if (!res.ok || !json) { console.error(`❌ /api/calculate ${res.status}（${birthDateTime}）`); process.exit(3); }
  reports.push({ label: `${birthDateTime} ${gender}`, report: json, ms: Date.now() - t0 });
  if (i < WANT - 1) await new Promise((r) => setTimeout(r, 300));
}

const det = detectDegenerate(reports, { maxDepth: 3, knownStructural: KNOWN_STRUCTURAL, knownGaps: KNOWN_GAPS });
/**
 * B4874 —— **多余登记检查**：`KNOWN_STRUCTURAL` 的键必须在本批样本里真的出现过。
 * （`auditKnownReasons` 只查理由长度；实测 39 条里有 2 条是“已改名的字段 / 编出来的占位键”。）
 */
const seenKeys = new Set();
for (const r of reports) for (const k of flattenScalars(r.report, 3).keys()) seenKeys.add(k);
const extraRegistrations = findExtraRegistrations(KNOWN_STRUCTURAL, seenKeys);

const out = {
  at: new Date().toISOString(),
  base: BASE,
  extraRegistrations,
  births: reports.map((r) => ({ label: r.label, ms: r.ms })),
  summaries: det.summaries,
  constants: det.constants,
  zeroVariance: det.zeroVariance,
  saturated: det.saturated,
  unknownConstants: det.unknownConstants,
  knownGaps: det.knownGapsHit,
};

if (AS_JSON) {
  console.log(JSON.stringify(out, null, 1));
} else {
  console.log(`跨盘恒定审计：${det.summaries.reports} 个生辰 ｜ 扫到 ${det.summaries.keysSeen} 个标量键（深度≤3）`);
  console.log(`  结论串恒定 ${det.summaries.constants}（已登记 ${det.summaries.constants - det.unknownConstants.filter((x) => x.kind === 'constant-text').length}）`);
  console.log(`  零方差分数 ${det.summaries.zeroVariance} ｜ 顶格/哨兵 ${det.summaries.saturated} ｜ **未登记 ${det.summaries.unknown}** ｜ 已确认缺口 ${det.summaries.knownGaps}（不判红，见 KNOWN_GAPS）`);
  for (const g of det.knownGapsHit) console.log(`   ⚠ [已知缺口] ${g.path} = ${JSON.stringify(g.value)}`);
  if (det.unknownConstants.length) {
    console.log('\n未登记的恒定项（需判定是 defect 还是 structural，并写理由）：');
    for (const u of det.unknownConstants.slice(0, 20)) {
      console.log(`  · [${u.kind}] ${u.path} = ${JSON.stringify(u.value)}`);
    }
  } else {
    console.log('\n✅ 没有未登记的恒定项（已知的都有理由）');
  }
}

// B4874：多余登记也算失败（白名单腐化，B3860）
if (extraRegistrations.length > 0) {
  console.error(`\n❌ KNOWN_STRUCTURAL 有 ${extraRegistrations.length} 条键在本批样本里从未出现：${extraRegistrations.join(', ')}`);
  process.exit(1);
}

if (GATE && det.unknownConstants.length > 0) {
  console.error(`\n❌ 跨盘恒定闸门：${det.unknownConstants.length} 个未登记项（补理由进 KNOWN_STRUCTURAL，或修真缺陷）`);
  process.exit(1);
}
