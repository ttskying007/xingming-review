/**
 * B3948 — 闸门脚本**不许静默容忍打错的开关**
 *
 * 这是 B3947 的"修一类"：普查发现闸门普遍用 `process.argv.includes('--gate')` 判断开关，
 * 一旦我把 `--gate` 打成 `--gates`，脚本会**静默退化成"只报告、不判定"并 exit 0**
 * ⇒ **一个看起来绿的闸门，其实什么都没拦**（与 B3862「闸门把检测器坏当成 0 处」同族）。
 *
 * 处置：`scripts/lib/cli_flags.mjs` 的 `assertKnownFlags()`，六个 preflight 用到的闸门脚本在入口处调用。
 */
import { describe, it, expect, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const GATES: Array<[string, string[], string]> = [
  ['scripts/check_evidence_isolation.mjs', ['--gate'], '--gates'],
  ['scripts/audit_duplicate_engine_functions.mjs', ['--gate-dup'], '--gate-dupe'],
  ['scripts/audit_fengshui_silent_fallbacks.mjs', ['--gate'], '--gates'],
  ['scripts/audit_fallback_comparisons.mjs', ['--gate'], '--gates'],
  ['scripts/check_fallback_whitelist_domains.mjs', ['--classify', '--gate'], '--gates'],
  ['scripts/audit_domain_fallbacks.mjs', ['--gate-verdict'], '--gate'],
];

/**
 * B3948：**本测试自己也要遵守证据隔离**（B3894）—— 首版直接 spawn 闸门，
 * 被 `check_evidence_isolation` 抓到 5 处"未传落点开关"（它是对的）。
 */
const ISO = 'tests/fixtures/_audit_b3948';
fs.mkdirSync(ISO, { recursive: true });
const ENV = {
  ...process.env,
  EVIDENCE_ISOLATION_OUT: `${ISO}/isolation.json`,
  AUDIT_EVIDENCE_FILE: `${ISO}/census.json`,
  AUDIT_DOMAINS_FILE: `${ISO}/domains.json`,
  AUDIT_CLASSIFY_FILE: `${ISO}/classify.json`,
  COMPARE_EVIDENCE_FILE: `${ISO}/compare.json`,
  DUP_OUT: `${ISO}/dup.json`,
};

function code(script: string, args: string[]): number {
  try {
    execFileSync(process.execPath, [script, ...args], { stdio: 'ignore', env: ENV });
    return 0;
  } catch (e) {
    return (e as { status?: number }).status ?? 1;
  }
}

/**
 * B5097 —— 本文件要顺序跑 **6 道闸门脚本**（每个都要现起 tsx/node）；整套 `tests/server` 跑下来机器负载高，默认 60s 必假红。
 * 超时与断言失败是**两种红**（B4961）：这几条的断言一直是对的，只是被默认 60s 卡住。
 */
vi.setConfig({ testTimeout: 300_000 });

describe('B3948 闸门脚本参数校验', () => {
  it('锁1：六道闸门用**正确**参数仍然 exit 0（功能没被关掉）', () => {
    for (const [script, ok] of GATES) {
      expect(code(script, ok), `${script} ${ok.join(' ')}`).toBe(0);
    }
  });

  it('锁2：打错开关 ⇒ exit 2（不是静默 0）', () => {
    for (const [script, , typo] of GATES) {
      expect(code(script, [typo]), `${script} ${typo}`).toBe(2);
    }
  });

  it('锁3：helper 与调用点都在（新增参数必须登记白名单）', () => {
    const helper = fs.readFileSync('scripts/lib/cli_flags.mjs', 'utf8');
    expect(helper).toContain('export function assertKnownFlags');
    expect(helper).toContain('process.exit(2)');
    for (const [script] of GATES) {
      expect(fs.readFileSync(script, 'utf8'), script).toContain('assertKnownFlags(process.argv');
    }
  });
});
