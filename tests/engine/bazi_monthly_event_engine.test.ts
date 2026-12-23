import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import {
  analyzeBaziMonthlyEvents,
  getBaziEventWindows,
  getBaziMultiYearEventWindows,
  type BaziMonthlyEventInput,
} from '../../src/engine/bazi/bazi_monthly_event_engine.ts';
import { MARRIAGE_EVENT_RULES } from '../../src/engine/bazi/event_rules_marriage.ts';
import { CAREER_WEALTH_EVENT_RULES } from '../../src/engine/bazi/event_rules_career_wealth.ts';
import { HEALTH_RISK_EVENT_RULES } from '../../src/engine/bazi/event_rules_health_risk.ts';
import { STUDY_MIGRATION_EVENT_RULES } from '../../src/engine/bazi/event_rules_study_migration.ts';
import {
  isChong, isLiuhe, isLiuHai, isSanXing,
  getShiShen, getMonthGanZhi, isGanHe, isGanChong,
} from '../../src/engine/bazi/event_rule_common.ts';

// 固定命例：1990-08-20 12:00 杭州
function sampleChart() {
  return calculateBazi('1990-08-20 12:00', 120.15, 30.28, 'Asia/Shanghai', '女', false);
}

function makeInput(overrides: Partial<BaziMonthlyEventInput> = {}): BaziMonthlyEventInput {
  return {
    chart: sampleChart(),
    birthYear: 1990,
    year: 2026,
    sex: 'female',
    ...overrides,
  };
}

describe('各领域规则表完整性', () => {
  it('婚姻规则表非空且每条合法', () => {
    expect(MARRIAGE_EVENT_RULES.length).toBeGreaterThanOrEqual(3);
    for (const r of MARRIAGE_EVENT_RULES) {
      expect(r.id).toMatch(/^bazi_marriage_/);
      expect(r.baseProbability).toBeGreaterThan(0);
      expect(typeof r.check).toBe('function');
      expect(typeof r.getEvidence).toBe('function');
    }
  });

  it('事业财运规则表非空', () => {
    expect(CAREER_WEALTH_EVENT_RULES.length).toBeGreaterThanOrEqual(3);
    for (const r of CAREER_WEALTH_EVENT_RULES) {
      expect(r.id).toMatch(/^(bazi_career_|bazi_wealth_)/);
    }
  });

  it('健康风险规则表非空', () => {
    expect(HEALTH_RISK_EVENT_RULES.length).toBeGreaterThanOrEqual(1);
  });

  it('学业迁移规则表非空', () => {
    expect(STUDY_MIGRATION_EVENT_RULES.length).toBeGreaterThanOrEqual(1);
  });
});

describe('event_rule_common 工具函数', () => {
  it('isChong 六冲', () => {
    expect(isChong('子', '午')).toBe(true);
    expect(isChong('寅', '申')).toBe(true);
    expect(isChong('子', '丑')).toBe(false);
  });

  it('isLiuhe 六合', () => {
    expect(isLiuhe('子', '丑')).toBe(true);
    expect(isLiuhe('寅', '亥')).toBe(true);
    expect(isLiuhe('子', '午')).toBe(false);
  });

  it('isLiuHai 六害', () => {
    expect(isLiuHai('子', '未')).toBe(true);
    expect(isLiuHai('丑', '午')).toBe(true);
  });

  it('isSanXing 三刑', () => {
    expect(isSanXing('寅', '巳')).toBe(true);
    expect(isSanXing('巳', '申')).toBe(true);
    expect(isSanXing('子', '卯')).toBe(true);
    expect(isSanXing('子', '丑')).toBe(false);
  });

  it('getShiShen 十神', () => {
    // 甲对甲 → 比肩
    expect(getShiShen('甲', '甲')).toBe('比肩');
    // 甲对庚 → 七杀
    expect(getShiShen('甲', '庚')).toBe('七杀');
    // 丁对丙 → 劫财
    expect(getShiShen('丁', '丙')).toBe('劫财');
  });

  it('getMonthGanZhi 五虎遁正确', () => {
    // 丙年正月庚寅
    expect(getMonthGanZhi('丙', 1)).toBe('庚寅');
    // 丙年腊月辛丑
    expect(getMonthGanZhi('丙', 12)).toBe('辛丑');
    // 甲年正月丙寅
    expect(getMonthGanZhi('甲', 1)).toBe('丙寅');
  });

  it('isGanHe / isGanChong 天干五合六冲', () => {
    expect(isGanHe('甲', '己')).toBe(true);
    expect(isGanHe('丙', '辛')).toBe(true);
    expect(isGanHe('甲', '乙')).toBe(false);
    expect(isGanChong('甲', '庚')).toBe(true);
    expect(isGanChong('丙', '壬')).toBe(true);
  });
});

