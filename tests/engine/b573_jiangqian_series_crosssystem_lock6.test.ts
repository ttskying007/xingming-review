/**
 * B573 守门：跨系神煞锁第六面——将前十二神全序列批量锁
 * （B558/B564/B570/B571/B572 延续）。
 *
 * 紫微将前十二神（ziwei_misc_stars）：将星0 攀鞍1 岁驿2 息神3 华盖4 劫煞5
 * 灾煞6 天煞7 指背8 咸池9 月煞10 亡神11，自将星宫（三合中位）顺行。
 * 与八字三合族锚（SANHE_TABLE，shensha_calc）逐位推导对拍：
 *   idx0 将星 = 三合中位            idx2 岁驿 = 长生位（=驿马位）
 *   idx4 华盖 = 墓库位              idx5 劫煞 = 绝位（三合对冲前一位）
 *   idx6 灾煞 = 将星对冲            idx7 天煞 = 劫+2（通会@91151 B272）
 *   idx9 咸池 = 沐浴位（B310）      idx10 月煞 = 劫+5（=地煞位）
 *   idx11 亡神 = 劫+6
 * （idx1 攀鞍/idx3 息神/idx8 指背八字 SANHE_TABLE 无独立表，不作跨系断言）
 */
import { describe, it, expect } from "vitest";
import { SANHE_TABLE } from "../../src/engine/bazi/shensha_calc";
import {
  JIANGXING_START,
  LIUNIAN_JIANGQIAN_STARS,
} from "../../src/engine/ziwei/ziwei_misc_stars";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
// JIANGXING_START 键：三合局编号 申子辰→0 巳酉丑→1 寅午戌→2 亥卯未→3
const GROUP_KEYS = ["申", "巳", "寅", "亥"] as const;

const of = (idx: number) => (start: number) => DIZHI[(start + idx) % 12];

describe("B573 将前十二神×八字三合族批量锁", () => {
  it("① 紫微序列与起始表自洽（四组将星=SANHE_TABLE.jiangxing）", () => {
    expect(LIUNIAN_JIANGQIAN_STARS).toHaveLength(12);
    GROUP_KEYS.forEach((first, gi) => {
      const start = JIANGXING_START[gi];
      expect(DIZHI[start]).toBe(SANHE_TABLE.jiangxing[first]);
    });
  });

  it("② idx2 岁驿=驿马位、idx4 华盖=墓库（八字 yima/huagai 全等）", () => {
    GROUP_KEYS.forEach((first, gi) => {
      const start = JIANGXING_START[gi];
      expect(of(2)(start), `岁驿[${first}组]`).toBe(SANHE_TABLE.yima[first]);
      expect(of(4)(start), `华盖[${first}组]`).toBe(SANHE_TABLE.huagai[first]);
    });
  });

  it("③ idx5 劫煞=绝位、idx6 灾煞=将星对冲、idx11 亡神=劫+6（八字 jiesha/zaisha/wangshen 全等）", () => {
    GROUP_KEYS.forEach((first, gi) => {
      const start = JIANGXING_START[gi];
      expect(of(5)(start), `劫煞[${first}组]`).toBe(SANHE_TABLE.jiesha[first]);
      expect(of(6)(start), `灾煞[${first}组]`).toBe(SANHE_TABLE.zaisha[first]);
      expect(of(11)(start), `亡神[${first}组]`).toBe(SANHE_TABLE.wangshen[first]);
    });
  });

  it("④ idx7 天煞=劫+2、idx10 月煞=劫+5（通会@91151 B272 四煞律推导自洽）", () => {
    GROUP_KEYS.forEach((first, gi) => {
      const start = JIANGXING_START[gi];
      const jieshaStart = (SANHE_TABLE.jiesha[first] && DIZHI.indexOf(SANHE_TABLE.jiesha[first]));
      expect(of(7)(start)).toBe(of(2)(jieshaStart)); // 天煞 = 劫煞位 +2
      expect(of(10)(start)).toBe(of(5)(jieshaStart)); // 月煞 = 劫煞位 +5（地煞位）
    });
  });

  it("⑤ idx9 咸池=沐浴位（B572 已锁，此处作序列内一致性回归）", () => {
    GROUP_KEYS.forEach((first, gi) => {
      const start = JIANGXING_START[gi];
      expect(of(9)(start)).toBe(SANHE_TABLE.taohua[first]);
    });
  });
});
