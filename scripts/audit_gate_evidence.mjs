#!/usr/bin/env node
/**
 * B4037 — **闸门反证审计**：每个 gate 是否真有"它会红"的证据
 *
 * 起因（B4030 的第二层）：
 * B4030 管的是「闸门有没有人跑」（覆盖率）。但「有人跑」不等于「它会红」——
 * 判据写错、基线设成 999、比较方向反了，闸门照样每次都 exit 0。
 * 本仓已经踩过这类：`b3942` 只静态断言源码里有 `process.exit(1)`，**从没真跑一次让它红**。
 *
 * 判据（纯静态，~1s）：
 *   1. 收集"判定型"入口：npm script 里含 `--gate` 的（以及 `check_*` / `audit:*:gate`）；
 *   2. 找到引用该脚本的测试文件；
 *   3. 在测试文件里找**反证证据**：真跑并断言非 0（`status).toBe(1)` / `exitCode` / `DUP_BASELINE: '0'` /
 *      注释里的「反证」/ 环境变量压低基线）；
 *   4. 无证据 ⇒ `no-refutation`（`--gate` 时 exit 1）。
 *
 * 用法：node scripts/audit_gate_evidence.mjs [--json] [--gate] [--md <path>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { stripCommentLines } from './lib/comment_strip.mjs';   // B4879：剥注释单一真源
import { resolveOutPath } from './lib/out_path.mjs';   // B4877b：绝对路径落点
import { readOrNull, walkFiles } from './lib/fs_scan.mjs';   // B5135：扫描期间树会变

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const gate = args.includes('--gate');
const mdIdx = args.indexOf('--md');
const mdPath = mdIdx >= 0 ? args[mdIdx + 1] : null;
const ROOT = process.cwd();

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const scripts = pkg.scripts ?? {};

/** 判定型入口：命令行里带 `--gate` 的 */
const gateEntries = Object.entries(scripts)
  .filter(([, cmd]) => /--gate/.test(String(cmd)))
  .map(([name, cmd]) => {
    // 允许 `scripts/` 与 `tests/fixtures/`（后者用于反证演练：临时 gate 脚本不许污染 scripts/）
    const m = String(cmd).match(/(?:scripts|tests\/fixtures)\/[\w./-]+\.mjs/);
    return { name, cmd: String(cmd), script: m ? m[0] : null };
  })
  .filter((x) => x.script);

/**
 * B4037b — 反证演练注入口：`GATE_EVIDENCE_EXTRA='name::path/to.mjs'`
 * （反证只能这么测：往 package.json 塞假入口会污染真实脚本清单，而且**测试源码里出现该脚本名**
 *  会让"有没有测试"的判据自己命中自己 —— 这是 B3897「文件里提脚本名被当成 spawn」的同族坑）。
 */
if (process.env.GATE_EVIDENCE_EXTRA) {
  const [nm, sp] = process.env.GATE_EVIDENCE_EXTRA.split('::');
  if (nm && sp) gateEntries.push({ name: nm.trim(), cmd: `node ${sp.trim()} --gate`, script: sp.trim() });
}

/**
 * B5135 —— 遍历与读取都可能撞上"树在变"：`b4877c` ④ 曾报
 * `ENOENT: stat 'tests/server/.tmp_history_store.json.tmp'`（历史库测试的临时改名文件）。
 * 现在统一走 `lib/fs_scan.mjs`（消失即跳过），不再裸 `statSync`/`readFileSync`。
 */
const testFiles = walkFiles(path.join(ROOT, 'tests'), (n) => /\.(ts|tsx|mjs)$/.test(n))
  .map((f) => {
    const text = readOrNull(f);
    return text === null ? null : {
      rel: path.relative(ROOT, f).split(path.sep).join('/'),
      text: stripCommentLines(text),
    };
  })
  .filter((x) => x !== null);

