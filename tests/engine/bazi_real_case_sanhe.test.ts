/**
 * 批次 77：真实命例回归——三合会局配偶星婚期通道（bazi_marriage_07/08）
 *
 * 文献依据：《三命通会》「大运流年三合财乡必主红鸾吉兆」「三合官局」、
 * 女命章「官煞财得地夫利也」。真实案例由用户提供（2026-09）：
 *  - 男 1984-12-10 10:00（甲子 丙子 戊寅 丁巳），2024-12 结婚；
 *    2024 甲辰年：流年辰+原局两子=申子辰水局（戊土财乡）→ marriage_07 应命中。
 *  - 女 1991-07-19 14:00 钟表直读（1991 中国夏令时窗 4/14–9/15 内）→ 标准时 13:00
 *    → 未时·癸未（用户 2026-09-02 定盘决断，B148）；引擎输入契约=墙钟时间，
 *    useTrueSolarTime=false 走标准时路径自动 −1h → 辛未 乙未 庚寅 癸未。
 *    2024 甲辰年大运戊戌：原局支 未未寅未 无午，寅午戌不全 → marriage_08 不触发
 *    （旧壬午盘曾由午支补全火局命中；定盘后婚事件由紫微/铁板/邵子/大定跨系命中）。
 * 出生地未提供，探针与测试统一按北京（116.4, 39.9）。
 */
import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';
import type { BaziMonthlyEventInput } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';

const maleChart = calculateBazi('1984-12-10 10:00', 116.4, 39.9, 'Asia/Shanghai', '男', false);
const femaleChart = calculateBazi('1991-07-19 14:00', 116.4, 39.9, 'Asia/Shanghai', '女', false);

/** 起例层回归：真实命例四柱与大运顺逆/流年干支 */
describe('批次77 起例层真实命例回归', () => {
  it('男命 1984-12-10 10:00 四柱 甲子 丙子 戊寅 丁巳', () => {
    expect(`${maleChart.year.gan}${maleChart.year.zhi}`).toBe('甲子');
    expect(`${maleChart.month.gan}${maleChart.month.zhi}`).toBe('丙子');
    expect(`${maleChart.day.gan}${maleChart.day.zhi}`).toBe('戊寅');
    expect(`${maleChart.hour.gan}${maleChart.hour.zhi}`).toBe('丁巳');
    expect(maleChart.luckDirection).toBe('顺');
  });

  it('女命 1991-07-19 14:00（钟表直读）四柱 辛未 乙未 庚寅 癸未（未时定盘 B148）', () => {
    expect(`${femaleChart.year.gan}${femaleChart.year.zhi}`).toBe('辛未');
    expect(`${femaleChart.month.gan}${femaleChart.month.zhi}`).toBe('乙未');
    expect(`${femaleChart.day.gan}${femaleChart.day.zhi}`).toBe('庚寅');
    expect(`${femaleChart.hour.gan}${femaleChart.hour.zhi}`).toBe('癸未');
    expect(femaleChart.luckDirection).toBe('顺');
  });
});

/** 大运定位（与 report_event_aggregator 同口径：startYear..startYear+10） */
function dayunAt(chart: ReturnType<typeof calculateBazi>, year: number): string | undefined {
  const luck = (chart.majorLucks ?? []).find((l) => year >= l.startYear && year < l.startYear + 10);
  return luck?.ganzhi;
}

function makeInput(
  chart: ReturnType<typeof calculateBazi>,
  year: number,
  sex: 'male' | 'female',
): BaziMonthlyEventInput {
  return {
    chart,
    birthYear: sex === 'male' ? 1984 : 1991,
    year,
    sex,
    dayunGanZhi: dayunAt(chart, year),
  };
}

/** 推演层回归：三合会局配偶星通道命中真实结婚年 */
describe('批次77 三合会局配偶星通道（真实命例）', () => {
  it('男命 2024 甲辰：申子辰水局（财乡）→ MARRIAGE_FORMATION', () => {
    const res = analyzeBaziMonthlyEvents(makeInput(maleChart, 2024, 'male'));
    const hit = res.yearlyWindows.filter((w) => w.eventType === 'MARRIAGE_FORMATION');
    expect(hit.length).toBeGreaterThan(0);
    const ids = new Set(res.months.flatMap((m) => m.events.map((e) => e.rule.id)));
    expect(ids.has('bazi_marriage_07')).toBe(true);
  });

  it('女命 2024 甲辰（戊戌运）：未时定盘后原局无午，寅午戌不全 → marriage_08 不触发', () => {
    // B148 定盘语义：旧壬午盘（真太阳时细化）午在时支补全火局曾命中；
    // 用户决断采标准时钟口径（未时癸未）后通道关闭——门控语义如实断言。
    const res = analyzeBaziMonthlyEvents(makeInput(femaleChart, 2024, 'female'));
    const ids = new Set(res.months.flatMap((m) => m.events.map((e) => e.rule.id)));
    expect(ids.has('bazi_marriage_08')).toBe(false);
  });
});

/** 门控反例：局五行非配偶星时不得触发（防误报） */
describe('批次77 三合会局门控反例', () => {
  it('同局（申子辰）但男命日主非戊（配偶星非水）→ marriage_07 不触发', () => {
    // 庚日男命：财=木；申子辰水局非配偶星 → 不触发（日主/四支改申子辰成员构造会局条件）
    const gzChart = {
      ...maleChart,
      year: { ...maleChart.year, zhi: '子' },
      month: { ...maleChart.month, zhi: '子' },
      day: { ...maleChart.day, gan: '庚', zhi: '子' },
      hour: { ...maleChart.hour, zhi: '辰' },
    } as typeof maleChart;
    const res = analyzeBaziMonthlyEvents({
      chart: gzChart,
      birthYear: 1984,
      year: 2024,
      sex: 'male',
      dayunGanZhi: '戊子',
    });
    // 庚日财=木，局为水 → 不中；但需排除其他婚类规则干扰，仅断 marriage_07/08
    const ids = new Set(res.months.flatMap((m) => m.events.map((e) => e.rule.id)));
    expect(ids.has('bazi_marriage_07')).toBe(false);
    expect(ids.has('bazi_marriage_08')).toBe(false);
  });
});
