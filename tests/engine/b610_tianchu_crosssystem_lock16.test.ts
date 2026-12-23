/**
 * B610 守门：跨系神煞锁第 16 面——天厨十干表 八字 ≡ 紫微（iztro 通行）
 *
 * 语料锚：
 * - 八字侧 bazi_engine L1152（B263 勘误）：张果星宗·天厨歌「天厨甲乙巳午丙在子
 *   丁戊巳午己申储庚落寅中辛寻午壬厨居酉癸临猪」+例文双条（甲食丙禄巳/乙食丁禄午）
 *   +星学大成同文 → 甲巳乙午丙子丁巳戊午己申庚寅辛午壬酉癸亥；
 * - 紫微侧 ziwei_misc_stars TIANCHU_TABLE（b438 已锁 iztro 同表）：同一十干序列。
 *
 * 分野（诚实注记，禁误统一）：
 * - 八字侧年干+日干双查（张果例文双条支撑）；紫微侧仅年干（iztro 通行口径）——
 *   日干并参为八字侧特有增量，非表分歧；
 * - 天官/天福八字引擎无计算（仅 shensha_calc 分类列表），不构成跨系对拍面。
 */
import { describe, expect, it } from "vitest";
import { TIANCHU_TABLE } from "../../src/engine/ziwei/ziwei_misc_stars";

const ZHI = "子丑寅卯辰巳午未申酉戌亥";
const BAZI_TIANCHU: Record<string, string> = {
  "甲": "巳", "乙": "午", "丙": "子", "丁": "巳", "戊": "午",
  "己": "申", "庚": "寅", "辛": "午", "壬": "酉", "癸": "亥",
};

describe("B610 跨系锁16：天厨十干表 八字≡紫微", () => {
  it("十干全等：八字 bazi_engine 天厨表 ≡ 紫微 TIANCHU_TABLE（含 iztro 序）", () => {
    for (const [gan, zhi] of Object.entries(BAZI_TIANCHU)) {
      expect(TIANCHU_TABLE[gan], `${gan}干`).toBe(ZHI.indexOf(zhi));
    }
  });

  it("八字引擎实际计算走同一表（bazi_engine tianchuMap 十干非空且与锁表一致）", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    const m = src.match(/const tianchuMap: Record<string, string> = \{([^}]+)\}/);
    expect(m).toBeTruthy();
    for (const [gan, zhi] of Object.entries(BAZI_TIANCHU)) {
      expect(m![1]).toContain(`"${gan}": "${zhi}"`);
    }
  });

  it("分野锁：八字侧年/日干双查、紫微侧仅年干（日干并参为八字特有增量，防误统一）", async () => {
    const { readFileSync } = await import("node:fs");
    const baziSrc = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    expect(baziSrc).toMatch(/tianchuMap\[yearGan\] === palaceZhi \|\| tianchuMap\[dayGan\] === palaceZhi/);
    const zwSrc = readFileSync(new URL("../../src/engine/ziwei/ziwei_misc_stars.ts", import.meta.url), "utf8");
    expect(zwSrc).toMatch(/天厨：按年干/);
  });
});
