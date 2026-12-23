/**
 * B2956 锁：寿令泄「命度身主仿此」身度线展开（L1134 尾句）。
 *
 * 语证：《张果星宗》L1134「故度主又失经者，决死断之，命度身主仿此」——
 *   B2955 已实装命度线（年纳音 X 与命度宿五行 W 成泄克链 W 克 X）；
 *   本批同构展开身度线：身度宿五行 W' 克年纳音 X → 身度注记。
 * 触发率口径：广扫 168 盘命中 54（32%），分布（命1身0）6/（命0身1）5/（命1身1）1——
 *   身度线独立于命度线生效（月躔宿与命度宿不同盘常态）。
 * 探针样例：1984-08-15T04:30 海中金+身躔室（火）宿（仅身度命中）。
 */
import { describe, expect, it } from "vitest";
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

describe("B2956 寿令泄身度线（命度身主仿此）", () => {
  it("真锚：1984-08-15T04:30 海中金+身躔室火宿→仅身度注（身躔…身度线词面）", () => {
    const hits = shouLingNotes("1984-08-15T04:30:00");
    expect(hits.length).toBe(1);
    expect(hits[0].verdict).toContain("身躔室（火）宿");
    expect(hits[0].verdict).toContain("身度线");
    expect(hits[0].quote).toContain("命度身主仿此");
  });

  it("命度线不回退：1984-04-15T04:30 海中金+命躔室火宿→命度注词面维持（B2955 锚）", () => {
    const hits = shouLingNotes("1984-04-15T04:30:00");
    expect(hits.length).toBe(1);
    expect(hits[0].verdict).toContain("命躔室（火）宿");
    expect(hits[0].verdict).toContain("泄克链成");
  });

  it("对照：命度宿与身度宿皆不克纳音之盘→0 注（1986-03 毕金/胃土 vs 炉中火；1985-05 轸水/壁水 vs 海中金——水生金不克）", () => {
    let hitCount = 0;
    for (const iso of ["1986-03-15T10:30:00", "1985-05-15T16:30:00"]) {
      hitCount += shouLingNotes(iso).length;
    }
    expect(hitCount).toBe(0);
  });

  it("源码锚：「命度身主仿此」身度线源码在位+身度 quote 直录尾句", async () => {
    const { readFileSync } = await import("node:fs");
    const { fileURLToPath } = await import("node:url");
    const mifa = readFileSync(
      fileURLToPath(new URL("../../src/engine/qizheng/qizheng_guanxing_mifa.ts", import.meta.url)),
      "utf-8",
    );
    expect(mifa).toContain("身度线 B2956 展开");
    expect(mifa).toContain("命度身主仿此");
  });
});
