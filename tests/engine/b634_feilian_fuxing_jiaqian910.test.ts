/**
 * B634 守门：驾前位9飞廉/位10福星别名补建
 *
 * ① 飞廉@位9（年支+8）：神峰流年星耀 L1298「九是飞廉白虎位」+命理探源 L675
 *    「九应飞廉白虎位」双源明文；
 * ② 福星@位10（年支-3≡+9）：探源「十来卷舌福星宗」+神峰「十是卷舌福星聪」
 *    双源明文（B613 勘误注记已引未实装）；
 * 显示别名，计分不接（B521）。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "寅", "子");
}

describe("B634 驾前位9/位10别名锁", () => {
  it("12 年支全扫：位9 白虎+飞廉齐发、位10 卷舌+福星齐发，邻位不发", () => {
    for (let y = 0; y < 12; y++) {
      const p9 = (y + 8) % 12;
      const hit9 = pal(DIZHI[y], DIZHI[p9]);
      expect(hit9, `${DIZHI[y]}年位9白虎`).toContain("白虎");
      expect(hit9, `${DIZHI[y]}年位9飞廉`).toContain("飞廉");

      const p10 = (y + 9) % 12;
      const hit10 = pal(DIZHI[y], DIZHI[p10]);
      expect(hit10, `${DIZHI[y]}年位10卷舌`).toContain("卷舌");
      expect(hit10, `${DIZHI[y]}年位10福星`).toContain("福星");

      expect(pal(DIZHI[y], DIZHI[(y + 7) % 12])).not.toContain("飞廉");
      expect(pal(DIZHI[y], DIZHI[(y + 8) % 12])).not.toContain("福星");
    }
  });
});
