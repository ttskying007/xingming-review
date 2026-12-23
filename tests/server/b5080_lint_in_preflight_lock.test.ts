/**
 * B5080 —— **`npm run lint` 从不进 preflight**（0 errors 的闸门不存在）
 *
 * 现场（2026-11-25 实跑）：
 * ```
 * ✖ 3578 problems (0 errors, 3578 warnings)
 *   no-restricted-syntax 1337 ｜ @typescript-eslint/no-explicit-any 1129
 *   @typescript-eslint/no-unused-vars 973 ｜ no-console 84 ｜ react-hooks/exhaustive-deps 49
 * ```
 * 而 `preflight` 的 17 步里**没有 lint** —— 它靠 `tsc` 兜类型，但
 * `no-undef` / `no-unreachable` / `no-constant-condition` 与类型无关。
 * **今天 0 errors 是运气，不是机制。**
 *
 * 口径三档：**errors>0 ⇒ 红**；**warnings 基线 4,000**（当前 3,578，留 12% 余量）——
 * 逼着改 973 个历史遗留会让闸门天天红、然后被关掉（B3860 白名单腐化同族）。
 *
 * 本锁同时满足 `audit_gate_evidence` 的"判定型闸门必须有**真反证**"（静态断言 `exit(1)` 不算）。
 */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

/** eslint 整仓 1,496 文件 ≈ 50s ⇒ 文件级超时（B4931 口径） */
vi.setConfig({ testTimeout: 600_000 });

const SCRIPT = 'scripts/audit_lint_errors.mjs';

function run(env: Record<string, string> = {}) {
  const r = spawnSync(process.execPath, [SCRIPT, '--gate'], {
    encoding: 'utf8',
    env: { ...process.env, LINT_EVIDENCE: 'tests/fixtures/_tmp_b5080_lint.json', ...env },
    timeout: 550_000,
  });
  return { code: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}

describe('B5080 lint 进 preflight（errors 0 ｜ warnings 基线）', () => {
  it('锁1：正常跑 ⇒ exit 0，且同时报 errors 与 warnings（不是一个数）', () => {
    const r = run();
    expect(r.code, r.out.slice(-800)).toBe(0);
    expect(r.out).toMatch(/errors 0/);
    expect(r.out).toMatch(/warnings \d+/);
  });

  it('锁2（**真反证**）：把 warnings 基线压到负数 ⇒ 必须 exit 1 并点名基线', () => {
    // 用 **负数基线**（不是 0）：验的是“比较方向”，而不是“当前计数恰好非零”
    // （B4097/B4098：把基线设成 0 的反证会随计数归零而失效）。
    const r = run({ LINT_WARN_BASELINE: '-1' });
    expect(r.code).toBe(1);
    expect(r.out).toContain('> 基线 -1');
  });

  it('锁3：**errors>0 才红**这一支必须存在，且不许 `--fix` 自动改代码', () => {
    const src = fs.readFileSync(SCRIPT, 'utf8');
    expect(src).toContain('if (errors > 0)');
    expect(src).toContain("process.exit(1)");
    expect(src).not.toMatch(/['"]--fix['"]/);
    // 基线可 env 覆盖（反证要能压低）
    expect(src).toContain('process.env.LINT_WARN_BASELINE');
  });

  it('锁4：已接进 `preflight_code_hygiene`（否则等于没有闸门，B3892）', () => {
    const hyg = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(hyg).toContain("script: 'scripts/audit_lint_errors.mjs'");
    expect(hyg).toContain("args: ['--gate']");
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['audit:lint-errors']).toContain('audit_lint_errors.mjs');
  });

  it('锁5：`ruleId=null` 不许被误标成 `parse-error`（B5051 字段名与值一致）', () => {
    const src = fs.readFileSync(SCRIPT, 'utf8');
    expect(src).toContain('unused-eslint-disable');
    expect(src).not.toContain("m.ruleId ?? 'parse-error'");
  });
});
