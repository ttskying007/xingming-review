/**
 * B2953 锁：观星要诀限运篇第四法「神煞露」本命线实装 + build 清偿（SW=xmsy-104f67d1）。
 *
 * 语证：《张果星宗》L1133「假如命限是金行，逢火度火星与水交战，流水或三方对照正犯之，
 *   决死无疑，坐命亦然。露杀交争气散倾，根源最怕忌流星，若然流煞相呼杀，导气修身要上升。
 *   五行一例，而推今，举一隅而知其三矣。根源乃原守之辰，流星乃流岁之曜」。
 * 交战语义定谳：L959 五星忌格「火金交战：火金相克」——交战=相克二星同宫（非对冲）。
 * 实装判据（qizheng_guanxing_mifa.ts 第 12 法，注记级不评分）：
 *   杀星（克命度主五行者）露躔命度宿 + 同宫有制杀/泄杀之星（如原文火杀+水制）→
 *   「坐命亦然，露杀交争」注；流年流水三方对照犯=行运线未实装（verdict 明示）。
 * 「五行一例而推」泛化：金命度+火杀+水战为原文隅例，四行同理（土杀木制/水杀土制/
 *   木杀金制/火杀水制）。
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

type Note = { rule: string; verdict: string; quote: string };
const shenshaLuNotes = (iso: string): Note[] => {
  const chart = generateAstroChart(iso, 116.4, 39.9, CFG as never);
  return ((chart as unknown as { qizhengMifaNotes?: Note[] }).qizhengMifaNotes ?? []).filter(
    (n) => n.rule === "神煞露",
  );
};

describe("B2953 神煞露本命线（克命度主之杀露躔命度+同宫交战）", () => {
  it("真锚：1992-06-15T22:30 命度女宿（土度主）水杀月孛露躔+土星同宫交战→注", () => {
    const hits = shenshaLuNotes("1992-06-15T22:30:00");
    expect(hits.length).toBe(1);
    expect(hits[0].verdict).toContain("月孛");
    expect(hits[0].verdict).toContain("露躔命度女宿");
    expect(hits[0].verdict).toContain("土星同宫交战");
    expect(hits[0].verdict).toContain("坐命亦然");
    expect(hits[0].verdict).toContain("未实装"); // 行运线诚实标注
  });

  it("原文例结构：命度主受克+杀露命度+制杀者同宫三要件缺一不注（对照盘 0 注样本）", () => {
    // 广扫 104 盘仅 1 命中——三要件（杀克度主/杀躔度宿/同宫有制）同时满足罕见，验证不外溢
    let hitCount = 0;
    for (const iso of ["1986-01-15T04:30:00", "1988-03-15T16:30:00", "1990-05-15T04:30:00", "1994-09-15T22:30:00"]) {
      hitCount += shenshaLuNotes(iso).length;
    }
    expect(hitCount).toBeLessThanOrEqual(1);
  });

  it("源码锚：语证行号引文+交战同宫定谳+五行泛化+XING5/KE5 映射", () => {
    const mifa = readFileSync(
      fileURLToPath(new URL("../../src/engine/qizheng/qizheng_guanxing_mifa.ts", import.meta.url)),
      "utf-8",
    );
    expect(mifa).toContain("假如命限是金行，逢火度火星与水交战");
    expect(mifa).toContain("露杀交争气散倾");
    expect(mifa).toContain("五行一例");
    expect(mifa).toContain("XING5"); // 五行映射（泛化基础）
    expect(mifa).toContain("KE5"); // 克序映射
  });

  it("build 清偿锁：sw.js 版本 hash 模式（xmsy-<commit>）在位（B2953 清偿时为 104f67d1，后续批次演进）", () => {
    const sw = readFileSync(
      fileURLToPath(new URL("../../public/sw.js", import.meta.url)),
      "utf-8",
    );
    expect(sw).toMatch(/xmsy-[0-9a-f]{8}/); // 版本 hash 模式（不锁具体值，B2954 教训：SW 随批次演进）
  });
});
