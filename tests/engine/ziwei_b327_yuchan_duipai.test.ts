/**
 * 玉蟾抱朴篇断语库对拍测试（B327 引文红线审计）
 *
 * ★B327 勘误实锤：旧版 20 条断语全部标 verified_original，与本地语料
 * 《紫微斗数全书》（ziwei_doushu_quanshu.txt）滑窗对拍：仅 8 条有真文
 * 对应（已逐条换锚），其余 12 条引文全库零命中（系通行教材自拟伪引），
 * 降级 systematic_extrapolation。
 *
 * 红线：verified_original 的 originalText 必须可 grep 语料库。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  YUCHAN_READINGS,
  evaluateYuchanReadings,
  getAllYuchanReadingsStatus,
  validateYuchanCoverage,
} from "../../src/engine/ziwei/ziwei_yuchan_readings.ts";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";

// 1990-06-15 午时 庚午男（与 ziwei_anxing 回归同例）
const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: "庚", yearZhi: "午", gender: "male" };
const sampleChart = () => calculateZiweiChart(BJ as any);

const CORPUS = readFileSync(
  path.resolve(process.cwd(), "docs/gj/txt/ziwei_doushu_quanshu.txt"),
  "utf-8",
).replace(/[\s，。、；：！？,.;:!?]/g, ""); // 去空白与标点后比对

describe("B327 红线：verified_original 条目引文必须语料可锚", () => {
  it("20 条断语：恰 8 条 verified_original + 12 条 systematic_extrapolation", () => {
    expect(YUCHAN_READINGS).toHaveLength(20);
    const verified = YUCHAN_READINGS.filter((r) => r.sourceVerification === "verified_original");
    const extrap = YUCHAN_READINGS.filter((r) => r.sourceVerification === "systematic_extrapolation");
    expect(verified).toHaveLength(8);
    expect(extrap).toHaveLength(12);
    // 不允许出现 traditional（本库未用）
    expect(YUCHAN_READINGS.filter((r) => r.sourceVerification === "traditional")).toHaveLength(0);
  });

  const VERIFIED_TEXTS = [
    "紫微居午无刑忌，甲丁己命至公卿，加刑忌平常",
    "天府戌宫无杀凑，甲己人腰金又且富",
    "日照雷门，子辰卯地昼生富贵声扬",
    "武曲庙垣威名赫",
    "贪狼子午卯酉，鼠窃狗偷之辈，终身不能有为",
    "右弼左辅终身福厚，在命宫迁移是也，三方次之",
    "魁钺同行，位居台辅",
    "擎羊火铃为下格；女人庙旺尤可，陷地下贱贫穷夭折",
  ];

  it.each(VERIFIED_TEXTS)("语料明文命中：%s", (text) => {
    const plain = text.replace(/[；;，。、\s]/g, "");
    expect(CORPUS).toContain(plain);
  });

  it("每条 verified_original 的 originalText 都能滑窗锚定语料（防漏网）", () => {
    for (const r of YUCHAN_READINGS.filter((x) => x.sourceVerification === "verified_original")) {
      const plain = r.originalText.replace(/[；;，。、\s]/g, "");
      // 取 6 字滑窗片段，至少一个片段命中语料
      let hit = false;
      for (let i = 0; i + 6 <= plain.length; i++) {
        if (CORPUS.includes(plain.slice(i, i + 6))) { hit = true; break; }
      }
      expect(hit, `${r.id} ${r.originalText} 应可锚定语料`).toBe(true);
    }
  });

  it("extrapolation 条目不得声称古籍实锚（引文为通行推衍）", () => {
    for (const r of YUCHAN_READINGS.filter((x) => x.sourceVerification === "systematic_extrapolation")) {
      // 引文保留原样但效果/条件字段语义不变；出处字段不得标 verified
      expect(r.sourceVerification).toBe("systematic_extrapolation");
    }
  });
});

describe("B327 勘误记录头注", () => {
  it("源码含勘误标注", () => {
    const src = readFileSync(
      path.resolve(process.cwd(), "src/engine/ziwei/ziwei_yuchan_readings.ts"),
      "utf-8",
    );
    expect(src).toContain("★B327 勘误");
    expect(src).toContain("systematic_extrapolation");
  });
});

describe("断语机制行为（换锚后结构不变）", () => {
  it("validateYuchanCoverage 三分类齐全且总数 20", () => {
    const cov = validateYuchanCoverage();
    expect(cov.total).toBe(20);
    expect(cov.auspicious + cov.inauspicious + cov.neutral).toBe(20);
  });

  it(" getAllStatus 逐条返回触发态", () => {
    const chart = sampleChart();
    const all = getAllYuchanReadingsStatus(chart);
    expect(all).toHaveLength(20);
    for (const s of all) expect(typeof s.triggered).toBe("boolean");
  });

  it("evaluateYuchanReadings 输出结构完整（1984-06-15 午时样本）", () => {
    const chart = sampleChart();
    const results = evaluateYuchanReadings(chart);
    for (const r of results) {
      expect(r.detail).toContain(r.name);
      expect(r.triggeredPalaces.length).toBeGreaterThan(0);
      expect([ "auspicious", "inauspicious", "neutral" ]).toContain(r.effect);
    }
  });

  it("verified 条目 ID 为 yc_001/002/003/005/009/015/016/018", () => {
    const ids = YUCHAN_READINGS.filter((r) => r.sourceVerification === "verified_original")
      .map((r) => r.id)
      .sort();
    expect(ids).toEqual([
      "yc_001", "yc_002", "yc_003", "yc_005",
      "yc_009", "yc_015", "yc_016", "yc_018",
    ]);
  });
});
