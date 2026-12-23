#!/usr/bin/env node
/**
 * B4098 — **反证的长效性**：反证若依赖"基线 > 0"，一旦该基线被修到 0，这条锁就**永远绿**（假绿）。
 *
 * 现场（B4097）：`b4091` 锁7 用 `CATCH_SWALLOW_BASELINE=0` 让"待裁定 > 0"成立；
 * 待裁定归零后 `0 > 0` 为假 ⇒ 反证不再触发，而锁本身仍显示通过。
 * 同类（B3869）：基线写死在 5 个锁里，清零时一次打红 5 个。
 *
 * 判据：测试里 spawn 某个闸门并**把 BASELINE 设成 0**（或注释里写"压低基线到 0"）⇒ 候选。
 * 三档：
 *   ✅ durable  —— 同时注入了坏样例（`AUDIT_EXTRA_DIR` / `AUDIT_SCAN_DIRS` / 临时目录），或改用负数基线
 *   ❌ fragile  —— 只靠"基线 0"（归零即失效）
 *
 * 用法：node scripts/audit_gate_evidence_durability.mjs [--json] [--md <path>] [--gate]
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');
const GATE = args.includes('--gate');
const mdIdx = args.indexOf('--md');
const MD_OUT = mdIdx >= 0 ? args[mdIdx + 1] : null;
const BASELINE = Number(process.env.GATE_DURABILITY_BASELINE ?? 0);

const files = [];
(function walk(d) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.test.ts')) files.push(p);
  }
})('tests');

const hits = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  if (!/BASELINE/.test(src)) continue;
  const lines = src.split(String.fromCharCode(10));
  lines.forEach((l, i) => {
    // spawn 里把基线设成 0（排除注释行）
    if (/^\s*(\*|\/\/)/.test(l)) return;
    if (!/BASELINE:\s*'0'|BASELINE:\s*"0"|BASELINE=0/.test(l)) return;
    /**
     * B4824 —— **「基线同步断言」不是反证**。
     *
     * 现场：面板截断清零后，6 个锁写 `expect(read(...)).toContain("PANEL_TRUNC_BASELINE: '0'")`
     * （防止基线被别人改回去）⇒ 本闸门把 8 处全判成 fragile。
     * 判据修正：**只有「把基线传给子进程」才算**（`env:` / `process.env`）；
     * 纯 `expect(...).toContain(...)` 是同步断言（README/源码面），不可能"归零即失效"。
     */
    if (/toContain\(|toMatch\(/.test(l) && !/env:|process\.env/.test(l)) return;
    // 该测试文件是否同时注入了坏样例 / 用了负数基线
    /**
     * B4841 —— **「压低基线以验证会红」是合法用法**（B3862/B3868 的 drills 都这么做），
     * 与「依赖基线非零」（fragile）是两件事。区分办法：让作者**显式标注**
     * `durable-by-design`（理由写在代码里，B3960 口径），否则仍按 fragile 计。
     */
    const durable = /AUDIT_EXTRA_DIR|AUDIT_SCAN_DIRS|_audit_|PROBE_OUT|mkdtemp|'-1'|"-1"|durable-by-design/.test(src);
    hits.push({
      file: path.relative(process.cwd(), f).split(String.fromCharCode(92)).join('/'),
      line: i + 1,
      verdict: durable ? 'durable' : 'fragile',
      snippet: l.trim().slice(0, 110),
    });
  });
}

const fragile = hits.filter((h) => h.verdict === 'fragile');
const out = { at: new Date().toISOString(), batch: 'B4098', scanned: files.length, total: hits.length, durable: hits.length - fragile.length, fragile: fragile.length, baseline: BASELINE, hits };

if (MD_OUT) {
  const L = ['# 闸门反证的长效性（B4098）', '', `扫描 ${files.length} 个测试文件｜"设基线为 0" ${hits.length} 处｜**依赖非零基线 ${fragile.length}**`, '', '## ❌ fragile（基线归零即失效 ⇒ 永远绿）', ''];
  for (const h of fragile) L.push(`- \`${h.file}:${h.line}\` — \`${h.snippet}\``);
  fs.writeFileSync(MD_OUT, L.join(String.fromCharCode(10)), 'utf8');
}
if (JSON_OUT) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`扫描 ${files.length} 测试文件｜设基线为 0 的 ${hits.length} 处｜依赖非零基线（fragile）${fragile.length}（基线 ${BASELINE}）`);
  for (const h of fragile) console.log(`  ❌ ${h.file}:${h.line}  ${h.snippet}`);
}
if (GATE && fragile.length > BASELINE) {
  console.error(`\n❌ fragile 反证 ${fragile.length} > 基线 ${BASELINE}（反证不要依赖"基线 > 0"）`);
  process.exit(1);
}
process.exit(0);
