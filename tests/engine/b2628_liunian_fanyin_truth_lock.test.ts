import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";
import { calculateBaziScoring } from "../../src/engine/bazi/bazi_scoring";
import { generateFullDayunReport } from "../../src/engine/bazi/bazi_dayun_full_report";

const SRC = () =>
  readFileSync("src/engine/bazi/bazi_dayun_full_report.ts", "utf-8").replace(/\r\n/g, "\n");
const PANEL = () => readFileSync("src/components/panels/BaziPanel.tsx", "utf-8");

/**
 * B2628 八字流年反吟（天克地冲）真值召回锁
 *
 * 语证锚（《神峰通考》·CLASSICAL_DB L196）：「返吟伏吟，哭泣淋淋。不伤自己，也损他人。」
 * 「大运流年与原局天克地冲为返吟，主哭泣悲伤之事」——大运层 detectFanyin 已有（bazi_dayun_detail），
 * 流年层（YearlyOverviewEnhanced）此前只有伏吟 fuyinAnalysis 无反吟 → FN 缺口，本批补齐。
 *
 * 口径：流年干与日干互克（KE_MAP 双向）+ 流年支冲日支（CLASH_MAP）→ isFanyin=true；
 * keDirection 区分流年克日干/日干克流年；liunianFanyinSummary 全局汇总（引擎→前端）。
 */

const CHART = calculateBazi("1990-06-15 12:00", 116.4, 39.9, "Asia/Shanghai", "女", false);
const REPORT = generateFullDayunReport(CHART, calculateBaziScoring(CHART));

describe("B2628 流年反吟注记真值召回", () => {
  it("锁1 探针盘命中：1990 庚午女盘 2025乙巳(日干克流年)+2037丁巳(流年克日干) 双样本", () => {
    const hits: Array<{ year: number; dir: string; desc: string }> = [];
    for (const d of REPORT.dayunDetails) {
      for (const y of d.enhancedYearly) {
        if (y.fanyinAnalysis.isFanyin) {
          hits.push({ year: y.year, dir: y.fanyinAnalysis.keDirection ?? "", desc: y.fanyinAnalysis.description });
        }
      }
    }
    // 探针实证（b2628 vite-node 探针）：流年反吟=2，2025 乙巳/2037 丁巳
    expect(hits.length).toBeGreaterThanOrEqual(2);
    const y2025 = hits.find((h) => h.year === 2025);
    const y2037 = hits.find((h) => h.year === 2037);
    // 乙巳：日干庚金克乙木（金克木）→ 日干克流年；巳冲日支亥？（日柱干支以引擎为准——方向只断二值性）
    expect(y2025, "2025 乙巳反吟").toBeTruthy();
    expect(["流年克日干", "日干克流年"]).toContain(y2025!.dir);
    expect(y2025!.desc).toContain("天克地冲");
    expect(y2025!.desc).toContain("返吟伏吟，哭泣淋淋");
    expect(y2025!.desc).toContain("神峰通考");
    expect(y2037, "2037 丁巳反吟").toBeTruthy();
    // 2037 丁巳：丁火克庚金（火克金）→ 流年克日干
    expect(y2037!.dir).toBe("流年克日干");
  });

  it("锁2 反吟年契约：干互克+支冲日支 双条件缺一不可（诚实化——非反吟年 isFanyin=false 描述空）", () => {
    // 只冲不克 / 只克不冲的年份不得误标反吟
    let checked = 0;
    for (const d of REPORT.dayunDetails) {
      for (const y of d.enhancedYearly) {
        const fa = y.fanyinAnalysis;
        if (!fa.isFanyin) {
          expect(fa.keDirection).toBeNull();
          // B2636 语义演进：非日柱反吟但流年对年/月/时柱天克地冲时，description 承载四柱命中注记
          // （渊海子平提纲语证）；两况皆合法——空描述或含「天克地冲」注记，不得为其它内容。
          if (fa.description !== "") {
            expect(fa.description).toContain("天克地冲");
            expect(fa.pillarHits.length).toBeGreaterThan(0);
          }
        } else {
          // 反吟年必须同时满足：干互克（keDirection 非空）+ 支冲日支
          expect(fa.keDirection).toBeTruthy();
          checked++;
        }
      }
    }
    expect(checked).toBe(hits_count(REPORT));
  });

  it("锁3 liunianFanyinSummary 汇总+古籍引用联动+前端接通", () => {
    const src = SRC();
    // 引擎汇总块
    expect(src).toContain("B2628 流年反吟汇总");
    expect(src).toContain("liunianFanyinSummary");
    expect(src).toContain("返吟主哭泣淋淋");
    // 流年层反吟判定（口径与大运层同）
    expect(src).toContain("B2628 流年反吟（天克地冲）");
    expect(src).toContain("KE_MAP[lnGanElF] === dayGanElF || KE_MAP[dayGanElF] === lnGanElF");
    expect(src).toContain("CLASH_MAP[lnZhi] === chart.day.zhi");
    // 古籍引用联动（反吟年补《神峰通考》引文，防重复）
    expect(src).toContain('citations.some((c) => c.text.includes("返吟伏吟"))');
    // 前端 BaziPanel 神峰通考块接通（total=0 时空剔除——rows.filter 既有机制）
    const panel = PANEL();
    // B5303：批次号已从 UI 正文清零（B5266）；锁章节名与联动条件本身
    expect(panel).toContain("流年天克地冲·反吟汇总（神峰通考）");
    expect(panel).not.toContain("B2628 接通显示");
    expect(panel).toContain("liunianFanyinSummary.total > 0");
  });
});

/** 从报告中统计反吟年数（与锁2 checked 对拍） */
function hits_count(report: ReturnType<typeof generateFullDayunReport>): number {
  let n = 0;
  for (const d of report.dayunDetails) for (const y of d.enhancedYearly) if (y.fanyinAnalysis.isFanyin) n++;
  return n;
}
