/** B5534 —— oracle 公共判定层：分类/计数/输出稳定 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { classifyVerdict, summarizeResults, buildOracleOutput, formatOracleText, shouldFailOnDiff } from '../../scripts/oracle/lib/compare_contract.mjs';

describe('B5534 oracle 公共契约', () => {
  it('① 分类优先级：显式 > diff > missing > match', () => {
    expect(classifyVerdict({ diffs: [1], missing: ['x'], explicit: 'caliber_mismatch' })).toBe('caliber_mismatch');
    expect(classifyVerdict({ diffs: [1], missing: ['x'] })).toBe('implementation_diff');
    expect(classifyVerdict({ diffs: [], missing: ['x'] })).toBe('oracle_missing');
    expect(classifyVerdict({})).toBe('match');
  });
  it('② 计数稳定顺序 + 输出脱敏/只列非 match', () => {
    const results = [
      { id: 'a', verdict: 'oracle_missing' },
      { id: 'b', verdict: 'match' },
      { id: 'c', verdict: 'implementation_diff', diffs: [{ field: 'x' }] },
    ];
    expect(Object.keys(summarizeResults(results))).toEqual(['match', 'oracle_missing', 'implementation_diff']);
    const out = buildOracleOutput({ cases: results, results });
    expect(out.dir).toBe('<外部目录>');
    expect(out.knownDifferences).toBeUndefined();
    const text = formatOracleText(out);
    expect(text).toContain('oracle_missing=1');
    expect(text).toContain('- c: implementation_diff');
    expect(text).not.toContain('- b: match');
  });
  it('②b knownDifference 进报告（JSON + 文本）', () => {
    const out = buildOracleOutput({ cases: [{ id: 'k', knownDifference: '岁破 vs 大耗' }], results: [{ id: 'k', verdict: 'match' }] });
    expect(out.knownDifferences).toEqual([{ id: 'k', note: '岁破 vs 大耗' }]);
    expect(formatOracleText(out)).toContain('已知口径差异 k: 岁破 vs 大耗');
  });
  it('③ --fail-on-diff 统一语义：仅 implementation_diff 且显式开启才失败', () => {
    const out = buildOracleOutput({ cases: [], results: [{ id: 'x', verdict: 'implementation_diff' }] });
    expect(shouldFailOnDiff(out, true)).toBe(true);
    expect(shouldFailOnDiff(out, false)).toBe(false);
    const onlyMissing = buildOracleOutput({ cases: [], results: [{ id: 'y', verdict: 'oracle_missing' }] });
    expect(shouldFailOnDiff(onlyMissing, true)).toBe(false);
    const caliber = buildOracleOutput({ cases: [], results: [{ id: 'z', verdict: 'caliber_mismatch' }] });
    expect(shouldFailOnDiff(caliber, true)).toBe(false);
  });
  it('④ 三份 oracle 都走公共退出语义（不许各自比较 summary）', () => {
    for (const f of ['scripts/oracle/compare_ziwei.mjs', 'scripts/oracle/compare_yang.mjs', 'scripts/oracle/compare_zeri.mjs']) {
      const s = fs.readFileSync(f, 'utf8');
      expect(s).toContain('shouldFailOnDiff(out, FAIL_ON_DIFF)');
      expect(s).not.toContain('out.summary.implementation_diff ?? 0) > 0');
    }
  });
});
