/**
 * 择日时辰推荐测试（步骤3：择日补具体时辰）
 *
 * 覆盖：
 * - 共享评分核心 recommendHoursForEvent：事件时段约束（开业 8-18 时，忌子丑半夜；嫁娶 6-18 时）
 * - 黄历五业引擎 selectDates：DateResult.hourRecommendations 12 时辰全量，时段外 0 分
 * - 14 流派 DateCandidate.recommendedHours 非空、结构合法
 */
import { describe, it, expect } from 'vitest';
import { recommendHoursForEvent } from '../../src/engine/date_selection/event_hours';
import { ALL_METHODS } from '../../src/engine/date_selection/index';
import type { DateSelectionContext } from '../../src/engine/date_selection/types';
import { selectDates } from '../../src/engine/date_selection_engine';

/** 解析 'HH:00' → 小时数 */
function startHour(timeRange: string): number {
  return parseInt(timeRange.split(':')[0], 10);
}

describe('recommendHoursForEvent 共享时辰评分', () => {
  it('开业推荐不含子丑半夜（23-5点），全在 8-18 时', () => {
    const hours = recommendHoursForEvent('戊', '开业');
    expect(hours.length).toBeGreaterThan(0);
    for (const h of hours) {
      const sh = startHour(h.timeRange);
      expect(sh).toBeGreaterThanOrEqual(8);
      expect(sh).toBeLessThan(18);
    }
    // 默认只返回 ≥50 分的吉时，不含 0 分时段外项
    for (const h of hours) {
      expect(h.score).toBeGreaterThanOrEqual(50);
    }
  });

  it('开业 includeZero 时 12 时辰全量，时段外为 0 分且带理由', () => {
    const all = recommendHoursForEvent('戊', '开业', { includeZero: true });
    expect(all.length).toBe(12);
    for (const h of all) {
      const sh = startHour(h.timeRange);
      if (sh < 8 || sh >= 18) {
        expect(h.score).toBe(0);
        expect(h.reason).toContain('不在适宜时段');
      } else {
        expect(h.score).toBeGreaterThan(0);
      }
    }
  });

  it('嫁娶推荐时段 ∈ [6,18]', () => {
    const hours = recommendHoursForEvent('庚', '嫁娶');
    expect(hours.length).toBeGreaterThan(0);
    for (const h of hours) {
      const sh = startHour(h.timeRange);
      expect(sh).toBeGreaterThanOrEqual(6);
      expect(sh).toBeLessThan(18);
    }
  });

  it('未登记事件（签约）走默认 6-18 时', () => {
    const hours = recommendHoursForEvent('甲', '签约');
    expect(hours.length).toBeGreaterThan(0);
    for (const h of hours) {
      const sh = startHour(h.timeRange);
      expect(sh).toBeGreaterThanOrEqual(6);
      expect(sh).toBeLessThan(18);
    }
  });

  it('输出字段结构合法（branch/hour/timeRange/score/reason）', () => {
    const hours = recommendHoursForEvent('丙', '动土');
    expect(hours.length).toBeGreaterThan(0);
    for (const h of hours) {
      expect(['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']).toContain(h.branch);
      expect(h.hour).toMatch(/^\d{1,2}:00$/);
      expect(h.timeRange).toMatch(/^\d{1,2}:00-\d{1,2}:00$/);
      expect(typeof h.reason).toBe('string');
      expect(h.reason.length).toBeGreaterThan(0);
    }
  });
});

describe('黄历五业引擎 hourRecommendations', () => {
  const bazi = { yearGan: '甲', yearZhi: '子', dayGan: '戊', dayZhi: '辰', yongShen: ['木'] };

  it('开市（business_open）候选的推荐时辰不得含 23-5 点子时', () => {
    const results = selectDates({
      startDate: new Date(2026, 4, 1),
      endDate: new Date(2026, 4, 10),
      eventType: 'business_open',
      personalBazi: bazi,
    });
    expect(results.length).toBeGreaterThan(0);
    for (const r of results) {
      expect(r.hourRecommendations.length).toBe(12);
      for (const h of r.hourRecommendations) {
        const sh = startHour(h.timeRange);
        if (h.score > 0) {
          // 开市映射到开业规则：8-18 时
          expect(sh).toBeGreaterThanOrEqual(8);
          expect(sh).toBeLessThan(18);
        }
      }
    }
  });

  it('嫁娶（marriage）推荐（非0分）时段 ∈ [6,18]', () => {
    const results = selectDates({
      startDate: new Date(2026, 4, 1),
      endDate: new Date(2026, 4, 10),
      eventType: 'marriage',
      personalBazi: bazi,
    });
    expect(results.length).toBeGreaterThan(0);
    for (const r of results) {
      expect(r.hourRecommendations.length).toBe(12);
      for (const h of r.hourRecommendations) {
        if (h.score > 0) {
          const sh = startHour(h.timeRange);
          expect(sh).toBeGreaterThanOrEqual(6);
          expect(sh).toBeLessThan(18);
        }
      }
    }
  });
});

describe('14 流派 recommendedHours', () => {
  const ctx: DateSelectionContext = {
    ownerBazi: {
      year: { stem: '甲', branch: '子' },
      month: { stem: '丙', branch: '寅' },
      day: { stem: '戊', branch: '辰' },
      hour: { stem: '庚', branch: '午' },
    },
    sitting: '子',
    facing: '午',
    eventType: '开业',
    yearRange: [2026, 2026],
    monthRange: [5, 5],
    favorableElements: ['木'],
  };

  it('15 个流派候选的 recommendedHours 均非空且结构合法（B654 鸣吠法接入）', () => {
    expect(ALL_METHODS.length).toBe(16); // B905 合法扩容：董公法（第 16 法，逐月逐日）
    for (const method of ALL_METHODS) {
      const cand = method.score(ctx, 2026, 5, 8);
      expect(cand.recommendedHours.length, `${method.name} 应有推荐时辰`).toBeGreaterThan(0);
      for (const h of cand.recommendedHours) {
        expect(['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']).toContain(h.branch);
        expect(h.timeRange).toMatch(/^\d{1,2}:00-\d{1,2}:00$/);
        // 开业事件：推荐时段在 8-18 时内
        const sh = startHour(h.timeRange);
        expect(sh).toBeGreaterThanOrEqual(8);
        expect(sh).toBeLessThan(18);
      }
    }
  });
});
