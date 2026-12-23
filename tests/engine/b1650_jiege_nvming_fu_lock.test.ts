/**
 * B1650 看命捷歌女命夫子域锁：财旺生官夫荣子贵（L1670）
 */
import { describe, it, expect } from "vitest";
import { assessNvmingGe } from "../../src/engine/bazi/bazi_nvming_ge.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1650 捷歌女命夫子域锁", () => {
  it("锁1 财旺生官：女命+财×2+官 命中（L1670）", () => {
    // 庚日：甲乙=财、丁=官。年甲、月丁、时乙 → 财×2+官×1
    const r = assessNvmingGe(mk("甲午", "丁丑", "庚申", "乙酉"), "female");
    const r6 = r.rules.find((x) => x.id === "财旺生官夫荣子贵")!;
    expect(r6.hit).toBe(true);
    expect(r6.verdict).toContain("positive");
  });

  it("锁2 财单不中（需财≥2）", () => {
    const r = assessNvmingGe(mk("甲午", "丁丑", "庚申", "丙戌"), "female");
    const r6 = r.rules.find((x) => x.id === "财旺生官夫荣子贵")!;
    expect(r6.hit).toBe(false);
    expect(r6.reason).toContain("登记"); // 极端断语登记在非命中分支
  });

  it("锁3 男命不评（genderScoped 诚实化）", () => {
    const r = assessNvmingGe(mk("甲午", "丁丑", "庚申", "乙酉"), "male");
    expect(r.genderScoped).toBe(false);
    expect(r.rules.length).toBe(0);
  });
});
