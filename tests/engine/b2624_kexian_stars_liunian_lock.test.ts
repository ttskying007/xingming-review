import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { generateAstroChart } from "../../src/engine/processor_natal.ts";
import { analyzeQizhengLiunianYear } from "../../src/engine/qizheng/qizheng_liunian_engine.ts";

const SRC = () => readFileSync("src/engine/qizheng/qizheng_liunian_engine.ts", "utf-8");
const PANEL = () => readFileSync("src/components/visualizations/QizhengLiunianPanel.tsx", "utf-8");

/** 标准盘（复用 b2611 同款）：1990-07-14 14:00 上海 */
const CHART = generateAstroChart("1990-07-14 14:00:00", 121.5, 31.2, {}, "Asia/Shanghai", "女", "未婚");

const YEARS = Array.from({ length: 24 }, (_, i) => 2022 + i);

describe("B2624 克限之星临限注记", () => {
  it("① 引擎实装：24 年窗 hitCount≥1（高频事件）+ 契约（stars≥1+palace=限度宫+note 锚）", () => {
    let hitCount = 0;
    for (const y of YEARS) {
      const r = analyzeQizhengLiunianYear(CHART, y);
      const ks = r?.keXianStars;
      if (ks) {
        hitCount++;
        expect(ks.stars.length, `year=${y}`).toBeGreaterThanOrEqual(1);
        expect(ks.palace, `year=${y}`).toBe(r!.limitPalace);
        expect(ks.note, `year=${y}`).toContain("克限之星");
        expect(ks.note, `year=${y}`).toContain("L1096");
        expect(ks.note, `year=${y}`).toContain(ks.stars[0]);
        expect(ks.note, `year=${y}`).toContain(`限主${ks.limitRuler}属${ks.limitElement}`);
      }
    }
    expect(hitCount, `24 年窗克限之星临限命中数=${hitCount}（高频，登记用）`).toBeGreaterThanOrEqual(1);
  });

  it("② 契约与诚实登记：字段声明+克方视角口径源码锚+不改评分锚", () => {
    const src = SRC();
    expect(src).toContain("keXianStars?: { stars: string[]; limitRuler: string; limitElement: string; palace: string; note: string };");
    expect(src).toContain("B2624 克限之星临限注记（L1096 同段：「杀星不宜作党……但逢克限之星，便是兴灾之日。");
    expect(src).toContain("ELEMENT_OVERCOMES_MAP[se] === limitElementX"); // 克方视角几何
    expect(src).toContain("natal 难星集补入"); // 并集诚实标注
    expect(src).toContain("只记位不改评分（克限单星评分已由洞微忌星/八煞等既有规则承担，与 B2618 同理）");
  });

  it("③ B2625 前端直注：流年详情卡 keXianStars 条件渲染第五行", () => {
    const p = PANEL();
    expect(p).toContain("B2625：克限之星临限直注");
    expect(p).toContain("selected.keXianStars && (");
    expect(p).toContain("{selected.keXianStars.note}");
  });
});
