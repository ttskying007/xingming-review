/**
 * B1143 永久测试：跨系月层「驻宫重复采样」结构审计锁
 *
 * 背景：B1111/B1142 在七政月层发现并修复「慢星长驻同宫→同年同(星,宫,事件型)
 * 月窗 ≥10 重复采样」问题（降权有据：星学大成卷八流年流月诀）。本批对
 * 八字（bazi_monthly_event_engine）与紫微（ziwei_monthly_event）月层做
 * 同构问题扫描（标准案例 B / A，2021-2025 五年）：
 * - 八字月层：跨 5 年同 (eventType, month) 键数 = 0（月层由流年干支/神煞驱动，
 *   本身年变，无驻宫重复结构）；
 * - 紫微月层：无月字段窗为年层静态质地/应期锚（B364 已诚实标注「非流月独立
 *   事件」，year 归属逐月正确），不构成月层重复采样。
 * 本锁固化八字侧「跨年同月同型重复 = 0」不变量，防止未来引入驻宫式结构回潮。
 */
import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import { analyzeYongShen } from '../../src/engine/bazi/bazi_yongshen.ts';
import { getBaziMultiYearEventWindows } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';

const YEARS = [2021, 2022, 2023, 2024, 2025];

describe('B1143 跨系月层驻宫重复采样审计锁', () => {
  it('八字月层：案例 B 跨 5 年同月同型键 = 0', () => {
    const chart = calculateBazi('1991-07-19 14:00', 116.4, 39.9, 'Asia/Shanghai', '女', false);
    const scoring = calculateBaziScoring(chart);
    const ys = analyzeYongShen(chart, scoring);
    const wins = getBaziMultiYearEventWindows(chart, 1991, YEARS, undefined, ys, 'female');
    const key: Record<string, number> = {};
    for (const w of wins) {
      const k = `${w.eventType}|M${w.month}`;
      key[k] = (key[k] ?? 0) + 1;
    }
    const dup = Object.entries(key).filter(([, n]) => n >= 5);
    expect(dup).toEqual([]);
  });

  it('八字月层：案例 A 跨 5 年同月同型键 = 0', () => {
    const chart = calculateBazi('1985-03-02 08:30', 121.47, 31.23, 'Asia/Shanghai', '男', false);
    const scoring = calculateBaziScoring(chart);
    const ys = analyzeYongShen(chart, scoring);
    const wins = getBaziMultiYearEventWindows(chart, 1985, YEARS, undefined, ys, 'male');
    const key: Record<string, number> = {};
    for (const w of wins) {
      const k = `${w.eventType}|M${w.month}`;
      key[k] = (key[k] ?? 0) + 1;
    }
    const dup = Object.entries(key).filter(([, n]) => n >= 5);
    expect(dup).toEqual([]);
  });

  it('紫微月层注记哨兵：静态质地窗保留 B372/B364 诚实标注（源码级）', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('node:fs') as typeof import('node:fs');
    const src = fs.readFileSync('src/engine/ziwei/ziwei_monthly_event.ts', 'utf-8');
    expect(src).toContain('静态质地标注');
    expect(src).toContain('非年层独立事件');
    // B364 诚实化家族结论保留在规则层
    const rules = fs.readFileSync('src/engine/ziwei/ziwei_event_rules.ts', 'utf-8');
    expect(rules).toContain('非流月独立事件');
  });
});
