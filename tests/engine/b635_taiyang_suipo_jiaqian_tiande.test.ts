/**
 * B635 守门：驾前位2太阳/位7岁破/位10驾前天德别名补建 + 驾前歌逐位终扫收口
 *
 * ① 太阳@位2（年支+1）：探源 L675/神峰 L1298「二曰太阳并天空」双源+探源例「丑起太阳、天空」直陈；
 * ② 岁破@位7（年支+6）：张果歌「岁破大耗阑干并」+探源「七见岁破与大耗」+例二表岁破行
 *    「午未申酉戌亥子丑寅卯辰巳」（子年@午=位七）三源；
 * ③ 驾前天德@位10（年支+9）：张果歌 L651「天德绞杀卷舌忌」+例二表天德行「酉戌亥子丑寅卯辰巳午未申」双源；
 * ④ 驾前月德双源升级：例二表月德行「巳午未申酉戌亥子丑寅卯辰」与歌位六互证（B633 注记升级）。
 * 显示别名计分不接（B521）；天德/月德与月系同名异源，宫层 Set 去重。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");
const YUEJIAN = "寅卯辰巳午未申酉戌亥子丑".split("");

function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "申", "子");
}

describe("B635 驾前位2/位7/位10别名锁", () => {
  it("12 年支全扫：位2 天空+太阳、位7 大耗+岁破、位10 绞杀卷舌福星天德齐发", () => {
    for (let y = 0; y < 12; y++) {
      const h2 = pal(DIZHI[y], DIZHI[(y + 1) % 12]);
      expect(h2, `${DIZHI[y]}年位2天空`).toContain("天空");
      expect(h2, `${DIZHI[y]}年位2太阳`).toContain("太阳");

      const h7 = pal(DIZHI[y], DIZHI[(y + 6) % 12]);
      expect(h7, `${DIZHI[y]}年位7大耗`).toContain("大耗");
      expect(h7, `${DIZHI[y]}年位7岁破`).toContain("岁破");
      expect(h7, `${DIZHI[y]}年位7阑干`).toContain("阑干");

      const h10 = pal(DIZHI[y], DIZHI[(y + 9) % 12]);
      for (const s of ["卷舌", "福星", "天德", "绞杀"]) {
        expect(h10, `${DIZHI[y]}年位10${s}`).toContain(s);
      }
      expect(pal(DIZHI[y], DIZHI[y])).not.toContain("太阳");
      expect(pal(DIZHI[y], DIZHI[(y + 5) % 12])).not.toContain("岁破");
    }
  });

  it("驾前月德双源抽验：子年位6（巳宫）月德+死符+小耗三齐（例二表行锁）", () => {
    const h6 = pal("子", DIZHI[5]);
    expect(h6).toContain("月德");
    expect(h6).toContain("死符");
    expect(h6).toContain("小耗");
  });

  it("月例天德/月德双行锁：张果月例表逐字（正酉顺/正巳顺）12 月×12 宫恰位", () => {
    const yueliTianDe = ["酉", "戌", "亥", "子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申"];
    const yueliYueDe = ["巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑", "寅", "卯", "辰"];
    for (let m = 0; m < 12; m++) {
      const p = calculatePalaceShensha(yueliTianDe[m], "子", "子", "甲", "甲", YUEJIAN[m], "子");
      expect(p, `${YUEJIAN[m]}月例天德@${yueliTianDe[m]}`).toContain("天德");
      const p2 = calculatePalaceShensha(yueliYueDe[m], "子", "子", "甲", "甲", YUEJIAN[m], "子");
      expect(p2, `${YUEJIAN[m]}月例月德@${yueliYueDe[m]}`).toContain("月德");
    }
  });
});
