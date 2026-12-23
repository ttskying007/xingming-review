#!/usr/bin/env node
/**
 * B5576 —— **闸门脚本不许把证据写进仓库（测试跑一次就脏一次）**。
 *
 * 由来：`b5292` / `b3842` / `b3843` / `b4346` 四支闸门被 `npm test` **真执行**，它们把
 * `new Date().toISOString()` 写进 `docs/evidence/` 下**已跟踪**的文件 ⇒ 每跑一次测试，
 * `git status` 就多 3–4 个改动；"工作区保持干净"这条验收被静默破坏，人还容易误以为是自己改的。
 *
 * 判据（静态，秒级）：
 *  - 任何 `scripts/**.mjs` 里对 `docs/` 路径的 `writeFileSync` / `mkdirSync` / `appendFileSync`，
 *    该文件**必须**引用 `process.env`（或用 `scripts/lib/out_path.mjs` 的 `evidenceDir/evidencePath`）；
 *  - 否则必须在 `MANUAL_ONLY` 白名单里写明"为什么允许写仓库，以及为什么不会变脏"。
 *
 * 白名单是**承诺**：`stale` 检测 —— 白名单里的文件若已不再写 `docs/`，本闸门也报红（防止空转）。
 *
 * 用法：`node scripts/audit_evidence_write_scope.mjs [--json] [--gate]`
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('.');
const SCRIPTS = path.join(ROOT, 'scripts');

/**
 * 允许**无条件**写仓库内 `docs/` 的脚本（人工运行；测试不执行，或内容完全确定）。
 * key = 相对仓库根的路径；value = 理由。
 */
const MANUAL_ONLY = {
  // 生成**确定性** Markdown 报告（无墙钟/无环境读数），重跑字节相同 ⇒ 不会把工作区弄脏；
  // 且测试不执行它（由人工按需重生成）。
  'scripts/audit_bazi_source_quotes.mjs': '确定性报告：输出只由源码引文决定，重跑字节相同；测试不执行',
  // 这里是**自测夹具字符串**（给 `audit_gate_evidence` 造"写证据但没标注"的假脚本），不是真写盘。
  'scripts/audit_evidence_verdict.mjs': '自测夹具字符串（假脚本源码），不真写盘',
};

/** `probe_*` 是**手动探针**：只在人工取证时运行，证据本身就是要提交的快照。 */
const PROBE_REASON = '手动探针（不进 preflight/测试）：证据是人工取证快照，需显式提交';

const WRITE_CALL = /\b(?:writeFileSync|appendFileSync|mkdirSync)\s*\(/;
const DOCS_LITERAL = /['"`](?:\.\/)?docs\/|'docs\/|path\.join\(\s*[A-Za-z_$][\w$]*\s*,\s*['"`]docs\//;

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name.endsWith('.mjs')) out.push(p);
  }
  return out;
}

/**
 * 极简逐行判：同一行既在写文件、又指向 docs/ ⇒ 命中。
 * `--selftest` 也走这里（同一份判据，不许另写一份）。
 */
function scanSource(src) {
  const lines = src.split(/\r?\n/);
  const hits = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // 注释里的示例不算（`check_evidence_isolation` 就靠注释描述判据，曾被误判成 3 处违规）
    if (/^\s*(\*|\/\/)/.test(line)) continue;
    if (!WRITE_CALL.test(line)) continue;
    // 允许跨行写法：向后看 3 行找 docs 字面量
    const window = lines.slice(i, i + 4).join(' ');
    if (!DOCS_LITERAL.test(window) && !/evidenceDir\(|evidencePath\(/.test(window)) continue;
    // 已在同一行/同一窗口做 env 覆盖的写法不算（如 process.env.X || 'docs/...'）
    if (/process\.env\.[A-Z0-9_]+/.test(window)) continue;
    if (/evidenceDir\(|evidencePath\(/.test(window)) continue;
    hits.push({ line: i + 1, text: line.trim().slice(0, 160) });
  }
  return { src, hits, usesResolver: /evidenceDir\(|evidencePath\(/.test(src) };
}

function scanFile(abs) {
  return scanSource(fs.readFileSync(abs, 'utf8'));
}

/** 反证：喂一段"写证据且无 env 覆盖"的假源码，必须被抓到。 */
if (process.argv.includes('--selftest')) {
  const bad = scanSource("import fs from 'node:fs';" + String.fromCharCode(10)
    + "fs.writeFileSync('docs/evidence/_tmp_selftest.json', '{}');");
  const good = scanSource("import { evidencePath } from './lib/evidence_path.mjs';" + String.fromCharCode(10)
    + "fs.writeFileSync(evidencePath('_tmp_selftest.json'), '{}');");
  const okSelf = bad.hits.length > 0 && good.hits.length === 0;
  console.log(`self-test: 违规样例命中 ${bad.hits.length}（期望 ≥1）／合规样例命中 ${good.hits.length}（期望 0）`);
  process.exit(okSelf ? 0 : 1);
}

const violations = [];
const allowlisted = [];
const staleAllow = [];
const seen = new Set();

for (const abs of walk(SCRIPTS)) {
  const rel = path.relative(ROOT, abs).split(path.sep).join('/');
  const { hits, usesResolver } = scanFile(abs);
  if (hits.length === 0) continue;
  const entry = { script: rel, hits, usesResolver };
  seen.add(rel);
  if (MANUAL_ONLY[rel]) allowlisted.push({ ...entry, reason: MANUAL_ONLY[rel] });
  else if (/^scripts\/probe_[^/]+\.mjs$/.test(rel)) allowlisted.push({ ...entry, reason: PROBE_REASON });
  else violations.push(entry);
}

for (const key of Object.keys(MANUAL_ONLY)) {
  if (!seen.has(key)) staleAllow.push(key);
}

const ok = violations.length === 0 && staleAllow.length === 0;
const summary = {
  at: new Date().toISOString(),
  scanned: walk(SCRIPTS).length,
  violations: violations.length,
  allowlisted: allowlisted.length,
  staleAllowlist: staleAllow.length,
  detail: violations,
  stale: staleAllow,
  ok,
};

if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify(summary, null, 1) + String.fromCharCode(10));
} else {
  console.log(
    `证据写入范围：扫描 ${summary.scanned} 支脚本｜违规 ${violations.length}｜白名单 ${allowlisted.length}` +
      `｜白名单失效 ${staleAllow.length}`,
  );
  for (const v of violations) {
    console.log(`  ✗ ${v.script}`);
    for (const h of v.hits) console.log(`      L${h.line}: ${h.text}`);
    console.log('      ⇒ 改用 `evidenceDir()/evidencePath()`（scripts/lib/out_path.mjs），或写进 MANUAL_ONLY 并给理由');
  }
  for (const s of staleAllow) console.log(`  ✗ 白名单已失效（不再写 docs/）：${s} —— 删掉这条豁免`);
}

if (process.argv.includes('--gate') && !ok) process.exit(1);
process.exit(0);
