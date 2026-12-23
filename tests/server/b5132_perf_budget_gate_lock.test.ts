/**
 * B5132 —— **热路径性能预算的唯一判据没有任何自动入口**
 *
 * 现场（2026-11-26）：
 * - `tests/engine/yin_performance_benchmark.test.ts`（7 个用例，断言 `evaluateXuePoint ≤25ms`、
 *   `ringMean ≤2ms`、`computePointFacing ≤12ms` 等**热路径毫秒预算**）被 `vitest.config.ts` **排除出主跑**
 *   （B718：全量并发重负载下阈值中位数超额，单跑稳定过）；
 * - `vitest.perf.config.ts`（B1412）为它开了专项通道，但 **`grep vitest.perf.config scripts/ package.json AGENTS.md` 为空**
 *   ⇒ 这套预算「七天不跑也没人知道」，与 B5080（lint 从不进 preflight）/ B5131（批命不编译）同族。
 *
 * 处置：`scripts/audit_perf_budget.mjs` 独占跑专项通道（~5s，不写产物），进 `preflight_code_hygiene`（30 → 31 条）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const HYGIENE = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');

describe('B5132 热路径性能预算进闸门', () => {
  /**
   * **B5137 自我勘误（判据有适用域，B4164 同族）**
   *
   * 原来这里断言 `j.ok === true`（7 个毫秒预算全过）。整片并行跑 `server + utils`（3,757 用例）时
   * 它**必红**：`evaluateXuePoint ≤25ms` 这类判据只在**独占环境**成立 —— 那正是
   * `vitest.config.ts` 把它排除出主跑的原因（B718），也是本闸门进 `preflight_code_hygiene`
   * （独占阶段）的原因。在锁里重复断言预算值 = 把"负载"当成"代码坏了"。
   *
   * 现在锁只断言**通道能真跑、失败语义是预算而不是崩溃**；
   * 「预算必须过」由 preflight 独占执行时判定（②会断言它确实在 preflight 里）。
   */
  it('① 专项通道真实可跑：要么 7 个预算全过，要么**因预算阈值而失败**（不是崩）', () => {
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/audit_perf_budget.mjs', '--json'], {
        encoding: 'utf8', timeout: 600_000, stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      out = String((e as { stdout?: string }).stdout ?? '');
    }
    const j = JSON.parse(out.slice(out.indexOf('{'))) as { ok: boolean; code: number; summary: string; firstFail?: string };
    expect(typeof j.ok).toBe('boolean');
    expect(j.code).toBe(code);
    if (code === 0) {
      expect(j.ok).toBe(true);
      expect(j.summary).toContain('7 passed');   // 独占机器上必须全过
    } else {
      // 争用下的合法失败：必须是"某条 ms 预算超了"，而不是模块找不到/解析失败
      expect(j.ok).toBe(false);
      // 阈值型失败的两种文案都算：带 ms 的对比，或 `AssertionError: expected <数字> …`
      expect(String(j.firstFail ?? '')).toMatch(/\d+(\.\d+)?\s*ms|大于|≤|<=|AssertionError: expected \d/);
    }
  });

  it('② 接线：进了 `preflight_code_hygiene`，且有 npm script', () => {
    expect(HYGIENE).toContain("scripts/audit_perf_budget.mjs");
    expect(PKG.scripts['audit:perf-budget']).toContain('scripts/audit_perf_budget.mjs');
  });

  it('③ 前提钉住：主配置**仍然排除**它（否则本闸门就是在重复主跑），且专项配置存在', () => {
    const cfg = splitCfg('vitest.config.ts');
    expect(cfg).toContain("exclude: ['tests/engine/yin_performance_benchmark.test.ts']");
    expect(fs.existsSync('vitest.perf.config.ts')).toBe(true);
    expect(fs.existsSync('tests/engine/yin_performance_benchmark.test.ts')).toBe(true);
  });

  it('④ 反证·不是把主配置改宽了：`vitest.perf.config.ts` 自己置空了 exclude', () => {
    const perf = splitCfg('vitest.perf.config.ts');
    expect(perf).toMatch(/exclude:\s*\[\s*\]/);
  });

  it('⑤ 脚本只跑专项通道，不写产物、不改主配置', () => {
    const src = stripComments(fs.readFileSync('scripts/audit_perf_budget.mjs', 'utf8'));
    expect(src).toContain("'--config'");
    expect(src).toContain('vitest.perf.config.ts');
    // 不得触碰主配置或写 dist
    expect(src).not.toMatch(/writeFileSync|vitest\.config\.ts/);
  });
});

function splitCfg(p: string): string {
  return stripComments(fs.readFileSync(p, 'utf8'));
}
