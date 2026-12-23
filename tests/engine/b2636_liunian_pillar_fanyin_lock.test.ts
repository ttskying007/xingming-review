/**
 * B2636 永久锁：流年对年/月/时柱天克地冲展开（B2628 差距②闭环，⑥批算准确性）
 *
 * 语证锚（《渊海子平》）：
 *  - 「冲破提纲，多亏父母，或是刑、或是离异。」（L1061）
 *  - 「提纲有用，最怕刑冲；冲运则缓，冲用则凶。」（L2255）
 * 判定口径：流年干与柱干互克（双向）+ 流年支冲柱支（CLASH_MAP）。
 *
 * 实证（1990-06-15 12:00 116.4/39.9 女盘，庚午/壬午/辛亥/甲午——年月时三支皆午）：
 *  6 年命中共 10 柱次：1996丙子(年+月提纲)/2008戊子(月提纲+时)/2020庚子(时)/
 *  2044甲子(年)/2056丙子(年+月提纲)/2068戊子(月提纲+时)；提纲 4 年。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";
import { calculateBaziScoring } from "../../src/engine/bazi/bazi_scoring";
import {
  generateFullDayunReport,
  liunianPillarFanyinHits,
} from "../../src/engine/bazi/bazi_dayun_full_report";
import { calculateBazi as calcBazi1978 } from "../../src/engine/bazi/bazi_engine";

const SRC = () =>
  readFileSync("src/engine/bazi/bazi_dayun_full_report.ts", "utf-8").replace(/\r\n/g, "\n");
const SRC_DETAIL = () =>
  readFileSync("src/engine/bazi/bazi_dayun_detail.ts", "utf-8").replace(/\r\n/g, "\n");
const VIEW = () => readFileSync("src/components/visualizations/DayunLiunianDetail.tsx", "utf-8");
const PANEL = () => readFileSync("src/components/panels/BaziPanel.tsx", "utf-8");

const CHART = calculateBazi("1990-06-15 12:00", 116.4, 39.9, "Asia/Shanghai", "女", false);
const REPORT = generateFullDayunReport(CHART, calculateBaziScoring(CHART));

describe("B2636 流年对年/月/时柱天克地冲展开", () => {
  it("锁1 引擎真值：三柱全午盘 6 年 10 柱次，提纲 4 年，1996丙子双柱命中", () => {
    const hits = REPORT.liunianFanyinSummary;
    expect(hits.pillarHitTotal).toBe(10);
    expect(hits.pillarYears.length).toBe(6);
    const y1996 = hits.pillarYears.find((y) => y.year === 1996);
    expect(y1996?.ganZhi).toBe("丙子");
    expect(y1996?.hits.map((h) => h.pillar).sort()).toEqual(["年柱", "月柱"].sort());
    const y1996Month = y1996?.hits.find((h) => h.pillar === "月柱");
    expect(y1996Month?.isTiGang).toBe(true);
    expect(y1996Month?.keDirection).toBe("柱干克流年"); // 壬克丙
    expect(y1996?.hits.find((h) => h.pillar === "年柱")?.keDirection).toBe("流年克柱干"); // 丙克庚
    // 2020 庚子：仅时柱（年干庚同干不克、月干壬生庚不成克）
    const y2020 = hits.pillarYears.find((y) => y.year === 2020);
    expect(y2020?.hits.map((h) => h.pillar)).toEqual(["时柱"]);
    // 提纲 4 年
    const tigang = hits.pillarYears.filter((y) => y.hits.some((h) => h.pillar === "月柱"));
    expect(tigang.map((y) => y.year).sort()).toEqual([1996, 2008, 2056, 2068].sort());
    // 总评统计句
    expect(REPORT.overallAssessment).toContain("冲破提纲多亏父母");
    expect(REPORT.overallAssessment).toContain("其中冲提纲4年");
  });

  it("锁2 单源纯函数 liunianPillarFanyinHits 与引擎层一致（日柱口径不混入）", () => {
    // 1996 丙子 对 1990 盘：年柱+月柱命中
    const hits = liunianPillarFanyinHits("丙", "子", CHART);
    expect(hits.map((h) => h.pillar).sort()).toEqual(["年柱", "月柱"].sort());
    // 2020 庚子：仅时柱
    expect(liunianPillarFanyinHits("庚", "子", CHART).map((h) => h.pillar)).toEqual(["时柱"]);
    // 无冲年：辰年不冲午、无柱干互克 → 空
    expect(liunianPillarFanyinHits("甲", "辰", CHART)).toEqual([]);
    // 引擎 enhancedYearly 与纯函数对拍
    for (const d of REPORT.dayunDetails) {
      for (const y of d.enhancedYearly) {
        const expectHits = liunianPillarFanyinHits(
          y.liunianGanZhi[0], y.liunianGanZhi[1], CHART,
        );
        expect(y.fanyinAnalysis.pillarHits).toEqual(expectHits);
      }
    }
  });

  it("锁3 前端接线：DayunLiunianDetail 四柱警示行 + BaziPanel 汇总行 + 提纲引文", () => {
    const src = SRC();
    expect(src).toContain("B2636：流年对年/月/时柱天克地冲展开（B2628 差距②）");
    // 提纲/冲提纲引文入 CLASSICAL_DB
    expect(src).toContain("keyword: '提纲'");
    expect(src).toContain("冲破提纲，多亏父母，或是刑、或是离异");
    expect(src).toContain("keyword: '冲提纲'");
    const view = VIEW();
    expect(view).toContain("liunianPillarFanyinHits");
    expect(view).toContain("天克地冲（四柱）");
    expect(view).toContain("冲破提纲多亏父母");
    const panel = PANEL();
    // B5303：批次号已从 UI 正文清零（B5266）；锁章节名+联动条件
    expect(panel).toContain("流年对年/月/时柱天克地冲（渊海子平）");
    expect(panel).not.toContain("B2636 接通显示");
    expect(panel).toContain("pillarHitTotal > 0");
  });
});

/** B2638：大运对年/月/时柱天克地冲（detectFanyin 追加四柱注记，B2636 差距②同源语义） */
describe("B2638 大运对年/月/时柱天克地冲", () => {
  it("锁4 实证盘 1978-11-9：大运己巳巳冲亥+己克癸 → 月柱提纲命中，文案含提纲语义", () => {
    const chart = calcBazi1978("1978-11-09 10:00", 116.4, 39.9, "Asia/Shanghai", "男", false);
    expect([chart.year.gan + chart.year.zhi, chart.month.gan + chart.month.zhi,
      chart.day.gan + chart.day.zhi, chart.hour.gan + chart.hour.zhi].join("/")).toBe("戊午/癸亥/乙亥/辛巳");
    const rep = generateFullDayunReport(chart, calculateBaziScoring(chart));
    const hit = rep.dayunDetails.find((d) => d.dayunGanZhi === "己巳" && d.fanyinAnalysis);
    expect(hit).toBeTruthy();
    expect(hit!.fanyinAnalysis).toContain("亦天克地冲月柱（提纲）");
    expect(hit!.fanyinAnalysis).toContain("冲破提纲多亏父母");
  });

  it("锁5 提纲措辞精确性：非月柱命中不带「冲破提纲」；1978-11-9 大运乙丑（丑冲未？无）诚实无注记", () => {
    // 1987-3-9 丁卯/癸卯/丁巳/乙巳 大运辛亥：辛克乙(时干)+亥冲巳(时支) → 时柱命中，无提纲措辞
    const c87 = calcBazi1978("1987-03-09 10:00", 116.4, 39.9, "Asia/Shanghai", "女", false);
    const r87 = generateFullDayunReport(c87, calculateBaziScoring(c87));
    const hit = r87.dayunDetails.find((d) => d.dayunGanZhi === "辛亥" && d.fanyinAnalysis);
    expect(hit).toBeTruthy();
    expect(hit!.fanyinAnalysis).toContain("亦天克地冲时柱");
    expect(hit!.fanyinAnalysis).not.toContain("冲破提纲多亏父母");
    expect(hit!.fanyinAnalysis).toContain("防对应宫位六亲波动");
  });

  it("锁6 措辞规则源锚：detectFanyin 内 B2638 注记与提纲分流逻辑落源", () => {
    const src = SRC_DETAIL();
    expect(src).toContain("B2638：大运对年/月/时柱天克地冲展开");
    expect(src).toContain("月柱（提纲）");
    expect(src).toContain("防对应宫位六亲波动");
  });
});