describe('analyzeBaziMonthlyEvents 流月事件引擎', () => {
  it('生成 12 个月 + 完整字段', () => {
    const result = analyzeBaziMonthlyEvents(makeInput());
    expect(result.year).toBe(2026);
    expect(result.months).toHaveLength(12);
    for (const m of result.months) {
      expect(m.month).toBeGreaterThanOrEqual(1);
      expect(m.month).toBeLessThanOrEqual(12);
      expect(m.monthGanZhi).toHaveLength(2);
      expect(typeof m.score).toBe('number');
      expect(Array.isArray(m.events)).toBe(true);
    }
  });

  it('五虎遁月干正确性 (2026 丙年)', () => {
    // 丙年：正月庚寅，二月辛卯，三月壬辰
    const result = analyzeBaziMonthlyEvents(makeInput());
    expect(result.months[0].monthGanZhi).toBe('庚寅');
    expect(result.months[1].monthGanZhi).toBe('辛卯');
    expect(result.months[2].monthGanZhi).toBe('壬辰');
  });

  it('yearlyWindows 按概率降序', () => {
    const result = analyzeBaziMonthlyEvents(makeInput());
    for (let i = 1; i < result.yearlyWindows.length; i++) {
      expect(result.yearlyWindows[i - 1].probability)
        .toBeGreaterThanOrEqual(result.yearlyWindows[i].probability);
    }
  });

  it('EventWindow 符合契约', () => {
    const result = analyzeBaziMonthlyEvents(makeInput());
    for (const w of result.yearlyWindows) {
      expect(w.eventType).toBeTruthy();
      expect(w.year).toBe(2026);
      expect(w.probability).toBeGreaterThanOrEqual(0);
      expect(w.probability).toBeLessThanOrEqual(1);
      expect(w.sourceSystems).toContain('bazi');
      expect(w.systemDetails.length).toBeGreaterThan(0);
      expect(w.systemDetails[0].system).toBe('bazi');
      expect(w.systemDetails[0].basis.length).toBeGreaterThan(0);
    }
  });

  it('传大运/用神不报错', () => {
    const result = analyzeBaziMonthlyEvents(makeInput({
      dayunGanZhi: '庚申',
    }));
    expect(result.months).toHaveLength(12);
    expect(result.yearlyWindows.length).toBeGreaterThanOrEqual(0);
  });

  it('至少命中若干事件', () => {
    const result = analyzeBaziMonthlyEvents(makeInput());
    const totalEvents = result.months.reduce((s, m) => s + m.events.length, 0);
    expect(totalEvents).toBeGreaterThan(0);
  });
});

describe('getBaziEventWindows 便捷接口', () => {
  it('返回 EventWindow 数组', () => {
    const chart = sampleChart();
    const windows = getBaziEventWindows(chart, 1990, 2026);
    expect(Array.isArray(windows)).toBe(true);
    for (const w of windows) {
      expect(w.sourceSystems).toContain('bazi');
    }
  });
});

describe('getBaziMultiYearEventWindows 多年度', () => {
  it('返回多年度并集', () => {
    const chart = sampleChart();
    const windows = getBaziMultiYearEventWindows(chart, 1990, [2025, 2026, 2027], '庚申');
    expect(Array.isArray(windows)).toBe(true);
    // 跨年度应包含不同年份
    const years = new Set(windows.map(w => w.year));
    expect(years.size).toBeGreaterThanOrEqual(2);
  });
});