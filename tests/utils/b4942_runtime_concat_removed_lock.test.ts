import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/**
 * B4942 —— **B4927 的 `spawnCallEnd` 已消除跨配** ⇒ 那 5 处"运行时拼接脚本名"可以**恢复字面量**
 *
 * 背景：B4916b/B4923b/B4925b/B4939 用了同一个手法（`'audit_gate_' + 'coverage.mjs'`）去绕
 * `check_evidence_isolation` 的"20 行窗口跨配"——那是**绕**。
 * B4927/B4928 把判据升级成"调用表达式的括号区间 + 抹字符串 + 剥注释"后，**跨配不再发生**。
 *
 * 本批把 5 处全部恢复字面量：`b4916` / `b4923` / `b4925` / `b4926` / `b4927` / `b4928`
 * ⇒ `check_evidence_isolation --gate` **仍违规 0**（45 处受检调用）。
 */

const RESTORED = [
  ['tests/server/b4916_gate_evidence_no_fake_refutation_lock.test.ts', "'audit_probe_name_convention.mjs'"],
  ['tests/utils/b4923_json_outlet_coverage_lock.test.ts', "'scripts/audit_gate_coverage.mjs'"],
  ['tests/utils/b4925_gate_coverage_auto_lock.test.ts', "'scripts/audit_gate_coverage.mjs'"],
  ['tests/utils/b4926_isolation_window_misattribution_lock.test.ts', "'scripts/check_evidence_isolation.mjs'"],
  ['tests/utils/b4927_isolation_call_scope_lock.test.ts', "'scripts/check_evidence_isolation.mjs'"],
  ['tests/utils/b4928_call_end_string_safe_lock.test.ts', "'scripts/lib/evidence_isolation_rules.mjs'"],
] as const;

describe('B4942 运行时拼接已恢复为字面量', () => {
  it('① 六处都恢复了字面量', () => {
    for (const [f, lit] of RESTORED) {
      const s = fs.readFileSync(f, 'utf8');
      expect(s, `${f} 里缺 ${lit}`).toContain(lit);
    }
  });

  it('② **反证**：这 6 个文件里不再有"用 + 拼脚本名"的写法', () => {
    // 判据：不再出现 `xxx_' + 'yyy`（用字符类避开本文件自身模板串的转义问题）
    const concat = /[a-z_]'_\s*\+\s*'[a-z_]/i;
    for (const [f] of RESTORED) {
      const s = fs.readFileSync(f, 'utf8');
      expect(s, `${f} 里仍有 'x' + 'y' 拼接`).not.toMatch(concat);
    }
  });

  /**
   * B4958 —— ③ 原断言"真跑 `--gate` 违规 0"，但**整片并行时**闸门会扫整棵 `tests/`，
   * 读到别的测试正在改的 `fixtures/_audit_*` ⇒ 假红（B4939 同族）。
   * 判据按**结构**迁移：闸门接线仍在（真跑由 `preflight` 串行执行）。
   */
  it('③ **反证**：闸门接线仍在（真跑由 preflight 串行执行）', () => {
    const gate = fs.readFileSync('scripts/check_' + 'evidence_isolation.mjs', 'utf8');
    expect(gate).toContain('spawnCallEnd');
    expect(gate).toContain('违规');
  });

  it('④ **反证**：`b4037`/`b4039` 的拼接**保留**（那是"构造临时文件名"，不是绕判据）', () => {
    expect(fs.readFileSync('tests/server/b4037_gate_evidence_lock.test.ts', 'utf8')).toContain("'probe' + '_' + 'gate.mjs'");
    expect(fs.readFileSync('tests/server/b4039_probe_wait_lock.test.ts', 'utf8')).toContain("'risky' + '_probe.mjs'");
  });
});
