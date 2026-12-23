import { describe, it, expect } from 'vitest';
import { calculateCesarean } from '../../src/engine/date_selection/cesarean_planning';

describe('剖腹产择日引擎', () => {
  it('窗口枚举 → 候选排序 + 三体系字段完整', { timeout: 60000 }, () => {
    const r = calculateCesarean({
      windowStart: new Date(2026, 5, 15), // 2026-06-15
      windowEnd: new Date(2026, 6, 15),   // 2026-07-15
      dayOffset: [-2, 2],                 // 前后 2 天 → 5 天 × 10 时段
      allowedHours: [8, 10, 14],
    });
    expect(r.candidates.length).toBeGreaterThan(0);
    expect(r.stats.totalCandidates).toBe(15); // 5 天 × 3 时段
    expect(r.candidates[0].totalScore).toBeGreaterThanOrEqual(0);
    expect(r.candidates[0].totalScore).toBeLessThanOrEqual(100);
    // 降序
    for (let i = 1; i < r.candidates.length; i++) {
      expect(r.candidates[i - 1].totalScore).toBeGreaterThanOrEqual(r.candidates[i].totalScore);
    }
    // 三体系字段
    const c = r.candidates[0];
    expect(c.pillars.year.length).toBe(2);
    expect(c.pillars.day.length).toBe(2);
    expect(typeof c.baziScore).toBe('number');
    expect(typeof c.ziweiScore).toBe('number');
    expect(typeof c.qizhengScore).toBe('number');
    expect(typeof c.dateScore).toBe('number');
    expect(typeof c.hourBranch).toBe('string');
    expect(Array.isArray(c.missing)).toBe(true);
    expect(Array.isArray(c.dateNotes)).toBe(true);
    expect(c.summary.length).toBeGreaterThan(5);
    // 紫微字段非空（防紫微计算静默 fallback 到 catch 分支仍通过测试）
    expect(c.ziweiMingGong).not.toBe('');
    expect(c.ziweiSihua).not.toBe('');
    expect(c.ziweiMingGong).toMatch(/^第\d+宫$/);
    expect(c.ziweiSihua).toContain('禄');
  });

  it('医学约束：allowedHours 过滤生效', { timeout: 60000 }, () => {
    const r = calculateCesarean({
      windowStart: new Date(2026, 5, 15),
      windowEnd: new Date(2026, 6, 15),
      dayOffset: [0, 0],                  // 单日
      allowedHours: [9],
    });
    expect(r.stats.totalCandidates).toBe(1);
    expect(r.candidates[0].display).toContain('09:30');
  });

  it('父母八字联动产生 parentScore', { timeout: 60000 }, () => {
    const r = calculateCesarean({
      windowStart: new Date(2026, 5, 15),
      windowEnd: new Date(2026, 6, 15),
      dayOffset: [0, 1],
      allowedHours: [10],
      fatherBirth: new Date(1990, 0, 1, 12, 0),
      motherBirth: new Date(1992, 5, 15, 8, 0),
    });
    const c = r.candidates[0];
    expect(typeof c.parentScore).toBe('number');
    expect(Array.isArray(c.parentNotes)).toBe(true);
  });

  it('推荐文案包含综合分', { timeout: 60000 }, () => {
    const r = calculateCesarean({
      windowStart: new Date(2026, 5, 15),
      windowEnd: new Date(2026, 6, 15),
      dayOffset: [0, 2],
      allowedHours: [9, 11],
    });
    expect(r.recommendation).toContain('综合');
    expect(r.recommendation).toContain('分');
    expect(r.windowNote).toContain('预产期');
  });

  it('候选含黄道/建除择日依据', { timeout: 60000 }, () => {
    const r = calculateCesarean({
      windowStart: new Date(2026, 5, 15),
      windowEnd: new Date(2026, 6, 15),
      dayOffset: [-1, 1],   // 3 天
      allowedHours: [9, 10], // 6 候选（每候选含七政高精度计算，控制规模）
    });
    // 部分候选应命中黄道或建除信息
    const hasDateNote = r.candidates.some(c => c.dateNotes.length > 0);
    expect(hasDateNote).toBe(true);
  });

  it('空窗口 → 空候选', () => {
    const r = calculateCesarean({
      windowStart: new Date(2026, 5, 15),
      windowEnd: new Date(2026, 5, 15),
      dayOffset: [0, 0],
      allowedHours: [],
    });
    expect(r.candidates.length).toBe(0);
    expect(r.stats.totalCandidates).toBe(0);
  });
});
