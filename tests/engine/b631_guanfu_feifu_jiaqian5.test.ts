/**
 * B631 守门：驾前五位官符/飞符别名补齐（B612 终锁「位5 官符缺」结案）
 *
 * 张果星宗 L518-521「岁驾前五位为官符，又名飞符、年符、五鬼是也」——
 * 位 5 四别名链（官符/飞符/年符/五鬼）明文；三命通会 L715「官符煞取太岁前五辰」双源。
 * 宫层年符（L1276）/五鬼（L1053）已在位，补齐官符/飞符显示别名；
 * 官符计分由 shensha_lib x005 (offset:4:year) 承责，本批不改分值（B521）。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "寅", "子");
}

describe("B631 驾前五位四别名链锁", () => {
  it("12 年支全扫：位5（年支+4）四别名齐发，他位不发", () => {
    for (let y = 0; y < 12; y++) {
      const pos = (y + 4) % 12;
      const hit = pal(DIZHI[y], DIZHI[pos]);
      expect(hit, `${DIZHI[y]}年位5五鬼`).toContain("五鬼");
      expect(hit, `${DIZHI[y]}年位5官符`).toContain("官符");
      expect(hit, `${DIZHI[y]}年位5飞符`).toContain("飞符");
      expect(hit, `${DIZHI[y]}年位5年符`).toContain("年符");
      // 位4（贯索）与位6（死符小耗）负断言
      expect(pal(DIZHI[y], DIZHI[(y + 3) % 12])).not.toContain("官符");
      expect(pal(DIZHI[y], DIZHI[(y + 5) % 12])).not.toContain("官符");
    }
  });
});
