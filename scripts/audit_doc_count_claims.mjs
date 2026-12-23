#!/usr/bin/env node
/**
 * B5207 —— **文档里的"步数/条数"也要与代码对拍**（B5206 的教训做成判据）
 *
 * 由来：发布检查清单曾写「`preflight` 十六/十七步」，而实际是 **17/18**；又写「代码卫生 31 条」，
 * 而那时已经是 33 条。这类"数错了"不会让任何测试变红，却会让照着做的人**少跑一步**。
 *
 * 判据（只取**确定性可数**的两项，避免误报）：
 *   ① `scripts/preflight_code_hygiene.mjs` 的 `script:` 条目数  == 文档里「代码卫生 N 条」
 *   ② `scripts/preflight.mjs` 的 `run(` 调用数              == 文档里「十八步」（含 build）
 *      且其中受 `if (!skipBuild)` 控制的 1 个 ⇒ `--skip-build` 为 17 步
 *
 * 为什么不管 `verify:prod` 的"六条"：它内部有**条件 record**（公网可 `--local` 跳过、历史库可跳过），
 * 静态数不出来 —— 强行数会把 10 个 `record(` 当成 10 条（本脚本首版就是这个错）。
 *
 * 用法：node scripts/audit_doc_count_claims.mjs [--json]
 * 退出码：0 = 一致；1 = 有漂移。
 */
import { readFileSync } from 'node:fs';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(process.argv.slice(2), ['--json'], 'node scripts/audit_doc_count_claims.mjs [--json]');
const AS_JSON = process.argv.includes('--json');

const HYGIENE_DOC = 'docs/发布检查清单.md';

/** 数"代码卫生"的脚本条目（每条形如 `    script: 'scripts/x.mjs',`） */
export function countHygieneChecks(src) {
  return (src.match(/^\s*script:/gm) ?? []).length;
}

/** 数 preflight 的步骤：`run(` 调用总数 + 其中受 `if (!skipBuild)` 控制的个数 */
export function countPreflightSteps(src) {
  const total = (src.match(/^\s*(?:if \(!skipBuild\) )?run\(/gm) ?? []).length;
  const buildOnly = (src.match(/^\s*if \(!skipBuild\) run\(/gm) ?? []).length;
  return { total, skipBuild: total - buildOnly, buildOnly };
}

/** 从文档里取声明值（没写返回 NaN） */
export function claimsFromDoc(doc) {
  // 文档里是 `**33 条**：…` 与 `**十八步**（含 build）`（中文数字）
  const CN = { 十六: 16, 十七: 17, 十八: 18, 十九: 19, 二十: 20 };
  const hygiene = new RegExp("[*]{2}([0-9]+) 条[*]{2}").exec(doc);
  const stepsCn = new RegExp("[*]{2}(十[六七八九]|二十)步[*]{2}（含 build）").exec(doc);
  return {
    hygiene: hygiene ? Number(hygiene[1]) : NaN,
    steps: stepsCn ? (CN[stepsCn[1]] ?? NaN) : NaN,
  };
}

const RUN_AS_SCRIPT = Boolean(process.argv[1] && process.argv[1].split(String.fromCharCode(92)).join('/').endsWith('scripts/audit_doc_count_claims.mjs'));
if (RUN_AS_SCRIPT) {
  const hygieneSrc = readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
  const preflightSrc = readFileSync('scripts/preflight.mjs', 'utf8');
  const doc = readFileSync(HYGIENE_DOC, 'utf8');

  const actual = {
    hygiene: countHygieneChecks(hygieneSrc),
    steps: countPreflightSteps(preflightSrc),
  };
  const claims = claimsFromDoc(doc);

  const rows = [
    {
      key: 'hygiene',
      claimed: claims.hygiene,
      actual: actual.hygiene,
      detail: `代码卫生条目：代码 ${actual.hygiene} 条 ／ 文档写 ${claims.hygiene} 条`,
    },
    {
      key: 'preflight-build',
      claimed: claims.steps,
      actual: actual.steps.total,
      detail: `preflight 步数（含 build）：代码 ${actual.steps.total} ／ 文档写 ${claims.steps}`,
    },
    {
      key: 'preflight-skipbuild',
      claimed: Number.isFinite(claims.steps) ? claims.steps - 1 : NaN,
      actual: actual.steps.skipBuild,
      detail: `preflight 步数（--skip-build）：代码 ${actual.steps.skipBuild} ／ 文档隐含 ${Number.isFinite(claims.steps) ? claims.steps - 1 : '?'}`,
    },
  ];

  const drift = rows.filter((r) => !Number.isFinite(r.claimed) || r.claimed !== r.actual);

  if (AS_JSON) {
    process.stdout.write(JSON.stringify({ doc: HYGIENE_DOC, rows, drift: drift.map((d) => d.key) }, null, 1) + String.fromCharCode(10));
  } else {
    console.log(`文档数字对拍（${HYGIENE_DOC}）：`);
    for (const r of rows) console.log(`  ${drift.includes(r) ? '✗' : '✓'} ${r.detail}`);
    if (drift.length === 0) console.log('✅ 步数/条数与代码一致');
    else console.log(`✗ 有 ${drift.length} 处漂移：${drift.map((d) => d.key).join(', ')} —— 改文档或改代码，别让读者照旧数字执行`);
  }

  process.exit(drift.length === 0 ? 0 : 1);
}

