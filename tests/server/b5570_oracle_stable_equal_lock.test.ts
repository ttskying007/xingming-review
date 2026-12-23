/** B5570 —— stableEqual 公共化：对象键序无关；三份 oracle 共用 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { stableEqual } from '../../scripts/oracle/lib/compare_contract.mjs';

describe('B5570 stableEqual', () => {
  it('① 键序不同但值相同 → true；值不同 → false', () => {
    expect(stableEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
    expect(stableEqual({ a: [1, { x: 2, y: 3 }] }, { a: [1, { y: 3, x: 2 }] })).toBe(true);
    expect(stableEqual({ a: 1 }, { a: 2 })).toBe(false);
    expect(stableEqual([1, 2], [2, 1])).toBe(false);
  });
  it('② 三份 oracle 不再各自实现 stable/same', () => {
    const yang = fs.readFileSync('scripts/oracle/compare_yang.mjs', 'utf8');
    const ziwei = fs.readFileSync('scripts/oracle/compare_ziwei.mjs', 'utf8');
    expect(yang).toContain('stableEqual');
    expect(ziwei).toContain('stableEqual');
    expect(yang).not.toContain('function stable(');
    expect(ziwei).not.toContain('JSON.stringify(want) !== JSON.stringify(got)');
  });
});
