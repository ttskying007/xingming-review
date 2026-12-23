/**
 * 八字反推生辰（B10）测试
 * 验证：已知生辰 → calculateBazi 得四柱 → reverseSearchBirthBazi 反推 → 应命中原日期。
 */

import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { reverseSearchBirthBazi, type ReverseBirthCandidate } from '../../src/engine/bazi/bazi_reverse_birth';

/** 已知生辰 → 四柱 → 反推，断言命中原日期 */
function assertReverseHits(localDateTime: string, gender = '女') {
  const chart = calculateBazi(localDateTime, 120.15515, 30.27415, 'Asia/Shanghai', gender, true);
  const candidates = reverseSearchBirthBazi({
    yearGan: chart.year.gan, yearZhi: chart.year.zhi,
    monthGan: chart.month.gan, monthZhi: chart.month.zhi,
    dayGan: chart.day.gan, dayZhi: chart.day.zhi,
    hourGan: chart.hour.gan, hourZhi: chart.hour.zhi,
    fromYear: 1980,
    toYear: 2030,
    maxResults: 20,
  });
  return { chart, candidates };
}

describe('bazi_reverse_birth', () => {
  it('反推命中：1984-12-10 04:00（用户测试用例）', () => {
    const { chart, candidates } = assertReverseHits('1984-12-10 04:00:00');
    expect(candidates.length).toBeGreaterThan(0);
    // 断言候选包含原日期（或至少 12-10 前后；月柱节气近似可能 ±1 天）
    const hit = candidates.find((c) => c.date === '1984-12-10');
    expect(hit).toBeTruthy();
    // 原 04:00 属寅时（3-5）
    expect(hit!.hour).toBeGreaterThanOrEqual(3);
    expect(hit!.hour).toBeLessThan(5);
  });

  it('反推命中：2000-01-01 12:00', () => {
    const { chart, candidates } = assertReverseHits('2000-01-01 12:00:00');
    expect(candidates.length).toBeGreaterThan(0);
    const hit = candidates.find((c) => c.date === '2000-01-01');
    expect(hit).toBeTruthy();
    // 12:00 属午时（11-13）
    expect(hit!.hour).toBeGreaterThanOrEqual(11);
    expect(hit!.hour).toBeLessThan(13);
  });

  it('反推命中：2024-02-10（春节，立春后）', () => {
    const { chart, candidates } = assertReverseHits('2024-02-10 10:00:00');
    expect(candidates.length).toBeGreaterThan(0);
    const hit = candidates.find((c) => c.date === '2024-02-10');
    expect(hit).toBeTruthy();
  });

  it('候选按距当前年排序且唯一', () => {
    const { candidates } = assertReverseHits('1990-06-15 08:00:00');
    const keys = new Set(candidates.map((c) => `${c.date}|${c.hour}`));
    expect(keys.size).toBe(candidates.length);
    // 排序：年份距离非递减
    const now = new Date().getFullYear();
    const dists = candidates.map((c) => Math.abs(parseInt(c.date.slice(0, 4), 10) - now));
    for (let i = 1; i < dists.length; i++) {
      expect(dists[i]).toBeGreaterThanOrEqual(dists[i - 1]);
    }
  });

  it('非法输入返回空', () => {
    const out = reverseSearchBirthBazi({
      yearGan: '甲', yearZhi: '子', monthGan: '甲', monthZhi: '子',
      dayGan: '甲', dayZhi: '子', hourGan: '甲', hourZhi: '子',
    });
    expect(out).toEqual([]);
  });
});
