/**
 * B556 守门：fortune_engine 流年干支立春近似界一致性（B555 下游修复锁）。
 *
 * B556 修复：calculateDailyFortune 流年干支改用 approxLunarDate.effectiveYear
 * （立春 2/4 近似界）——与本引擎农历近似同一框架，消除 1/1~立春段「农历层已跨年
 * 而流年干仍用公历年」的内部矛盾（影响流年四化层与 taiSuiRelation）。
 *
 * 不变量（本命 1990 庚午年生，年支午）：
 * ①2026-02-02（2/4 界前）→ 流年支=巳 → 太岁关系非「值太岁」；
 * ②2026-02-06（界后）→ 流年支=午 → 「值太岁（伏吟）」；
 * ③日干支三锚（B555）产出不受回归影响：dailyBranch 于 2026-08-13 = 己未。
 */
import { describe, it, expect } from "vitest";
import { calculateDailyFortune } from "../../src/engine/fortune_engine";
import { compileFullReport } from "../../src/engine/processor";

describe("B556 fortune_engine 流年干支立春近似界", () => {
  const report = compileFullReport("1990-06-15T12:00:00", 116.4, 39.9, { useTrueSolarTime: false }, "Asia/Shanghai", "男");
  const chart = report.ziweiChart!;

  it("2/4 界前（2026-02-02）流年支=巳，非值太岁", () => {
    const f = calculateDailyFortune(chart, new Date(2026, 1, 2), 1990);
    expect(f.taiSuiRelation, "巳年对午命非伏吟").not.toBe("值太岁（伏吟）");
  });

  it("2/4 界后（2026-02-06）流年支=午，值太岁（伏吟）", () => {
    const f = calculateDailyFortune(chart, new Date(2026, 1, 6), 1990);
    expect(f.taiSuiRelation, "丙午年对午命=伏吟").toBe("值太岁（伏吟）");
  });

  it("B555 日干支锚点回归：2026-08-13 dailyBranch=己未", () => {
    const f = calculateDailyFortune(chart, new Date(2026, 7, 13), 1990);
    expect(f.dailyBranch).toBe("己未");
  });
});
