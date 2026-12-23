import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

/**
 * B4924 —— **`covered` 判据是假绿**（抽样 3 个里 2 个）
 *
 * B4923 首版判据：文件里同时出现 `--json` 与 `JSON.parse` ⇒ 算覆盖。
 * 抽样 3 个 known-covered：
 * | 脚本 | 真相 |
 * |---|---|
 * | `audit_cache_version_bump` | ✅ 真跑 `--json` + `JSON.parse(r.stdout)` |
 * | `audit_comment_strip_usage` | ❌ `JSON.parse` 读的是 **`package.json`**，脚本本身没跑过 `--json` |
 * | `audit_gate_coverage` | ❌ `JSON.parse` 读的是**证据文件**，不是 `--json` 的 stdout |
 *
 * 收紧后：**`JSON.parse(` 必须出现在 `spawn/exec…该脚本` 的 ±12 行窗口内**。
 * 读数变化：`covered 39 → 17`、`uncovered 39 → 62` —— **不是变差了，是之前有 22 个假绿**。
 */

const run = () => JSON.parse(execFileSync(process.execPath, ['scripts/audit_json_outlet_coverage.mjs', '--json'], {
  encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 180_000,
}));

describe('B4924 --json 覆盖判据收紧', () => {
  it('① 计数自洽（严格判据下 covered 明显变少）', () => {
    const j = run();
    const c = j.counts;
    // B5302：四类互斥且穷尽（manual-ok 是浏览器探针）
    expect(c.covered + c.uncovered + c.noTest + c.manualOk).toBe(c.scriptsWithJson);
    /**
     * 收紧后 covered 必须**显著少于**"有 --json 的脚本数"（说明假绿确实被剔除）。
     * 不钉死绝对数（每新增一支真覆盖都会 +1，B5603 就到 39）：用比例判据 `covered < scriptsWithJson * 0.5`，
     * 当前 39/120 ≈ 32.5%（B4924 时为 17/74 ≈ 23%）。
     */
    expect(c.covered).toBeLessThan(c.scriptsWithJson * 0.5);
  });

  it('② 真覆盖的（`audit_cache_version_bump`）仍在 covered 里', () => {
    const j = run();
    const r = j.rows.find((x: { script: string }) => x.script === 'audit_cache_version_bump.mjs');
    expect(r?.verdict).toBe('covered');
  });

  it('③ 假绿的（`audit_comment_strip_usage`）已落到 uncovered', () => {
    const j = run();
    const r = j.rows.find((x: { script: string }) => x.script === 'audit_comment_strip_usage.mjs');
    expect(r?.verdict).toBe('uncovered');
  });

  it('④ 源码：判据必须有"±12 行窗口 + spawn 行含脚本名"', () => {
    const s = fs.readFileSync('scripts/audit_json_' + 'outlet_coverage.mjs', 'utf8');
    expect(s).toContain('B4924');
    expect(s).toMatch(/lines\.slice\(i, i \+ 12\)/);
    expect(s).toMatch(/spawnSync\|spawn\|execFileSync\|execSync/);
  });

  it('⑤ **反证**：`audit_gate_coverage` 的 `JSON.parse` 读的是证据文件（不是 stdout）', () => {
    const t = fs.readFileSync('tests/server/b4030_gate_coverage_lock.test.ts', 'utf8');
    expect(t).toContain("JSON.parse(fs.readFileSync(OUT, 'utf8'))");
    // 该脚本确实没跑过 --json
    expect(t).not.toContain("'--json'");
  });
});
