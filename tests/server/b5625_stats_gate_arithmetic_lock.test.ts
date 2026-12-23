/**
 * B5625 —— **统计型闸门的「分类之和 = 总数」**（B5623/B5624 同族第三例）
 *
 * 现场（`audit:json-outlet`）：
 * ```
 * 有 --json 出口的脚本 126 个 ｜ covered 44 ｜ uncovered 62 ｜ no-test 0
 * ```
 * 44+62+0 = **106**，差的 **20 个是 `manual-ok`（probe_*）** —— 它只出现在最后一行角落，
 * 标题行等于宣称"其余 20 个不存在"；而 `UNCOVERED_BASELINE=62` 是写死的数字，
 * `manual-ok` 的涨跌**没有任何棘轮**（把某个 audit 改名成 probe_ 就能让它"消失"）。
 *
 * 本锁：①三张统计闸门的**分类之和 == 总数**（json-outlet / gate-coverage / test-dir）；
 * ②`manual-ok` 只允许 `probe_*`；③标题行必须列出**每一个**分类（不许有"隐形的 20 个"）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ENV = { ...process.env, XMSY_EVIDENCE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'b5625-ev-')) };
const jsonOf = (script: string, args: string[] = []) => {
  const out = execFileSync(process.execPath, [script, ...args], { encoding: 'utf8', env: ENV });
  return JSON.parse(out.slice(out.indexOf('{')));
};

describe('B5625 统计闸门算术自洽', () => {
  it('① --json 出口覆盖：四类之和 == 总数，且 manual-ok 只允许 probe_*', () => {
    const j = jsonOf('scripts/audit_json_outlet_coverage.mjs', ['--json']);
    const c = j.counts;
    expect(c.covered + c.uncovered + c.noTest + c.manualOk).toBe(c.scriptsWithJson);
    expect(c.sum).toBe(c.scriptsWithJson);
    expect(c.arithmeticOk).toBe(true);
    expect(c.manualOkMisclassified).toEqual([]);
    for (const r of j.rows) {
      if (r.verdict === 'manual-ok') expect(r.script.startsWith('probe_'), `${r.script} 不是 probe_ 却 manual-ok`).toBe(true);
      expect(['covered', 'uncovered', 'no-test', 'manual-ok']).toContain(r.verdict);
    }
  }, 60_000);

  it('② 标题行必须列出每个分类（不许"隐形的 20 个"）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_json_outlet_coverage.mjs'], { encoding: 'utf8', env: ENV });
    const head = out.split(String.fromCharCode(10)).find((l) => l.includes('--json 出口的脚本')) ?? '';
    for (const label of ['covered', 'uncovered', 'no-test', 'manual-ok', '合计']) {
      expect(head, `标题行缺 ${label}`).toContain(label);
    }
    expect(head).toMatch(/合计 \d+\/\d+/);
  }, 60_000);

  it('③ 三张统计闸门的分类之和都等于总数（gate-coverage / test-dir / json-outlet）', () => {
    const g = jsonOf('scripts/audit_gate_coverage.mjs', ['--json']);
    const gs = g.summary;
    expect(gs.auto + gs.manualOk + gs.uncovered).toBe(g.total);

    const d = jsonOf('scripts/audit_test_dir_coverage.mjs', ['--json']);
    const sum = Object.values(d.counts as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(sum).toBe(d.totalFiles);
  }, 120_000);

  it('④ 反证：`manual-ok` 判据不接受非 probe_（源码级守卫）', () => {
    const src = fs.readFileSync('scripts/audit_json_outlet_coverage.mjs', 'utf8');
    expect(src).toContain("/^probe_/.test(f) ? 'manual-ok'");
    expect(src).toContain('manualOkMisclassified');
    expect(src).toContain('分类之和');
  });
});