/** 反证证据的写法（任一命中即算） */
/**
 * 反证证据 = **语境** + **断言**，两者都要（B4037b）。
 * - 语境：文件里出现"反证 / 演练 / drill / 坏样例 / 压到"之类 —— 说明这段测试的意图是"逼它红"；
 * - 断言：出现对子进程退出码的 `toBe(1)`（变量名不限：`code` / `status` / `gate.status` …）。
 *
 * 第一版用单个 `/反证/` ⇒ 12/12 全绿（注释里写两个字就算）；第二版只认 `expect(run(...)).toBe(1)`
 * ⇒ 6 个**真有反证**的闸门假红（它们写的是 `const { code } = run(); expect(code).toBe(1)`）。
 * 组合判据两边都躲开。
 */
const REFUTATION_CUE = /反证|演练|drill|坏样例|压到|压至/i;
// 两种真实写法：
//   ① `const { code } = run(...); expect(code).toBe(1)`
//   ② `expect(run({ BASELINE: '-1' })).toBe(1)`（run() 里还可能再套括号 ⇒ 允许 120 字符任意内容）
const EXIT1_ASSERT = /expect\(\s*[\w.]+\s*\)\.(toBe|toEqual)\(\s*1\s*\)|expect\(\s*run\([\s\S]{0,120}?\)\s*\)\.(toBe|toEqual)\(\s*1\s*\)/;
const BASELINE_FORCE = /_BASELINE:\s*'?0'?|BASELINE\s*=\s*['"]?0['"]?|PROBE_ASSERT fail/;

const rows = gateEntries.map(({ name, cmd, script }) => {
  const base = path.basename(script);
  const related = testFiles.filter((f) => f.text.includes(base));
  const withRef = related.filter((f) => {
    if (BASELINE_FORCE.test(f.text)) return true;
    return REFUTATION_CUE.test(f.text) && EXIT1_ASSERT.test(f.text);
  });
  return {
    name, script, cmd: cmd.slice(0, 110),
    testFiles: related.map((f) => f.rel),
    refuting: withRef.map((f) => f.rel),
    verdict: withRef.length > 0 ? 'has-refutation' : (related.length > 0 ? 'no-refutation' : 'no-test'),
  };
});

const summary = {
  gates: rows.length,
  hasRefutation: rows.filter((r) => r.verdict === 'has-refutation').length,
  noRefutation: rows.filter((r) => r.verdict === 'no-refutation').length,
  noTest: rows.filter((r) => r.verdict === 'no-test').length,
};
const offenders = rows.filter((r) => r.verdict !== 'has-refutation');

const out = { at: new Date().toISOString(), summary, rows };
if (asJson) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`判定型入口 ${summary.gates} 个 ｜ 有反证 ${summary.hasRefutation} ｜ **无反证 ${summary.noRefutation}** ｜ 无测试 ${summary.noTest}`);
  for (const r of offenders) {
    console.log(`  ❌ ${r.name}（${r.verdict}）  ${r.script}`);
    console.log(`     已有测试：${r.testFiles.join(', ') || '（无）'}`);
    console.log('     处置：加一条"压低基线/注入坏样例 ⇒ 期望 exit 1"的真反证；静态断言 `源码含 exit(1)` 不算');
  }
  if (offenders.length === 0) console.log('✅ 每个判定型闸门都有"它会红"的证据');
}

fs.mkdirSync(path.join(ROOT, 'docs/evidence'), { recursive: true });
const outFile = process.env.GATE_EVIDENCE_OUT || 'docs/evidence/_tmp_b4037_gate_evidence.json';
fs.writeFileSync(resolveOutPath(outFile, ROOT), JSON.stringify(out, null, 2), 'utf8');
if (mdPath) {
  const lines = ['# 闸门反证审计（B4037）', '', `有反证 ${summary.hasRefutation} / 无反证 ${summary.noRefutation} / 无测试 ${summary.noTest}`, '', '| 入口 | 判定 | 反证测试 |', '|---|---|---|'];
  for (const r of rows) lines.push(`| \`${r.name}\` | ${r.verdict} | ${r.refuting.join(', ') || '—'} |`);
  fs.writeFileSync(path.join(ROOT, mdPath), lines.join('\n'), 'utf8');
}
if (gate && offenders.length > 0) process.exit(1);
process.exit(0);
