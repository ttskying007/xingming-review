/**
 * B628 守门：跨系神煞锁第 19 面——张果月例六神双系对拍
 *
 * 七政 zhangguo_yueshen（张果星宗·月建吉凶星例）× 八字 calculatePalaceShensha 月系：
 * ① 月廉（申起顺行）：双系全等（张果歌「正月起于申」+例「正月生廉在申以水为廉主」三重锚）；
 * ② 月符（午起顺行）：双系全等（张果「月符即月官符也以午起为首」）；
 * ③ 注受（正子二亥三戌四酉五戌六亥七子八丑九寅十卯冬寅腊丑）：双系全等（张果诗逐字）；
 * ④ 月煞【同名异煞分野】：张果月煞（正戌二巳…以月廉同断，星宗月例）≠ 子平月煞
 *    （寅午戌月丑三合墓式，协纪历例「正月起丑逆行四季」B256 双源）——两系各有锚，
 *    依 B610 分野纪律分野合法，不互锁不统一。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";
import { ZHANGGUO_YUESHEN_TABLE, getZhangguoYueshen } from "../../src/engine/qizheng/zhangguo_yueshen.ts";

const YUEJIAN = "寅卯辰巳午未申酉戌亥子丑".split("");
const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

function baziHas(name: string, monthZhi: string, palaceZhi: string): boolean {
  return calculatePalaceShensha(palaceZhi, "子", "子", "甲", "甲", monthZhi, "子").includes(name);
}

describe("B628 跨系锁19：张果月例六神双系对拍", () => {
  it("月廉/月符/注受：七政月例表 ≡ 八字运行时（12 月全扫）", () => {
    for (const star of ["月廉", "月符", "注受"] as const) {
      const qzRow = ZHANGGUO_YUESHEN_TABLE[star];
      expect(qzRow, `七政月例含${star}`).toBeDefined();
      for (let m = 0; m < 12; m++) {
        const wantIdx = DIZHI.indexOf(qzRow[m]);
        expect(wantIdx, `${star}[${m}]=${qzRow[m]} 为地支`).toBeGreaterThanOrEqual(0);
        // 七政侧运行时（getZhangguoYueshen）也应命中同支
        const qzNames = getZhangguoYueshen(YUEJIAN[m]).map((s) => s.name);
        expect(qzNames, `七政${YUEJIAN[m]}月含${star}`).toContain(star);
        for (let p = 0; p < 12; p++) {
          expect(baziHas(star, YUEJIAN[m], DIZHI[p]), `八字${YUEJIAN[m]}月${DIZHI[p]}宫 vs ${star}@${DIZHI[wantIdx]}`).toBe(p === wantIdx);
        }
      }
    }
  });

  it("月煞同名异煞分野：八字=三合墓式（协纪 B256），七政=张果例表（正戌），两系不同且各有锚", () => {
    // 八字侧：寅月丑（逆行四季循环 丑戌未辰）
    expect(baziHas("月杀", "寅", "丑")).toBe(true);
    expect(baziHas("月杀", "卯", "戌")).toBe(true);
    expect(baziHas("月杀", "辰", "未")).toBe(true);
    expect(baziHas("月杀", "巳", "辰")).toBe(true);
    // 张果侧：正月戌（戌巳午未寅卯辰亥子丑申酉）
    const qz1 = getZhangguoYueshen("寅").find((s) => s.name === "月杀");
    expect(qz1?.zhi ?? qz1?.branch ?? String(qz1)).toContain("戌");
    // 分野：寅月八字@丑、张果@戌——不同（同名异煞，不互锁）
    expect(DIZHI.indexOf((qz1 as unknown as { zhi: string }).zhi)).not.toBe(DIZHI.indexOf("丑"));
  });
});
