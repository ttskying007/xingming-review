import { describe, it, expect } from 'vitest';
import { generateAstroChart } from '../../src/engine/processor_natal';
import {
  generateQizhengLiunianReport,
  ganzhiOfYear,
} from '../../src/engine/qizheng/qizheng_liunian_engine';
import { get60Ganzhi, findGanzhiIndex } from '../../src/engine/bazi/ganzhi';
import type { SystemVersionConfig } from '../../src/engine/types';

const TEST_CONFIG: SystemVersionConfig = {
  sourceEdition: 'XMSY_V1_GUJI',
  siyuAlgorithm: 'GEOCENTRIC_CORRECTED',
  mansionSystem: 'CLASSICAL_LIMIT',
  dayNightPrecision: true,
};

describe('T9 果老星宗大限干支一致性（B514 年柱锚定）', () => {
  it('ganzhiOfYear：2026→丙午、1990→庚午、1984→甲子、2025→乙巳', () => {
    expect(ganzhiOfYear(2026)).toBe('丙午');
    expect(ganzhiOfYear(1990)).toBe('庚午');
    expect(ganzhiOfYear(1984)).toBe('甲子');
    expect(ganzhiOfYear(2025)).toBe('乙巳');
  });

  it('立春后出生：大限 ganzhi 虚岁一 = 年柱（旧口径等价，回归不破）', () => {
    const chart = generateAstroChart('1990-05-15 10:30:00', 116.4, 39.9, TEST_CONFIG, 'Asia/Shanghai', '男', '未婚');
    const report = generateQizhengLiunianReport(chart);
    expect(report.dayunSteps.length).toBeGreaterThan(0);
    expect(chart.bazi?.year?.ganzhi).toBe('庚午'); // 年柱锚
    // 年柱锚定公式：step.ganzhi = 年柱 + (startAge-1) 步；立春后出生与旧口径等价
    const anchor = chart.bazi!.year.ganzhi;
    for (const step of report.dayunSteps) {
      const ageInt = Math.floor(step.startAge);
      expect(step.ganzhi).toBe(get60Ganzhi((findGanzhiIndex(anchor) + ageInt - 1) % 60));
      // 干支有效性（洞微线小数岁步旧口径曾产生 undefined 干支，B514 修复）
      expect(step.ganzhi).toMatch(/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/);
      if (Number.isInteger(step.startAge)) {
        expect(step.ganzhi).toBe(ganzhiOfYear(step.startYear)); // 整数岁步与旧口径一致
      }
    }
  });

  it('B514 立春前出生：虚岁一大限干支 = 年柱（旧口径错标下一年干支）', () => {
    // 1990-01-15 出生（立春 1990-02-04 前）：年柱为己巳（1989），旧口径标庚午 ✗
    const chart = generateAstroChart('1990-01-15 10:30:00', 116.4, 39.9, TEST_CONFIG, 'Asia/Shanghai', '男', '未婚');
    expect(chart.bazi?.year?.ganzhi).toBe('己巳'); // 年柱立春界
    const report = generateQizhengLiunianReport(chart);
    const anchor = chart.bazi!.year.ganzhi; // 己巳（年柱立春界）
    for (const step of report.dayunSteps) {
      const ageInt = Math.floor(step.startAge);
      // 新锚定：干支 = 年柱 + (startAge-1) 步（虚岁一之太岁=出生年柱）
      expect(step.ganzhi).toBe(get60Ganzhi((findGanzhiIndex(anchor) + ageInt - 1) % 60));
      expect(step.ganzhi).toMatch(/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/);
      // 旧口径（公历年整直推）整体偏移一年，对本例（整数岁步）与新锚不一致（对照断言）
      if (Number.isInteger(step.startAge)) {
        expect(step.ganzhi).not.toBe(ganzhiOfYear(step.startYear));
      }
    }
  });
});
