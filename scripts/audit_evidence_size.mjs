#!/usr/bin/env node
// B4999 —— docs/evidence 体积与引用率普查（B4998 的结论要能复跑，不能只留在台账文字里）
//
// 用法：
//   node scripts/audit_evidence_size.mjs            # 表格
//   node scripts/audit_evidence_size.mjs --json     # 机读
//   node scripts/audit_evidence_size.mjs --gate     # 总量超阀值才红（默认 200MB）
//
// 判据来源（B4998）：75.6MB 里 PNG 占 96%（117 张 / 72.8MB），未引用 JSON 161 个仅 0.4MB
// ⇒ **不清理**（截图是"当时看起来如何"的唯一证据，且 b4365 等锁会断言存在 + >20KB）。
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const KNOWN = new Set(['--json', '--gate']);
for (const a of argv) {
  if (!KNOWN.has(a)) {
    console.error(`未知参数：${a}\n用法：node scripts/audit_evidence_size.mjs [--json] [--gate]`);
    process.exit(2);
  }
}
const asJson = argv.includes('--json');
const gate = argv.includes('--gate');
const LIMIT_MB = Number(process.env.EVIDENCE_SIZE_LIMIT_MB ?? 200);

const DIR = 'docs/evidence';
if (!fs.existsSync(DIR)) {
  console.log(`${DIR} 不存在（跳过）`);
  process.exit(gate ? 3 : 0);
}

/**
 * 建 `token → 文件列表` 索引（**全树只读一遍**：按字段/文件名逐个遍历会慢 30 倍，B4997b 的教训）。
 * 排除 `docs/evidence/` 自身（否则文件里出现的自己名字会算"被引用"）。
 */
const INDEX = (() => {
  const idx = new Map();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!/node_modules|\.git/.test(p)) walk(p);
        continue;
      }
      if (!/\.(mjs|ts|tsx|js|md)$/.test(e.name)) continue;
      const rel = p.split(path.sep).join('/');
      if (rel.startsWith('docs/evidence/')) continue;
      const s = fs.readFileSync(p, 'utf8');
      for (const tk of new Set(s.split(/[^A-Za-z0-9_.-]+/))) {
        let arr = idx.get(tk);
        if (!arr) { arr = []; idx.set(tk, arr); }
        arr.push(rel);
      }
    }
  };
  for (const d of ['tests', 'scripts', 'docs']) if (fs.existsSync(d)) walk(d);
  return idx;
})();

const files = fs.readdirSync(DIR).filter((f) => fs.statSync(path.join(DIR, f)).isFile());
const byExt = new Map();
const detail = [];
for (const f of files) {
  const st = fs.statSync(path.join(DIR, f));
  const ext = path.extname(f).toLowerCase() || '(none)';
  const e = byExt.get(ext) ?? { ext, n: 0, bytes: 0, referenced: 0, unrefBytes: 0 };
  e.n += 1;
  e.bytes += st.size;
  const refs = INDEX.get(f) ?? [];
  if (refs.length) e.referenced += 1;
  else { e.unrefBytes += st.size; detail.push({ file: f, bytes: st.size, ext }); }
  byExt.set(ext, e);
}
const rows = [...byExt.values()].sort((a, b) => b.bytes - a.bytes);
const totalBytes = rows.reduce((n, r) => n + r.bytes, 0);
const totalMb = totalBytes / 1024 / 1024;
const unrefMb = rows.reduce((n, r) => n + r.unrefBytes, 0) / 1024 / 1024;

const out = {
  at: new Date().toISOString(),
  files: files.length,
  totalMb: Number(totalMb.toFixed(1)),
  unrefMb: Number(unrefMb.toFixed(1)),
  limitMb: LIMIT_MB,
  byExt: rows.map((r) => ({ ...r, mb: Number((r.bytes / 1024 / 1024).toFixed(1)) })),
  ok: totalMb <= LIMIT_MB,
};

if (asJson) {
  process.stdout.write(JSON.stringify(out) + '\n');
} else {
  console.log(`${DIR}：${out.files} 个文件 ｜ ${out.totalMb}MB（未引用 ${out.unrefMb}MB）｜ 阀值 ${LIMIT_MB}MB`);
  console.log('  扩展名   数量   体积    被引用  未引用体积');
  for (const r of out.byExt) {
    console.log(`  ${r.ext.padEnd(7)} ${String(r.n).padStart(5)} ${String(r.mb + 'MB').padStart(7)} ${String(r.referenced).padStart(7)} ${String((r.unrefBytes / 1024 / 1024).toFixed(1) + 'MB').padStart(9)}`);
  }
  if (!out.ok) console.log(`  ❌ 超过阀值 ${LIMIT_MB}MB —— 先看是不是新增了大量截图（B4998：结论是"不清理"，但要知道涨了多少）`);
  else console.log('  ✅ 在阀值内（B4998 的结论：未引用 ≠ 可删 —— 截图是人眼唯一的证据）');
}
process.exit(gate && !out.ok ? 1 : 0);
