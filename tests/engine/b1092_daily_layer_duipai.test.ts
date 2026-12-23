/**
 * B1092 永久测试：流日层跨引擎对拍（bazi_daily_window vs 七政逐日扫描）
 *
 * B1075 裁定：跨系对拍锁「口径层」而非事件层。
 * 口径谱系（B1080 月基三方谱系之日层延伸）：
 * - 八字日窗：农历初一锚 + 日干支顺排 30 天敏感日（冲/合/伏吟），月基=农历/节气
 * - 七政逐日：公历月逐日校准黄经过宫（同日汇聚门槛），月基=公历
 * 两侧日基不同属口径差，非缺陷；断言各自内部一致性 + 日值域。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateBaziDayWindows } from '../../src/engine/bazi/bazi_daily_window.ts';
import type { BaziEventContext } from '../../src/engine/bazi/event_rule_common.ts';
import { ALL_STANDARD_CASES } from '../fixtures/standard_cases.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getQizhengMonthlyEventWindows } from '../../src/engine/qizheng/qizheng_monthly_transit.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');
const SAMPLE = ALL_STANDARD_CASES.find((c) => c.id === 'hist-mao') ?? ALL_STANDARD_CASES[0];

function makeCtx(overrides: Partial<BaziEventContext>): BaziEventContext {
  return {
    chart: {} as BaziEventContext['chart'],
    birthYear: 1984,
    age: 40,
    year: 2024,
    yearGan: '甲',
    yearZhi: '午',
    yearGanZhi: '甲午',
    dayGan: '甲',
    dayZhi: '子',
    sex: 'male',
    month: 11,
    monthZhi: '子',
    monthGanZhi: '丙子',
    ...overrides,
  };
}

describe('B1092 流日层对拍（口径层）', () => {
  it('八字日窗：结构/值域/判别力（丙子月戊子日必触发）', () => {
    const r = calculateBaziDayWindows(makeCtx({}));
    expect(r.month).toBe(11);
    expect(r.monthGanZhi).toBe('丙子');
    expect(r.dayWindows.length).toBeGreaterThan(0); // 判别力：敏感日非全月/非空
    for (const w of r.dayWindows) {
      expect(w.startDay).toBeGreaterThanOrEqual(1);
      expect(w.startDay).toBeLessThanOrEqual(w.endDay);
      expect(w.endDay).toBeLessThanOrEqual(30); // 30 天顺排口径
      expect(w.basis.length).toBeGreaterThan(0);
    }
    // 机制锚（B326 已锁）：戊子日=第13日 伏吟+冲太岁
    const allBasis = r.dayWindows.flatMap((w) => w.basis);
    expect(allBasis.some((b) => b.includes('伏吟日支【子】'))).toBe(true);
    expect(allBasis.some((b) => b.includes('冲流年太岁【午】'))).toBe(true);
  });

  it('七政逐日：首触发日落在当月公历天数内（evidence 日字符串解析）', () => {
    const birthYear = parseInt(SAMPLE.dateTimeStr.slice(0, 4));
    const year = birthYear + 30;
    const qzChart = generateAstroChart(
      SAMPLE.dateTimeStr,
      SAMPLE.birthData.longitude ?? 116.4,
      SAMPLE.birthData.latitude ?? 39.9,
      {},
      SAMPLE.timeZone,
      SAMPLE.birthData.gender === 'male' ? '男' : '女',
    );
    const wins = getQizhengMonthlyEventWindows(qzChart, birthYear, year);
    expect(wins.length).toBeGreaterThan(0);
    let dayParsed = 0;
    for (const w of wins) {
      const m = w.month;
      const dim = new Date(Date.UTC(year, m, 0)).getUTCDate();
      // 首触发日自 evidence 文本解析：`流月 YYYY-MM-DD 首触发`
      const hit = (w.evidence ?? []).find((e) => /流月 \d{4}-\d{2}-\d{2} 首触发/.test(e));
      if (!hit) continue;
      const d = parseInt(hit.match(/流月 \d{4}-\d{2}-(\d{2})/)![1], 10);
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(dim);
      dayParsed++;
    }
    expect(dayParsed).toBeGreaterThan(0); // 判别力：日层信息确有产出
  });

  it('口径裁定锁：两侧日基不同（农历初一锚 vs 公历逐日）非缺陷', () => {
    const bazi = read('src/engine/bazi/bazi_daily_window.ts');
    expect(bazi).toContain('按日干支顺排 30 天');
    const qz = read('src/engine/qizheng/qizheng_monthly_transit.ts');
    expect(qz).toContain('逐日');
    expect(qz).toContain('月首校准');
  });
});
