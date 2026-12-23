/**
 * B641 守门：増减法校勘锚定锁（静态）
 *
 * 洞微歌逐字（docs/gj/extracts/bailiu_qili_xingxue_dacheng.txt L71-72）：
 *   「限星若在旺庙处　必见贵人有遭遇庙星増算四五年　乐旺一二年为据忌星若在庙旺宫　不为灾害福相逢」
 * 勘定：庙+4~5年 / 乐旺+1~2年 / 忌星在庙旺反吉；旧注记「怒宫减半」无原文臆记已删。
 * 实施待真值命例标定增益边界（B521 精神）——本锁固化：①原文锚在语料档；
 * ②注记不再含臆记「怒宫减半」；③年数表维持起例基础定数不受増减法扰动。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("B641 増减法校勘锚定锁", () => {
  it("原文锚在语料档：庙星増算四五年/乐旺一二年/忌星庙旺反吉 逐字在案", () => {
    const src = readFileSync(new URL("../../docs/gj/extracts/bailiu_qili_xingxue_dacheng.txt", import.meta.url), "utf8");
    expect(src).toContain("庙星増算四五年");
    expect(src).toContain("乐旺一二年为据");
    expect(src).toContain("不为灾害福相逢");
    expect(src, "「怒宫减半」无原文在案").not.toContain("怒宫减半");
  });

  it("注记一致性：processor_limit 注⑤逐字引原文且无臆记、年数表为起例定数", () => {
    const src = readFileSync(new URL("../../src/engine/processor_limit.ts", import.meta.url), "utf8");
    expect(src).toContain("庙星増算");
    expect(src).toContain("乐旺一二年为据");
    expect(src, "旧臆记原文行已删").not.toContain("増减法（庙乐益四年/庙旺增一年/怒宫减半）");
    // 年数表起例定数不受増减法扰动（B521 待真值标定）
    expect(src).toContain('"命宫": 15, "相貌": 10, "福德": 11, "官禄": 15, "迁移": 8, "疾厄": 7');
  });
});
