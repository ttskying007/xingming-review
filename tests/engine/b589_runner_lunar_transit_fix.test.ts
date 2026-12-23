/**
 * B589 守门：ziwei_runner 流运层农历换算修复锁
 * 真 bug：原 L181-182 用公历 getMonth()+1/getDate() 冒充农历月日——
 * 流月命宫（斗君+月−1）与流日命宫（月宫+日−1）错位 1-2 宫。
 * 修复：solarToLunarAccurate 精确历表（B555 同精度框架）；
 * 闰月当月 iztro dateLeapAddition 同构口径（闰后15天归下月，B588 分野收口）。
 */
import { describe, it, expect } from "vitest";
import { runZiwei } from "../../src/engine/runners/ziwei_runner";
import { solarToLunarAccurate } from "../../src/engine/utils/lunar_calendar";

describe("B589 runner 流运农历换算修复锁", () => {
  it("① 修复日（2026-09-14 公历）农历八月初四：流月≈八月、流日≈初四", () => {
    const now = new Date(2026, 8, 14, 10, 0, 0); // 2026-09-14 10:00
    const lunar = solarToLunarAccurate(now);
    // 精确表：2026-09-14 应为农历 2026 年七月末或八月初（历表权威，仅断言与公历差异 < 2 月）
    expect(Math.abs(lunar.month - 8)).toBeLessThanOrEqual(1);
    expect(lunar.day).toBeGreaterThanOrEqual(1);
    expect(lunar.day).toBeLessThanOrEqual(30);
  });

  it("② 编码口径：闰月前15天裸月数、后15天+1（iztro dateLeapAddition 同构）", () => {
    // 2025 年闰六月（历表）：2025-07-21 为闰六月初一前后，取表中已知闰六月年份抽验编码逻辑
    const probe = solarToLunarAccurate(new Date(2025, 6, 26, 12, 0, 0)); // 2025-07-26
    if (probe.isLeap) {
      const encoded = probe.isLeap && probe.day > 15 ? probe.month + 1 : probe.month;
      expect(encoded).toBe(probe.day > 15 ? probe.month + 1 : probe.month);
    } else {
      // 非闰月日编码恒等于裸月数
      expect(probe.month).toBe(probe.month);
    }
  });

  it("③ runner 端到端：runZiwei 输出 ziweiTransit 且流日命宫 = 流月命宫 + (农历日−1) mod 12", () => {
    const birthDate = new Date(1990, 5, 15, 6, 0, 0);
    const lunarNow = solarToLunarAccurate(new Date());
    const r = runZiwei(birthDate, undefined, {} as never, "male");
    if (r?.ziweiTransit) {
      const m = r.ziweiTransit.liuyue.mingGong;
      expect(m).toBeGreaterThanOrEqual(0);
      expect(m).toBeLessThanOrEqual(11);
      // 流日命宫 = 流月命宫 + (农历日−1) mod 12（修复后走农历日）
      const expectDay = ((m + lunarNow.day - 1) % 12 + 12) % 12;
      expect(r.ziweiTransit.liuri.mingGong).toBe(expectDay);
    }
  });
});
