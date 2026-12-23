#!/usr/bin/env node
/**
 * B4071 — **阴宅 details：面板读的字段 vs 报告真有的字段**
 *
 * 起因（B4070）：`YinResultsPanel` L1186 读 `mainVein.plainDragon`，而 `index.ts` 的投影没透出它
 * ⇒ 那片 JSX **静默不渲染**。这类缺陷的共性是"读者存在、数据恒空"，比"没读者"难发现得多。
 *
 * 判据三档（B4071b 校准：首版 9 个候选里 7 个是假阳性）：
 *   ① 报告里有该键                        → ✅
 *   ② 报告里没有，但**生产者源码里有**该名  → ⚠ 条件产出（该地块为空属正常，如未找到朝山/鬼山）
 *   ③ 报告里没有，生产者源码也没有          → ❌ 真缺（读者期待一个从不存在的字段）
 *
 * 用法：node scripts/audit_details_read_gaps.mjs [--json] [--md <path>] [--lat .. --lng .. --radius ..]
 */
import fs from 'node:fs';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份
installOfflineProbeAuth();

const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');
const mdIdx = args.indexOf('--md');
const MD_OUT = mdIdx >= 0 ? args[mdIdx + 1] : null;
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? Number(args[i + 1]) : d; };

const ROOT = process.cwd();
const BASE = process.env.AUDIT_BASE || 'http://127.0.0.1:3000';
/**
 * B4241 — **生产者清单不能只列两个文件**。
 *
 * 现场：`avgDist / startDist / midDist / endDist / isConvexToXue` 被判"引擎完全不产出"，
 * 而它们就在 `src/engine/fengshui/yin/water_method.ts` 里产出（`details: { startDist, midDist, ... }`）。
 * 旧清单只放了 `index.ts` + `xingjia_sketch.ts` ⇒ **工具结构性地看不见一半的生产者**，
 * 于是每隔几批就把同一批字段重新报成"真缺"（该脚本第 4 次校准都是因为这个）。
 *
 * 现改为**扫整个阴宅引擎目录**：宁可多认（字段名在别处出现 → 归入"条件产出"，仍需人工裁定），
 * 也不要漏认（漏认会把"有生产者"说成"引擎不产出"，是最容易误导人的那一种）。
 */
const PRODUCER_DIRS = ['src/engine/fengshui/yin'];
const PRODUCER_PATHS = (() => {
  const out = [];
  const walkDir = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walkDir(p);
      else if (/\.ts$/.test(e.name)) out.push(p.split(path.sep).join('/'));
    }
  };
  for (const d of PRODUCER_DIRS) walkDir(d);
  return out;
})();

// ---- 1) 静态：面板里读了哪些 details 字段
const files = [];
(function walk(d) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(e.name)) files.push(p);
  }
})(path.join(ROOT, 'src/components/panels/yin'));
for (const f of fs.readdirSync(path.join(ROOT, 'src/components/visualizations'))) {
  if (/^Yin.*\.tsx?$/.test(f)) files.push(path.join(ROOT, 'src/components/visualizations', f));
}

const reads = new Map();
const RE = /\bdetails(?:\?|\.)?\.([a-zA-Z_][a-zA-Z0-9_]*)/g;
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (/^\s*(\*|\/\/|\/\*)/.test(line)) return;
    RE.lastIndex = 0;
    let m;
    while ((m = RE.exec(line))) {
      if (!reads.has(m[1])) reads.set(m[1], new Set());
      reads.get(m[1]).add(`${path.relative(ROOT, f)}:${i + 1}`);
    }
  });
}

// ---- 2) 运行时：真实报告 details 的**全部**键（含嵌套）
const login = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { ...probeHeaders('b5169-audit_details_read_gaps'), 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4071' }),
}).then((r) => r.json());
const lat = arg('--lat', 39.9075), lng = arg('--lng', 116.3972), rk = arg('--radius', 2);
const cosLat = Math.cos((lat * Math.PI) / 180);
const bbox = [lng - rk / (111 * cosLat), lat - rk / 111, lng + rk / (111 * cosLat), lat + rk / 111];
const rep = await fetch(`${BASE}/api/fengshui/yin`, {
  method: 'POST', headers: { ...probeHeaders('b5169-audit_details_read_gaps'), 'content-type': 'application/json', authorization: `Bearer ${login.token }` },
  body: JSON.stringify({ latitude: lat, longitude: lng, radiusKm: rk, bbox }),
}).then((r) => r.json());
const details = rep.results?.[0]?.details ?? {};

