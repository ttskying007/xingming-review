/**
 * B572 守门：跨系神煞锁第五面——咸池（桃花）三系全等（B558/B564/B570/B571 延续）。
 *
 * 沐浴位律（《三命通会》卷三 B310 校勘原文）：申子辰酉、寅午戌卯、巳酉丑午、亥卯未子。
 * ① 八字 SANHE_TABLE.taohua（B564 导出）；
 * ② 七政 getTaohuaBranch（B310 校勘版，原误作墓库已废）；
 * ③ 紫微将前十二神：JIANGXING_START 将星起 + 咸池@序列第 10 位（idx 9）
 *    → 结构律 (将星宫 + 9) % 12 ≡ 沐浴位（四组推导全等）。
 */
import { describe, it, expect } from "vitest";
import { SANHE_TABLE } from "../../src/engine/bazi/shensha_calc";
import { getTaohuaBranch } from "../../src/engine/qizheng/qizheng_liunian_helpers";
import { JIANGXING_START, LIUNIAN_JIANGQIAN_STARS } from "../../src/engine/ziwei/ziwei_misc_stars";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const GROUPS = [
  { first: "申", members: ["子", "申", "辰"], expect: "酉" },
  { first: "寅", members: ["寅", "午", "戌"], expect: "卯" },
  { first: "巳", members: ["巳", "酉", "丑"], expect: "午" },
  { first: "亥", members: ["亥", "卯", "未"], expect: "子" },
] as const;

describe("B572 跨系咸池（桃花）全等锁", () => {
  it("① 八字 SANHE_TABLE.taohua 四组=沐浴位律", () => {
    for (const g of GROUPS) {
      expect(SANHE_TABLE.taohua[g.first]).toBe(g.expect);
    }
  });

  it("② 七政 getTaohuaBranch 十二支全映射 ≡ 八字表（B310 校勘锁）", () => {
    for (const g of GROUPS) {
      for (const m of g.members) {
        expect(getTaohuaBranch(m), `七政桃花[${m}]`).toBe(SANHE_TABLE.taohua[g.first]);
      }
    }
  });

  it("③ 紫微将前咸池（idx9）= (将星宫+9)%12 ≡ 沐浴位（四组推导全等）", () => {
    expect(LIUNIAN_JIANGQIAN_STARS[9]).toBe("咸池");
    // JIANGXING_START 以三合局编号为键：申子辰→0、巳酉丑→1、寅午戌→2、亥卯未→3
    const groupIndexOf = (first: string) => ({ 申: 0, 寅: 2, 巳: 1, 亥: 3 } as Record<string, number>)[first];
    for (const g of GROUPS) {
      const jiangxingIdx = JIANGXING_START[groupIndexOf(g.first)];
      const xianchi = DIZHI[(jiangxingIdx + 9) % 12];
      expect(xianchi, `紫微咸池[${g.first}组]`).toBe(g.expect);
      expect(xianchi).toBe(SANHE_TABLE.taohua[g.first]);
    }
  });
});
