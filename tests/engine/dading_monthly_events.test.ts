import { describe, it, expect } from 'vitest';
import { calcDaDingLiuNian, defaultLiuNianList } from '../../src/engine/dading/index';
import { dadingMonthlyToEventWindows, DADING_JUE_KEYWORD_MAP } from '../../src/engine/dading/dading_monthly_events';
import type { DadingPillars } from '../../src/engine/dading/dading_engine';

const PILLARS: DadingPillars = {
  year: '甲子',
  month: '丙寅',
  day: '戊寅',
  hour: '壬子',
};

describe('大定三盘流月事件引擎', () => {
  // 显式传入流年干支列表，锚定参考年 2024（甲辰）以验证年代定位
  const REF_YEAR = 2024;
  const liunian = calcDaDingLiuNian(PILLARS, '男', ['甲子'], REF_YEAR);
  const windows = dadingMonthlyToEventWindows(liunian, undefined, REF_YEAR);

  it('流月数据齐备且事件窗结构合法（月级窗口）', () => {
    expect(liunian.years.length).toBeGreaterThan(0);
    expect(liunian.years[0].liuYue.length).toBe(12);
    // 断流月诀规则库确实命中若干流月（非空断言，非恒真）
    expect(windows.length).toBeGreaterThan(0);
    for (const w of windows) {
      expect(w.month).toBeGreaterThanOrEqual(1);
      expect(w.month).toBeLessThanOrEqual(12);
      expect(w.probability).toBeGreaterThan(0);
      expect(w.probability).toBeLessThanOrEqual(0.9);
      expect(w.sourceSystems).toContain('dading');
      // 含断流月诀出处
      expect(w.evidence[0]).toContain('流月');
    }
  });

  it('流年干支定年：甲子以 2024 为参考年落在 1984（非 60 年前错位）', () => {
    // 甲子最近的匹配年为 1984（1984=甲子），参考 2024（甲辰）应定位到 1984 而非 1924
    for (const w of windows) {
      expect(w.year).toBeGreaterThanOrEqual(1984);
      expect(w.year).toBeLessThanOrEqual(1984);
    }
    // 明确断言事件年份为 1984
    expect(windows.every(w => w.year === 1984)).toBe(true);
  });

  it('确定性：同输入两次一致', () => {
    const again = dadingMonthlyToEventWindows(calcDaDingLiuNian(PILLARS, '男', ['甲子'], REF_YEAR), undefined, REF_YEAR);
    // 全字段比对（含概率/条件/证据链），确保确定性不局限关键字段
    expect(windows).toEqual(again);
  });

  it('每条窗口含大定年流月出处', () => {
    for (const w of windows) {
      expect(w.evidence[0]).toMatch(/流月/);
      expect(w.systemDetails?.[0]?.system).toBe('dading');
    }
  });
});

  it('多层同向口径：yearlySupport 提供时，仅同年同域有流年窗支撑的月窗产出', () => {
    const REF = 2024;
    const ln = calcDaDingLiuNian(PILLARS, '男', ['甲子'], REF);
    const wins = dadingMonthlyToEventWindows(ln, undefined, REF);
    // 构造仅支撑 WEALTH_LOSS 域的流年层（大定自身流年窗的形状）
    const targetYear = wins[0]?.year ?? 1984;
    const support = [{
      eventType: 'WEALTH_LOSS' as const, year: targetYear, probability: 0.6, confidence: 0.6,
      evidence: [], sourceSystems: ['dading' as const], systemDetails: [], tier: 'manifestation' as const,
      sourceQuality: 'derived' as const,
    }];
    const filtered = dadingMonthlyToEventWindows(ln, undefined, REF, support);
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.length).toBeLessThanOrEqual(wins.length);
    for (const w of filtered) {
      expect(w.year).toBe(targetYear);
      expect(w.eventType).toBe('WEALTH_LOSS');
    }
    // 全不支撑 → 月窗清零（流月不独立判事件）
    const none = dadingMonthlyToEventWindows(ln, undefined, REF, []);
    expect(none).toEqual([]);
    // 不传 → 维持原全量（向后兼容）
    const legacy = dadingMonthlyToEventWindows(ln, undefined, REF);
    expect(legacy.length).toBe(wins.length);
  });

describe('DADING_JUE_KEYWORD_MAP 断流月诀覆盖', () => {
  it('必病→HEALTH_EVENT', () => {
    expect(DADING_JUE_KEYWORD_MAP.filter(r => r.re.test('此月必病')).map(r => r.tag)).toContain('HEALTH_EVENT');
  });
  it('损财→WEALTH_LOSS', () => {
    expect(DADING_JUE_KEYWORD_MAP.filter(r => r.re.test('见17损财')).map(r => r.tag)).toContain('WEALTH_LOSS');
  });
  it('婚→MARRIAGE_FORMATION', () => {
    expect(DADING_JUE_KEYWORD_MAP.filter(r => r.re.test('此月有婚')).map(r => r.tag)).toContain('MARRIAGE_FORMATION');
  });
  it('不安/凶→CAREER_BLOCK', () => {
    expect(DADING_JUE_KEYWORD_MAP.filter(r => r.re.test('卦主动主不安')).map(r => r.tag)).toContain('CAREER_BLOCK');
  });
});