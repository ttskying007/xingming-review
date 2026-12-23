#!/usr/bin/env node
/**
 * B4923 —— **有 `--json` 出口的脚本，测试里必须真的 `JSON.parse` 过它**
 *
 * 由来（B4922）：`audit_ledger_todos.mjs --json` 上线后第一次用就炸（截断切断代理对 ⇒ 非法 JSON），
 * 而 B4921 的 5 条锁**全绿** —— 因为那些锁只测了 `--tier=` 的人类可读输出。
 *
 * 判据（三态）：
 * - 脚本里有 `'--json'` 字样 ⇒ 视为**有 JSON 出口**；
 * - 测试里对该脚本名 + `--json` + `JSON.parse` 三件齐 ⇒ `covered`；
 * - 只在测试里提到脚本名、没有 `--json`/`JSON.parse` ⇒ `uncovered`（**告警，不阻断**）；
 * - 测试里根本没有该脚本名 ⇒ `no-test`（信息）。
 *
 * **报告型**（不做门禁）：86 个脚本里很多是"人工看"的，一刀切会制造大量假红。
 *
 * 用法：node scripts/audit_json_outlet_coverage.mjs [--json] [--uncovered-only]
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { bucketArithmetic, ratchet } from './lib/bucket_arithmetic.mjs'; // B5626：分类完备单一真源

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json', '--uncovered-only'], 'node scripts/audit_json_outlet_coverage.mjs [--json] [--uncovered-only]');
const AS_JSON = argv.includes('--json');
const UNCOVERED_ONLY = argv.includes('--uncovered-only');

const scriptDir = 'scripts';
const withJson = readdirSync(scriptDir)
  .filter((f) => f.endsWith('.mjs'))
  .filter((f) => readFileSync(join(scriptDir, f), 'utf8').includes("'--json'"))
  .map((f) => f);

// 收集测试文本（一次读完，避免 N×M 次 IO）
const tests = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (e.name.endsWith('.test.ts') || e.name.endsWith('.test.tsx')) {
      // B5135：扫描期间树会变（别的测试会临时写/删 `tests/_tmp_*`）⇒ 读不到就跳过，不要崩。
      let text = null;
      try {
        text = readFileSync(p, 'utf8');
      } catch (err) {
        if (!err || err.code !== 'ENOENT') throw err;
      }
      if (text !== null) tests.push({ rel: p, text });
    }
  }
};
walk('tests');

const rows = withJson.map((f) => {
  const related = tests.filter((t) => t.text.includes(f));
  // B4923：`import '…/xxx.ts'` 的脚本要用 `tsx` 跑（`node x.mjs --json` 会 ERR_MODULE_NOT_FOUND）——
  // 这类"uncovered"多半是**调用方式不对**，不是 JSON 出口坏了（实测 4 抽 1 命中）。
  const needsTsx = /\.ts['"]/.test(readFileSync(join(scriptDir, f), 'utf8'));
  /**
   * B4924 —— **`covered` 判据收紧**：首版只要求"文件里同时出现 `--json` 与 `JSON.parse`"，
   * 实测抽样 3 个里 2 个是**假绿**：
   * - `audit_comment_strip_usage`：`JSON.parse` 读的是 `package.json`，脚本本身从没跑过 `--json`；
   * - `audit_gate_coverage`：`JSON.parse` 读的是**证据文件**，不是 `--json` 的 stdout。
   *
   * 现在要求：**`JSON.parse(` 出现在 `spawn/exec…该脚本` 的 ±12 行窗口内**。
   */
  const covered = related.some((t) => {
    if (!t.text.includes('--json')) return false;
    const lines = t.text.split(String.fromCharCode(10));
    for (let i = 0; i < lines.length; i += 1) {
      if (!/(?:spawnSync|spawn|execFileSync|execSync)\(/.test(lines[i]) || !lines[i].includes(f)) continue;
      const win = lines.slice(i, i + 12).join(String.fromCharCode(10));
      if (win.includes('--json') && win.includes('JSON.parse')) return true;
    }
    return false;
  });
  return {
    script: f,
    testFiles: related.map((t) => t.rel),
    verdict: covered ? 'covered'
      // B5238：`probe_*` 是 Playwright 浏览器探针（人工跑，CI 不起浏览器）⇒ 单独一类，不混进 no-test
      : /^probe_/.test(f) ? 'manual-ok'
      : (related.length ? 'uncovered' : 'no-test'),
    ...(needsTsx ? { needsTsx: true } : {}),
  };
});

