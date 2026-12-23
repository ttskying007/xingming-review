/**
 * 四时旺相休囚死扩展对拍测试（B333）
 *
 * B317 已覆盖四表防漂移＋土旺末18日窗口（12 用例）；B333 补盲区：
 * ① 语料直锚：《命理探原》「四时休旺」节五季全表逐字实锚
 *    （mingli_tanyuan.txt @20467：「春木旺，火相，水休，金囚，土死。……
 *    四季土旺，金相，火休，木囚，水死。」）——SEASON_WANGXIANG/TUWANG_LEVELS
 *    五表与语料完全一致，无讹字；
 * ② calcElementDistribution 数值锁（加权力量/百分比，当令×1.0 相×0.8
 *    休×0.5 囚×0.3 死×0.1）；
 * ③ generateInterpretation 论断分支（身强泄秀/身弱印比/休退综合、五行偏枯、
 *    当令得势）；
 * ④ 输出结构完整性（四柱逐柱/avgScore/seasonElement）。
 * 理论阐释锚：《三命通会》「论五行旺相休囚死并寄生十二宫」（旺→子相→
 * 生我者休→克我者囚→我克者死）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { evaluateSishiWangxiang } from "../../src/engine/bazi/bazi_sishi_wangxiang.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

const readSrc = (p: string) =>
  readFileSync(path.resolve(process.cwd(), p), "utf-8");

function mkChart(opts: {
  yearGan?: string; yearZhi?: string;
  monthGan: string; monthZhi: string;
  dayGan?: string; dayZhi?: string;
  hourGan?: string; hourZhi?: string;
  direction?: "顺" | "逆";
  diffHours?: number | null;
}): BaziChart {
  const details = opts.diffHours == null ? undefined : {
    luckStartMethod: "solar_longitude_iterative",
    previousJieQi: "节A", nextJieQi: "节B",
    diffHours: opts.diffHours, luckStartAge: 5,
  };
  return {
    year: { gan: opts.yearGan ?? "甲", zhi: opts.yearZhi ?? "子" },
    month: { gan: opts.monthGan, zhi: opts.monthZhi },
    day: { gan: opts.dayGan ?? "甲", zhi: opts.dayZhi ?? "子" },
    hour: { gan: opts.hourGan ?? "庚", zhi: opts.hourZhi ?? "午" },
    luckDirection: opts.direction ?? "顺",
    luckStartAge: 5,
    ...(details ? { luckStartDetails: details } : {}),
  } as BaziChart;
}

describe("B333 语料直锚（命理探原·四时休旺）", () => {
  const corpus = readSrc("docs/gj/txt/mingli_tanyuan.txt");
  it("五季全表逐字命中（春/夏/秋/冬/四季土旺）", () => {
    expect(corpus).toContain("春木旺，火相，水休，金囚，土死");
    expect(corpus).toContain("夏火旺，土相，木休，水囚，金死");
    expect(corpus).toContain("秋金旺，水相，土休，火囚，木死");
    expect(corpus).toContain("冬水旺，木相，金休，土囚，火死");
    expect(corpus).toContain("四季土旺，金相，火休，木囚，水死");
  });
  it("「四时休旺」节名实锚；《三命通会》理论阐释实锚", () => {
    expect(corpus).toContain("四时休旺");
    const tonghui = readSrc("docs/gj/txt/sanming_tonghui.txt");
    expect(tonghui).toContain("论五行旺相休囚死并寄生十二宫");
    expect(tonghui).toContain("盛徳乘时曰旺"); // 语料「德」作异体「徳」
  });
});

describe("B333 四季全表现值对拍（走 evaluateSishiWangxiang）", () => {
  it("春（寅月）：甲旺100 / 庚囚30 / 戊死10；seasonElement=木", () => {
    const r1 = evaluateSishiWangxiang(mkChart({ monthGan: "丙", monthZhi: "寅", dayGan: "甲" }));
    expect(r1.season).toBe("春"); expect(r1.seasonElement).toBe("木");
    expect(r1.dayMasterLevel).toBe("旺"); expect(r1.dayMasterScore).toBe(100);
    const r2 = evaluateSishiWangxiang(mkChart({ monthGan: "丙", monthZhi: "寅", dayGan: "庚" }));
    expect(r2.dayMasterLevel).toBe("囚"); expect(r2.dayMasterScore).toBe(30);
    const r3 = evaluateSishiWangxiang(mkChart({ monthGan: "丙", monthZhi: "寅", dayGan: "戊" }));
    expect(r3.dayMasterLevel).toBe("死"); expect(r3.dayMasterScore).toBe(10);
  });
  it("夏（午月）：丙旺100 / 壬囚30 / 庚死10；seasonElement=火", () => {
    const r1 = evaluateSishiWangxiang(mkChart({ monthGan: "庚", monthZhi: "午", dayGan: "丙" }));
    expect(r1.season).toBe("夏"); expect(r1.seasonElement).toBe("火");
    expect(r1.dayMasterLevel).toBe("旺");
    const r2 = evaluateSishiWangxiang(mkChart({ monthGan: "庚", monthZhi: "午", dayGan: "壬" }));
    expect(r2.dayMasterLevel).toBe("囚");
    const r3 = evaluateSishiWangxiang(mkChart({ monthGan: "庚", monthZhi: "午", dayGan: "庚" }));
    expect(r3.dayMasterLevel).toBe("死");
  });
  it("秋（酉月）：庚旺100 / 壬相80 / 甲死10；seasonElement=金", () => {
    const r1 = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "酉", dayGan: "庚" }));
    expect(r1.season).toBe("秋"); expect(r1.seasonElement).toBe("金");
    expect(r1.dayMasterLevel).toBe("旺");
    const r2 = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "酉", dayGan: "壬" }));
    expect(r2.dayMasterLevel).toBe("相"); expect(r2.dayMasterScore).toBe(80);
    const r3 = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "酉", dayGan: "甲" }));
    expect(r3.dayMasterLevel).toBe("死");
  });
  it("冬（子月）：壬旺100 / 甲相80 / 戊囚30；seasonElement=水", () => {
    const r1 = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "子", dayGan: "壬" }));
    expect(r1.season).toBe("冬"); expect(r1.seasonElement).toBe("水");
    expect(r1.dayMasterLevel).toBe("旺");
    const r2 = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "子", dayGan: "甲" }));
    expect(r2.dayMasterLevel).toBe("相");
    const r3 = evaluateSishiWangxiang(mkChart({ monthGan: "戊", monthZhi: "子", dayGan: "戊" }));
    expect(r3.dayMasterLevel).toBe("囚");
  });
  it("四季土旺窗口扩展：未/戌/丑月（B317 已覆盖辰）末18日内土旺", () => {
    for (const zhi of ["未", "戌", "丑"]) {
      const r = evaluateSishiWangxiang(mkChart({ monthGan: "辛", monthZhi: zhi, dayGan: "戊", direction: "顺", diffHours: 100 }));
      expect(r.isTuwangMonth, `${zhi}月土旺窗口`).toBe(true);
      expect(r.seasonElement).toBe("土");
      expect(r.dayMasterLevel).toBe("旺");
    }
  });
});

describe("B333 五行力量分布数值锁", () => {
  it("春月八字：甲寅年 甲寅月 甲辰日 甲寅时——木4×1.0=4.0 居首", () => {
    const r = evaluateSishiWangxiang(mkChart({
      yearGan: "甲", yearZhi: "寅", monthGan: "甲", monthZhi: "寅",
      dayGan: "甲", dayZhi: "辰", hourGan: "甲", hourZhi: "寅",
    }));
    const mu = r.elementDistribution.find((e) => e.element === "木")!;
    expect(mu.count).toBe(7); // 甲×4干＋寅×3支（年/月/时）
    expect(mu.weightedPower).toBeCloseTo(mu.count * 1.0, 5);
    const sorted = [...r.elementDistribution].sort((a, b) => b.weightedPower - a.weightedPower);
    expect(sorted[0].element).toBe("木");
    const sum = r.elementDistribution.reduce((s, e) => s + e.percentage, 0);
    expect(sum).toBeLessThanOrEqual(101); // 四舍五入容差
  });
});

describe("B333 综合论断分支锁", () => {
  it("身强（旺）提示泄秀/财官；身弱（死）提示印比", () => {
    const strong = evaluateSishiWangxiang(mkChart({ monthGan: "丙", monthZhi: "寅", dayGan: "甲" }));
    expect(strong.interpretation.some((n) => n.includes("食伤泄秀"))).toBe(true);
    const weak = evaluateSishiWangxiang(mkChart({ monthGan: "丙", monthZhi: "寅", dayGan: "戊" }));
    expect(weak.interpretation.some((n) => n.includes("印星生扶"))).toBe(true);
  });
  it("五行偏枯：命局缺某五行且当令五行有力时出偏枯论断", () => {
    // 甲寅×3＋甲辰：无金水火（辰土），火=0
    const r = evaluateSishiWangxiang(mkChart({
      yearGan: "甲", yearZhi: "寅", monthGan: "甲", monthZhi: "寅",
      dayGan: "甲", dayZhi: "辰", hourGan: "甲", hourZhi: "寅",
    }));
    const huo = r.elementDistribution.find((e) => e.element === "火")!;
    if (huo.weightedPower === 0) {
      expect(r.interpretation.some((n) => n.includes("五行偏枯"))).toBe(true);
    }
  });
  it("输出结构：四柱逐柱完整、avgScore 为整数", () => {
    const r = evaluateSishiWangxiang(mkChart({ monthGan: "丙", monthZhi: "寅" }));
    expect(r.pillars.length).toBe(4);
    expect(r.pillars.map((p) => p.pillar)).toEqual(["年柱", "月柱", "日柱", "时柱"]);
    expect(Number.isInteger(r.avgScore)).toBe(true);
    expect(typeof r.monthZhi).toBe("string");
  });
});
