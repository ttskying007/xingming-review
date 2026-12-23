/**
 * B567 守门：bussha 时辰飞星杀三元时白真法接线锁（B562 存目销项）。
 *
 * BusshaParams.date + dayGanZhi（日支三组）→ getHourFlyingStar 真法
 * （《玉匣记》孟七仲一季四绿 + 冬至后顺/夏至后逆，B562 零漂移）；
 * 缺省降级「子时=1白顺推」近似（诚实标注）。
 * 锚（B562 实证口径）：阴遁日（1949-10-01，处暑~霜降段）子日→子时九紫；
 * 阳遁日（2025-12-21 冬至段）子日→午时七赤（恰与近似同值，作无漂移对照）。
 */
import { describe, it, expect } from "vitest";
import { analyzeBussha } from "../../src/engine/fengshui/yang/bussha";

const hourShaNames = (r: ReturnType<typeof analyzeBussha>) =>
  (r.hourSha ?? []).map((s) => s.name);

describe("B567 bussha 时辰飞星杀真法接线锁", () => {
  it("① 阴遁日+date：1949-10-01 甲子日子时九紫入中 → 坐午=四绿不触发（近似一白误给五黄）", () => {
    const r = analyzeBussha({ yearGanZhi: "己丑", dayGanZhi: "甲子", hourBranch: "子", sittingMountain: "午", date: "1949-10-01" });
    expect(hourShaNames(r).some((n) => n.includes("五黄"))).toBe(false);
    const approx = analyzeBussha({ yearGanZhi: "己丑", dayGanZhi: "甲子", hourBranch: "子", sittingMountain: "午" });
    expect(hourShaNames(approx).some((n) => n.includes("五黄"))).toBe(true); // 近似路径保留
  });

  it("② 阴遁日午时：九紫−6=三碧入中 → 坐午=七赤破军煞", () => {
    const r = analyzeBussha({ yearGanZhi: "己丑", dayGanZhi: "甲子", hourBranch: "午", sittingMountain: "午", date: "1949-10-01" });
    expect(hourShaNames(r).some((n) => n.includes("七赤"))).toBe(true);
  });

  it("③ 阳遁日午时（2025-12-21 冬至段）：子日午时七赤入中——真法与近似同值（无漂移对照，坐艮=一白不触发）", () => {
    const r = analyzeBussha({ yearGanZhi: "乙巳", dayGanZhi: "甲子", hourBranch: "午", sittingMountain: "寅", date: "2025-12-21" });
    expect(hourShaNames(r).some((n) => n.startsWith("时飞星"))).toBe(false); // 7+3=10→1 一白吉星
  });

  it("④ 无日支有 date：缺日支三组无法定起星 → 降级近似", () => {
    const r = analyzeBussha({ yearGanZhi: "己丑", hourBranch: "子", sittingMountain: "午", date: "1949-10-01" });
    // 无 dayGanZhi：dayBranch 空 → 近似子时一白 → 坐午五黄
    expect(hourShaNames(r).some((n) => n.includes("五黄"))).toBe(true);
  });
});
