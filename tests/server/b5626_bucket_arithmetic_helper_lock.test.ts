/**
 * B5626 —— **「分类完备」单一真源**（B5623/B5624/B5625 三例的收口）
 *
 * 三批现场说明同一件事：统计型闸门最难发现的不是"算错"，而是**少算的那部分没人要求它出现**。
 * 本批把判据抽成 `scripts/lib/bucket_arithmetic.mjs`：
 *   `bucketArithmetic(pairs, total)` / `ratchet(name, value, baseline, mode)` / `classifyOnly(rows, verdict, allowed)`
 * 并让三张闸门（json-outlet / test-dir / gate-coverage）都改用它。
 *
 * 本锁：①helper 三函数的行为（含反证：缺一类/超棘轮/命名不符）；
 * ②三张闸门 `--json` 都带 `ok=true` 的算术证据；③源码级：三处都 import 同一模块（不许各写一份）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { bucketArithmetic, ratchet, classifyOnly } from '../../scripts/lib/bucket_arithmetic.mjs';

const ENV = { ...process.env, XMSY_EVIDENCE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'b5626-ev-')) };
const jsonOf = (script: string) => {
  const out = execFileSync(process.execPath, [script, '--json'], { encoding: 'utf8', env: ENV });
  return JSON.parse(out.slice(out.indexOf('{')));
};

describe('B5626 分类完备 helper', () => {
  it('① bucketArithmetic：和等于总数 → ok；缺一类 → ok=false 且 missing 精确', () => {
    const good = bucketArithmetic([['a', 3], ['b', 7]], 10);
    expect(good.ok).toBe(true);
    expect(good.sum).toBe(10);
    expect(good.detail).toContain('= 10 ✅');

    const bad = bucketArithmetic([['a', 3], ['b', 7]], 12);
    expect(bad.ok).toBe(false);
    expect(bad.missing).toBe(2);
    expect(bad.detail).toContain('差 2');
  });

  it('② ratchet：只许降 / 只许升 两种方向都判', () => {
    expect(ratchet('uncovered', 60, 62).ok).toBe(true);
    expect(ratchet('uncovered', 63, 62).ok).toBe(false);
    expect(ratchet('covered', 45, 44, 'min').ok).toBe(true);
    expect(ratchet('covered', 43, 44, 'min').ok).toBe(false);
    expect(ratchet('x', 1, 2).message).toContain('只许降');
  });

  it('③ classifyOnly：manual-ok 只收 probe_*，改名即违规', () => {
    const rows = [
      { script: 'probe_ok.mjs', verdict: 'manual-ok' },
      { script: 'audit_fake.mjs', verdict: 'manual-ok' },
      { script: 'audit_x.mjs', verdict: 'uncovered' },
    ];
    expect(classifyOnly(rows, 'manual-ok', /^probe_/)).toEqual(['audit_fake.mjs']);
    expect(classifyOnly(rows, 'uncovered', /^audit_/)).toEqual([]);
  });

  it('④ 三张闸门 --json 都带算术证据且 ok=true', () => {
    const j = jsonOf('scripts/audit_json_outlet_coverage.mjs');
    expect(j.counts.arithmeticOk).toBe(true);
    expect(j.counts.sum).toBe(j.counts.scriptsWithJson);

    const t = jsonOf('scripts/audit_test_dir_coverage.mjs');
    const sum = Object.values(t.counts as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(sum).toBe(t.totalFiles);

    const g = jsonOf('scripts/audit_gate_coverage.mjs');
    expect(g.classification.arithmetic.ok).toBe(true);
    expect(g.classification.arithmetic.sum).toBe(g.classification.arithmetic.total);
  }, 120_000);

  it('⑤ 单一真源：三处都 import 同一模块（不许各写一份加法）', () => {
    for (const f of [
      'scripts/audit_json_outlet_coverage.mjs',
      'scripts/audit_test_dir_coverage.mjs',
      'scripts/audit_gate_coverage.mjs',
    ]) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, `${f} 未使用 bucket_arithmetic`).toContain("from './lib/bucket_arithmetic.mjs'");
    }
  });
});
