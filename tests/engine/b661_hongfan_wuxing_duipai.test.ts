/**
 * B661 守门：洪范五行二十四山对拍锁——真 bug 27（原表与斗首表互抄 11/24 错）
 *
 * 协纪辨方书 L173 明文逐字：「甲寅辰巽戌坎辛申八山属水，离壬丙乙四山属火，
 * 震艮已三山属木，乾亥兌丁四山属金，丑癸坤庚未五山属土」——24 山逐位对拍。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HONGFAN_WUXING } from "../../src/engine/date_selection/hongfan";

const CANON: Record<string, string> = {
  甲: "水", 寅: "水", 辰: "水", 巽: "水", 戌: "水", 子: "水", 辛: "水", 申: "水",
  午: "火", 壬: "火", 丙: "火", 乙: "火",
  卯: "木", 艮: "木", 巳: "木",
  乾: "金", 亥: "金", 酉: "金", 丁: "金",
  丑: "土", 癸: "土", 坤: "土", 庚: "土", 未: "土",
};

describe("B661 洪范五行对拍锁", () => {
  it("24 山逐位对拍协纪 L173 明文（水8/火4/木3/金4/土5）", () => {
    expect(Object.keys(HONGFAN_WUXING).length).toBe(24);
    const byCount: Record<string, number> = { 水: 0, 火: 0, 木: 0, 金: 0, 土: 0 };
    for (const [shan, wx] of Object.entries(CANON)) {
      expect(HONGFAN_WUXING[shan], `${shan}山`).toBe(wx);
      byCount[wx]++;
    }
    expect(byCount).toEqual({ 水: 8, 火: 4, 木: 3, 金: 4, 土: 5 });
  });

  it("静态锁：协纪歌逐字在语料档+源码修复注记在案", () => {
    const t = readFileSync(new URL("../../docs/gj/txt/xieji_bianfang.txt", import.meta.url), "utf8");
    expect(t).toContain("甲寅辰巽戌坎辛申八山屬水離壬丙乙四山屬火震艮已三山屬木乾亥兌丁四山屬金丑癸坤庚未五山屬土");
    const src = readFileSync(new URL("../../src/engine/date_selection/hongfan.ts", import.meta.url), "utf8");
    expect(src).toContain("B661 修复");
  });
});