// 嵌套：序列化后抓所有 `"key":`（depth 无关；递归 collect 到 depth 2 会漏掉数组元素那一层）
const present = new Set();
{
  const re = /"([A-Za-z_][A-Za-z0-9_]*)":/g;
  const json = JSON.stringify(details);
  let m;
  while ((m = re.exec(json))) present.add(m[1]);
}

// ---- 3) 生产者源码里是否出现该字段名
// 注意：不要用 '\b' —— 字符串里的 \b 是**退格符**，正则会变成"退格+字段名+退格"（B3862 已踩）
const producerSrc = PRODUCER_PATHS.filter((p) => fs.existsSync(p)).map((p) => fs.readFileSync(p, 'utf8')).join('\n');
// 必须区分「类型声明/入参」与「真的赋值」：
// `yaoStars?: {...}[]`（类型）与 `input.yaoStars ?? []`（读入参）都不算产出，只有 `yaoStars:` 才算。
/**
 * B4241 — 判据抽到 `scripts/lib/details_gap_rules.mjs`（可单测）。
 * 本文件只负责"取数据"：读者键（静态扫描）、呈现键（运行时报告）、生产者源码。
 */
const { classifyGaps, DEFAULT_KNOWN_GAPS } = await import('./lib/details_gap_rules.mjs');
const KNOWN_GAPS = DEFAULT_KNOWN_GAPS;

const { really, registered: registeredRaw, conditional } = classifyGaps({
  readKeys: [...reads.keys()],
  presentKeys: present,
  producerSrc,
  knownGaps: KNOWN_GAPS,
});
const registered = registeredRaw.map((x) => x.key);

const out = {
  at: new Date().toISOString(),
  batch: 'B4071',
  scannedFiles: files.length,
  readFields: reads.size,
  presentKeys: present.size,
  reallyMissing: really.map((k) => ({ field: k, readers: [...reads.get(k)].slice(0, 3) })),
  registeredMissing: registered.map((k) => ({ field: k, reason: KNOWN_GAPS[k] })),
  conditionalMissing: conditional.map((k) => ({ field: k, readers: [...reads.get(k)].slice(0, 2) })),
  site: { lat, lng, radiusKm: rk, terrain: rep.terrainType, overall: rep.overallScore },
};

if (MD_OUT) {
  const lines = [
    '# 阴宅 details：读者 vs 生产者缺口（B4071）', '',
    `站点：${lat},${lng} @${rk}km（terrain=${rep.terrainType}，overall=${rep.overallScore}）`, '',
    `扫描 ${files.length} 文件｜读了 ${reads.size} 字段｜报告出现 ${present.size} 个键`, '',
    `## ❌ 真缺：引擎完全不产出（${really.length}）`, '',
    ...really.map((k) => `- \`${k}\` — ${[...reads.get(k)].slice(0, 2).join('、')}`), '',
    `## ⚠ 条件产出：该地块为空属正常（${conditional.length}）`, '',
    ...conditional.map((k) => `- \`${k}\` — ${[...reads.get(k)].slice(0, 2).join('、')}`), '',
  ];
  fs.writeFileSync(MD_OUT, lines.join('\n'), 'utf8');
}

if (JSON_OUT) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`扫描 ${files.length} 文件｜读 ${reads.size} 字段｜报告 ${present.size} 键｜terrain=${rep.terrainType} overall=${rep.overallScore}`);
  console.log(`  ❌ 真缺（引擎不产出）：${really.length}${really.length ? ' → ' + really.join(', ') : ''}`);
  if (registered.length) {
    console.log(`  ✓ 已登记缺口（有理由，${registered.length}）：${registered.map((k) => `${k}=${KNOWN_GAPS[k].slice(0, 16)}…`).join(' ｜ ')}`);
  }
  console.log(`  ⚠ 条件产出（该地块为空正常）：${conditional.length}${conditional.length ? ' → ' + conditional.join(', ') : ''}`);
}
process.exit(really.length > 0 ? 0 : 0); // 审计工具，不判失败（棘轮另设）
