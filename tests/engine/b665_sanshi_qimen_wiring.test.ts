/**
 * B665 守门：三式法真排盘接线锁——sanshi 消费本仓 qimen_engine 真时家奇门
 * （吉门休/生/开 + 三奇乙丙丁天盘干同宫面），锚定 B473-B487 逐面对拍的引擎。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { sanshiMethod } from "../../src/engine/date_selection/sanshi";
import { generateQimenChart } from "../../src/engine/qimen/qimen_engine";
import type { DateSelectionContext } from "../../src/engine/date_selection/types";

function ctxOf(): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: "午" as any, facing: "子" as any, eventType: "开业",
    yearRange: [2026, 2026], monthRange: [1, 12],
  };
}

describe("B665 三式真排盘接线锁", () => {
  it("静态锁：import generateQimenChart+吉门/三奇消费在案（替代静态表）", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/sanshi.ts", import.meta.url), "utf8");
    expect(src).toContain("generateQimenChart");
    expect(src).toContain("DOOR_LUCK[door] === '吉'");
    expect(src).toContain("THREE_WONDERS.includes(qi)");
    expect(src).toContain("B665 真排盘接线");
  });

  it("运行时：真排盘吉面存在（多日扫描至少一日有奇门吉时面注记）", () => {
    let hit = 0;
    for (let d = 1; d <= 30; d++) {
      const c = sanshiMethod.score(ctxOf(), 2026, 6, d);
      if (c.auspiciousFactors.join().includes("奇门吉时面")) hit++;
    }
    expect(hit, "30 日中至少 5 日有奇门吉面").toBeGreaterThanOrEqual(5);
  });

  it("排盘引擎直验：generateQimenChart 2026-06 时家盘结构健全（吉面来源为真盘）", () => {
    const chart = generateQimenChart({ year: 2026, month: 6, day: 15, hour: 10, type: "hour" });
    expect(chart.tianPan.length).toBeGreaterThan(0);
    expect(chart.hourGanZhi).toBeTruthy();
  });
});
