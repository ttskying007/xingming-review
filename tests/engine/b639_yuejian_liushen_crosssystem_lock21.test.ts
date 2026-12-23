/**
 * B639 守门：跨系锁 21——张果月建六神（月廉/月符/注受）七政表 vs 八字宫层全等
 *
 * 锚：《张果星宗》卷三月建吉凶星例逐字（B451 七政侧照录实装）：
 *   月廉「申酉戌亥子丑寅卯辰巳午未」（正月起申顺行，B256 三重锚）
 *   月符「午未申酉戌亥子丑寅卯辰巳」（正月起午顺行）
 *   注受「子亥戌酉戌亥子丑寅卯寅丑」（亦曰阴注阳受）
 * 月杀/天耗/地耗属七政存目或八字异义系（月煞 B264 养位系同名异义 defer 注记），
 * 不入本锁（B628 分野法）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";
import { ZHANGGUO_YUESHEN_TABLE } from "../../src/engine/qizheng/zhangguo_yueshen.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");
const YUEJIAN = "寅卯辰巳午未申酉戌亥子丑".split("");

/** 七政表值字符串（寅月起 12 月序）→ 支数组 */
function parseSeq(s: string): string[] {
  expect(s.length).toBe(12);
  return s.split("");
}

function pal(yearZhi: string, palaceZhi: string, monthZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", monthZhi, "子");
}

describe("B639 跨系锁21：张果月建六神七政/八字全等", () => {
  it("12 月全扫：月廉/月符/注受逐月恰位三系一致（七政表值=八字运行时）", () => {
    const lian = parseSeq(ZHANGGUO_YUESHEN_TABLE["月廉"]);
    const fu = parseSeq(ZHANGGUO_YUESHEN_TABLE["月符"]);
    const zs = parseSeq(ZHANGGUO_YUESHEN_TABLE["注受"]);
    for (let m = 0; m < 12; m++) {
      const y = 6; // 午年（任意年支，月系不随年变）
      const h = pal(DIZHI[y], DIZHI[(y + 6) % 12], YUEJIAN[m]); // 任意宫位（子年+6=对照宫）
      // 八字侧恰位：命宫月廉/月符/注受按月落 DIZHI 对应位（用对拍宫=本宫重复验证）
      const hLian = pal(DIZHI[y], lian[m], YUEJIAN[m]);
      expect(hLian, `${YUEJIAN[m]}月例月廉@${lian[m]}`).toContain("月廉");
      const hFu = pal(DIZHI[y], fu[m], YUEJIAN[m]);
      expect(hFu, `${YUEJIAN[m]}月例月符@${fu[m]}`).toContain("月符");
      const hZs = pal(DIZHI[y], zs[m], YUEJIAN[m]);
      expect(hZs, `${YUEJIAN[m]}月例注受@${zs[m]}`).toContain("注受");
      void h;
    }
  });

  it("七政源码静态锁：三序列逐字在案（异文漂移防护）", () => {
    const src = readFileSync(new URL("../../src/engine/qizheng/zhangguo_yueshen.ts", import.meta.url), "utf8");
    expect(src).toContain("'申酉戌亥子丑寅卯辰巳午未'");
    expect(src).toContain("'午未申酉戌亥子丑寅卯辰巳'");
    expect(src).toContain("'子亥戌酉戌亥子丑寅卯寅丑'");
  });
});
