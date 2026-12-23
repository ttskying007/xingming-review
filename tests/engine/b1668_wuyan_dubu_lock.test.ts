/**
 * B1668 五言独步首段六则锁（L1790-1802）
 */
import { describe, it, expect } from "vitest";
import { assessWuyanDubu } from "../../src/engine/bazi/bazi_wuyan_dubu.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1668 五言独步首段锁", () => {
  it("锁1 建禄财官透：甲日寅月+干己财→positive；无财官→不构成", () => {
    // 甲己年丙寅月、甲日己巳时（五虎遁/五鼠遁核验）
    const h = assessWuyanDubu(mk("己巳", "丙寅", "甲午", "己巳"), "male");
    const r1 = h.rules.find((x) => x.id === "建禄财官透")!;
    expect(r1.hit).toBe(true);
    expect(r1.verdict).toContain("positive");
    const n = assessWuyanDubu(mk("甲子", "丙寅", "甲午", "壬申"), "male");
    expect(n.rules.find((x) => x.id === "建禄财官透")!.hit).toBe(false);
  });

  it("锁2 甲乙生卯金多反吉：支卯4+干辛杀1→positive；干庚辛2→negative", () => {
    const h = assessWuyanDubu(mk("丁卯", "辛卯", "乙卯", "己卯"), "male");
    const r2 = h.rules.find((x) => x.id === "甲乙生卯金多反吉")!;
    expect(r2.hit).toBe(true);
    expect(r2.verdict).toContain("positive");
    const n = assessWuyanDubu(mk("庚辰", "辛巳", "乙卯", "乙卯"), "male");
    const r2n = n.rules.find((x) => x.id === "甲乙生卯金多反吉")!;
    expect(r2n.hit).toBe(true);
    expect(r2n.verdict).toContain("negative");
  });

  it("锁3 五行败地支忌：丙日支酉→negative；庚金沉水乡登记", () => {
    // 戊子年癸酉月（五虎遁核验）、丙辛日戊子时
    const h = assessWuyanDubu(mk("戊子", "癸酉", "丙申", "戊子"), "male");
    const r3 = h.rules.find((x) => x.id === "五行败地支忌")!;
    expect(r3.hit).toBe(true);
    expect(r3.verdict).toContain("negative");
    const g = assessWuyanDubu(mk("甲子", "壬申", "庚午", "丙子"), "male");
    const r3g = g.rules.find((x) => x.id === "五行败地支忌")!;
    expect(r3g.hit).toBe(false);
    expect(r3g.reason).toContain("两读登记");
  });

  it("锁4 乙木坐酉莫全巳丑：巳丑不全→positive；全→negative", () => {
    const h = assessWuyanDubu(mk("丁丑", "丙戌", "乙酉", "己卯"), "male");
    const r4 = h.rules.find((x) => x.id === "乙木坐酉莫全巳丑")!;
    expect(r4.hit).toBe(true);
    expect(r4.verdict).toContain("positive");
    // 甲戌年己丑月（甲己年五虎遁）、乙日戊丑时（五鼠遁）
    const n = assessWuyanDubu(mk("甲戌", "己丑", "乙酉", "辛巳"), "male");
    const r4n = n.rules.find((x) => x.id === "乙木坐酉莫全巳丑")!;
    expect(r4n.hit).toBe(true);
    expect(r4n.verdict).toContain("negative");
  });

  it("锁5 甲乙申杀印暗相生：甲日支申+干壬印→positive", () => {
    const h = assessWuyanDubu(mk("甲子", "壬申", "甲申", "壬申"), "male");
    const r5 = h.rules.find((x) => x.id === "甲乙申杀印暗相生")!;
    expect(r5.hit).toBe(true);
    expect(r5.verdict).toContain("positive");
  });

  it("锁6 八月官星甲逢秋：甲日酉月+干己财→positive；无财→中性", () => {
    const h = assessWuyanDubu(mk("己巳", "癸酉", "甲午", "己巳"), "male");
    const r6 = h.rules.find((x) => x.id === "八月官星甲逢秋")!;
    expect(r6.hit).toBe(true);
    expect(r6.verdict).toContain("positive");
    const n = assessWuyanDubu(mk("癸丑", "癸酉", "甲申", "庚午"), "male");
    const r6n = n.rules.find((x) => x.id === "八月官星甲逢秋")!;
    expect(r6n.hit).toBe(true);
    expect(r6n.verdict).toContain("中性");
  });
});
