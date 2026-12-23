/**
 * B626 守门：披麻三口径统一锁——P2 待办结案
 *
 * 台账旧记「宫位级+9 / 柱级+2 / 通行本−3 三口径分裂」复核结论：
 * ① bazi_engine L712 区 pimaMap2 子→酉（+9）
 * ② bazi_engine L1431 区 pimaMap 子→酉（+9）
 * ③ shensha_calc 'pima' 年支后三位 -3≡+9（B454 已修，双源校正）
 * 「−3」与「+9」为同位表两种记法（后三位≡+9 mod 12），非分裂；
 * 「+2」系 B454 前旧口径已废。三方现全同——结案。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");
const PIMA = [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8]; // 子→酉 顺推（+9）

describe("B626 披麻三处实现统一锁", () => {
  it("宫位级：12 年支 × 12 宫，披麻恰落年支+9（旧+2 位负断言）", () => {
    for (let y = 0; y < 12; y++) {
      for (let p = 0; p < 12; p++) {
        const list = calculatePalaceShensha(DIZHI[p], DIZHI[y], "子", "甲", "甲", "寅", "子");
        expect(list.includes("披麻"), `${DIZHI[y]}年${DIZHI[p]}宫`).toBe(p === PIMA[y]);
        expect(list.includes("披麻") && p === (y + 2) % 12, "旧+2位不得命中").toBe(false);
      }
    }
  });

  it("柱级（shensha_calc）与宫位级同位：子年披麻落酉柱", async () => {
    const { calcShensha } = await import("../../src/engine/bazi/shensha_calc.ts");
    const r = calcShensha({
      yearGan: "甲", yearZhi: "子", monthGan: "丙", monthZhi: "寅",
      dayGan: "甲", dayZhi: "子", hourGan: "甲", hourZhi: "酉",
    });
    const pima = r.filter((s) => s.name === "披麻");
    expect(pima.length, "子年披麻产出在案").toBeGreaterThan(0);
    expect(pima.every((s) => s.trigger.includes("时柱")), "披麻仅命中酉柱（时柱，年支+9；旧+2位不得命中）").toBe(true);
  });
});
