/**
 * B1640 神峰通考·女命歌引擎锁（L1606-1609）
 * 5 实装条（仅女命）+ coverageNote 登记（L1608 合两读/寿元红线/身强两读）
 */
import { describe, it, expect } from "vitest";
import { assessNvmingGe } from "../../src/engine/bazi/bazi_nvming_ge.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1640 女命歌锁", () => {
  it("锁1 财官印旺夫：癸日女命透庚(印)辛(枭)→≥2 且官杀不混（L1606）", () => {
    // 癸日：庚=正印 辛=偏印 戊=正官 己=七杀 丙=正财 丁=偏财
    const r = assessNvmingGe(mk("庚子", "辛巳", "癸卯", "甲寅"), "female");
    const r1 = r.rules.find((x) => x.id === "财官印旺夫")!;
    expect(r1.hit).toBe(true);
    expect(r.genderScoped).toBe(true);
  });

  it("锁2 伤官孤贫：癸日女命透甲(伤官) 无财无印（L1607）", () => {
    const r = assessNvmingGe(mk("甲寅", "甲子", "癸卯", "乙卯"), "female");
    const r2 = r.rules.find((x) => x.id === "伤官孤贫")!;
    expect(r2.hit).toBe(true);
    expect(r2.verdict).toContain("倾向提示");
  });

  it("锁3 桃花三态：癸日(日支巳→桃位午) 时支午坐桃花；时干戊(正官)→官带桃花 hit；劫比桃花不 hit", () => {
    const r = assessNvmingGe(mk("庚午", "辛未", "癸巳", "戊午"), "female"); // 月干辛=偏印（无杀）
    expect(r.rules.find((x) => x.id === "官带桃花")!.hit).toBe(true);
    expect(r.rules.find((x) => x.id === "桃花带杀")!.hit).toBe(false);
    expect(r.rules.find((x) => x.id === "劫比桃花")!.hit).toBe(false);
  });

  it("锁4 男命不评：rules 空 + genderScoped=false（诚实化）", () => {
    const r = assessNvmingGe(mk("庚子", "辛巳", "癸卯", "甲寅"), "male");
    expect(r.rules).toHaveLength(0);
    expect(r.genderScoped).toBe(false);
  });

  it("锁5 coverageNote：合两读/寿元红线/身强两读/桃花单源", () => {
    const r = assessNvmingGe(mk("甲寅", "甲子", "癸卯", "乙卯"), "female");
    expect(r.coverageNote).toContain("有合无夫");
    expect(r.coverageNote).toContain("红线");
    expect(r.coverageNote).toContain("身强两读");
    // B5348：用户文案不再写表名，断言语义（三合表桃花，年/日支双查）
    expect(r.coverageNote).toContain("三合表桃花");
    expect(r.coverageNote).not.toContain("SANHE_TABLE");
    expect(r.ruleBasis).toBe("神峰通考·女命歌");
  });
});
