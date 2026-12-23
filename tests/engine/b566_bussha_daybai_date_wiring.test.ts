/**
 * B566 守门：bussha 日飞星杀 date 参数打通锁（B561 存目销项）。
 *
 * BusshaParams.date（YYYY-MM-DD）→ getDayFlyingStar 三元日白真法
 * （《玉匣记》六节气段+甲子锚，B561 定谳）；缺省降级 60甲子÷9 干支近似
 * （developer_note 诚实标注，约 2/3 时段偏差 ±3/±6 星）。
 * 布杀宫 id：1坎2坤3震4巽5中6乾7兑8艮9离；飞泊 乾=c+1…离=c+4…巽=c+8。
 * 锚：1949-10-01 甲子日真法=三碧（B561 探针实证），干支近似=一白。
 */
import { describe, it, expect } from "vitest";
import { analyzeBussha } from "../../src/engine/fengshui/yang/bussha";

const dayShaNames = (r: ReturnType<typeof analyzeBussha>) =>
  (r.daySha ?? []).map((s) => s.name);

describe("B566 bussha 日飞星杀 date 真法接线锁", () => {
  it("① 1949-10-01 甲子日+date：真法三碧入中 → 坐离=七赤破军煞（近似一白给五黄，不出现）", () => {
    const r = analyzeBussha({ yearGanZhi: "己丑", dayGanZhi: "甲子", sittingMountain: "午", date: "1949-10-01" });
    expect(dayShaNames(r)).toContain("日飞星七赤破军煞");
    expect(dayShaNames(r).some((n) => n.includes("五黄"))).toBe(false);
  });

  it("② 同干支无 date：降级近似一白入中 → 坐离=五黄煞（近似路径保留）", () => {
    const r = analyzeBussha({ yearGanZhi: "己丑", dayGanZhi: "甲子", sittingMountain: "午" });
    expect(dayShaNames(r).some((n) => n.includes("五黄"))).toBe(true);
  });

  it("③ 2025-12-21 冬至甲子日+date：真法一白入中 → 坐午=五黄煞、坐未=七赤煞（c+6）", () => {
    const r = analyzeBussha({ yearGanZhi: "乙巳", dayGanZhi: "甲子", sittingMountain: "午", date: "2025-12-21" });
    expect(dayShaNames(r).some((n) => n.includes("五黄"))).toBe(true);
    const r2 = analyzeBussha({ yearGanZhi: "乙巳", dayGanZhi: "甲子", sittingMountain: "未", date: "2025-12-21" });
    expect(dayShaNames(r2).some((n) => n.includes("七赤"))).toBe(true);
  });

  it("④ 非法 date 字符串降级近似不抛错", () => {
    const r = analyzeBussha({ yearGanZhi: "己丑", dayGanZhi: "甲子", sittingMountain: "午", date: "bad-date" });
    expect(dayShaNames(r).some((n) => n.includes("五黄"))).toBe(true);
  });
});
