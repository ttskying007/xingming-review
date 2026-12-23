/**
 * 「食神得地」操作化测试（线 4 / 八字生育类口径收口）
 *
 * 古籍依据：
 * - 《三命通会·论子息》女命取食神为子、伤官为女；男命以官杀为子
 * - 《四言独步》「食神有气胜财官」
 * - 《子平真诠·论食神》食神喜生旺、忌枭神夺食
 */
import { describe, it, expect } from "vitest";
import { evaluateShishenDedi } from "../../src/engine/bazi/shishen_dedi.ts";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";
import { evaluateChildrenFertility } from "../../src/engine/children_fertility_engine.ts";

// 固定命例：1990-08-20 12:00 杭州（女）
function chartFemale() {
  return calculateBazi("1990-08-20 12:00", 120.15, 30.28, "Asia/Shanghai", "女", false);
}
// 1984-06-15 12:00（男）
function chartMale() {
  return calculateBazi("1984-06-15 12:00", 114.3, 30.6, "Asia/Shanghai", "男", false);
}

describe("食神得地·子星取法", () => {
  it("女命子星 = 食神（主）/伤官（次）", () => {
    const r = evaluateShishenDedi(chartFemale(), "女");
    expect(r.starGans.length).toBeGreaterThanOrEqual(2);
    // 十神取法与日主匹配：不混入官杀/财印
    expect(r.evidences[0]).toContain("食神为子");
  });

  it("男命子星 = 正官（主）/七杀（次）", () => {
    const r = evaluateShishenDedi(chartMale(), "男");
    expect(r.evidences[0]).toContain("官杀为子");
  });
});

describe("食神得地·分档判定", () => {
  it("三档互斥完备，输出含通根/透干明细", () => {
    for (const chart of [chartFemale(), chartMale()]) {
      for (const sex of ["男", "女"]) {
        const r = evaluateShishenDedi(chart, sex);
        expect(["dedi", "youqi", "shidi"]).toContain(r.level);
        expect(typeof r.rootInMonth).toBe("boolean");
        expect(Array.isArray(r.evidences)).toBe(true);
        // 通根明细与判定自洽：dedi 必有根，shidi 必无根
        if (r.level === "dedi") expect(r.roots.length).toBeGreaterThan(0);
        if (r.level === "shidi") expect(r.roots.length).toBe(0);
      }
    }
  });

  it("枭神夺食降档：食神与偏印并透时 dedi→youqi", () => {
    // 构造验证：直接检查降档逻辑自洽（女命偏印透干标志）
    const r = evaluateShishenDedi(chartFemale(), "女");
    if (r.xiaoDuoShi) {
      // 若本例偏印透干，则不允许停在最高档
      expect(r.level).not.toBe("dedi");
      expect(r.evidences.some(e => e.includes("枭神夺食"))).toBe(true);
    } else {
      expect(r.evidences.some(e => e.includes("枭神夺食"))).toBe(false);
    }
  });
});

describe("生育引擎接入", () => {
  it("证据链含食神得地分档结论，bestWindows 不再含伪日历年份", () => {
    const chart = chartFemale();
    const bazi = chart as any;
    const result = evaluateChildrenFertility(
      { palaces: {}, stars: {} } as any,
      bazi,
      { sex: "女" } as any,
    );
    expect(result.evidenceChain.some(e => e.includes("食神得地") && e.includes("判定"))).toBe(true);
    for (const w of result.bestWindows) {
      // 诚实化：不得出现 new Date() 推出的具体年份承诺（20xx年）
      expect(w).not.toMatch(/^\d{4}年/);
    }
    expect(result.conceptionSignal).toBeGreaterThanOrEqual(10);
    expect(result.conceptionSignal).toBeLessThanOrEqual(100);
  });
});
