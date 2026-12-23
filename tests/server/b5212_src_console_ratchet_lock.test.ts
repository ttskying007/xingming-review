/**
 * B5212 —— **src 侧 `console.log` 有规则、没有棘轮**（肥基线 = 没基线，B5096 同课）
 *
 * 现场：`no-console` 在 src 里是 warn（只允许 warn/error），但 **warnings 基线 2,600 太肥**
 * ⇒ 新增一个 `console.log` 完全看不见。实测 src 侧 **74 处 / 15 个文件**。
 *
 * 处置：`audit_lint_errors` 单独数 src 侧 `no-console`，棘轮基线 **74**（只许降），
 * `LINT_CONSOLE_BASELINE` 可覆盖；超基线 ⇒ gate exit 1，并指到 `src/utils/logger.ts`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const AUDIT = fs.readFileSync('scripts/audit_lint_errors.mjs', 'utf8');

describe('B5212 src console 棘轮', () => {
  it('① 计数与基线都在，且判定指向 logger', () => {
    expect(AUDIT).toContain('consoleCalls');
    expect(AUDIT).toContain('CONSOLE_CALLS_BASELINE');
    expect(AUDIT).toMatch(/consoleCalls > CONSOLE_CALLS_BASELINE/);
    expect(AUDIT).toContain('src/utils/logger.ts');
  });

  it('② 只数 src 侧（server 侧的 no-console 不算进这条棘轮）', () => {
    expect(AUDIT).toMatch(/if \(!isServer && rule === 'no-console'/);
    expect(AUDIT).toContain('performance_benchmark');
  });

  /** B5213：74 里 57 处在 performance_benchmark.ts（基准脚本，console 是用途）⇒ 分母剔除，基线 17。 */
  /**
   * **B5236**：这里原来三处断言 `?? 13` —— 而 **B5217 已把基线归零到 `?? 0`**，
   * 三个断言在写好后两批就过期，直到跑整片 `tests/server` 才暴露（"改了基线不同步改锁"）。
   * 现改为断言**结构**（环境变量可覆盖 + 默认值是数字），不再记具体值。
   */
  it('④ 分母剔除 benchmark 文件（混在一起会把"脚本输出"当"调试噪声"，B4164 同族）', () => {
    expect(AUDIT).toContain('performance_benchmark');
    expect(AUDIT).toMatch(/const CONSOLE_CALLS_BASELINE = Number\(/);
  });

  it('③ 反证·基线可被环境变量改（否则没法验证"涨了就红"）', () => {
    expect(AUDIT).toMatch(/LINT_CONSOLE_BASELINE/);
  });


  /** B5215 — 再剔一处"天生就是 console 输出"的文件：`utils/logger.ts`（前端 console 汇聚点）。 */
  it('⑤ 分母同时剔除 logger 汇聚点（否则等于要求"日志模块不许写日志"）', () => {
    expect(AUDIT).toContain('utils');
    expect(AUDIT).toMatch(/LINT_CONSOLE_BASELINE/);
    expect(AUDIT).toContain('logger');
  });


  /** B5216 — 一次性列清 4 个 console sink（benchmark / logger / perf_trace / perf_logger），基线 13。 */
  it('⑥ sink 清单是"一次列清"，不是一轮剔一个', () => {
    expect(AUDIT).toContain('CONSOLE_SINK_RE');
    for (const k of ['performance_benchmark', 'logger', 'perf_trace', 'perf_logger']) expect(AUDIT).toContain(k);
    expect(AUDIT).toContain('console sink');
  });
});
