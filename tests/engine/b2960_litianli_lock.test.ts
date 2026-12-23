/**
 * B2960 锁：利添利静态本命线（限运篇第六法）。
 *
 * 语证：《张果星宗》L1141「凡宫度身主在于生局之地，如受父母之荫，或限行恩星与我有情，
 *   当以显达富贵论之；又如木缠水宿，水躔木度，以木为宫度主者，亦曰利添利也。
 *   利中添利见恩星，源流生我转精神，富贵荣华人所欲，聪明智巧更通灵。如遇恩星，生我之
 *   父母也，三主过之，则受庇荫之下，如木有本，水有源，岂不为利泽于人哉」。
 * 判据（静态结构，泛化原文例）：命度主五行 T 之恩五行 E（E 生 T）——
 *   ①度主星本身躔 E 宿（「木缠水宿」=木星躔水宿）②任一 E 五行星躔 T 宿
 *   （「水躔木度」=水星躔木宿）双向互躔互生→「利添利」注记。
 *   「限行恩星与我有情」=行运线未实装（verdict 明示）。
 * 触发率口径：广扫 656 盘命中 24（3.7%）——见 _tmp_b2960_hits.json 留盘。
 * 锚盘：1966-01-15T16:30 = 原文例精确对应（木度主+木躔参水宿+水星躔斗木宿）。
 */
import { describe, expect, it } from "vitest";
import { generateAstroChart } from "../../src/engine/processor_natal";

const CFG = {
  sourceEdition: "XMSY_V1_GUJI",
  mansionSystem: "CLASSICAL_LIMIT",
  siyuAlgorithm: "GEOCENTRIC_CORRECTED",
} as const;

type Note = { rule: string; verdict: string; quote: string };
const ltlNotes = (iso: string): Note[] => {
  const chart = generateAstroChart(iso, 116.4, 39.9, CFG as never);
  return ((chart as unknown as { qizhengMifaNotes?: Note[] }).qizhengMifaNotes ?? []).filter(
    (n) => n.rule === "利添利",
  );
};

describe("B2960 利添利（恩星互躔互生静态线）", () => {
  it("原文例锚：1966-01-15T16:30 木度主+木躔参水宿+水星躔斗木宿→注记含双宿+恩星词面", () => {
    const hits = ltlNotes("1966-01-15T16:30:00");
    expect(hits.length).toBe(1);
    expect(hits[0].verdict).toContain("度主星木星（木）躔参（水）宿");
    expect(hits[0].verdict).toContain("恩星水星（水）躔斗（木）宿");
    expect(hits[0].verdict).toContain("利中添利");
    expect(hits[0].verdict).toContain("行运线未实装");
  });

  it("第二锚：1975-04-15T10:30 木度主+木躔壁水宿+水星躔奎木宿→同构命中", () => {
    const hits = ltlNotes("1975-04-15T10:30:00");
    expect(hits.length).toBe(1);
    expect(hits[0].verdict).toContain("度主星木星（木）躔壁（水）宿");
    expect(hits[0].verdict).toContain("恩星水星（水）躔奎（木）宿");
  });

  it("泛化锚：1960-10-15T04:30 火度主+火躔井木宿+木星躔尾火宿→木恩火同构命中", () => {
    const hits = ltlNotes("1960-10-15T04:30:00");
    expect(hits.length).toBe(1);
    expect(hits[0].verdict).toContain("度主星火星（火）躔井（木）宿");
    expect(hits[0].verdict).toContain("恩星木星（木）躔尾（火）宿");
  });

  it("对照：无互躔结构之盘→0 注（1986-03-15T10:30 / 1985-05-15T16:30 / 1984-08-15T04:30）", () => {
    let hitCount = 0;
    for (const iso of ["1986-03-15T10:30:00", "1985-05-15T16:30:00", "1984-08-15T04:30:00"]) {
      hitCount += ltlNotes(iso).length;
    }
    expect(hitCount).toBe(0);
  });

  it("quote 直录原文核心句", () => {
    const hits = ltlNotes("1966-01-15T16:30:00");
    expect(hits[0].quote).toContain("木缠水宿，水躔木度");
    expect(hits[0].quote).toContain("利中添利见恩星");
  });

  it("源码锚：利添利判据块+语证行号在位", async () => {
    const { readFileSync } = await import("node:fs");
    const { fileURLToPath } = await import("node:url");
    const mifa = readFileSync(
      fileURLToPath(new URL("../../src/engine/qizheng/qizheng_guanxing_mifa.ts", import.meta.url)),
      "utf-8",
    );
    expect(mifa).toContain("14 利添利（B2960 本命线）");
    expect(mifa).toContain("语证 L1141");
    expect(mifa).toContain("木缠水宿");
  });
});
