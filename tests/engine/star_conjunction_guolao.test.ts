/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 三系审计批次29回归：五星陷宫表按《张果星宗·五星忌格》重写。
 * 原文（张果星宗五·十一曜定格）：「木入金乡：木在辰酉二宫……土在木宫：
 * 土在寅亥二宫……水乘火位：水居卯戌二宫……」忌格=宫克星+星克宫双向。
 * 回归断言：原错误口径（水陷寅/木陷申/土陷午）不再扣分，新口径按原文扣分。
 */

import { describe, it, expect } from "vitest";
import { calculateStarPower } from "../../src/engine/star_conjunction";
import { STAR_PALACE_PASSAGE_RULES } from "../../src/engine/star_palace_rules";

const mkStar = (name: string, palace: string) => ({
  name,
  longitude: 0,
  speed: 1,
  isRetrograde: false,
  palaceIndex: 0,
  palaceName: palace,
  mansionName: "角",
  mansionDegree: 0,
  mansionDegreeIn宿: 0,
  brightness: "明" as const,
  branchPalace: palace,
});

describe("十一曜定格132条章节名诚实化更正（批次33）", () => {
  it("chapter/sourceLine 不再误引「十一曜定格」（原文实为组合格局清单，非星宫矩阵）", () => {
    expect(STAR_PALACE_PASSAGE_RULES.length).toBe(132);
    for (const r of STAR_PALACE_PASSAGE_RULES) {
      expect(r.chapter).not.toContain("十一曜定格");
      expect(r.sourceLine).not.toBe("十一曜定格");
      expect(r.sourceVerification).toBe("systematic_extrapolation");
    }
  });
});
// 固定 monthZhi 消除季节差异；昼夜传 true（仅日月受昼夜修正，五星不受）
const p = (name: string, palace: string) =>
  calculateStarPower(mkStar(name, palace) as never, true, "午").totalPower;

describe("五星陷宫表《张果星宗》原文校勘（批次29）", () => {
  it("土星：忌格为木宫[寅亥]与水地[巳申]，午（火位，火生土）不再入陷", () => {
    // 原口径土陷午已移除；午不应低于寅
    expect(p("土星", "午")).toBeGreaterThan(p("土星", "寅"));
    // 原文忌宫寅亥巳申：亥同样陷
    expect(p("土星", "亥")).toBeLessThan(p("土星", "午"));
  });

  it("水星：忌格为土室[子丑]与火位[卯戌]，寅（木宫）不再入陷", () => {
    expect(p("水星", "卯")).toBeLessThan(p("水星", "寅"));
    expect(p("水星", "子")).toBeLessThan(p("水星", "亥"));
  });

  it("木星：忌格为金乡[辰酉]与土室[子丑]，申（水宫）不再入陷", () => {
    expect(p("木星", "辰")).toBeLessThan(p("木星", "申"));
    expect(p("木星", "酉")).toBeLessThan(p("木星", "亥"));
  });

  it("金星：忌格为火位[卯戌]与木宫[寅亥]，卯仍入陷且戌新入陷", () => {
    expect(p("金星", "戌")).toBeLessThan(p("金星", "午"));
    expect(p("金星", "卯")).toBeLessThan(p("金星", "未"));
  });

  it("火星：忌格为水地[巳申]与金乡[辰酉]，巳新入陷而原午已移除", () => {
    expect(p("火星", "巳")).toBeLessThan(p("火星", "午"));
    expect(p("火星", "申")).toBeLessThan(p("火星", "午"));
  });

  it("本垣表维持原文确证：星居本垣宫获加成（土子丑/木寅亥）", () => {
    // 本垣+10 vs 中性宫：土在子（本垣）应高于土在辰（土忌宫）
    expect(p("土星", "子")).toBeGreaterThan(p("土星", "辰"));
    expect(p("木星", "寅")).toBeGreaterThan(p("木星", "酉"));
  });
});
