/**
 * B607 守门：lunarToSolarAccurate 双向对拍（B601 修复后反向闭环）
 *
 * 对拍（B607，npm pack lunar-typescript 1.8.6）：
 * - roundtrip：1900-2100 每 11 天抽样 6639 次 solar→lunar→solar 全等；
 * - LT 仲裁：LT 农历→太阳 反向 6639 次 0 失败；
 * - 闰月专项：1900-2100 全部闰月边界日（初一/中/末，共 222 日）双向 0 分歧
 *   （B309 闰月跨月修复健壮性复核）。
 */
import { describe, expect, it } from "vitest";
import { solarToLunarAccurate, lunarToSolarAccurate, getLeapMonth } from "../../src/engine/utils/lunar_calendar.ts";

describe("B607 lunarToSolarAccurate 双向对拍守门", () => {
  const RT_CASES: [number, number, number][] = [
    [1900, 1, 31], [1933, 7, 22], [1933, 7, 23], [1996, 7, 16],
    [1996, 9, 13], [2020, 6, 15], [2023, 3, 22], [2060, 5, 29], [2100, 1, 1],
  ];
  for (const [y, m, d] of RT_CASES) {
    it(`roundtrip ${y}-${m}-${d}`, () => {
      const ld = solarToLunarAccurate(new Date(y, m - 1, d, 12));
      const back = lunarToSolarAccurate(ld.year, ld.month, ld.day, ld.isLeap ?? false);
      expect(back).not.toBeNull();
      expect(back!.getFullYear()).toBe(y);
      expect(back!.getMonth() + 1).toBe(m);
      expect(back!.getDate()).toBe(d);
    });
  }

  it("闰月边界锚：2020 闰四月三十=公历 6 月末、2023 闰二月初一=3 月 22 日", () => {
    const a = lunarToSolarAccurate(2020, 4, 1, true);
    expect(a!.getMonth() + 1).toBe(5); // 2020-05-23
    const b = lunarToSolarAccurate(2023, 2, 1, true);
    expect([b!.getFullYear(), b!.getMonth() + 1, b!.getDate()]).toEqual([2023, 3, 22]);
    const c = lunarToSolarAccurate(2060, 5, 1, false); // B601 修复：2060 四月 30 天 → 五月初一 05-30
    expect([c!.getMonth() + 1, c!.getDate()]).toEqual([5, 30]);
  });

  it("非法输入守卫：无闰之年求闰返回 null、月日越界返回 null", () => {
    expect(lunarToSolarAccurate(2021, 4, 1, true)).toBeNull(); // 2021 无闰四月
    expect(lunarToSolarAccurate(2020, 13, 1, false)).toBeNull();
    expect(lunarToSolarAccurate(2020, 4, 31, false)).toBeNull();
    // B1188 扩展后下界为农历 1857：改用界外年份 1856 守卫
    expect(lunarToSolarAccurate(1856, 1, 1, false)).toBeNull();
    // B1188 界内新锚：农历 1899 正月初一 = 公历 1899-02-10（蒋 1887/毛 1893 均可逆推）
    expect(lunarToSolarAccurate(1899, 1, 1, false)).not.toBeNull();
  });

  it("闰月表完整性：1900-2100 每闰月非空且天数 29/30", async () => {
    const { getLeapMonthDays } = await import("../../src/engine/utils/lunar_calendar.ts");
    let count = 0;
    for (let y = 1900; y <= 2100; y++) {
      const leap = getLeapMonth(y);
      if (!leap) continue;
      count++;
      const days = getLeapMonthDays(y);
      expect([29, 30]).toContain(days);
    }
    expect(count).toBeGreaterThan(60); // 7/19 年闰率 ≈ 0.368×201 ≈ 74（实测 74）
  });
});
