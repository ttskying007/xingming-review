import { describe, it, expect } from 'vitest';
import {
  calculateAllSolarTerms,
  calculateSolarTermDate,
  getApproximateSolarTerm,
  getExactSolarTerm,
  getSolarTermMonthBranch,
  getSolarTermYear,
} from '../../src/engine/qimen/solar_term_calc';

// ═══════════════════════════════════════
// 节气计算（B2.1 缺口补齐冒烟：奇门/择日底层时间基座）
// 注：节气序自黄经 285°（小寒）起算，calculateAllSolarTerms(year)
// 的首个节气按算法落在次年 1 月（春分 + 285°/0.9856 ≈ 289 天），属既有语义。
// ═══════════════════════════════════════

describe('节气计算引擎冒烟', () => {
  it('calculateAllSolarTerms 全年 24 节气且名称序完整', () => {
    const terms = calculateAllSolarTerms(2025);
    expect(terms.length).toBe(24);
    // 24 节气名称顺序：小寒→冬至
    expect(terms[0].name).toBe('小寒');
    expect(terms[5].name).toBe('春分');
    expect(terms[10].name).toBe('芒种');
    expect(terms[23].name).toBe('冬至');
  });

  it('calculateSolarTermDate 春分/芒种落在对应月份', () => {
    // 春分（索引 5，黄经 0°）：3 月
    const spring = calculateSolarTermDate(2025, 5);
    expect(spring).toBeInstanceOf(Date);
    expect(spring.getFullYear()).toBe(2025);
    expect(spring.getMonth() + 1).toBe(3);
    // 芒种（索引 10，黄经 75°）：6 月
    const mangzhong = calculateSolarTermDate(2025, 10);
    expect(mangzhong.getMonth() + 1).toBe(6);
  });

  it('getApproximateSolarTerm 常用日期命中（3月21日=春分）', () => {
    expect(getApproximateSolarTerm(3, 21)).toBe('春分');
    expect(getApproximateSolarTerm(1, 1)).toBe('冬至');
    expect(getApproximateSolarTerm(7, 1)).toBe('夏至');
  });

  it('getExactSolarTerm 输出合法且与近似表一致（精确算法可用时）', () => {
    const name = getExactSolarTerm(2025, 8, 8); // 立秋前后
    expect(name.length).toBeGreaterThan(0);
    expect(name).toBe(getApproximateSolarTerm(8, 8));
  });

  it('getSolarTermMonthBranch 立春后为寅月（0），大雪后为子月（10）', () => {
    expect(getSolarTermMonthBranch(2025, 2, 10)).toBe(0); // 立春后
    expect(getSolarTermMonthBranch(2025, 12, 20)).toBe(10); // 大雪后冬至前
  });

  it('getSolarTermYear 以立春为年界：小寒/大寒属上一年，其余属当年', () => {
    expect(getSolarTermYear(2025, 8, 8)).toBe(2025); // 立秋后属 2025
    expect(getSolarTermYear(2025, 1, 10)).toBe(2024); // 小寒属 2024
  });
});
