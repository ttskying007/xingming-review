/**
 * B341 太微赋/骨随赋断语库对拍测试（ziwei_taiwei_readings.ts）
 *
 * 语料：docs/gj/txt/ziwei_taiwei_gusui_fu.txt（B223 采集自 gushiwen.cn，
 * 含《太微赋第一》+《斗数骨随赋第九》全文）。
 *
 * 审计结论（B341 探针实证）：
 * 1. 零红线——全部 sourceVerification='verified' 的断语 originalText 去标点后
 *    逐字命中语料（升级前 10 条 + 本批升级 3 条 = 13 条）。
 * 2. B341 修正：日月并明/机月同梁/禄权科会 三条逐字命中《斗数骨随赋第九》
 *    原句（L69/75/77）却标 paraphrased——B144 全量降级时的保守误标，升级 verified。
 * 3. 83 条 citation 维持 B144 诚实化（白话转述·非原文 + paraphrased）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine";
import {
  evaluateTaiweiReadings,
  getTaiweiReadingsSummary,
  getAllTaiweiReadingsStatus,
  validateTaiweiCoverage,
  ALL_CLASSICAL_CITATIONS,
} from "../../src/engine/ziwei/ziwei_taiwei_readings";

const CORPUS = readFileSync(
  new URL("../../docs/gj/txt/ziwei_taiwei_gusui_fu.txt", import.meta.url),
  "utf8",
).replace(/[\r\n]/g, "");
// 探针同款规范化：去标点/空白后判断逐字可锚
const norm = (s: unknown) =>
  String(s ?? "").replace(/[，。、；：""''！？\s·（）]/g, "");
const CORPUS_N = norm(CORPUS);

const mk = (lunarYear: number, lunarMonth: number, lunarDay: number, hour: number) =>
  calculateZiweiChart({ lunarYear, lunarMonth, lunarDay, hour, yearGan: "甲", yearZhi: "子", gender: "male" });
const names = (chart: ReturnType<typeof calculateZiweiChart>) =>
  evaluateTaiweiReadings(chart).map((r) => r.name);
const has = (chart: ReturnType<typeof calculateZiweiChart>, name: string) => names(chart).includes(name);

describe("B341 红线：verified 断语必须逐字可锚语料", () => {
  it("全部 verified readings 的 originalText 逐字命中《太微赋/骨随赋》语料", () => {
    const status = getAllTaiweiReadingsStatus({} as never);
    const verified = status.filter((s) => s.reading.sourceVerification === "verified");
    expect(verified.length).toBe(13);
    for (const { reading } of verified) {
      const t = norm(reading.originalText);
      expect(t.length, `${reading.name} 原文为空`).toBeGreaterThan(0);
      expect(
        CORPUS_N.includes(t),
        `${reading.name} originalText「${reading.originalText}」未逐字锚定语料`,
      ).toBe(true);
    }
  });

  it("B341 升级三条：日月并明/机月同梁/禄权科会 = verified 且逐字锚骨随赋", () => {
    const status = getAllTaiweiReadingsStatus({} as never);
    for (const name of ["日月并明", "机月同梁", "禄权科会"]) {
      const r = status.find((s) => s.reading.name === name)!.reading;
      expect(r.sourceVerification, name).toBe("verified");
      expect(r.sourceUrl, name).toContain("wikisource");
      expect(CORPUS_N.includes(norm(r.originalText)), name).toBe(true);
    }
    // 语料直锚：三条原句均在骨随赋段（L69/75/77）
    expect(CORPUS).toContain("科权禄拱名誉昭彰，武曲庙垣威名赫奕");
    expect(CORPUS).toContain("科权对拱跃三汲于禹门，日月并明佐九重于尧殿");
    expect(CORPUS).toContain("七杀破军宜出外，机月同梁作吏人");
  });

  it("经典断语 originalText 语料直锚（太微赋核心句）", () => {
    expect(CORPUS).toContain("入庙为奇，失度为虚");
    expect(CORPUS).toContain("辅弼夹帝为上品");
    expect(CORPUS).toContain("桃花犯主为至淫");
    expect(CORPUS).toContain("禄逢冲破，吉处藏凶");
    expect(CORPUS).toContain("马遇空亡，终身奔走");
    expect(CORPUS).toContain("七杀廉贞同位，路上埋尸");
    expect(CORPUS).toContain("马头带剑，镇卫边疆");
    expect(CORPUS).toContain("禄文拱命，贵而且贤");
    expect(CORPUS).toContain("魁钺同行，位居台辅");
    expect(CORPUS).toContain("善荫朝纲，仁慈之长");
    expect(CORPUS).toContain("破军暗曜同乡，水中作冢");
    expect(CORPUS).toContain("太阳居午，谓之日丽中天");
  });
});

describe("B341 B144 诚实化共存：83 条 citation 维持 paraphrased", () => {
  it("ALL_CLASSICAL_CITATIONS=83 条且全部白话转述标注", () => {
    expect(ALL_CLASSICAL_CITATIONS.length).toBe(83);
    for (const c of ALL_CLASSICAL_CITATIONS) {
      expect(c.source).toContain("白话转述·非原文");
      expect(c.sourceVerification).toBe("paraphrased");
    }
  });

  it("citation 逐字命中语料的 8 条不被误标 verified（维持 B144 保守标注，原样引用另建表）", () => {
    // 这 8 条文本层逐字命中，但 B144 判定整体为转述库；升级属行为变更须人工校勘
    const anchored = ALL_CLASSICAL_CITATIONS.filter((c) => CORPUS_N.includes(norm(c.text)));
    expect(anchored.map((c) => c.text)).toEqual([
      "魁钺同行，位居台辅",
      "科权禄拱名誉昭彰",
      "紫微天府，全依辅弼之功",
      "七杀朝斗，爵禄荣昌",
      "日月并明，佐九重于尧殿",
      "善荫朝纲，仁慈之长",
      "破军暗曜同乡，水中作冢",
      "马头带剑，镇卫边疆",
    ]);
  });
});

describe("B341 check() 触发逻辑真盘对拍", () => {
  it("太阳居午（verified）：甲子年正月十六辰时，太阳独坐午宫入命", () => {
    const chart = mk(1984, 1, 16, 8);
    expect(chart.palaces[chart.mingGong].dizhi).toBe("午");
    expect(chart.palaces[chart.mingGong].mainStars).toContain("太阳");
    expect(has(chart, "太阳居午")).toBe(true);
  });

  it("月朗天门：太阴在亥庙旺坐命（同日寅时）", () => {
    const chart = mk(1984, 1, 16, 3);
    expect(chart.palaces[chart.mingGong].dizhi).toBe("亥");
    expect(has(chart, "月朗天门")).toBe(true);
    expect(has(chart, "日月并明")).toBe(true);
  });

  it("石中隐玉：巨门在子旺位坐命（正月十三丑时）", () => {
    const chart = mk(1984, 1, 13, 2);
    expect(chart.palaces[chart.mingGong].dizhi).toBe("子");
    expect(has(chart, "石中隐玉")).toBe(true);
  });

  it("机月同梁（B341 升级条目）：甲子年正月初一寅时四星会命三方", () => {
    expect(has(mk(1984, 1, 1, 2), "机月同梁")).toBe(true);
  });

  it("日月反背：太阳太阴皆陷（正月初一丑时）触发凶断", () => {
    const chart = mk(1984, 1, 1, 1);
    expect(has(chart, "日月反背")).toBe(true);
    const r = evaluateTaiweiReadings(chart).find((x) => x.name === "日月反背")!;
    expect(r.effect).toBe("inauspicious");
    expect(r.score).toBeLessThan(0);
  });

  it("命宫空亡：命宫无主星借对宫论断（正月初一子时）", () => {
    const chart = mk(1984, 1, 1, 0);
    expect(chart.palaces[chart.mingGong].mainStars.length).toBe(0);
    expect(has(chart, "命宫空亡")).toBe(true);
  });

  it("紫微居午：无煞凑位（二月初一巳时）触发帝座格", () => {
    const chart = mk(1984, 2, 1, 9);
    expect(chart.palaces[chart.mingGong].mainStars).toEqual(["紫微"]);
    expect(has(chart, "紫微居午")).toBe(true);
  });

  it("B338 盘回归：庚午年三月十五午时恰触发 4 条，summary 总分 30", () => {
    const chart = calculateZiweiChart({ lunarYear: 1990, lunarMonth: 3, lunarDay: 15, hour: 6, yearGan: "庚", yearZhi: "午", gender: "male" });
    expect(names(chart)).toEqual(["破军耗星", "文昌文曲", "杀破狼会", "文星拱命"]);
    const summary = getTaiweiReadingsSummary(chart);
    expect(summary).toContain("共4条");
    expect(summary).toContain("综合分：30");
  });
});

describe("B341 结构不变量与鲁棒性", () => {
  it("36 条断语：吉 23 / 凶 9 / 平 4，10 个分类", () => {
    const cov = validateTaiweiCoverage();
    expect(cov.total).toBe(36);
    expect(cov.auspicious).toBe(23);
    expect(cov.inauspicious).toBe(9);
    expect(cov.neutral).toBe(4);
    expect(cov.categories.length).toBe(10);
  });

  it("144 盘枚举：evaluateTaiweiReadings 零异常", () => {
    let err = 0;
    for (let m = 1; m <= 12; m++) {
      for (let h = 0; h < 12; h++) {
        try {
          evaluateTaiweiReadings(mk(1984, m, 1, h));
        } catch {
          err++;
        }
      }
    }
    expect(err).toBe(0);
  });

  it("空盘对象：check 异常被吞、getAllTaiweiReadingsStatus 不抛出", () => {
    expect(() => getAllTaiweiReadingsStatus({} as never)).not.toThrow();
    const status = getAllTaiweiReadingsStatus({} as never);
    expect(status.length).toBe(36);
    expect(status.every((s) => typeof s.triggered === "boolean")).toBe(true);
  });
});
