/**
 * B1636 神峰通考·飘荡歌引擎锁（L1601-1605）
 * 3 条：偏财得位发他乡 / 透刃破荡 / 多财宠妾防妻
 */
import { describe, it, expect } from "vitest";
import { assessPiaodangGe } from "../../src/engine/bazi/bazi_piaodang_ge.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1636 飘荡歌锁", () => {
  it("锁1 得位：丁日酉月（酉藏辛=丁偏财，L324 佐证例）命中发他乡", () => {
    const r = assessPiaodangGe(mk("庚子", "乙酉", "丁丑", "丙午"));
    const r1 = r.rules.find((x) => x.id === "偏财得位发他乡")!;
    expect(r1.hit).toBe(true);
    expect(r1.reason).toContain("辛");
    expect(r.citations).toContain("L1602");
  });

  it("锁2 透刃破荡：丁日得位（酉）+年干丙（丙=丁之劫财，异阴阳同五行）→ 双条件命中", () => {
    const r = assessPiaodangGe(mk("丙子", "乙酉", "丁丑", "庚戌"));
    const r2 = r.rules.find((x) => x.id === "偏财透刃破荡")!;
    expect(r2.hit).toBe(true);
    expect(r2.reason).toContain("羊刃支锚=未"); // 丁羊刃=未（GAN_MAP 单源）
  });

  it("锁3 多财宠妾防妻：天干偏财≥2 命中", () => {
    // 丁日偏财=庚辛（金）；庚子月?? 庚=偏财；再用时干庚
    const r = assessPiaodangGe(mk("庚子", "丙戌", "丁丑", "庚子"));
    const r3 = r.rules.find((x) => x.id === "多财宠妾防妻")!;
    expect(r3.hit).toBe(true);
    expect(r3.reason).toContain("庚");
  });

  it("锁4 非命中：甲日子月（藏癸=印非财）三条全不命中 + coverageNote 两读登记", () => {
    const r = assessPiaodangGe(mk("甲子", "甲子", "甲辰", "甲戌"));
    expect(r.rules.every((x) => !x.hit)).toBe(true);
    expect(r.coverageNote).toContain("两读");
    expect(r.ruleBasis).toBe("神峰通考·飘荡歌");
  });
});
