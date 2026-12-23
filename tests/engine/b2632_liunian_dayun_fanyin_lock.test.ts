/**
 * B2632 流年×大运天克地冲（反吟级）语义升级锁（B2628 差距①闭环）
 *
 * 语证锚（《神峰通考》CLASSICAL_DB L211）：
 *  - 「返吟伏吟，哭泣淋淋。不伤自己，也损他人。」
 *  - 「大运流年与原局天克地冲为返吟，主哭泣悲伤之事（神峰·引书云）。」
 *
 * 三态：
 * - 已实现：大运层 detectFanyin（对日柱天克地冲）+ B2628 流年层 fanyinAnalysis（流年对日柱）
 * - 本轮修复：①LiunianDayunInteraction 新增 isTianKeDiChong/fanyinNote（流年×大运干支互换冲击）
 *            ②反吟级流年补《神峰通考》引文（text 去重）③DayunLiunianDetail 反吟警示行（rose）
 * - 诚实差距：反吟等级判定不复用 B2628 fanyinAnalysis（两口径独立——对日柱 vs 对大运），
 *            同年双触发时两条注记并存（语义不同非重复，登记）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";
import { calculateBaziScoring } from "../../src/engine/bazi/bazi_scoring";
import { generateFullDayunReport } from "../../src/engine/bazi/bazi_dayun_full_report";

const SRC = () =>
  readFileSync("src/engine/bazi/bazi_dayun_full_report.ts", "utf-8").replace(/\r\n/g, "\n");
const VIEW = () => readFileSync("src/components/visualizations/DayunLiunianDetail.tsx", "utf-8");

const CHART = calculateBazi("1990-06-15 12:00", 116.4, 39.9, "Asia/Shanghai", "女", false);
const REPORT = generateFullDayunReport(CHART, calculateBaziScoring(CHART));

describe("B2632 流年×大运天克地冲反吟级语义升级", () => {
  it("锁1 探针盘实证命中：1990 女盘 1995乙亥(辛巳运) 2006丙戌(庚辰运) 2050庚午(丙子运)", () => {
    const hits: Array<{ year: number; gz: string; dayun: string; note: string }> = [];
    for (const d of REPORT.dayunDetails) {
      for (const y of d.enhancedYearly) {
        const di = y.dayunInteraction;
        if (di.isTianKeDiChong) {
          hits.push({ year: y.year, gz: y.liunianGanZhi, dayun: d.dayunGanZhi, note: di.fanyinNote });
          // 契约：反吟级必须干克+支冲双条件，note 含语证锚
          expect(di.ganRelation).toContain("克");
          expect(di.zhiRelation).toContain("冲");
          expect(di.fanyinNote).toContain("天克地冲");
          expect(di.fanyinNote).toContain("返吟伏吟，哭泣淋淋");
          expect(di.fanyinNote).toContain("神峰通考");
        }
      }
    }
    // vite-node 探针实证：1990 盘 4 命中，含 1995乙亥|辛巳 / 2006丙戌|庚辰 / 2050庚午|丙子
    expect(hits.length).toBeGreaterThanOrEqual(3);
    const y1995 = hits.find((h) => h.year === 1995);
    expect(y1995?.gz).toBe("乙亥");
    expect(y1995?.dayun).toBe("辛巳");
    expect(y1995?.note).toContain("内外交攻");
  });

  it("锁2 契约诚实化：非反吟年 isTianKeDiChong=false 且 fanyinNote 空", () => {
    let checked = 0;
    for (const d of REPORT.dayunDetails) {
      for (const y of d.enhancedYearly) {
        const di = y.dayunInteraction;
        if (!di.isTianKeDiChong) expect(di.fanyinNote).toBe("");
        else checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(3);
  });

  it("锁3 引文联动+前端警示行+语义独立登记", () => {
    const src = SRC();
    expect(src).toContain("B2632：流年×大运天克地冲（反吟级）");
    expect(src).toContain("isTianKeDiChong && !citations.some((c) => c.text.includes('返吟伏吟'))");
    // 语义独立：B2628 对日柱口径保留，两注记并存
    expect(src).toContain("B2628 流年反吟（天克地冲）");
    const view = VIEW();
    expect(view).toContain("isTianKeDiChong");
    expect(view).toContain("反吟（天克地冲）：流年");
    expect(view).toContain("text-rose-400 font-medium");
  });
});
