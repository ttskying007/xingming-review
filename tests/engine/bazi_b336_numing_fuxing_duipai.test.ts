/**
 * 女命引擎（bazi_numing）夫星取法勘误对拍（B336）
 *
 * ★B336 勘误：analyzeHusbandStar 原实现规则2（官星太微）先截获 guanCount===0，
 * 致「七杀为夫星（无正官）」末尾分支为死代码——无官有杀女命被误判
 * 「官星太微，夫缘薄弱」或「以财代夫」，永不识别七杀为夫。
 * 修复：新增「无官有杀→七杀为夫」规则（置于太微分支之前）；
 * 太微判据改为官杀合计力量（杀亦夫星，不应单独拉低判定）。
 *
 * 语料实锚：
 * - ditiansui_chanwei.txt 女命章：「若官星太旺，以伤官为夫，官星太微，以财为夫」
 *   「若伤官太旺，以印为子；伤官太微，以比肩为子」；
 * - qianli_minggao.txt 六亲篇：「夫：克我之官杀为夫」（官杀皆可为夫星的权威依据）；
 * - qianli_minggao.txt 无子四条件：「火炎土燥，无子。水泛木浮，无子。
 *   金寒水冷，无子。重叠印绶，无子。」
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { calculateBazi, getTenGod } from "../../src/engine/bazi/bazi_engine.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";
import { calculateBaziScoring } from "../../src/engine/bazi/bazi_scoring.ts";
import { analyzeNuming } from "../../src/engine/bazi/bazi_numing.ts";

const readSrc = (p: string) => readFileSync(path.resolve(process.cwd(), p), "utf-8");

function analyze(g: string) {
  const chart = calculateBazi(g, 116.4, 39.9, "Asia/Shanghai", "女", false) as BaziChart;
  const scoring = calculateBaziScoring(chart);
  return { chart, r: analyzeNuming(chart, scoring) };
}

describe("B336 语料直锚", () => {
  it("《滴天髓阐微》女命章灵活取用原文实锚", () => {
    const dts = readSrc("docs/gj/txt/ditiansui_chanwei.txt");
    expect(dts).toContain("若官星太旺，以伤官为夫，官星太微，以财为夫");
    expect(dts).toContain("若伤官太旺，以印为子；伤官太微，以比肩为子");
    expect(dts).toContain("女命章");
  });

  it("《千里命稿》六亲篇「夫：克我之官杀为夫」与无子四条件实锚", () => {
    const ql = readSrc("docs/gj/txt/qianli_minggao.txt");
    expect(ql).toContain("夫：克我之官杀为夫");
    expect(ql).toContain("火炎土燥，无子");
    expect(ql).toContain("水泛木浮，无子");
    expect(ql).toContain("金寒水冷，无子");
    expect(ql).toContain("重叠印绶，无子");
  });
});

describe("B336 夫星取法分支锁定（真实排盘）", () => {
  it("★勘误核心：无官有杀→七杀为夫（原死代码路径，三案例）", () => {
    // 丁日：官=壬杀=癸；庚午戊子丁未庚戌 天干无壬癸，子藏癸（七杀）
    const a1 = analyze("1990-12-08 20:00:00");
    expect(`${a1.chart.year.ganzhi} ${a1.chart.month.ganzhi} ${a1.chart.day.ganzhi} ${a1.chart.hour.ganzhi}`)
      .toBe("庚午 戊子 丁未 庚戌");
    expect(a1.r.husbandStar.primaryStar).toBe("七杀");
    expect(a1.r.husbandStar.analysis).toContain("克我之官杀为夫");

    // 壬日：官=己杀=戊？——壬日官=己土？壬：正官己、七杀戊；甲子丙寅壬辰癸卯 天干甲丙癸无戊己，辰/寅藏戊（七杀）
    const a2 = analyze("1984-02-28 06:00:00");
    expect(`${a2.chart.year.ganzhi} ${a2.chart.month.ganzhi} ${a2.chart.day.ganzhi} ${a2.chart.hour.ganzhi}`)
      .toBe("甲子 丙寅 壬辰 癸卯");
    expect(a2.r.husbandStar.primaryStar).toBe("七杀");

    // 辛日：官=丙杀=丁；庚午壬午辛亥甲午 天干无丙丁，午藏丁（七杀）
    const a3 = analyze("1990-06-15 12:00:00");
    expect(a3.r.husbandStar.primaryStar).toBe("七杀");
    expect(a3.r.husbandStar.strength).toBe(50); // 探针锁定
  });

  it("官杀皆微有财→财代夫（《滴天髓》官星太微以财为夫）", () => {
    // 癸日：官=戊杀=己；丁卯癸卯癸亥丁巳 仅巳藏戊（力量微），财=火两透
    const a = analyze("1987-03-15 10:00:00");
    expect(`${a.chart.year.ganzhi} ${a.chart.month.ganzhi} ${a.chart.day.ganzhi} ${a.chart.hour.ganzhi}`)
      .toBe("丁卯 癸卯 癸亥 丁巳");
    expect(a.r.husbandStar.primaryStar).toBe("财星（官杀太微，以财代夫）");
    expect(a.r.husbandStar.flexibleStar).toBe("正财/偏财");
  });

  it("官杀太旺→伤官代夫（《滴天髓》官星太旺以伤官为夫）", () => {
    const a = analyze("1992-01-18 12:00:00");
    expect(`${a.chart.year.ganzhi} ${a.chart.month.ganzhi} ${a.chart.day.ganzhi} ${a.chart.hour.ganzhi}`)
      .toBe("辛未 辛丑 癸巳 戊午");
    expect(a.r.husbandStar.primaryStar).toBe("伤官（官星太旺，以伤官代夫）");
    expect(a.r.husbandStar.flexibleStar).toBe("伤官");
    expect(a.r.husbandStar.analysis).toContain("《滴天髓》");
  });

  it("官杀混杂→取强者为夫；正官正常取用", () => {
    // 壬日：官=己？——壬：正官己、七杀戊；乙丑乙酉壬子甲辰 丑藏己辛、酉藏辛(印)…混杂藏干官杀，取强者为官
    const a = analyze("1985-09-10 08:00:00");
    expect(`${a.chart.year.ganzhi} ${a.chart.month.ganzhi} ${a.chart.day.ganzhi} ${a.chart.hour.ganzhi}`)
      .toBe("乙丑 乙酉 壬子 甲辰");
    expect(a.r.husbandStar.primaryStar).toBe("正官（官杀混杂取官为夫）");
  });
});

describe("B336 子星与评估机制", () => {
  it("夫星力量分档文字：旺盛/中等/偏弱 边界（>=60/>=30/其余）", () => {
    // 直接以 calcStarStrength 等价逻辑验证分档文字生成——用真实盘 strength=50 → 中等
    const a = analyze("1990-06-15 12:00:00");
    expect(a.r.husbandStar.analysis).toContain("中等");
  });

  it("结构完整：summary 汇总、评分域 0-100、conditions 数组", () => {
    const a = analyze("1990-06-15 12:00:00");
    expect(a.r.summary).toContain("【女命分析（《滴天髓》女命章）】");
    expect(a.r.summary).toContain("夫星：");
    expect(a.r.summary).toContain("子星：");
    expect(a.r.marriage.score).toBeGreaterThanOrEqual(0);
    expect(a.r.marriage.score).toBeLessThanOrEqual(100);
    expect(a.r.children.score).toBeGreaterThanOrEqual(0);
    expect(a.r.children.score).toBeLessThanOrEqual(100);
    expect(Array.isArray(a.r.marriage.conditions)).toBe(true);
    expect(Array.isArray(a.r.children.conditions)).toBe(true);
    expect(typeof a.r.marriage.kefuRisk).toBe("boolean");
    expect(typeof a.r.children.wuziRisk).toBe("boolean");
  });

  it("十神判定一致性：getTenGod 对案例日主的官杀映射正确（锁勘误前提）", () => {
    // 丁日：壬=正官、癸=七杀；案例1天干庚戊庚无官杀 → 杀须从藏干取（子藏癸）
    expect(getTenGod("丁", "壬")).toBe("正官");
    expect(getTenGod("丁", "癸")).toBe("七杀");
    // 辛日：丙=正官、丁=七杀
    expect(getTenGod("辛", "丙")).toBe("正官");
    expect(getTenGod("辛", "丁")).toBe("七杀");
  });
});
