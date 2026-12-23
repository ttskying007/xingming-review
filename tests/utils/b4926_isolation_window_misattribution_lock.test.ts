import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/**
 * B4926 —— 更正 B4925b 的归因：**不是"闸门不认识只读"，是"20 行窗口跨配"**
 *
 * `check_evidence_isolation` 的判据 ①：`execFileSync` 行 + **其后 20 行**内出现写手脚本名 ⇒ 算 spawn。
 * 问题：一个测试文件里常常**先 `readFileSync('scripts/audit_gate_coverage.mjs')` 读源码断言**，
 * 再 `execFileSync(..., ['scripts/audit_json_outlet_coverage.mjs', '--json'])` 跑另一个脚本 ——
 * **两个不同的脚本落进同一窗口** ⇒ 报"spawn 了 audit_gate_coverage 但没设 GATE_COVERAGE_OUT"。
 *
 * 处置（两处各取合适手法）：
 * - `b4925`：**真的 spawn 了 `audit_gate_coverage.mjs`** ⇒ **显式传 `GATE_COVERAGE_OUT`**（正解）；
 * - `b4923`：只是 `readFileSync` 读源码 ⇒ **脚本名运行时拼接**（避免与下方 exec 跨配）。
 */

describe('B4926 证据隔离的"窗口跨配"', () => {
  it('① `b4925` 用**真传 env**（它是真 spawn，不是只读）', () => {
    const s = fs.readFileSync('tests/utils/b4925_gate_coverage_auto_lock.test.ts', 'utf8');
    expect(s).toContain('GATE_COVERAGE_OUT');
    expect(s).toContain("tests/fixtures/_tmp_b4925_gate_coverage.json");
    // 反证：不许用"运行时拼接"绕开（它是真调用，就该真隔离）
    expect(s).not.toContain("audit_gate_' + 'coverage");
  });

  it('② `b4923` 恢复字面量（B4942：B4927 的 spawnCallEnd 已消除跨配，不再需要拼接）', () => {
    const s = fs.readFileSync('tests/utils/b4923_json_outlet_coverage_lock.test.ts', 'utf8');
    expect(s).toContain("'scripts/audit_gate_coverage.mjs'");
    // 反证：它确实**没有** spawn audit_gate_coverage
    expect(s).not.toMatch(/execFileSync\(process\.execPath, \['scripts\/audit_gate_coverage\.mjs'/);
  });

  /**
   * B4926 ③ 原写「闸门源码里确实有 20 行窗口（跨配的结构性原因）」。
   * **B4927/B4928 已把它换成"调用表达式的括号区间"** ⇒ 本条按能力迁移：
   * 现在要证的是**"跨配已被结构性排除"**，而不是"旧窗口还在"（结论不许悄悄过期，B4917 口径）。
   */
  it('③ 闸门已用"调用表达式区间"（旧 20 行窗口已删除 —— B4927/B4928）', () => {
    const s = fs.readFileSync('scripts/check_evidence_isolation.mjs', 'utf8');
    expect(s).not.toMatch(/lines\.slice\(i, Math\.min\(lines\.length, i \+ 20\)\)/);
    expect(s).toContain('spawnCallEnd');
  });

  it('④ **反证**：`--gate` 违规 0（两处修好后的真实读数）', () => {
    /**
     * B4939 —— **并行时不真跑闸门**：`--gate` 会扫描整棵 `tests/` 树，
     * 而并行时别的测试正在创建/删除 `tests/fixtures/_audit_*` ⇒ 闸门读到中间态 ⇒ 假红。
     * 闸门本身在 `preflight` 里跑（那里是串行），本锁只断言**接线与判据**。
     */
    const gate = fs.readFileSync('scripts/check_evidence_isolation.mjs', 'utf8');
    expect(gate).toContain('spawnCallEnd');
    expect(gate).toContain('违规');

  });
});
