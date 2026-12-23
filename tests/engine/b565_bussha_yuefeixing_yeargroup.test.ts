/**
 * B565 守门：bussha 月飞星杀年分组真法接线锁。
 *
 * 权威（B563 定谳）：月紫白 = 年支三组起星（子午卯酉8白/辰戌丑未5黄/寅申巳亥2黑）
 * + 逐月逆数（《玉匣记》「逆寻月份顺宫流」）+ 入中恒顺飞。
 * 废置旧静态表（寅=2黑顺推、无年分组）——旧表对子年寅月给 2黑，真法为 8白。
 * 布杀宫 id：1坎2坤3震4巽5中6乾7兑8艮9离；飞泊 乾=c+1 兑=c+2 艮=c+3
 * 离=c+4 坎=c+5 坤=c+6 震=c+7 巽=c+8。
 */
import { describe, it, expect } from "vitest";
import { analyzeBussha } from "../../src/engine/fengshui/yang/bussha";

const names = (r: ReturnType<typeof analyzeBussha>) =>
  (r.monthSha ?? []).map((s) => s.name);

describe("B565 bussha 月飞星杀年分组真法锁", () => {
  it("① 子年寅月（真法八白入中）：坐坤 → 五黄煞（8+6→5）；旧静态表给二黑无此触发", () => {
    const r = analyzeBussha({ yearGanZhi: "甲子", monthBranch: "寅", sittingMountain: "坤" });
    expect(names(r)).toContain("月飞星五黄廉贞煞");
  });

  it("② 未年寅月（五黄入中）：坐兑 → 七赤煞；坐坤 → 二黑煞", () => {
    const r = analyzeBussha({ yearGanZhi: "癸未", monthBranch: "寅", sittingMountain: "酉" });
    expect(names(r)).toContain("月飞星七赤破军煞");
    const r2 = analyzeBussha({ yearGanZhi: "癸未", monthBranch: "寅", sittingMountain: "坤" });
    expect(names(r2)).toContain("月飞星二黑巨门煞");
  });

  it("③ 寅年寅月（二黑入中）：坐艮 → 五黄煞（2+3→5）；坐子 → 七赤煞（2+5→7）", () => {
    const r = analyzeBussha({ yearGanZhi: "甲寅", monthBranch: "寅", sittingMountain: "艮" });
    expect(names(r)).toContain("月飞星五黄廉贞煞");
    const r2 = analyzeBussha({ yearGanZhi: "甲寅", monthBranch: "寅", sittingMountain: "子" });
    expect(names(r2)).toContain("月飞星七赤破军煞");
  });

  it("④ 年分组区分：同为寅月，子年坐子（四绿，吉星不触发）vs 寅年坐子（七赤煞）", () => {
    const zi = analyzeBussha({ yearGanZhi: "甲子", monthBranch: "寅", sittingMountain: "子" });
    expect(names(zi).some((n) => n.startsWith("月飞星"))).toBe(false); // 8+5=13→4 四绿
    const yin = analyzeBussha({ yearGanZhi: "甲寅", monthBranch: "寅", sittingMountain: "子" });
    expect(names(yin)).toContain("月飞星七赤破军煞");
  });

  it("⑤ 非年支组月白（卯年与子年同组）：卯年寅月坐坤 → 五黄煞（分组一致性）", () => {
    const r = analyzeBussha({ yearGanZhi: "乙卯", monthBranch: "寅", sittingMountain: "坤" });
    expect(names(r)).toContain("月飞星五黄廉贞煞");
  });
});
