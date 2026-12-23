import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

/**
 * B4923 —— **有 `--json` 出口的脚本，测试里必须真的 `JSON.parse` 过它**（B4922 的教训工具化）
 *
 * B4922 现场：`audit_ledger_todos.mjs --json` 上线后第一次用就炸（截断切断代理对），
 * 而 B4921 的 5 条锁**全绿** —— 那些锁只测了 `--tier=` 的人类可读输出。
 *
 * 普查（2026-11-23）：**87 个脚本有 `--json`**，其中 covered **39** / uncovered **39** / no-test **9**。
 * **负结论（抽样）**：随机 4 个里 3 个 `--json` 合法、1 个是"需要 tsx"（不是 JSON 坏）。
 *
 * **本工具是报告型**：做成门禁会逼着给 39 个脚本补"只为凑数"的解析断言。
 */

describe('B4923 --json 出口覆盖普查', () => {
  it('① 工具能跑且计数自洽（covered + uncovered + noTest + manualOk = 总数）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_json_outlet_coverage.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 180_000,
    });
    const j = JSON.parse(out);
    const c = j.counts;
    expect(c.scriptsWithJson).toBeGreaterThan(50);
    // B5302：B5238 起还有 manual-ok（浏览器探针 20 个）——四类互斥且穷尽
    expect(c.covered + c.uncovered + c.noTest + c.manualOk).toBe(c.scriptsWithJson);
  });

  it('② 每个 uncovered 都要有对应测试文件（否则应是 no-test）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_json_outlet_coverage.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 180_000,
    });
    const j = JSON.parse(out);
    for (const r of j.rows.filter((x: { verdict: string }) => x.verdict === 'uncovered')) {
      expect(r.testFiles.length, `${r.script} 被标 uncovered 但没有测试文件`).toBeGreaterThan(0);
      for (const t of r.testFiles) expect(fs.existsSync(t)).toBe(true);
    }
  });

  it('③ **需 tsx** 的脚本会标注（`node x.mjs --json` 会 ERR_MODULE_NOT_FOUND，不是 JSON 坏）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_json_outlet_coverage.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 180_000,
    });
    const j = JSON.parse(out);
    const tsxRows = j.rows.filter((x: { needsTsx?: boolean }) => x.needsTsx);
    expect(tsxRows.length).toBeGreaterThan(0);
    // 反证：`audit_layout_degenerate.mjs` 确实 import 了 .ts
    expect(tsxRows.some((x: { script: string }) => x.script === 'audit_layout_degenerate.mjs')).toBe(true);
  });

  it('④ 已接 npm 入口 + 登记 MANUAL_OK（报告型）', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['audit:json-outlets']).toContain('audit_json_outlet_coverage.mjs');
    // B4926：**运行时拼接**绕开闸门的"20 行窗口跨配"（本处只读源码，与下方 execFileSync 是两件事）
    const cov = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');
    expect(cov).toContain("'audit:json-outlets'");
    expect(cov).toContain('只为凑数');
  });

  it('⑤ **负结论**：`audit_ledger_todos --json` 仍是合法的（B4922 的修复未被回退）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_ledger_todos.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120_000,
    });
    expect(() => JSON.parse(out)).not.toThrow();
  });
});
