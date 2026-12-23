/** B5555 —— 几何恒等式反证：坏安星必须被识别 */
import { describe, it, expect } from 'vitest';
import { checkInvariants } from '../../scripts/oracle/lib/ziwei_geometry_contract.mjs';

const ok = { xiang: 0, liang: 1, wu: 2, hong: 3, tian: 9 };

describe('B5555 几何恒等式反证', () => {
  it('① 合法样本 → 无违例', () => {
    const r = checkInvariants([ok]);
    expect(r.violations).toEqual([]);
    expect(r.liangDeltas).toEqual([1]);
  });
  it('② 天梁不在天相下一宫 → liang_next_to_xiang', () => {
    const r = checkInvariants([{ ...ok, liang: 5 }]);
    expect(r.violations.some((v: any) => v.rule === 'liang_next_to_xiang')).toBe(true);
  });
  it('③ 武曲奇距 / 红鸾非对宫 / 缺星 → 各自命中', () => {
    const r = checkInvariants([{ ...ok, wu: 3 }, { ...ok, tian: 8 }, { ...ok, hong: -1 }]);
    expect(r.violations.some((v: any) => v.rule === 'wu_even_from_xiang')).toBe(true);
    expect(r.violations.some((v: any) => v.rule === 'hongluan_opposite')).toBe(true);
    expect(r.violations.some((v: any) => v.rule === 'hongluan_missing')).toBe(true);
  });
});
