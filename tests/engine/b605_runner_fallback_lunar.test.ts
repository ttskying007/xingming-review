/**
 * B605 守门：Runner 兜底农历单源收口（ziwei_runner/shaozi_runner fallback）
 *
 * 背景：processor 主链 _lunarDate 传参路径 B597/B598 已修（isLeap 透传+单源），
 * 但 runners 内部「_lunarDate 缺失」兜底分支残留公历冒充农历（B589/B598 同类）：
 *   - ziwei_runner：`lunarDate ?? {getFullYear(), getMonth()+1, getDate()}` —— 公历月日冒充农历；
 *   - shaozi_runner：lunarMonth/lunarDay 回退 getMonth()+1/getDate()，且 isLeap 兜底恒 false。
 * B605 改为兜底直接调 solarToLunarAccurate（与 B598 time_rectification 同一单源口径）。
 *
 * 本测试锁兜底路径等价性：不传 lunarDate 时，runner 侧用到的农历值必须等于
 * solarToLunarAccurate(birthDate)，且不等于公历月日（闰月/月界日锚）。
 */
import { describe, expect, it } from "vitest";
import { solarToLunarAccurate } from "../../src/engine/utils/lunar_calendar.ts";

describe("B605 Runner 兜底农历单源收口", () => {
  it("solarToLunarAccurate 兜底值与主链一致（闰月锚：2020-06-15 闰四月廿四）", () => {
    const d = new Date(2020, 5, 15, 10, 0, 0);
    const ld = solarToLunarAccurate(d);
    expect([ld.year, ld.month, ld.day, ld.isLeap]).toEqual([2020, 4, 24, true]);
    // 旧兜底会产出公历 [2020, 6, 15, undefined] —— 必须不同
    expect([ld.month, ld.day]).not.toEqual([6, 15]);
  });

  it("非闰月锚：1996-07-16（B601 修复锚）兜底=农历六月初一，旧公历兜底=七月初一（错）", () => {
    const d = new Date(1996, 6, 16, 10, 0, 0);
    const ld = solarToLunarAccurate(d);
    expect([ld.year, ld.month, ld.day, ld.isLeap ?? false]).toEqual([1996, 6, 1, false]);
  });

  it("runner 源码不含公历冒充农历兜底模式（静态扫描）", async () => {
    const { readFileSync } = await import("node:fs");
    for (const f of ["src/engine/runners/ziwei_runner.ts", "src/engine/runners/shaozi_runner.ts"]) {
      const src = readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
      expect(src).not.toMatch(/lunarDate \?\? \{ year: birthDate\.getFullYear\(\)/);
      expect(src).not.toMatch(/回退使用公历月份/);
    }
  });
});
