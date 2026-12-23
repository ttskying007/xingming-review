/**
 * B4091 — 逐项降级必须**可解释**（B3807 口径）
 *
 * `runYinExtendedAnalysis` 的五个子分析各自 `try/catch` 独立降级（避免一处异常拖垮全部），
 * 但 catch 里只有 `console.warn` ⇒ 面板对应块**静默消失**，用户看不出"这块没算，还是算出来是空的"。
 *
 * 现：每个 catch 把「哪一块 + 原始错误摘要」记进 `degradedSections` 随结果返回。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/extended_analysis.ts', 'utf8');

describe('B4091 扩展分析降级登记', () => {
  it('锁1：接口暴露 degradedSections（含 section + reason）', () => {
    expect(SRC).toContain('degradedSections?: { section: string; reason: string }[]');
  });

  it('锁2：**每个** console.warn 的 catch 都有对应 markDegraded（6 处一个不落）', () => {
    const warns = (SRC.match(/console\.warn\('\[扩展分析\]/g) || []).length;
    const marks = (SRC.match(/markDegraded\('/g) || []).length;
    expect(warns).toBeGreaterThanOrEqual(6);
    expect(marks).toBe(warns);
  });

  it('锁3：不是空壳（返回里带上，且只在非空时出现）', () => {
    expect(SRC).toContain('...(degradedSections.length > 0 ? { degradedSections } : {})');
  });

  it('锁4：reason 截断（防把整段堆栈塞进报告）', () => {
    expect(SRC).toContain('.slice(0, 120)');
  });

  it('锁4b：details 层也透出（面板/导出可消费）', () => {
    const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(IDX).toContain('extendedDegradedSections: extendedAnalysis?.degradedSections');
  });

  it('锁5（设计保留）：子分析仍然独立 try/catch（降级不拖垮全部）', () => {
    expect((SRC.match(/catch \(err\) \{/g) || []).length).toBeGreaterThanOrEqual(6);
  });
});

describe('B4091 闸门真反证（B4037 口径：必须真的跑出 exit 1）', () => {
  it('锁7（B4097 修）：**超基线必红**（负数基线 ⇒ 0 > -1 ⇒ exit 1）', async () => {
    /**
     * B3869 同型陷阱：反证若建立在"当前基线 > 0"上，基线一旦归零，压 0 就不再能红（假绿）。
     * 改为验证**机制**："待裁定数 > 基线 ⇒ exit 1"。用 `BASELINE=-1` 让 0 也超。
     * （`CATCH_SWALLOW_BASELINE=0` 在归零后确实不该红 —— 那是正例，由锁8 覆盖。）
     */
    const { spawnSync } = await import('node:child_process');
    const r = spawnSync(process.execPath, ['scripts/audit_catch_swallowed_output.mjs', '--gate'], {
      env: {
        ...process.env,
        CATCH_SWALLOW_BASELINE: '-1',
        CATCH_SWALLOW_EVIDENCE: 'tests/fixtures/_audit_b4091/ev.json',
      },
      encoding: 'utf8',
      timeout: 120000,
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('catch 只 warn');
  });

  it('锁8：默认基线通过（exit 0）', async () => {
    const { spawnSync } = await import('node:child_process');
    const r = spawnSync(process.execPath, ['scripts/audit_catch_swallowed_output.mjs', '--gate'], {
      env: { ...process.env, CATCH_SWALLOW_EVIDENCE: 'tests/fixtures/_audit_b4091/ev2.json' },
      encoding: 'utf8',
      timeout: 120000,
    });
    expect(r.status).toBe(0);
  });
});
