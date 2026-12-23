/**
 * B640 守门：跨计算器一致性锁 22——八字宫层（calculatePalaceShensha 补建星）与
 * 柱层计分计算器（calcShensha/shensha_lib）同名义位序一致，防双计算器漂移。
 *
 * 等价对拍法：lib offset 系按四柱支命中（offset:1:year = 柱支=年支+1 的柱），
 * 故令日柱支落在目标位上，柱层计分必出该星 ⇔ 宫层同位命中，双侧开关全等。
 *
 * 覆盖面（B630-B636 补建星中 lib 侧有同名条目者）：
 *   太阳 x002 offset:1:year（位2）↔ 宫层 B635 太阳@+1；
 *   岁破 x028 clash:year（+6）↔ 宫层 B636 岁破@+6；
 *   官符 x005 offset:4:year（位5）↔ 宫层 B631 官符@+4（复锁入组）。
 * 无 lib 条目（攀鞍/飞符/孝服/地丧/暴败/福星/驾前天德/月例天德）无双计算器漂移面；
 * 飞廉 x061 method='na' 不计分（无位序断言面）。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";
import { calcShensha } from "../../src/engine/bazi/shensha_calc.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

function pal(yearZhi: string, palaceZhi: string, dayZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, dayZhi, "甲", "甲", "寅", "子");
}

function calcNames(yearZhi: string, dayZhi: string): Set<string> {
  const res = calcShensha({
    yearGan: "甲", yearZhi,
    monthGan: "丙", monthZhi: "寅",
    dayGan: "甲", dayZhi,
    hourGan: "甲", hourZhi: "子",
  });
  return new Set(res.map((r) => r.name));
}

describe("B640 跨计算器一致性锁：宫层/柱层计分同名星位序全等", () => {
  it("12 年支全扫：太阳位2/岁破位6/官符位5——宫层恰位 ⇔ 柱层计分命中（日柱落位等价法）", () => {
    for (let y = 0; y < 12; y++) {
      const yz = DIZHI[y];
      for (const [star, off] of [["太阳", 1], ["岁破", 6], ["官符", 4]] as const) {
        const target = DIZHI[(y + off) % 12];
        const calc = calcNames(yz, target);
        expect(calc.has(star) ? 1 : 0, `${yz}年 lib ${star}（日柱落${target}）开关`).toBe(
          pal(yz, target, target).includes(star) ? 1 : 0
        );
        expect(pal(yz, target, target), `${yz}年宫层${star}@+${off}`).toContain(star);
      }
    }
  });
});
