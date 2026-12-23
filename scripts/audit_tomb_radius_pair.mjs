#!/usr/bin/env node
// B5020 —— 把"两档半径的逐座配对"做成命令（B5019 是内联 node -e 算的，不可复现）
//
// 前提：先跑两次 `npm run audit:tomb-scores -- --radius A` 与 `--radius B`
//（各自产出 `docs/evidence/tomb_scores_r<A>km_latest.json`，B5018）。
//
// 用法：
//   node scripts/audit_tomb_radius_pair.mjs [--a 2] [--b 10] [--json] [--gate]
// 退出码：0 有配对；3 快照缺失（不适用）；1 仅有 --gate 且无配对
import fs from 'node:fs';
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
import path from 'node:path';

const argv = process.argv.slice(2);
const KNOWN = new Set(['--a', '--b', '--json', '--gate']);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!KNOWN.has(a)) {
    console.error(`未知参数：${a}\n用法：node scripts/audit_tomb_radius_pair.mjs [--a 2] [--b 10] [--json] [--gate]`);
    process.exit(2);
  }
  if (a === '--a' || a === '--b') i += 1; // 吃掉取值
}
const pick = (flag, dflt) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? Number(argv[i + 1]) : dflt;
};
const A = pick('--a', 2);
const B = pick('--b', 10);
const asJson = argv.includes('--json');
const gate = argv.includes('--gate');

const snapPath = (km) => path.join('docs/evidence', `tomb_scores_r${km}km_latest.json`);
const readSnap = (km) => {
  const p = snapPath(km);
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
};
const a = readSnap(A);
const b = readSnap(B);
if (!a || !b) {
  const msg = `快照缺失：${!a ? snapPath(A) : ''} ${!b ? snapPath(B) : ''}`.trim();
  if (asJson) process.stdout.write(JSON.stringify({ ok: false, reason: msg }) + '\n');
  else console.log(`⚠ 不适用：${msg}\n  先跑 npm run audit:tomb-scores -- --radius ${A} / --radius ${B}`);
  process.exit(3);
}

const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((p, q) => p - q);
  return s[Math.floor(s.length / 2)];
};
const byName = new Map((a.rows ?? []).map((r) => [r.name, r]));
const rows = [];
for (const r of b.rows ?? []) {
  const s = byName.get(r.name);
  if (!s) continue;
  rows.push({
    name: r.name,
    [`overall${A}km`]: s.overall,
    [`overall${B}km`]: r.overall,
    delta: r.overall - s.overall,
    [`dem${A}km`]: s.demResolutionM,
    [`dem${B}km`]: r.demResolutionM,
    [`scores${A}km`]: s.topScores ?? null,
    [`scores${B}km`]: r.topScores ?? null,
  });
}

const out = {
  at: new Date().toISOString(),
  /**
   * B5021 —— **自我标注**（B4803/B4804：会写 docs/evidence 且能 exit(3) 的脚本必须说明"这次算不算数"）。
   * 本工具只在**两份快照都存在**时产出 ⇒ 能走到写盘就是"有配对"，不存在"不判定却写成基线"的情况。
   */
  verdict: rows.length > 0 ? 'paired' : 'no-pair',
  /** 有配对即可作为对照基线引用（但它回答的是"两档差异"，不是"哪档更好"） */
  isBaseline: rows.length > 0,
  discriminative: rows.length >= 10,
  noPowerReason: rows.length >= 10 ? null : `配对样本仅 ${rows.length} 座（<10）⇒ 只作参考，不宜作结论`,
  note: `同一座墓 ${A}km vs ${B}km；由 tomb_scores_r*km_latest.json（B5018）派生`,
  aKm: A, bKm: B, count: rows.length,
  medianA: median(rows.map((r) => r[`overall${A}km`])),
  medianB: median(rows.map((r) => r[`overall${B}km`])),
  deltaMedian: median(rows.map((r) => r.delta)),
  drops20: rows.filter((r) => r.delta < -20).length,
  ups5: rows.filter((r) => r.delta > 5).length,
  sandDeltaMedian: median(rows.map((r) => ((r[`scores${B}km`]?.sand ?? 0) - (r[`scores${A}km`]?.sand ?? 0)))),
  rows,
};
const OUT = process.env.TOMB_PAIR_OUT || evidencePath(`tomb_radius_pair_${A}km_vs_${B}km.json`);   // B5576：XMSY 可改道
fs.writeFileSync(OUT, JSON.stringify(out, null, 1), 'utf8');

if (asJson) process.stdout.write(JSON.stringify({ ...out, rows: undefined }) + '\n');
else {
  console.log(`配对 ${out.count} 座 ｜ ${A}km median ${out.medianA} → ${B}km median ${out.medianB}（Δ 中位 ${out.deltaMedian}）`);
  console.log(`  降幅 >20 分：${out.drops20} 座 ｜ 升幅 >5 分：${out.ups5} 座 ｜ sand Δ 中位 ${out.sandDeltaMedian}`);
  const worst = [...rows].sort((x, y) => x.delta - y.delta).slice(0, 3);
  const best = [...rows].sort((x, y) => y.delta - x.delta).slice(0, 3);
  console.log(`  降最多：${worst.map((r) => `${r.name} ${r[`overall${A}km`]}→${r[`overall${B}km`]}`).join(' ｜ ')}`);
  console.log(`  升最多：${best.map((r) => `${r.name} ${r[`overall${A}km`]}→${r[`overall${B}km`]}`).join(' ｜ ')}`);
  console.log(`  ⇒ 已写 ${OUT}`);
}
process.exit(gate && out.count === 0 ? 1 : 0);