const counts = {
  scriptsWithJson: rows.length,
  covered: rows.filter((r) => r.verdict === 'covered').length,
  uncovered: rows.filter((r) => r.verdict === 'uncovered').length,
  noTest: rows.filter((r) => r.verdict === 'no-test').length,
  manualOk: rows.filter((r) => r.verdict === 'manual-ok').length,
};
/**
 * B5625 —— **分类之和必须等于总数**（B5623/B5624 同族）。
 *
 * 现场：报告写 `脚本 126 个 ｜ covered 44 ｜ uncovered 62 ｜ no-test 0`，
 * 而 44+62+0 = **106**，差的 **20 个是 `manual-ok`（probe_*）**——
 * 它只在最后一行角落里出现，标题行等于宣称"其余 20 个不存在"。
 * 更糟：`UNCOVERED_BASELINE=62` 是写死的数字，`manual-ok` 涨跌**没有任何棘轮**。
 */
const arith = bucketArithmetic([
  ['covered', counts.covered], ['uncovered', counts.uncovered],
  ['no-test', counts.noTest], ['manual-ok', counts.manualOk],
], counts.scriptsWithJson);
counts.sum = arith.sum;
counts.arithmeticOk = arith.ok;
/** `manual-ok` 只能是 `probe_*`（浏览器探针）；否则判据被绕开 */
counts.manualOkMisclassified = rows.filter((r) => r.verdict === 'manual-ok' && !/^probe_/.test(r.script)).map((r) => r.script);

/**
 * **B5238 棘轮**：`uncovered`（有测试但没验 `--json` 结构）只许降（当前 62；B5238 实测：74 里 12 个 `probe_*` 归入 manual-ok）。
 * 新增 `--json` 出口却不加 `JSON.parse` 断言 ⇒ 数字涨 ⇒ 红。
 */
const UNCOVERED_BASELINE = Number(process.env.JSON_OUTLET_UNCOVERED_BASELINE ?? 62);
const GATE = process.argv.includes('--gate');

if (AS_JSON) {
  console.log(JSON.stringify({ counts, rows }, null, 1));
} else {
  console.log(`有 --json 出口的脚本 ${counts.scriptsWithJson} 个 ｜ covered ${counts.covered} ｜ **uncovered ${counts.uncovered}**`
    + ` ｜ no-test ${counts.noTest} ｜ manual-ok ${counts.manualOk}（probe_*）`
    + ` ｜ 合计 ${counts.sum}/${counts.scriptsWithJson}${counts.arithmeticOk ? '' : ' ✗ 分类之和≠总数'}`);
  const show = rows.filter((r) => r.verdict === 'uncovered' || (!UNCOVERED_ONLY && r.verdict === 'no-test'));
  for (const r of show.slice(0, 40)) {
    console.log(`  ${r.verdict === 'uncovered' ? '⚠' : '・'} ${r.script}${r.needsTsx ? '  [需 tsx]' : ''}  (${r.testFiles.slice(0, 2).join(', ') || '无测试'})`);
  }
  console.log(`· manual-ok（浏览器探针）：${counts.manualOk} ｜ ${ratchet('uncovered', counts.uncovered, UNCOVERED_BASELINE).message}`);
  if (!counts.arithmeticOk) {
    console.error(`✗ ${arith.detail} —— 有一类没被打印出来（B5625/B5626）`);
    if (GATE) process.exit(1);
  }
  if (counts.manualOkMisclassified.length) {
    console.error(`✗ manual-ok 只允许 probe_*：${counts.manualOkMisclassified.join(', ')}`);
    if (GATE) process.exit(1);
  }
  if (counts.uncovered === 0) console.log('✓ 所有有测试的 --json 脚本都已覆盖 JSON.parse');
  if (counts.uncovered > UNCOVERED_BASELINE) {
    console.error(`✗ uncovered ${counts.uncovered} > 基线 ${UNCOVERED_BASELINE} —— 新加 --json 出口却没验结构？`);
    if (GATE) process.exit(1);
  }
}
process.exit(0);
