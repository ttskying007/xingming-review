/** B5551 —— 择日候选契约的反证：坏数据必须被识别 */
import { describe, it, expect } from 'vitest';
import { validateCandidates } from '../../scripts/oracle/lib/zeri_selection_contract.mjs';

const P = '2026-11-';
const ok = (date: string, score: number) => ({ date, score });

describe('B5551 择日候选契约反证', () => {
  it('① 空候选 → candidates_empty', () => {
    expect(validateCandidates([], P)).toEqual(['candidates_empty']);
  });
  it('② 越界/重复/NaN/乱序都能抓到', () => {
    const v = validateCandidates([
      ok('2026-12-01', 60),
      ok('2026-11-05', 70),
      ok('2026-11-05', 65),
      ok('2026-11-06', NaN),
    ], P);
    expect(v).toContain('date_out_of_range:2026-12-01');
    expect(v).toContain('not_sorted:2026-11-05');
    expect(v).toContain('duplicate_date:2026-11-05');
    expect(v.some((x) => x.startsWith('bad_score:2026-11-06'))).toBe(true);
  });
  it('③ 合法数据 → 无违例', () => {
    expect(validateCandidates([ok('2026-11-01', 60), ok('2026-11-02', 55)], P)).toEqual([]);
  });
});
