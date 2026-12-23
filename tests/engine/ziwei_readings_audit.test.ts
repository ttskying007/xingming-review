/**
 * 紫微断语库出处抽查审计测试（B134 → B352 演进）
 *
 * 背景：B134（2026-09）抽样核对时，「天机巨门同宫，高艺随身」系《斗数准绳》
 * 引文未获《全书》原文佐证，降级 paraphrased 并留 B134c 注记。
 * B352（2026-09）全量引文审计后发现：
 * - 「高艺随身」在全库语料零锚（ fabricated ），已整句替换为《太微赋》语料
 *   逐字原文「巨机同宫，公卿之位」（docs/gj/txt/ziwei_taiwei_gusui_fu.txt），
 *   升级 verified_original；
 * - 「紫微帝座在南极不能施功」「天机七杀同宫也善三分」「太阴火铃同位反成十恶」
 *   「巨门为恶曜得垣尤美」四句均可逐字锚定《全书》卷一《太微赋》，归属由
 *   《斗数准绳》纠为《太微赋》；
 * - 「武曲贪狼同宫，先贫后富」B134c 篇目待考句已换为语料逐字
 *   「先贫后富武贪同身命之宫」（太微赋）。
 * 本测试为护栏，防止已清除的杜撰句回流。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const src = readFileSync("src/engine/ziwei/ziwei_readings.ts", "utf-8");

describe("紫微断语出处抽查审计（B134→B352）", () => {
  it("「高艺随身」杜撰句已整句清除，不得回流", () => {
    expect(src).not.toContain("高艺随身");
    expect(src).not.toContain("斗数准绳");
    // 语料逐字替换句（太微赋：巨机同宫公卿之位，贪铃并守将相之名）
    expect(src).toContain("巨机同宫，公卿之位");
  });

  it("已核证赋文原文仍在（卷一太微赋等）", () => {
    expect(src).toContain("日丽中天");
    expect(src).toContain("一呼百诺居上品");
    expect(src).toContain("日月最嫌反背");
  });

  it("B352 混合出处行已按语料逐字句+卷一篇目注记（太微赋/女命骨髓赋）", () => {
    // 紫微庙旺行：5 引文逐句标篇
    expect(src).toContain("辅弼夹帝为上品（太微赋）");
    expect(src).toContain("紫微帝座在南极，不能施功（太微赋）");
    expect(src).toContain("端正紫微太阳星，早遇贤夫性可凭（女命骨髓赋）");
    // 巨门庙行：双引文标篇
    expect(src).toContain("巨门为恶曜，得垣尤美（太微赋）");
    expect(src).toContain("巨门天机为破荡（女命骨髓赋）");
    // 武曲贪狼句已换语料逐字（太微赋）
    expect(src).toContain("先贫后富武贪同身命之宫");
  });
});
