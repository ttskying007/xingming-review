import { describe, it, expect } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";
import { generateZiweiDayunReports } from "../../src/engine/ziwei/ziwei_dayun_report.ts";
import { analyzeLiunianDetails } from "../../src/engine/ziwei/ziwei_dayun_enhanced.ts";
import { TIANGAN_INDEX, DIZHI_INDEX } from "../../src/engine/ziwei/ziwei_stars.ts";

/** 1990 庚午年男命（虚岁 = 公历 - 1989） */
function build1990Chart() {
  const chart = calculateZiweiChart({
    lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
    yearGan: "庚", yearZhi: "午", gender: "male",
  });
  // 引擎自动填充 yearGanzhi = yearGan + yearZhi（ziwei_engine.ts），此处仅校验该前置条件
  expect(chart.yearGanzhi).toBe("庚午");
  return chart;
}

describe("T1 流年干支虚岁偏移（2026=丙午）", () => {
  it("虚岁37（2026）流年干支 = 丙午（修复前旧公式得 丁未）", () => {
    const chart = build1990Chart();
    const reports = generateZiweiDayunReports(chart);
    const idx = reports.findIndex(r => r.startAge <= 37 && r.endAge >= 37);
    expect(idx).toBeGreaterThanOrEqual(0);
    const details = analyzeLiunianDetails(chart, reports[idx], idx, reports);
    const d = details.find(x => x.age === 37);
    expect(d).toBeDefined();
    expect(d!.liunianGan).toBe("丙");
    expect(d!.liunianZhi).toBe("午");
  });

  it("大限起始年干支 = 出生干支顺进 (startAge-1) 步（虚岁偏移基准）", () => {
    const chart = build1990Chart();
    const startAge = chart.daxian?.[0]?.startAge;
    expect(startAge).toBeGreaterThan(0);
    const reports = generateZiweiDayunReports(chart);
    const idx = reports.findIndex(r => r.startAge === startAge);
    expect(idx).toBeGreaterThanOrEqual(0);
    const details = analyzeLiunianDetails(chart, reports[idx], idx, reports);
    const first = details.find(x => x.age === startAge);
    expect(first).toBeDefined();
    // 注意：本用例期望值由公式独立复算，仅守护偏移量回归；历法正确性锚点依赖用例1（丙午）
    // 虚岁1 = 庚午（庚/午索引均 6）→ 虚岁 startAge = 顺进 (startAge-1) 步
    const ganSeq = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
    const zhiSeq = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    expect(first!.liunianGan).toBe(ganSeq[(TIANGAN_INDEX["庚"] + startAge! - 1) % 10]);
    expect(first!.liunianZhi).toBe(zhiSeq[(DIZHI_INDEX["午"] + startAge! - 1) % 12]);
  });
});
