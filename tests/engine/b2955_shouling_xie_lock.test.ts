/**
 * B2955 锁：观星要诀限运篇第五法「寿令泄」本命线实装。
 *
 * 语证：《张果星宗》L1134「如纳音属火，命躔参水，夏生之人，限行胃土度为寿令，俱泄乃生，
 *   土克度之，故度主又失经者，决死断之，命度身主仿此。从来土宿能克水，寿令生彼号死鬼，
 *   流土再逢刑命限，仙人救助无道理。纳音鬼谷子所作，如甲子乙丑海中金之类是也」。
 * 原文例拆解（静态泄克链）：纳音火→火生土（泄神）→土克水（命度参水）——即
 *   命度宿五行 W 克年纳音五行 X（水克火），中间泄神 S=X 所生同时克 W（五行闭环唯一解）。
 * 实装判据（qizheng_guanxing_mifa.ts 第 13 法，注记级不评分）：
 *   年纳音（NAYIN_MAP 同源 bazi.year.nayin）五行 X 与命度宿五行
 *   （MANSION_CONFIG.CLASSICAL_LIMIT，宿五行单一来源）成 W 克 X → 注记。
 * 诚实登记：季节应期（夏生）/限行寿令度/流土刑命限/度主失经=行运线未实装；
 *   星日月宿（非五行）诚实跳过；觜宿 MANSION_CONFIG=火 vs 命海派「觜参全以水论」
 *   异读（qizheng_duzhu_minghai.ts）不混装，本判据从 MANSION_CONFIG 口径。
 * 触发率口径：广扫 336 盘命中 62（18.5%），与纳音×宿五行克关系组合概率同量级。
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
const shouLingNotes = (iso: string): Note[] => {
  const chart = generateAstroChart(iso, 116.4, 39.9, CFG as never);
  return ((chart as unknown as { qizhengMifaNotes?: Note[] }).qizhengMifaNotes ?? []).filter(
    (n) => n.rule === "寿令泄",
  );
};

describe("B2955 寿令泄本命线（命度宿克年纳音泄克链）", () => {
  it("真锚 A：1984 甲子海中金+命度室火宿（火克金）→寿令泄注", () => {
    const hits = shouLingNotes("1984-04-15T04:30:00");
    expect(hits.length).toBe(1);
    expect(hits[0].verdict).toContain("海中金");
    expect(hits[0].verdict).toContain("室");
    expect(hits[0].verdict).toContain("泄克链成");
    expect(hits[0].quote).toContain("寿令生彼号死鬼");
  });

  it("真锚 B（原文例同构）：1986 丙寅炉中火+命度箕水宿（水克火=原文「纳音属火命躔参水」结构）→注", () => {
    const hits = shouLingNotes("1986-02-15T04:30:00");
    expect(hits.length).toBe(1);
    expect(hits[0].verdict).toContain("炉中火");
    expect(hits[0].verdict).toContain("箕");
    expect(hits[0].verdict).toContain("原文例：纳音火命躔参水");
  });

  it("对照：命度宿与身度宿皆不克纳音之盘→0 注（不外溢；B2956 身度线展开后对照须双线皆不命中——1986-07 身躔轸水属 B2956 合法命中已移除）", () => {
    let hitCount = 0;
    for (const iso of ["1986-03-15T10:30:00", "1985-05-15T16:30:00", "1988-08-15T22:30:00"]) {
      hitCount += shouLingNotes(iso).length;
    }
    expect(hitCount).toBe(0);
  });

  it("源码锚：语证引文+泄克链判据（W 克 X）+MANSION_CONFIG 宿五行单一来源+日/月宿跳过", () => {
    const mifa = readFileSync(
      fileURLToPath(new URL("../../src/engine/qizheng/qizheng_guanxing_mifa.ts", import.meta.url)),
      "utf-8",
    );
    expect(mifa).toContain("如纳音属火，命躔参水");
    expect(mifa).toContain("寿令生彼号死鬼");
    expect(mifa).toContain("MANSION_CONFIG"); // 宿五行来源
    expect(mifa).toContain("寿令泄");
    // 行运线诚实标注在头注
    expect(mifa).toContain("季节应期/限行寿令度/流土刑命限/度主失经=行运线未实装");
  });
});
