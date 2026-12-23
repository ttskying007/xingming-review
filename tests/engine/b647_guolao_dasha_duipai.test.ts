/**
 * B647 守门：果老系大煞补建锁（B637 结论修正）
 *
 * 三源：①张果星宗·大煞歌 L578-584 逐字（子申丑酉寅戌卯巳辰午巳未申辰酉亥戌子亥丑）
 * ②星学大成 L461-462「飞廉煞一名大煞歌」同歌逐字；③张果例三大杀行 L795
 * 「申酉戌巳午未寅卯辰亥子丑」年支横取逐位全合；自注「大煞即飞廉」。
 * 与协纪三合旺位系（19.）同名异源并存；撞位（丑年酉/未年卯）Set 去重。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";
import { readFileSync } from "node:fs";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");
const GUOLAO = "申酉戌巳午未寅卯辰亥子丑".split("");

function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "寅", "子");
}

describe("B647 果老大煞锁：年支表恰位+双源静态+撞位去重", () => {
  it("12 年支恰位：果老大煞@歌诀位；协纪系（19.）并存（子年子/申宫双值各现）", () => {
    for (let y = 0; y < 12; y++) {
      const yz = DIZHI[y];
      const hit = pal(yz, GUOLAO[y]);
      expect(hit, `${yz}年果老大煞@${GUOLAO[y]}`).toContain("大煞");
      // 协纪系恰位（用字「大杀」，申子辰→子/巳酉丑→酉/寅午戌→午/亥卯未→卯）仍在
      const xiejiPalace = ["申", "子", "辰"].includes(yz) ? "子"
        : ["巳", "酉", "丑"].includes(yz) ? "酉"
        : ["寅", "午", "戌"].includes(yz) ? "午" : "卯";
      expect(pal(yz, xiejiPalace), `${yz}年协纪大杀@${xiejiPalace}`).toContain("大杀");
    }
  });

  it("撞位去重：丑年酉宫/未年卯宫——大煞(果老)+大杀(协纪)双名并存不互吞", () => {
    for (const [yz, pz] of [["丑", "酉"], ["未", "卯"]] as const) {
      const list = pal(yz, pz);
      expect(list.filter((n) => n === "大煞").length, `${yz}年${pz}宫果老大煞`).toBe(1);
      expect(list.filter((n) => n === "大杀").length, `${yz}年${pz}宫协纪大杀`).toBe(1);
    }
  });

  it("三源静态锁：歌诀逐字在两语料档+例三表行在案", () => {
    const zg = readFileSync(new URL("../../docs/gj/txt/zhangguo_xingzong.txt", import.meta.url), "utf8");
    const dc = readFileSync(new URL("../../docs/gj/txt/xingxue_dacheng.txt", import.meta.url), "utf8");
    expect(zg).toContain("大煞子人先是猴");
    expect(zg).toContain("大煞即飞廉");
    expect(zg).toContain("申酉戌巳午未寅卯辰亥子丑");
    expect(dc).toContain("大煞子人先是猴");
  });
});
