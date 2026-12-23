/**
 * B304 农历↔公历双向换算对拍（时间口径审计落地：前端双历显示 + 农历直录）
 *
 * 换算基准：lunar_calendar.ts 查表法（jjonline/calendar.js 数据表，1900-2100，
 * 基准 1900-01-31 北京时间 = 农历1900年正月初一；固定 UTC+8 天数差规避 LMT/夏令时）。
 *
 * 时间口径审计结论（本批登记）：
 *   - 四柱年柱以天文立春（太阳黄经 315°）换年、月以十二节换——bazi_engine.ts 已达标；
 *   - 大运/流年槽为虚岁轴+公历年槽、干支 (year-4)%60，三系（八字/紫微/七政）一致，
 *     为标准年槽口径，无立春缺陷（年槽粒度内不涉节气切分）；
 *   - 前端此前仅公历：本批补农历直录（lunarToSolar）与双历回显（BirthInputForm/BaziPanel）。
 */
import { describe, it, expect } from "vitest";
import {
  solarToLunarAccurate,
  lunarToSolarAccurate,
  getLeapMonth,
  lunarDayLabelCN,
  lunarMonthDaysOf,
} from "../../src/engine/utils/lunar_calendar";

/** 公历→农历→公历 往返校验（视为同一北京日历日） */
function roundtrip(y: number, m: number, d: number): string | null {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  const back = lunarToSolarAccurate(ld.year, ld.month, ld.day, ld.isLeap);
  if (!back) return null;
  return `${back.getUTCFullYear()}-${back.getUTCMonth() + 1}-${back.getUTCDate()}`;
}

describe("B304 农历↔公历往返（查表法）", () => {
  const samples: [number, number, number][] = [
    [1990, 7, 14], [1984, 6, 15], [1996, 5, 8], [1978, 11, 2],
    [2000, 1, 1], [2024, 12, 30], [1985, 6, 25], [2004, 2, 4],
  ];

  it("普通日期往返全等（8 样本）", () => {
    for (const [y, m, d] of samples) {
      expect(roundtrip(y, m, d), `${y}-${m}-${d}`).toBe(`${y}-${m}-${d}`);
    }
  });

  it("闰月往返全等（2023 闰二月：2023-04-01 = 闰二月十一）", () => {
    const ld = solarToLunarAccurate(new Date(2023, 3, 1));
    expect(ld.year).toBe(2023);
    expect(ld.month).toBe(2);
    expect(ld.isLeap).toBe(true);
    expect(getLeapMonth(2023)).toBe(2);
    const back = lunarToSolarAccurate(ld.year, ld.month, ld.day, ld.isLeap);
    expect(`${back!.getUTCFullYear()}-${back!.getUTCMonth() + 1}-${back!.getUTCDate()}`).toBe("2023-4-1");
  });

  it("农历表基准日 1900-01-31 = 正月初一；基准前越界返回 null", () => {
    const ld = solarToLunarAccurate(new Date(1900, 0, 31));
    expect(ld).toEqual({ year: 1900, month: 1, day: 1, isLeap: false });
    expect(lunarToSolarAccurate(1900, 1, 1, false)).not.toBeNull();
    // 早于表基准的公历（1900-01-01）solarToLunar 本身越界（day<1），逆变换仍可表达但无对应正变换
    expect(lunarToSolarAccurate(1900, 0, 1, false)).toBeNull(); // 月越界
  });

  it("非法农历输入拒绝（月日越界/闰月不存在）", () => {
    expect(lunarToSolarAccurate(2023, 13, 1, false)).toBeNull();  // 月越界
    expect(lunarToSolarAccurate(2023, 2, 31, false)).toBeNull();  // 二月无 31 日
    expect(lunarToSolarAccurate(2024, 3, 15, true)).toBeNull();   // 2024 无闰三月
    expect(lunarToSolarAccurate(2101, 1, 1, false)).toBeNull();   // 年越界
  });

  it("农历月末/年末边界（2024 腊月三十 存在性+往返）", () => {
    const days = lunarMonthDaysOf(2024, 12, false);
    expect([29, 30]).toContain(days);
    const back = lunarToSolarAccurate(2024, 12, days, false);
    expect(back).not.toBeNull();
    const ld = solarToLunarAccurate(new Date(back!.getUTCFullYear(), back!.getUTCMonth(), back!.getUTCDate()));
    expect(ld.month).toBe(12);
    expect(ld.day).toBe(days);
  });
});

describe("B304 双历显示 helper", () => {
  it("lunarDayLabelCN：平月/闰月/冬腊月/三十", () => {
    expect(lunarDayLabelCN(1, 1, false)).toBe("正月初一");
    expect(lunarDayLabelCN(2, 11, true)).toBe("闰二月十一");
    expect(lunarDayLabelCN(11, 15, false)).toBe("冬月十五");
    expect(lunarDayLabelCN(12, 30, false)).toBe("腊月三十");
  });

  it("lunarMonthDaysOf：闰月/平月天数域 29-30", () => {
    expect(lunarMonthDaysOf(2023, 2, true)).toBe(getLeapMonth(2023) === 2 ? 29 : 0);
    const d = lunarMonthDaysOf(1990, 7, false);
    expect([29, 30]).toContain(d);
  });

  it("农历年序与四柱立春口径分离（红线：年以立春换）", () => {
    // 1996 立春（2/4）与正月初一（2/19）不同日：立春日仍属农历 1995 年腊月——
    // 农历显示为日历标注不做干支换年，四柱年柱由 bazi_engine 天文立春判定，口径分离互不污染
    const before = solarToLunarAccurate(new Date(1996, 1, 3)); // 立春前
    const after = solarToLunarAccurate(new Date(1996, 1, 4));  // 立春日
    expect(before.year).toBe(1995); // 农历未过年，仍 1995
    expect(after.year).toBe(1995);  // 立春≠正月初一，农历年仍 1995
    expect(after.month).toBe(12);   // 腊月
  });
});
