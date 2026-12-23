/**
 * B2591 锁：观星要诀限运篇本命盘可判两法（扶阳势+六甲空）注记级实装。
 *
 * 考证：d5168 校排本《张果星宗·卷八·观星要诀二十四祕法》——
 *  扶阳势：「但五星扶阳，有用者最吉，如宫度身主极妙…若克身命度之星朝阳者，必主夭疾论之。
 *          扶阳生岁福滔天，命度朝阳都显达。克我之星步莫前，杀神随势夭天年。」
 *  六甲空：「如命限犯原空，流太岁又空，或限度主又空，决死而无疑矣…空命空限并空神，纵尔聪明志不灵。」
 *
 * 实装口径（B2591）：
 *  扶阳势=三主（宫/度/身主）与太阳同宫或对照（±10°）→「引从太阳」吉注记；
 *         否则查克三主之星与太阳同宫→「克身命度之星朝阳」凶注记（注记级近似，本命盘无限运）。
 *  六甲空=命宫/身宫地支犯年柱旬空（getGanzhiEmpty 同源复用，B645 律）=「命犯原空」；
 *         限/流太岁空涉行运二限，未实装（verdict 内诚实标注）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { generateAstroChart } from "../../src/engine/processor_natal";

const CFG = {
  sourceEdition: "XMSY_V1_GUJI",
  mansionSystem: "CLASSICAL_LIMIT",
  siyuAlgorithm: "GEOCENTRIC_CORRECTED",
} as const;

const notesOf = (chart: ReturnType<typeof generateAstroChart>, rule: string) =>
  ((chart as unknown as { qizhengMifaNotes?: { rule: string; verdict: string }[] }).qizhengMifaNotes ?? []).filter(
    (n) => n.rule === rule,
  );

describe("B2591 扶阳势+六甲空（观星要诀限运篇本命两法）", () => {
  it("六甲空：甲子年（立春后）命宫亥/戌犯旬空戌亥→触发；未过立春年柱癸亥旬空子丑（口径正确性）", () => {
    // 1984-06-15 立春后：甲子年旬空=戌亥；子时生命宫=亥
    const c1 = generateAstroChart("1984-06-15T00:00:00", 116.4, 39.9, CFG as never);
    const k1 = notesOf(c1, "六甲空");
    expect(k1.length).toBe(1);
    expect(k1[0].verdict).toContain("命宫亥");
    expect(k1[0].verdict).toContain("戌亥");
    // 丑时命宫=戌 同样触发
    const c2 = generateAstroChart("1984-06-15T01:00:00", 116.4, 39.9, CFG as never);
    expect(notesOf(c2, "六甲空").length).toBe(1);
    // 1984-01-15 未过立春→年柱癸亥，旬空=子丑：08 时命宫=丑 触发、子丑外不触发
    const c3 = generateAstroChart("1984-01-15T08:00:00", 116.4, 39.9, CFG as never);
    expect(notesOf(c3, "六甲空")[0]?.verdict).toContain("命宫丑");
    const c4 = generateAstroChart("1984-06-15T08:00:00", 116.4, 39.9, CFG as never);
    expect(notesOf(c4, "六甲空").length).toBe(0);
  });

  it("扶阳势：三主引从太阳（同宫/对照）→吉注记；克主朝阳→凶注记（两组探针）", () => {
    // 1984-04-15T14:00 命宫=午：宫主同宫太阳+度主/身主对照→吉
    const c1 = generateAstroChart("1984-04-15T14:00:00", 116.4, 39.9, CFG as never);
    const f1 = notesOf(c1, "扶阳势");
    expect(f1.length).toBe(1);
    expect(f1[0].verdict).toContain("五星扶阳");
    // 1984-01-15T02:00 水星克火星（命度主）朝阳→凶
    const c2 = generateAstroChart("1984-01-15T02:00:00", 116.4, 39.9, CFG as never);
    const f2 = notesOf(c2, "扶阳势");
    expect(f2.length).toBe(1);
    expect(f2[0].verdict).toContain("主夭疾");
  });

  it("源码锚：getGanzhiEmpty 同源 import + B2591 头注 + 限运篇语证引文", () => {
    const src = readFileSync(
      fileURLToPath(new URL("../../src/engine/qizheng/qizheng_guanxing_mifa.ts", import.meta.url)),
      "utf-8",
    );
    expect(src).toContain("getGanzhiEmpty");
    expect(src).toContain("B2591");
    expect(src).toContain("五星扶阳，有用者最吉");
    expect(src).toContain("如命限犯原空");
  });
});
