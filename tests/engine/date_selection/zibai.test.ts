import { describe, it, expect } from 'vitest';
import { getYearZiBai } from '../../../src/engine/date_selection/zibai';

describe('zibai 年紫白入中星（三元分元，逐年逆数，index 0 = 一白）', () => {
  it('三元起星锚点：1864 一白 / 1924 四绿 / 1984 七赤', () => {
    expect(getYearZiBai(1864)).toBe(0);
    expect(getYearZiBai(1924)).toBe(3);
    expect(getYearZiBai(1984)).toBe(6);
  });

  it('逐年逆数：1865 九紫、2024 三碧、2026 一白（回归：原顺推公式 1865 错为二黑）', () => {
    expect(getYearZiBai(1865)).toBe(8);
    expect(getYearZiBai(2024)).toBe(2);
    expect(getYearZiBai(2026)).toBe(0);
  });

  it('180 年三元循环边界：2044 与 1864 同为甲子，入中一致', () => {
    expect(getYearZiBai(2044)).toBe(getYearZiBai(1864));
    expect(getYearZiBai(2044)).toBe(0);
  });
});
