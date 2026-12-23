/**
 * B2952 锁：观星要诀限运篇第三法「值难枵」实装 + processor palaces 接线 FN 修复。
 *
 * 语证：《张果星宗》L1138「值者，正二太阳之类也；难者，八杀宫主也；枵者，天囚天耗也。
 *   且如宫身度主犯此三端者，或值难度中安身命，或又限行此恶星，再加流星迭逢，如雪上加霜，
 *   必死无疑也。枵神莫近命身宫，碌碌，浮生一世穷，值难相刑犹可畏，莫教限犯死囚凶。
 *   一云：八杀宫主，即疾厄之宫主也」。
 * 值难月序诀 L554-560「正二太阳三四月，五六火罗君莫说。七八水孛更为灾，九十木气为难绝。
 *   十一十二怕金星，此是神仙真口诀。正二月生人，以太阳为值难，忌见他煞尤凶」。
 *   《星命溯源》L102「若同杀难守命度或守夹身度主夭」互证；《星学大成》L454 同诀。
 * 实装三线（qizheng_guanxing_mifa.ts 第 11 法，注记级不评分）：
 *   值=值难月序星守命身宫；难=八杀宫主（疾厄宫主）犯命身宫；枵=变曜天囚天耗守命身宫。
 * FN 修复：processor_natal.generateAstroChart 旧调 assessGuanxingMifa 缺 palaces →
 *   「难」线疾厄宫主恒 undefined（B2952 接线，同 B2589 lunarDay 缺传先例）。
 * 诚实登记：限行此恶星/流星迭逢二线涉大小限行运数据，未实装（注记文案明示）。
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
const zhinanNotes = (iso: string): Note[] => {
  const chart = generateAstroChart(iso, 116.4, 39.9, CFG as never);
  return ((chart as unknown as { qizhengMifaNotes?: Note[] }).qizhengMifaNotes ?? []).filter(
    (n) => n.rule === "值难枵",
  );
};

describe("B2952 值难枵三线（值难月序/八杀宫主/枵神莫近）", () => {
  it("值线：巳月（三四月=太阴）生太阴守命宫→值难太阴注", () => {
    const hits = zhinanNotes("1990-04-15T12:00:00");
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits[0].verdict).toContain("值难太阴");
    expect(hits[0].verdict).toContain("守命身宫");
    expect(hits[0].verdict).toContain("未实装"); // 诚实标注行运二线
  });

  it("值线：午月（五六=火罗）生罗睺守身宫→值难火罗注", () => {
    const hits = zhinanNotes("1990-06-15T00:30:00");
    expect(hits.some((h) => h.verdict.includes("值难火罗"))).toBe(true);
  });

  it("值线：戌月（九十=木气）生木星守命宫→值难木气注", () => {
    const hits = zhinanNotes("1990-10-15T00:30:00");
    expect(hits.some((h) => h.verdict.includes("值难木气"))).toBe(true);
  });

  it("难线：疾厄宫主犯身宫（1986-01-01 太阴@巳=身巳）→八杀宫主注", () => {
    const hits = zhinanNotes("1986-01-01T06:30:00");
    expect(hits.some((h) => h.verdict.includes("八杀宫主") && h.verdict.includes("太阴"))).toBe(true);
    expect(hits.some((h) => h.quote.includes("疾厄之宫主"))).toBe(true);
  });

  it("难线：疾厄宫主犯命宫（1990-10-15 木星）与值线同盘并存→两注", () => {
    const hits = zhinanNotes("1990-10-15T00:30:00");
    expect(hits.some((h) => h.verdict.includes("八杀宫主木星"))).toBe(true);
    expect(hits.length).toBeGreaterThanOrEqual(2);
  });

  it("枵线：庚年生天囚=土星守身宫（1990-05-15）→枵神注", () => {
    const hits = zhinanNotes("1990-05-15T12:00:00");
    expect(hits.some((h) => h.verdict.includes("枵神") && h.verdict.includes("天囚"))).toBe(true);
  });

  it("枵线：庚年生天耗=罗睺近命身宫（1990-11-15）→枵神莫近注", () => {
    const hits = zhinanNotes("1990-11-15T12:00:00");
    expect(hits.some((h) => h.verdict.includes("天耗(罗睺"))).toBe(true);
  });

  it("对照：未犯值难枵之盘（1990-03-15 午时）→0 注（不外溢）", () => {
    expect(zhinanNotes("1990-03-15T12:00:00").length).toBe(0);
  });

  it("源码锚：语证行号+月序诀+枵神歌+B2952 接线（processor 传 palaces）", () => {
    const mifa = readFileSync(
      fileURLToPath(new URL("../../src/engine/qizheng/qizheng_guanxing_mifa.ts", import.meta.url)),
      "utf-8",
    );
    expect(mifa).toContain("正二太阳三四月");
    expect(mifa).toContain("八杀宫主，即疾厄之宫主也");
    expect(mifa).toContain("枵神莫近命身宫");
    expect(mifa).toContain("getBianYaoTable"); // 枵=变曜天囚天耗同源
    const natal = readFileSync(
      fileURLToPath(new URL("../../src/engine/processor_natal.ts", import.meta.url)),
      "utf-8",
    );
    expect(natal).toContain("B2952"); // palaces 接线注释
    expect(natal.match(/assessGuanxingMifa\(\s*\{[^}]*palaces/s)).not.toBeNull();
  });
});
