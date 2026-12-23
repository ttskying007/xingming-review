/**
 * B663 守门：三元/三合表值对拍锁——运五行 9/9 + 三合局 + 六合 12 对 + description 诚实化
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SAN_HE, LIU_HE } from "../../src/engine/date_selection/utils";

describe("B663 三元/三合对拍锁", () => {
  it("三元九运五行表逐运对拍（坎水坤土震木巽木中土乾金兑金艮土离火）", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/sanyuan.ts", import.meta.url), "utf8");
    // B3868：表字面量挂到 `yunWuxingRaw`（加了越界守卫：越界不再兜底成「土」）
    const mw = src.match(/const yunWuxingRaw = \[([^\]]+)\]/);
    expect(mw).toBeTruthy();
    const yuns = mw![1].split(",").map((s) => s.trim().replace(/'/g, ""));
    expect(yuns).toEqual(["水", "土", "木", "木", "土", "金", "金", "土", "火"]);
    expect(src).toContain("1864"); // 上元一运通行基准年
  });

  it("description 诚实化：卦气面待实装标注", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/sanyuan.ts", import.meta.url), "utf8");
    expect(src).toContain("待实装");
  });

  it("三合局四组互锁 + 六合 12 对互锁", () => {
    const sanheGroups: Record<string, string[]> = {
      申: ["子", "辰"], 子: ["申", "辰"], 辰: ["申", "子"],
      亥: ["卯", "未"], 卯: ["亥", "未"], 未: ["亥", "卯"],
      寅: ["午", "戌"], 午: ["寅", "戌"], 戌: ["寅", "午"],
      巳: ["酉", "丑"], 酉: ["巳", "丑"], 丑: ["巳", "酉"],
    };
    expect(SAN_HE).toEqual(sanheGroups);
    const liuheCanon: Record<string, string> = {
      子: "丑", 丑: "子", 寅: "亥", 亥: "寅", 卯: "戌", 戌: "卯",
      辰: "酉", 酉: "辰", 巳: "申", 申: "巳", 午: "未", 未: "午",
    };
    expect(LIU_HE).toEqual(liuheCanon);
  });
});
