/**
 * B620 守门：宫位级「鸣吠对」无锚废置（B243/B619 先例）——协纪·歷例明文鸣吠对日
 * =干支日表（丙寅丁卯丙子辛卯甲午庚子癸卯壬子甲寅乙卯，择日体系），非月支位表；
 * 旧「寅起戌顺行」与天医（B246 锚）逐位全同系自我复制错植（B616/B617 同型）。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

describe("B620 鸣吠对月位表废置守门", () => {
  it("12 月 × 12 宫全扫：鸣吠对不再产出；天医（寅起戌顺行）保留", () => {
    expect(calculatePalaceShensha("戌", "子", "子", "甲", "甲", "寅", "子"), "寅月戌宫天医").toContain("天医");
    for (const m of DIZHI) for (const p of DIZHI) {
      expect(calculatePalaceShensha(p, "子", "子", "甲", "甲", m, "子"), `${m}月${p}宫`).not.toContain("鸣吠对");
    }
  });

  it("bazi_engine 源码静态锁：鸣吠对 push 已废置且注记在案", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/list\.push\("鸣吠对"\)/);
    expect(src).toMatch(/127\. 鸣吠对：B620 无锚废置（B243\/B619 先例）/);
  });
});
