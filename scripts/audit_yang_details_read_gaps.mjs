#!/usr/bin/env node
/**
 * B4072 — **阳宅 details：面板读的字段 vs 报告真有的字段**
 *
 * 起因：B4071 在阴宅抓到 `dragonVeinTree`（读者存在、引擎从不产出）。同一套判据必须覆盖阳宅 ——
 * 阳宅 19 个流派插件的 `details` 共 74 字段（B3843 只做了"有没有读者"，没做"生产者是否真的产出"）。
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
const PRODUCER_DIR = 'src/engine/fengshui/yang';

// ---- 1) 静态：面板里读了哪些 details 字段
const files = [];
(function walk(d) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(e.name)) files.push(p);
  }
})(path.join(ROOT, 'src/components/panels/yang'));
// 主面板与子目录分离：`FengshuiYangPanel.tsx` 在 panels 根
for (const f of fs.readdirSync(path.join(ROOT, 'src/components/panels'))) {
  if (/^FengshuiYangPanel\.tsx?$/.test(f)) files.push(path.join(ROOT, 'src/components/panels', f));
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
  method: 'POST', headers: { ...probeHeaders('b5169-audit_yang_details_read_gaps'), 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4071' }),
}).then((r) => r.json());
const lat = arg('--lat', 39.9075), lng = arg('--lng', 116.3972), rk = arg('--radius', 2);
const cosLat = Math.cos((lat * Math.PI) / 180);
const bbox = [lng - rk / (111 * cosLat), lat - rk / 111, lng + rk / (111 * cosLat), lat + rk / 111];
// 阳宅契约：`{ sitting, facing, latitude, longitude, floor, buildYear }`（坐向必须真值，B3712）
const rep = await fetch(`${BASE}/api/fengshui/yang`, {
  method: 'POST', headers: { ...probeHeaders('b5169-audit_yang_details_read_gaps'), 'content-type': 'application/json', authorization: `Bearer ${login.token }` },
  body: JSON.stringify({ sitting: '坎', facing: '离', latitude: lat, longitude: lng, floor: 3, buildYear: 2010 }),
}).then((r) => r.json());
const details = rep.details ?? rep.results?.[0]?.details ?? {};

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
let producerSrc = '';
(function walkP(d) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walkP(p);
    else if (/\.tsx?$/.test(e.name)) producerSrc += fs.readFileSync(p, 'utf8');
  }
})(path.join(ROOT, PRODUCER_DIR));
// 必须区分「类型声明/入参」与「真的赋值」：
// `yaoStars?: {...}[]`（类型）与 `input.yaoStars ?? []`（读入参）都不算产出，只有 `yaoStars:` 才算。
const produced = (k) =>
  producerSrc.includes(`${k}:`) || producerSrc.includes(`${k}: `);

const missing = [...reads.keys()].filter((k) => !present.has(k)).sort();
const really = missing.filter((k) => !produced(k));
const conditional = missing.filter((k) => produced(k));

const out = {
  at: new Date().toISOString(),
  batch: 'B4072',
  scope: 'yang',
  scannedFiles: files.length,
  readFields: reads.size,
  presentKeys: present.size,
  reallyMissing: really.map((k) => ({ field: k, readers: [...reads.get(k)].slice(0, 3) })),
  conditionalMissing: conditional.map((k) => ({ field: k, readers: [...reads.get(k)].slice(0, 2) })),
  site: { lat, lng, radiusKm: rk, terrain: rep.terrainType, overall: rep.overallScore },
};

if (MD_OUT) {
  const lines = [
    '# 阴宅 details：读者 vs 生产者缺口（B4071）', '',
    `阳宅 坐坎向离｜floor=3｜buildYear=2010｜overall=${rep.overallScore ?? '-'}`, '',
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
  console.log(`[yang] 扫描 ${files.length} 文件｜读 ${reads.size} 字段｜报告 ${present.size} 键｜overall=${rep.overallScore ?? '-'}`);
  console.log(`  ❌ 真缺（引擎不产出）：${really.length}${really.length ? ' → ' + really.join(', ') : ''}`);
  console.log(`  ⚠ 条件产出（该地块为空正常）：${conditional.length}${conditional.length ? ' → ' + conditional.join(', ') : ''}`);
}
process.exit(really.length > 0 ? 0 : 0); // 审计工具，不判失败（棘轮另设）
