/**
 * 八字天哭对拍（B238）
 *
 * 语料锚（三源收敛同一映射 (6−年支)%12）：
 * - 《张果星宗》流年神煞：「天哭以子年加午逆数」（docs/gj/txt/zhangguo_xingzong.txt L429）
 * - 《星学大成》：「天哭还从午上寻…逆认地支」（xingxue_dacheng.txt L495）
 * - 八字通行查法表：「子年出生见午月，丑年见巳月，寅年见辰月，卯年见卯月，辰年见寅月，
 *   巳年见丑月，午年见子月，未年见亥月，申年见戌月，酉年见酉月，戌年见申月，亥年见未月」
 *   （fyqyw.com/265713 采集 2026-09 B238）
 * 张果星宗表未年「寅」系抄讹（未年应亥；同表后三值戌酉申未与公式吻合，通行表未年=亥）。
 * 引擎旧式「午−月支+时支」无古籍锚废置（疑紫微天哭参数误植）。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

describe("八字天哭 B238 对拍", () => {
  it("天哭=(6−年支)%12：12 支全对拍（旧式午−月+时 错位不命中）", () => {
    for (let z = 0; z < 12; z++) {
      const tk = (6 - z + 12) % 12;
      // 固定月/时支：旧式受月时扰动，若旧式未除则同参数下可区分
      const r = calculatePalaceShensha(DIZHI[tk], DIZHI[z], "子", "甲", "甲", "子", "子");
      expect(r, `${DIZHI[z]}年天哭应在${DIZHI[tk]}`).toContain("天哭");
      // 旧式对照：同一年支下旧式位（午−月+时，此参数=午−子+子=午）不含天哭（除镜像点重合）
      const oldPos = DIZHI.indexOf("午");
      if (oldPos !== tk) {
        const r2 = calculatePalaceShensha(DIZHI[oldPos], DIZHI[z], "子", "甲", "甲", "子", "子");
        expect(r2, `${DIZHI[z]}年旧式位午不应命中天哭`).not.toContain("天哭");
      }
    }
  });

  it("月支/时支扰动不变性：天哭只随年支，不随月时（旧式违反应无此性质）", () => {
    // 子年天哭在午，改变月支与时支不应漂移
    for (const [m, h] of [["寅", "子"], ["午", "午"], ["酉", "卯"], ["亥", "未"]] as const) {
      const r = calculatePalaceShensha("午", "子", "子", "甲", "甲", m, h);
      expect(r, `子年天哭@午不随月${m}/时${h}漂移`).toContain("天哭");
    }
  });
});
