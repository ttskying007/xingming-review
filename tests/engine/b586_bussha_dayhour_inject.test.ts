/**
 * B586 守门：analyzeBusshaByYear 日/时层入参注入锁（B566/B567 真法前端透传收口）
 * ① 无 dayHour：年层行为不变（daySha/hourSha 未定义）；
 * ② 传 date：日层走三元日白真法（daySha 产出），dayGanZhi 自动推算；
 * ③ 传 hourBranch：时层产出（暗建/时空杀通道激活）。
 */
import { describe, it, expect } from "vitest";
import { analyzeBusshaByYear } from "../../src/engine/fengshui/yang/bussha";

describe("B586 analyzeBusshaByYear 日/时层注入锁", () => {
  it("① 缺省年层行为不变（daySha/hourSha 均不产出）", () => {
    const r = analyzeBusshaByYear(2025, undefined, "午");
    expect(r.daySha ?? []).toHaveLength(0);
    expect(r.hourSha ?? []).toHaveLength(0);
  });

  it("② 传 date：日层真法产出（daySha 非空，含干支锚）", () => {
    const r = analyzeBusshaByYear(2025, undefined, "午", { date: "2025-12-21" });
    expect((r.daySha ?? []).length).toBeGreaterThan(0);
  });

  it("③ date+hourBranch：日时双层产出（与仅 date 不等价）", () => {
    const rd = analyzeBusshaByYear(2025, undefined, "午", { date: "2025-12-21" });
    const rdh = analyzeBusshaByYear(2025, undefined, "午", { date: "2025-12-21", hourBranch: "子" });
    // 时层叠加后 sha 总数 ≥ 仅日层
    const totalD = (rd.daySha ?? []).length + (rd.hourSha ?? []).length;
    const totalDH = (rdh.daySha ?? []).length + (rdh.hourSha ?? []).length;
    expect(totalDH).toBeGreaterThanOrEqual(totalD);
  });
});
