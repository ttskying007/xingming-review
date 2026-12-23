/**
 * B487 紫微流年干支立春界对拍（P1 修复）
 *
 * 修复：computeZiweiYearlyStrength 流年干旧用公历年整 ((year-4)%10)，
 * 而 natal 层年干支取自八字（baziChart.year，立春界）——1/1~立春前段
 * 年干错位一年（流年四化表/流年命宫连带全错）。
 * 修正：resolveLiunianGanZhi 按太阳黄经 [270,315) 且月份≤2 判立春前→回退一年，
 * 复用 bazi_engine B420 修正版判定。无 ref（整年聚合）保持公历年整（诚实标注）。
 */
import { describe, it, expect } from 'vitest';
import { resolveLiunianGanZhi, computeZiweiYearlyStrength } from '../../src/engine/ziwei/ziwei_yearly_strength';
import { makeZiweiChart } from './fixtures/ziwei_chart_fixture';

describe('B487: 流年干支立春界修正', () => {
  it('立春前（1月/2月初）回退一年，立春后不回退', () => {
    // 2024-02-10 前=立春前？2024 立春为 2/4。1 月→癸卯（回退）；2/5→甲辰
    const jan = resolveLiunianGanZhi(2024, 1, 15);
    expect(jan.ganZhi).toBe('癸卯');
    expect(jan.adjusted).toBe(true);
    const febAfter = resolveLiunianGanZhi(2024, 2, 5);
    expect(febAfter.ganZhi).toBe('甲辰');
    expect(febAfter.adjusted).toBe(false);
    const midYear = resolveLiunianGanZhi(2024, 7, 1);
    expect(midYear.ganZhi).toBe('甲辰');
    expect(midYear.adjusted).toBe(false);
  });

  it('无 ref（整年聚合）保持公历年干支不回退', () => {
    const agg = resolveLiunianGanZhi(2024);
    expect(agg.ganZhi).toBe('甲辰');
    expect(agg.adjusted).toBe(false);
  });

  it('3 月下旬黄经绕回不误判（B420 同款保护）', () => {
    const mar = resolveLiunianGanZhi(2024, 3, 25);
    expect(mar.ganZhi).toBe('甲辰');
    expect(mar.adjusted).toBe(false);
  });

  it('岁首边界逐年抽查：2021-2026 各年 1 月均回退、6 月均不回退', () => {
    // 1 月（立春前）→回退一年后的干支；6 月→公历年干支（不回退）
    const expectJan: Record<number, string> = {
      2021: '庚子', 2022: '辛丑', 2023: '壬寅', 2024: '癸卯', 2025: '甲辰', 2026: '乙巳',
    };
    const expectJun: Record<number, string> = {
      2021: '辛丑', 2022: '壬寅', 2023: '癸卯', 2024: '甲辰', 2025: '乙巳', 2026: '丙午',
    };
    for (const y of Object.keys(expectJan).map(Number)) {
      expect(resolveLiunianGanZhi(y, 1, 10).ganZhi).toBe(expectJan[y]);
      expect(resolveLiunianGanZhi(y, 6, 15).ganZhi).toBe(expectJun[y]);
    }
  });
});

describe('B495: 太岁入宫支与流年干支立春界同步', () => {
  it('立春前段（1 月流月参照）：真实盘走回退分支，年干支=癸卯且标注立春前', () => {
    const r = computeZiweiYearlyStrength(makeZiweiChart(), '夫妻', 2024, 1984, 1, { refMonth: 1, refDay: 20 });
    expect(r.summary).toContain('流年癸卯');
    expect(r.summary).toContain('立春前');
  });

  it('resolveLiunianGanZhi 立春前支与干同步：2024-01-20 → 癸卯（非甲辰）', () => {
    const r = resolveLiunianGanZhi(2024, 1, 20);
    expect(r.adjusted).toBe(true);
    expect(r.ganZhi).toBe('癸卯');
  });

  it('立春后：甲辰，支干同步', () => {
    const r = resolveLiunianGanZhi(2024, 3, 15);
    expect(r.adjusted).toBe(false);
    expect(r.ganZhi).toBe('甲辰');
  });
});

describe('B495b: 太岁入宫判定与回退后年支同步（annual +0.08 验证）', () => {
  it('2024 年 1 月参照（回退癸卯）：卯宫得太岁加成；3 月参照（甲辰）：辰宫才得', () => {
    const chart = makeZiweiChart();
    const palaceMao = chart.palaces[3]; // 支序 0=子起（fixture dizhi），卯=3
    const palaceChen = chart.palaces[4]; // 辰=4
    const rMao = computeZiweiYearlyStrength(chart, palaceMao.name, 2024, 1984, 1, { refMonth: 1, refDay: 20 });
    const rChen = computeZiweiYearlyStrength(chart, palaceChen.name, 2024, 1984, 3, { refMonth: 3, refDay: 20 });
    expect(rMao.summary).toContain('太岁入');
    expect(rChen.summary).toContain('太岁入');
    // 同宫在错误口径（公历年支辰）下不应得卯年太岁加成
    const rMaoWrongFrame = computeZiweiYearlyStrength(chart, palaceMao.name, 2024, 1984, 3, { refMonth: 3, refDay: 20 });
    expect(rMaoWrongFrame.summary).not.toContain(`太岁入${palaceMao.name}`);
  });
});

describe('B496: 腊月窗 refYear 修正（B489 年份偏移 bug）', () => {
  it('农历腊月窗（次年 1 月，属当年流年）：refYear=year+1 → 甲辰（不误回退癸卯）', () => {
    const r = resolveLiunianGanZhi(2024, 1, 15, 2025);
    expect(r.ganZhi).toBe('甲辰');
    expect(r.adjusted).toBe(true); // 判定日期在立春前，但干支=甲辰（窗的正确流年）
  });

  it('真实 1 月事件（B487 语义，无 refYear）：仍回退癸卯', () => {
    expect(resolveLiunianGanZhi(2024, 1, 20).ganZhi).toBe('癸卯');
  });

  it('computeZiweiYearlyStrength 腊月窗（refYear+1）：summary 流年干支=甲辰且不标回退', () => {
    const r = computeZiweiYearlyStrength(makeZiweiChart(), '夫妻', 2024, 1984, 1, { refMonth: 1, refYear: 2025 });
    expect(r.summary).toContain('流年甲辰');
    expect(r.summary).not.toContain('年干支回退');
  });
});
