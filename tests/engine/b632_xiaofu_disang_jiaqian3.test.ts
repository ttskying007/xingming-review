/**
 * B632 守门：驾前三位四别名链（丧门/地雌/孝服/地丧）
 *
 * ① 张果星宗驾前神杀歌 L644「丧门地雌孝服来」——位三含孝服明文（地雌 B257 已实装）；
 * ② 命理探源 L674 / 神峰通考 L1298 流年十二星歌「三是丧门并地丧」双源
 *    + 探源例「寅起丧门、地丧」直陈——位三含地丧；
 * 位3 = 年支+2；孝服/地丧系显示别名，计分不接（B521）。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "寅", "子");
}

describe("B632 驾前三位四别名链锁", () => {
  it("12 年支全扫：位3（年支+2）四别名齐发，位2/位4 不发", () => {
    for (let y = 0; y < 12; y++) {
      const pos = (y + 2) % 12;
      const hit = pal(DIZHI[y], DIZHI[pos]);
      expect(hit, `${DIZHI[y]}年位3丧门`).toContain("丧门");
      expect(hit, `${DIZHI[y]}年位3地雌`).toContain("地雌");
      expect(hit, `${DIZHI[y]}年位3孝服`).toContain("孝服");
      expect(hit, `${DIZHI[y]}年位3地丧`).toContain("地丧");
      expect(pal(DIZHI[y], DIZHI[(y + 1) % 12])).not.toContain("孝服");
      expect(pal(DIZHI[y], DIZHI[(y + 3) % 12])).not.toContain("地丧");
    }
  });
});
