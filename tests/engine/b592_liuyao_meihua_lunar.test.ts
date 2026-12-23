/**
 * B592 守门：梅花易数年月日时起卦改农历（P1 真 bug 修复第 5 例）
 *
 * 真 bug：castByTime（梅花易数·年月日时起例）误用公历年/月/日数起卦——《梅花易数》原著
 * 以农历年支数+农历月数+农历日数+时辰数起卦，公历数与农历数系统性错位（月差 1、日差可达
 * 10+ 天），上卦/下卦/动爻几乎必错。
 *
 * 修复：农历走 solarToLunar 精确历表（B589/B590/B591 单源）；农历年界（正月初一）起年支；
 * 闰月按 B588 iztro dateLeapAddition 同构口径（闰后15天归下月，developer_note 统一口径）。
 */
import { describe, it, expect } from "vitest";
import { castByTime } from "../../src/engine/liuyao/liuyao_engine.ts";
import { solarToLunar } from "../../src/engine/date_selection_engine.ts";

describe("B592 梅花起卦农历升级", () => {
  it("黄金卦例：1950-06-15 10:00（农历庚寅年五月初一巳时）→ 上乾下艮天山遁", () => {
    // 农历数：年支寅=3 + 月5 + 日1 = 9 → 上卦 9%8=1 乾；+巳时6 = 15 → 下卦 15%8=7 艮，动爻 15%6=3
    // （旧公历数：3+6+15=24 → 上坤；30%8=6 坎 → 地水师，系统性错卦）
    const c = castByTime(new Date(1950, 5, 15, 10, 0));
    expect(c.upperTrigram.name).toBe("乾");
    expect(c.lowerTrigram.name).toBe("艮");
    expect(c.hexagram.name).toBe("天山遁");
  });

  it("农历年界：2024-02-05（癸卯年腊月廿六，春节前）年支取卯不取辰", () => {
    const lunar = solarToLunar(new Date(2024, 1, 5));
    expect(lunar.year).toBe(2023);
    expect(lunar.month).toBe(12);
    // 农历数：卯4 + 12 + 26 = 42 → 上卦 42%8=2 兑（旧公历数 5+2+5=12 → 上震）
    const c = castByTime(new Date(2024, 1, 5, 12, 0));
    expect(c.upperTrigram.name).toBe("兑");
  });

  it("回归：castByTime 结构不变式（十二爻/纳甲装卦完整/时间法标记）", () => {
    const c = castByTime(new Date(2025, 8, 20, 8, 0));
    expect(c.method).toBe("time");
    expect(c.yaoLines).toHaveLength(6);
    expect(c.hexagram).toBeTruthy();
    expect(c.upperTrigram).toBeTruthy();
    expect(c.lowerTrigram).toBeTruthy();
  });
});
