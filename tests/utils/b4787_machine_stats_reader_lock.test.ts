/**
 * B4787 —— `machine` 快照**必须有读者**（B4304 写、B4773 补写，两个台账工具都没读）。
 *
 * 现场：`yin_perf-*.jsonl` 与 `calc_perf.jsonl` 每行都带 `machine = {lagP95Ms, lagMaxMs, load1}`，
 * 而 `logs:yin-perf` / `audit:calc-segments` 只打印耗时 —— "46 秒到底是代码还是机器"仍要手算。
 *
 * 判据：① 纯函数（分位/无样本/null 负载/非有限过滤/争用判定）② 文案（无样本 ≠ 机器不忙）
 * ③ 接线（两个工具都 import + 打印 + JSON 暴露）④ 反证（无样本必须给"未上报"而不是"空闲"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { summarizeMachine, describeMachine } from '../../scripts/lib/machine_stats.mjs';

describe('B4787 machine 快照的读者', () => {
  it('① 纯函数：分位、max、load1 峰值、争用判定', () => {
    const rows = [
      { machine: { lagP95Ms: 10, lagMaxMs: 50, load1: null } },
      { machine: { lagP95Ms: 20, lagMaxMs: 80, load1: 1.5 } },
      { machine: { lagP95Ms: 300, lagMaxMs: 900, load1: 2 } },
      { machine: { lagP95Ms: 40, lagMaxMs: 60, load1: null } },
    ];
    // 最近秩分位：n=4 时 p90 取 index 2（排序后 40），不要按"第 4 个"想当然
    expect(summarizeMachine(rows)).toMatchObject({ n: 4, lagP50: 20, lagP90: 40, lagMax: 900, load1Max: 2, thresholdMs: 200, contended: false });
    // 争用判定：全部超阈 ⇒ contended
    const hot = Array.from({ length: 10 }, (_, i) => ({ machine: { lagP95Ms: 300 + i, lagMaxMs: 900, load1: null } }));
    expect(summarizeMachine(hot)).toMatchObject({ n: 10, lagP90: 308, contended: true });
    // 阈值可覆盖
    expect(summarizeMachine(hot, { thresholdMs: 1000 }).contended).toBe(false);
  });

  it('② 无样本 ⇒ null（**不是**「机器空闲」）', () => {
    expect(summarizeMachine([])).toBeNull();
    expect(summarizeMachine([{}, { machine: null }, { machine: {} }])).toBeNull();
    expect(describeMachine(null)).toContain('无样本');
    expect(describeMachine(null)).not.toContain('机器不忙');
  });

  it('③ 非有限数必须被过滤（NaN 不许污染分位）', () => {
    const s = summarizeMachine([
      { machine: { lagP95Ms: Number.NaN, lagMaxMs: Number.POSITIVE_INFINITY, load1: Number.NaN } },
      { machine: { lagP95Ms: 30, lagMaxMs: 90, load1: 0.5 } },
    ]);
    expect(s).toMatchObject({ n: 1, lagP50: 30, lagP90: 30, lagMax: 90, load1Max: 0.5 });
    expect(Number.isFinite(s.lagP90)).toBe(true);
  });

  it('④ 文案：不争用时给 ✓ 并点明"机器不忙"；争用时必须提示"别改算法"', () => {
    expect(describeMachine(summarizeMachine([{ machine: { lagP95Ms: 15, lagMaxMs: 40, load1: null } }])))
      .toContain('机器不忙');
    expect(describeMachine(summarizeMachine([{ machine: { lagP95Ms: 500, lagMaxMs: 900, load1: null } }])))
      .toContain('先别改算法');
    // Windows 的 load1 恒 null ⇒ 文案要说明"不可用"，不能写成 0
    expect(describeMachine(summarizeMachine([{ machine: { lagP95Ms: 15, lagMaxMs: 40, load1: null } }])))
      .toContain('load1 不可用');
  });

  it('⑤ 接线：两个工具都 import + 打印 + JSON 暴露', () => {
    const yin = fs.readFileSync('scripts/yin_perf_summary.mjs', 'utf8');
    expect(yin).toContain("import { summarizeMachine, describeMachine } from './lib/machine_stats.mjs'");
    expect(yin).toContain('const machineStat = summarizeMachine(rows);');
    expect(yin).toContain('${describeMachine(machineStat)}');
    expect(yin).toContain('machine: machineStat,');

    const calc = fs.readFileSync('scripts/audit_calc_segments.mjs', 'utf8');
    expect(calc).toContain("import { summarizeMachine, describeMachine } from './lib/machine_stats.mjs'");
    expect(calc).toContain('const calcMachine =');
    expect(calc).toContain('${describeMachine(calcMachine)}');
    expect(calc).toContain('machine: calcMachine');
  });
});
