#!/usr/bin/env node
/**
 * B5132 —— **热路径性能预算的唯一判据没有任何自动入口**
 *
 * 现场（2026-11-26）：
 * - `tests/engine/yin_performance_benchmark.test.ts`（7 个用例，断言 `evaluateXuePoint ≤25ms`、
 *   `ringMean ≤2ms`、`computePointFacing ≤12ms` 等**热路径毫秒预算**）被 `vitest.config.ts` **排除出主跑**
 *   （B718：全量并发重负载下阈值中位数超额，单跑稳定过）；
 * - `vitest.perf.config.ts`（B1412）为它开了专项通道，但**全仓没有任何地方引用它** ——
 *   `grep vitest.perf.config scripts/ package.json AGENTS.md` 为空；
 * - ⇒ 这套热路径预算**七天不跑也没人知道**，与 B5080（lint 从不进 preflight）/ B5131（批命不编译）同族。
 *
 * 本脚本把专项通道接进 `preflight_code_hygiene`（实测 **~4s**，不写产物）。
 * 注意：它**不能在主跑里并与全量并发**（那正是它被排除的原因），而 preflight 代码卫生阶段是**独占**的。
 *
 * 用法：
 *   node scripts/audit_perf_budget.mjs          # 失败 ⇒ exit 1
 *   node scripts/audit_perf_budget.mjs --json
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json'], 'node scripts/audit_perf_budget.mjs [--json]');
const AS_JSON = argv.includes('--json');

const CFG = 'vitest.perf.config.ts';
const TEST = path.join('tests', 'engine', 'yin_performance_benchmark.test.ts');
const VITEST = path.join('node_modules', 'vitest', 'vitest.mjs');

if (!existsSync(CFG) || !existsSync(TEST)) {
  console.error(`❌ 前提缺失：${!existsSync(CFG) ? CFG : TEST} 不存在 —— 性能预算通道变了，请复核本闸门`);
  process.exit(2);
}

let code = 0;
let out = '';
try {
  out = execFileSync(process.execPath, [VITEST, 'run', '--config', CFG, TEST], {
    encoding: 'utf8',
    timeout: 600_000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
} catch (e) {
  code = (e?.status ?? 1) || 1;
  out = String(e?.stdout ?? '') + String(e?.stderr ?? '');
}

/** 从 vitest 输出里抽出 "Tests  7 passed" 这类汇总行 */
const summary = (out.split(/\r?\n/).map((l) => l.trim()).find((l) => /^Tests\s+\d/.test(l)) ?? '').slice(0, 120);
/** 失败时抓首个断言失败的毫秒对比（便于一眼看出预算超了多少） */
const firstFail = (out.split(/\r?\n/).map((l) => l.trim()).find((l) => /AssertionError|expected .* to be less than/.test(l)) ?? '').slice(0, 160);

if (AS_JSON) {
  process.stdout.write(JSON.stringify({ ok: code === 0, code, summary, firstFail }, null, 1) + String.fromCharCode(10));
} else if (code === 0) {
  console.log(`热路径性能预算通过（专项通道 ${CFG}）${summary ? '：' + summary : ''}`);
} else {
  console.error('❌ 热路径性能预算未通过（专项通道）：');
  if (summary) console.error('   ' + summary);
  if (firstFail) console.error('   ' + firstFail);
}
process.exit(code === 0 ? 0 : 1);
