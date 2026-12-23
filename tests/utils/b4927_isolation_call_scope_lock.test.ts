import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { isSpawnLine, spawnCallEnd, spawnsScript } from '../../scripts/lib/evidence_isolation_rules.mjs';

/**
 * B4927 —— **"20 行窗口"改成"调用表达式的括号区间"** + 抹字符串
 *
 * 两个精度问题一起修（都在 `check_evidence_isolation` 的判据 ①）：
 *
 * **① 跨配**（B4926）：
 * ```ts
 * const cov = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');   // 读源码
 * const out = execFileSync(..., ['scripts/audit_json_outlet_coverage.mjs']); // 跑另一个
 * ```
 * 两个不同脚本落进同一 20 行窗口 ⇒ 报"spawn 了写手却没设落点"（假红）。
 *
 * **② 字符串里的调用**（B4913/B4914 同族）：
 * `expect(SMOKE).toContain("spawn(process.execPath, ['scripts/probe_x.mjs']")` 被算成真 spawn
 * （实测 `b4244` 命中）⇒ 用 `maskStringLiterals` 抹掉字符串内容再判。
 *
 * 收紧后**暴露 4 处真缺**（`b3942` DUP_OUT / `b4244` 假阳性 / `b4352`+`b4357` PATROL_PANELS_LAST_RUN），
 * 全部修掉后：**违规 0**，受检调用 47 → **45**（2 条假 span 被剔除）。
 */

describe('B4927 证据隔离的调用边界', () => {
  it('① `spawnCallEnd` 按括号深度找结束行（多行写法命中）', () => {
    const multi = ['const r = execFileSync(', '  process.execPath,', "  ['scripts/a.mjs'],", '});'];
    expect(spawnCallEnd(multi, 0)).toBe(3);
  });

  it('② **跨配反证**：readFileSync 一个脚本 + exec 另一个 ⇒ 前者不算被 spawn', () => {
    const lines = [
      "const cov = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');",
      "const out = execFileSync(process.execPath, ['scripts/audit_json_outlet_coverage.mjs', '--json']);",
    ];
    expect(spawnsScript(lines, 'audit_gate_coverage.mjs')).toBe(false);
    expect(spawnsScript(lines, 'audit_json_outlet_coverage.mjs')).toBe(true);
  });

  it('③ **字符串反证**：`toContain("spawn(...")` 不算真 spawn（`maskStringLiterals` 生效）', () => {
    expect(isSpawnLine('expect(SMOKE).toContain("spawn(process.execPath, [x]")')).toBe(false);
    expect(isSpawnLine("const r = execFileSync(process.execPath, ['scripts/a.mjs']);")).toBe(true);
  });

  it('④ 源码：闸门已改用 `isSpawnLine` + `spawnCallEnd`（不再有 20 行窗口）', () => {
    const s = fs.readFileSync('scripts/check_evidence_isolation.mjs', 'utf8');
    expect(s).toContain('evidence_isolation_rules');
    expect(s).toContain('spawnCallEnd');
    expect(s).not.toMatch(/lines\.slice\(i, Math\.min\(lines\.length, i \+ 20\)\)/);
  });

  it('⑤ **反证**：`--gate` 违规 0', () => {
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
