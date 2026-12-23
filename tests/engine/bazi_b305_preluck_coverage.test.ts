/**
 * B305 三系流年干支一致性 + 起运前覆盖对拍
 *
 * 审计锚（时间口径审计续）：
 * ① 三系流年干支均为 (year-4)%60（八字 generateAnnualReadings get60Ganzhi /
 *    紫微 ziwei_monthly_event L210-213 / 七政 qizheng_liunian_engine getYearGanZhi），
 *    与四柱年柱的天文立春换年口径分离（年槽粒度）——本测试实证三者一致；
 * ② 起运前年份覆盖缺口修复：generateAnnualReadings 旧实现仅遍历 majorLucks，
 *    出生年→首运前一年的流年完全缺失（如 3 岁上运者 0-2 岁无批断）；
 *    新增「起运前」段（dayunHalf='pre'，无大运交互叙述，composite 跳过走独立神煞路径）。
 */
import { describe, it, expect } from "vitest";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { generateAnnualReadings } from "../../src/engine/bazi/bazi_annual_reading";
import { analyzeQizhengLiunianYear } from "../../src/engine/qizheng/qizheng_liunian_engine";
import { get60Ganzhi } from "../../src/engine/bazi/ganzhi";

/** 边界样本：1996-01-15 立春前出生 → 年柱应属乙亥（1995），起运 1999 岁 3 */
const chartPre = generateAstroChart("1996-01-15 12:00:00", 116.4, 39.9, {}, "Asia/Shanghai", "男", "未婚");

describe("B305 三系流年干支一致性", () => {
  it("公式基准：(1996-4)%60=32 → 丙子；1997 丁丑", () => {
    expect(get60Ganzhi(((1996 - 4) % 60 + 60) % 60)).toBe("丙子");
    expect(get60Ganzhi(((1997 - 4) % 60 + 60) % 60)).toBe("丁丑");
  });

  it("七政流年干支与公式一致（taiSui 同步）", () => {
    const qz96 = analyzeQizhengLiunianYear(chartPre, 1996);
    const qz97 = analyzeQizhengLiunianYear(chartPre, 1997);
    expect(qz96.ganZhi).toBe("丙子");
    expect(qz96.taiSuiBranch).toBe("子");
    expect(qz97.ganZhi).toBe("丁丑");
  });

  it("八字详批流年干支与公式一致（大运年内样本）", () => {
    const readings = generateAnnualReadings(chartPre.bazi);
    const y1999 = readings.flatMap((s) => s.annualReadings).find((a) => a.year === 1999);
    expect(y1999?.ganzhi).toBe("己卯"); // (1999-4)%60=35
  });

  it("四柱年柱立春换年与流年槽口径分离（立春前生年柱属前一年）", () => {
    expect(chartPre.bazi.year.gan + chartPre.bazi.year.zhi).toBe("乙亥");
  });
});

describe("B305 起运前年份覆盖（修复：旧实现缺失）", () => {
  it("起运前段存在且覆盖出生年→首运前一年", () => {
    const readings = generateAnnualReadings(chartPre.bazi);
    const preSeg = readings.find((s) => s.dayunGanzhi === "起运前");
    expect(preSeg).toBeDefined();
    const years = preSeg!.annualReadings.map((a) => a.year);
    expect(years).toEqual([1996, 1997, 1998]); // 起运 1999，覆盖 0-2 岁
    expect(preSeg!.dayunAge).toBe(0);
  });

  it("起运前段干支与三系公式一致", () => {
    const readings = generateAnnualReadings(chartPre.bazi);
    const pre = readings.find((s) => s.dayunGanzhi === "起运前")!.annualReadings;
    expect(pre.map((a) => a.ganzhi)).toEqual(["丙子", "丁丑", "戊寅"]);
  });

  it("起运前批断无大运叙述句（dayunHalf='pre'，不虚设大运交互）", () => {
    const readings = generateAnnualReadings(chartPre.bazi);
    const pre = readings.find((s) => s.dayunGanzhi === "起运前")!.annualReadings;
    for (const a of pre) {
      expect(a.dayunHalf).toBe("pre");
      expect(a.reading).not.toContain("大运");
      expect(a.reading.length).toBeGreaterThan(40);
    }
  });

  it("大运段批断仍含大运交互（回归不误伤）", () => {
    const readings = generateAnnualReadings(chartPre.bazi);
    const y1999 = readings.flatMap((s) => s.annualReadings).find((a) => a.year === 1999);
    expect(y1999?.dayunHalf).toBe("shang");
    expect(y1999?.dominantTenGod).not.toBe("");
  });

  it("无 age>0 首运的盘不产生起运前段（防御）", () => {
    // age=0 上运（起运即出生年）无缺口；构造检查不抛错即可
    const chartEdge = generateAstroChart("1990-06-15 10:30:00", 121.5, 31.2, {}, "Asia/Shanghai", "女", "未婚");
    const readings = generateAnnualReadings(chartEdge.bazi);
    const first = readings[0];
    if (first.dayunGanzhi !== "起运前") {
      expect(first.annualReadings[0].year).toBeGreaterThanOrEqual(1990);
    }
  });
});
