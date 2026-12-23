/**
 * B633 守门：月德双系补建（缺星清单再收缩）
 *
 * ① 月例月德：张果星宗·月建吉凶星例表月德行 L773「月德：主化凶，巳午未申酉戌亥子丑寅」
 *    逐字——正月起巳顺行（与月廉/月符/注受同表同源，B256/B628 锁面同法）；
 * ② 驾前月德：张果驾前神杀歌 L647「死符小耗月德具」逐字——位6（年支+5）；单源注记
 *    （探源/神峰流年歌位六无月德行系版本差异非冲突）；驾前歌权威地位已由 B612-B614
 *    十批位序勘误+三系互锁验证；
 * ③ 两系同名异源（月支月例 vs 年支驾前），Set 去重防同宫双源撞位——
 *    月德命中 ⇔ 宫=月例位 或 宫=年支+5（联合谓词锁）。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");
const YUEJIAN = "寅卯辰巳午未申酉戌亥子丑".split("");
const YUEDE_YUELI = ["巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑", "寅", "卯", "辰"];

function pal(yearZhi: string, monthZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", monthZhi, "子");
}

describe("B633 月德双系补建守门", () => {
  it("12 年支×12 月×12 宫：月德命中 ⇔ 宫=月例位 或 宫=驾前位6（联合谓词）", () => {
    for (let y = 0; y < 12; y++) {
      const jiaqianPos = (y + 5) % 12;
      for (let m = 0; m < 12; m++) {
        const yueliPos = DIZHI.indexOf(YUEDE_YUELI[m]);
        for (let p = 0; p < 12; p++) {
          const hit = pal(DIZHI[y], YUEJIAN[m], DIZHI[p]).includes("月德");
          expect(hit, `${DIZHI[y]}年${YUEJIAN[m]}月${DIZHI[p]}宫`).toBe(p === yueliPos || p === jiaqianPos);
        }
      }
    }
  });

  it("同宫双源重合抽验：子年正月巳宫（月例位=驾前位）仍单个月德语义不炸", () => {
    const hit = pal("子", "寅", "巳");
    expect(hit).toContain("月德");
    expect(hit).toContain("死符");
    expect(hit).toContain("小耗");
  });
});
