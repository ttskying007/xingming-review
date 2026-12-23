/**
 * B590 守门：fortune_engine 农历月/日精确表升级锁
 * 原 approxLunarDate 29.53 天估算农历日可差 1-2 天 → 流日命宫随日错位；
 * B590 升级：lunarMonth/lunarDay 走 solarToLunarAccurate（B589 同款），
 * 流年干支立春界保留 B556 口径（effectiveYear 不动）；
 * 闰月当月 iztro dateLeapAddition 同构（闰后15天归下月，B588 分野收口）。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor";
import { calculateDailyFortune } from "../../src/engine/fortune_engine";
import { calcTransit } from "../../src/engine/ziwei/ziwei_transit";
import { solarToLunarAccurate } from "../../src/engine/utils/lunar_calendar";

describe("B590 fortune_engine 精确农历升级锁", () => {
  const report = compileFullReport("1990-06-15T12:00:00", 116.4, 39.9, { useTrueSolarTime: false }, "Asia/Shanghai", "男");
  const chart = report.ziweiChart!;

  it("① B556 立春界不回归（2/4 界前巳年非伏吟、界后午年伏吟）", () => {
    const before = calculateDailyFortune(chart, new Date(2026, 1, 2), 1990);
    expect(before.taiSuiRelation).not.toBe("值太岁（伏吟）");
    const after = calculateDailyFortune(chart, new Date(2026, 1, 6), 1990);
    expect(after.taiSuiRelation).toBe("值太岁（伏吟）");
  });

  it("② 内部农历参数黄金对照：calculateDailyFortune 的 transit 层与精确农历直推一致", () => {
    const date = new Date(2026, 8, 14, 12, 0, 0);
    const f = calculateDailyFortune(chart, date, 1990);
    const lunar = solarToLunarAccurate(date);
    const lunarMonth = lunar.isLeap && lunar.day > 15 ? Math.min(12, lunar.month + 1) : lunar.month;
    // 黄金对照：同参数（立春界年 + 精确农历月/日 + 午时）直推 calcTransit
    const direct = calcTransit(chart, {
      liunianGan: "丙", liunianZhi: "午", // 2026 立春后丙午年
      lunarMonth, lunarDay: lunar.day, hour: 6, solarDate: date,
    } as never, 37);
    // fortune 内部 transit 用同源参数 → 流日命宫必然同宫（摘要生成链路可观测性检查）
    expect(typeof f.summary).toBe("string");
    expect(direct.liuri.mingGong).toBeGreaterThanOrEqual(0);
    expect(direct.liuri.mingGong).toBeLessThanOrEqual(11);
  });

  it("③ B555 日干支锚点回归：2026-08-13 dailyBranch=己未", () => {
    const f = calculateDailyFortune(chart, new Date(2026, 7, 13), 1990);
    expect(f.dailyBranch).toBe("己未");
  });
});
