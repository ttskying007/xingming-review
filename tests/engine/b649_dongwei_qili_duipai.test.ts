/**
 * B649 守门：洞微百六限起例全文对拍锁——LIMIT_SPANS 与《星学大成》洞微起例
 * 逐段年数+注记累计起讫岁全合（bailiu_qili_xingxue_dacheng.txt 全文）。
 *
 * 原文锚（逐段）：命宫十五 / 相貌十 / 福德十一 / 官禄十五（注「三十七入五十一出」）
 * / 迁移八（注「五十二入五十九出」）/ 疾厄七（注「六十交入六十六交出」）
 * / 妻妾十一（注「六十七交入七十八交出」）/ 奴仆田宅男女共十三年每位四载半
 * （注「七旬八岁交前限」「八旬一岁归男女」）/ 兄弟财帛各五。
 * 半开区间 [start, start+span)（B557）与注记「X入Y出」口径全合。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const SPANS: Record<string, number> = {
  "命宫": 15, "相貌": 10, "福德": 11, "官禄": 15, "迁移": 8, "疾厄": 7,
  "夫妻": 11, "奴仆": 4.5, "男女": 4.5, "田宅": 4.5, "兄弟": 5, "财帛": 5,
};
const ORDER = ["命宫", "相貌", "福德", "官禄", "迁移", "疾厄", "夫妻", "奴仆", "男女", "田宅", "兄弟", "财帛"];

describe("B649 洞微起例对拍锁", () => {
  it("限段年数逐段全合（含小数 4.5×3）；总程 100.5=百六（100 年+6 月）", () => {
    for (const [p, s] of Object.entries(SPANS)) {
      const src = readFileSync(new URL("../../src/engine/processor_limit.ts", import.meta.url), "utf8");
      expect(src, `${p} span`).toContain(`"${p}": ${s}`);
    }
    const total = ORDER.reduce((a, p) => a + SPANS[p], 0);
    expect(total).toBe(100.5); // 15+10+11+15+8+7+11+4.5*3+5+5
  });

  it("注记累计起讫岁全合：官禄37入51出/迁移52入59出/疾厄60入66出/夫妻67入78出/奴仆78交/男女81.5", () => {
    let acc = 0;
    const start: Record<string, number> = {};
    for (const p of ORDER) { start[p] = acc; acc += SPANS[p]; }
    expect(start["官禄"]).toBe(36);   // 虚岁 37 入
    expect(start["官禄"] + 15).toBe(51); // 51 出
    expect(start["迁移"]).toBe(51);   // 52 入
    expect(start["迁移"] + 8).toBe(59);  // 59 出
    expect(start["疾厄"]).toBe(59);   // 60 入
    expect(start["疾厄"] + 7).toBe(66);  // 66 出
    expect(start["夫妻"]).toBe(66);   // 67 入
    expect(start["夫妻"] + 11).toBe(77); // 78 交前限
    expect(start["奴仆"] + 4.5).toBe(81.5); // 八旬一岁归男女（81 岁男女交）
    expect(start["男女"] + 4.5).toBe(86);   // 田宅凶星八十六七身亡
  });

  it("静态锁：起例歌逐字在语料档", () => {
    const t = readFileSync(new URL("../../docs/gj/extracts/bailiu_qili_xingxue_dacheng.txt", import.meta.url), "utf8");
    expect(t).toContain("命宫十五貌宫十福徳妻宫十一详官禄十五");
    expect(t).toContain("奴仆子孙与田宅此限共计十三年每位分明四载半");
    expect(t).toContain("洞微大限一百年零六个月故曰百六");
  });
});
