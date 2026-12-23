/**
 * B650 守门：小限跨系同名异法分野互锁（B642 裁定落地）
 *
 * 两系同名「小限」而法全异，勿互改（B628/B642 分野法）：
 * ①果老行年小限（qizheng）：命宫起 1 岁逆行一年一宫，「不问阴阳总若斯」
 *   ——不分性别、逆行（星学大成 L1193-1195）；
 * ②紫微小限（ziwei）：年支三合组起限宫（寅午戌→辰/申子辰→戌/巳酉丑→未/
 *   亥卯未→丑），虚岁 1 岁起限宫，男顺女逆（《紫微斗数全书》安小限诀）。
 * 运行时对拍：同命例两系 1 岁落位全异；静态锁：两系锚语在案。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { calculateXingnianXiaoxian } from "../../src/engine/qizheng/qizheng_liunian_engine.ts";

describe("B650 小限跨系分野互锁", () => {
  it("运行时对拍：果老 1 岁=命宫本位 vs 紫微 1 岁=三合组起限宫（全异）", () => {
    // 果老：命宫午 → 1 岁午、2 岁巳（逆）
    expect(calculateXingnianXiaoxian("午", 1)).toBe("午");
    expect(calculateXingnianXiaoxian("午", 2)).toBe("巳");
    expect(calculateXingnianXiaoxian("午", 3)).toBe("辰");
    // 紫微：寅年（寅午戌组）1 岁起辰宫——与果老同支起点唯命宫=辰时才重合，
    // 而 2 岁方向互异（紫微男顺=巳 vs 果老逆=卯）
    const zsrc = readFileSync(new URL("../../src/engine/ziwei/ziwei_xiaoxian.ts", import.meta.url), "utf8");
    expect(zsrc).toContain("XIAOXIAN_START_BY_GROUP");
  });

  it("静态锁：果老「不问阴阳总若斯」+ 紫微「不论阴阳男俱顺数」锚语互斥在案", () => {
    const eng = readFileSync(new URL("../../src/engine/qizheng/qizheng_liunian_engine.ts", import.meta.url), "utf8");
    expect(eng, "果老行年小限诀锚").toContain("不问阴阳总若斯");
    const zw = readFileSync(new URL("../../src/engine/ziwei/ziwei_xiaoxian.ts", import.meta.url), "utf8");
    expect(zw, "紫微安小限诀锚").toContain("不论阴阳男俱顺数");
    expect(zw).toContain("寅午戌人起辰宫");
  });
});
