/**
 * B612 守门：贯索驾前位勘误（真 bug 第 15 例，P2）——+4 无锚废置改驾前四/+3
 *
 * 语料锚（四源同位）：
 * 1. 张果星宗·驾前神杀歌 L645「四为贯索勾神虑」；
 * 2. 星学大成 L493「四太隂贯索勾绞具」；
 * 3. 命理探源古歌「四是勾绞贯索同」；
 * 4. 张果星宗 L1214 命例实证「壬申生人…勾绞亡神贯索在亥」（申+3=亥）。
 * 交叉同构：紫微岁前十二神贯索=岁建+3（B232 锁）；勾神与贯索同句歌诀必同位。
 * 旧 +4 与官符/年符撞位（驾前五），无锚废置；B239「贯索复核一致」系漏核。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "寅", "子");
}

describe("B612 贯索驾前位勘误守门", () => {
  it("12 年支全对拍：贯索=岁前三位（与勾神同位）", () => {
    for (const y of DIZHI) {
      const yIdx = DIZHI.indexOf(y);
      expect(pal(y, DIZHI[(yIdx + 3) % 12]), `${y}年贯索@+3`).toContain("贯索");
      expect(pal(y, DIZHI[(yIdx + 4) % 12]), `${y}年旧位+4`).not.toContain("贯索");
    }
  });

  it("张果 L1214 命例实证：壬申生人勾绞/亡神/贯索同在亥（申+3）", () => {
    const hai = pal("申", "亥");
    expect(hai).toContain("贯索");
    expect(hai).toContain("勾神"); // 勾神同位
    expect(hai).toContain("亡神"); // 申子辰亡神在亥（既有口径自洽）
  });

  it("与官符分位：+4 宫为五鬼/年符、不含贯索", () => {
    const shi = pal("子", "辰"); // 子年 +4 = 辰
    expect(shi).toContain("年符");
    expect(shi).not.toContain("贯索");
  });

  it("bazi_engine 源码静态锁：贯索=+3 且勘误注记在案", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    expect(src).toMatch(/62. 贯索（驾前四位=勾神同位）：B612 勘误/);
    expect(src).toMatch(/if \(idx === \(yIdx \+ 3\) % 12\) list\.push\("贯索"\)/);
  });
});
