/**
 * B624 守门：跨系神煞锁第 18 面——的杀/破碎 + 天耗/地耗 双系同构锁
 *
 * ① 的杀（八字 B616 勘误，四仲巳/四孟酉/四季丑）≡ 紫微 POSUI_TABLE 破碎表
 *    （ziwei_misc_stars L170，2026-08-30 要素层审计修正）——两表逐位同构（的杀一名破碎煞，
 *    星学大成/张果双名明文）。
 * ② 天耗/地耗（八字 B617 勘误改月系）≡ 七政 zhangguo_yueshen TIAN_HAO/DI_HAO 月建例表
 *    （子寅辰午申戌 / 酉亥丑卯巳未，形讹「己未」订正注记在案）——月维度逐位同构。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";
import { POSUI_TABLE } from "../../src/engine/ziwei/ziwei_misc_stars.ts";
import { ZHANGGUO_YUESHEN_TABLE } from "../../src/engine/qizheng/zhangguo_yueshen.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");
const YUEJIAN = "寅卯辰巳午未申酉戌亥子丑".split(""); // 寅月起正月

function palace(yearZhi: string, palaceZhi: string, monthZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", monthZhi, "子");
}

describe("B624 跨系锁18：的杀破碎+两耗月表同构", () => {
  it("的杀（八字运行时 144 组合）≡ 紫微破碎表（12 年支逐位）", () => {
    for (let y = 0; y < 12; y++) {
      const wantIdx = POSUI_TABLE[y];
      expect(DIZHI[wantIdx], `紫微破碎表 y=${DIZHI[y]}`).toBeDefined();
      for (let p = 0; p < 12; p++) {
        const baziHas = palace(DIZHI[y], DIZHI[p], "寅").includes("的杀");
        expect(baziHas, `八字${DIZHI[y]}年${DIZHI[p]}宫 vs 紫微破碎@${DIZHI[wantIdx]}`).toBe(p === wantIdx);
      }
    }
  });

  it("天耗（八字月系运行时）≡ 七政张果月例天耗 逐月同构", () => {
    const TIAN_HAO = ZHANGGUO_YUESHEN_TABLE["天耗"];
    for (let m = 0; m < 12; m++) {
      const wantIdx = DIZHI.indexOf(TIAN_HAO[m]);
      expect(wantIdx, `TIAN_HAO[${m}]=${TIAN_HAO[m]} 为地支`).toBeGreaterThanOrEqual(0);
      for (let p = 0; p < 12; p++) {
        const baziHas = palace("子", DIZHI[p], YUEJIAN[m]).includes("天耗");
        expect(baziHas, `八字${YUEJIAN[m]}月${DIZHI[p]}宫 vs 七政天耗@${DIZHI[wantIdx]}`).toBe(p === wantIdx);
      }
    }
  });

  it("地耗（八字月系运行时）≡ 七政张果月例地耗 逐月同构（含形讹巳/未订正位）", () => {
    const DI_HAO = ZHANGGUO_YUESHEN_TABLE["地耗"];
    for (let m = 0; m < 12; m++) {
      const wantIdx = DIZHI.indexOf(DI_HAO[m]);
      expect(wantIdx, `DI_HAO[${m}]=${DI_HAO[m]} 为地支`).toBeGreaterThanOrEqual(0);
      for (let p = 0; p < 12; p++) {
        const baziHas = palace("子", DIZHI[p], YUEJIAN[m]).includes("地耗");
        expect(baziHas, `八字${YUEJIAN[m]}月${DIZHI[p]}宫 vs 七政地耗@${DIZHI[wantIdx]}`).toBe(p === wantIdx);
      }
    }
    // 形讹锚：五月/冬月（午/子月）七政表「巳」，八字同——原文「己未」巳字订正双系一致
    expect(DI_HAO[4]).toBe("巳");
    expect(DI_HAO[10]).toBe("巳");
  });
});
