/**
 * B645 守门：限遇空亡判定（七政限运）——原文锚定+旬空同源锁
 *
 * 《星学大成》L723-725 逐字：「坐命行限遇空亡——立身立命空亡中坐，福不见福，
 * 祸不见祸；马遇空亡奔波到老，禄入空亡终身僧道，妻入空亡一妻难保，奴入空亡
 * 自防自扫，贵入空亡少离襁褓，财落空亡财帛自耗」+「空亡阴怕阳空，阳怕阴空」。
 * isKongwangLimit 复用 getGanzhiEmpty（B640 双计算器教训：同源防漂移）。
 * 评分接线待真值标定（B521/B641 模式：减效系数待标定，不改全流年分值）。
 */
import { describe, expect, it } from "vitest";
import { isKongwangLimit } from "../../src/engine/qizheng/qizheng_liunian_engine.ts";
import { getGanzhiEmpty } from "../../src/engine/bazi/bazi_engine.ts";

const GANS = "甲乙丙丁戊己庚辛壬癸".split("");
const ZHIS = "子丑寅卯辰巳午未申酉戌亥".split("");

describe("B645 限遇空亡锁：旬空同源+六甲标准表", () => {
  it("六甲旬空标准表：60 干支全扫 isKongwangLimit ≡ getGanzhiEmpty.includes", () => {
    const EXPECTED: Record<string, string[]> = {
      甲子: ["戌", "亥"], 甲戌: ["申", "酉"], 甲申: ["午", "未"],
      甲午: ["辰", "巳"], 甲辰: ["寅", "卯"], 甲寅: ["子", "丑"],
    };
    let n = 0;
    for (let g = 0; g < 10; g++) {
      for (let z = 0; z < 12; z++) {
        if ((g - z) % 2 !== 0) continue; // 合法干支对（干支同奇偶，共60对）
        const gan = GANS[g], zhi = ZHIS[z];
        const head = (z - g + 12) % 12; // 甲X 旬首支序
        for (let k = 0; k < 12; k++) {
          const hit = isKongwangLimit(ZHIS[k], gan, zhi);
          const want = EXPECTED[`甲${ZHIS[head]}`].includes(ZHIS[k]);
          expect(hit ? 1 : 0, `${gan}${zhi} 旬 限${ZHIS[k]}`).toBe(want ? 1 : 0);
          expect(hit ? 1 : 0).toBe(getGanzhiEmpty(gan, zhi).includes(ZHIS[k]) ? 1 : 0);
          n++;
        }
      }
    }
    expect(n).toBe(60 * 12);
  });

  it("甲子旬抽验：空戌亥、不空子（原文「立身立命空亡中坐」语境可判定）", () => {
    expect(isKongwangLimit("戌", "甲", "子")).toBe(true);
    expect(isKongwangLimit("亥", "甲", "子")).toBe(true);
    expect(isKongwangLimit("子", "甲", "子")).toBe(false);
  });
});
