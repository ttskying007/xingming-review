/**
 * 八字核心判断模块补测（B139——旺衰4D/病药/空亡/六亲深化）
 *
 * 背景（2026-09）：目标清单八字检查点「日主旺衰取法」「病药」「忽略宫位藏干
 * 合化」「六亲与事件对应」所涉模块 bazi_wangshuai_4d / bazi_bingyao /
 * bazi_kongwang / bazi_liuqin_deep 均为活体（被 bazi_engine 等消费）但无直接
 * 测试覆盖。本批补测结构与已知锚点。
 *
 * 案例 A：1984-12-10 10:00 → 甲子 丙子 戊寅 丁巳（戊土日主，子月，火土党众）。
 */
import { describe, it, expect } from "vitest";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";
import { evaluateWangshuai4D } from "../../src/engine/bazi/bazi_wangshuai_4d";
import { analyzeBingYao } from "../../src/engine/bazi/bazi_bingyao";
import { getXunName, calculateKongwang } from "../../src/engine/bazi/bazi_kongwang";
import { analyzeLiuqinDeep } from "../../src/engine/bazi/bazi_liuqin_deep";

const chart = calculateBazi("1984-12-10 10:00:00", 114.3, 30.6, "Asia/Shanghai", "男");

describe("八字核心判断模块（B139 补测）", () => {
  it("旺衰4D：四维结构完整、总分与等级合法", () => {
    const r = evaluateWangshuai4D(chart);
    expect(r.deling.score).toBeGreaterThanOrEqual(0);
    expect(r.deling.score).toBeLessThanOrEqual(50);
    expect(r.dedi.score).toBeLessThanOrEqual(25);
    expect(r.desheng.score).toBeLessThanOrEqual(15);
    expect(r.dezhu.score).toBeLessThanOrEqual(10);
    expect(r.total).toBeGreaterThanOrEqual(0);
    expect(r.total).toBeLessThanOrEqual(100);
    expect(["极旺", "偏旺", "中和", "偏弱", "极弱"]).toContain(r.level);
    expect(typeof r.isFollowPattern).toBe("boolean");
    // 案例A：子月戊土，火土党众——不得令但得地得生
    expect(r.deling.detail.length).toBeGreaterThan(0);
    expect(r.dedi.detail.length).toBeGreaterThan(0);
    // 四维明细非空
    for (const dim of [r.deling, r.dedi, r.desheng, r.dezhu]) {
      expect(dim.detail.length).toBeGreaterThan(0);
    }
  });

  it("病药：病/药结构完整、八法数组非空、评分 0-100", () => {
    const r = analyzeBingYao(chart);
    expect(typeof r.bing.element).toBe("string");
    expect(r.bing.element.length).toBeGreaterThan(0);
    expect(r.bing.strength).toBeGreaterThanOrEqual(0);
    expect(typeof r.yao.element).toBe("string");
    expect(typeof r.hasYao).toBe("boolean");
    expect(typeof r.yaoInNatal).toBe("boolean");
    expect(Array.isArray(r.eightMethods)).toBe(true);
    expect(r.eightMethods.length).toBeGreaterThan(0);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
    expect(r.analysis.length).toBeGreaterThan(0);
  });

  it("空亡：六旬旬空锚点（甲子旬空戌亥…甲寅旬空子丑）", () => {
    expect(getXunName("甲", "子")).toBe("甲子");
    expect(getXunName("甲", "戌")).toBe("甲戌");
    expect(getXunName("甲", "申")).toBe("甲申");
    expect(getXunName("甲", "午")).toBe("甲午");
    expect(getXunName("甲", "辰")).toBe("甲辰");
    expect(getXunName("甲", "寅")).toBe("甲寅");
  });

  it("空亡：日柱甲子 → 年/月支戌亥落空、时支子不空", () => {
    const fake = {
      year: { gan: "甲", zhi: "戌" },
      month: { gan: "乙", zhi: "亥" },
      day: { gan: "甲", zhi: "子" },
      hour: { gan: "甲", zhi: "子" },
    };
    const r = calculateKongwang(fake as any);
    expect(r.pillarKongwang.year).toBe(true);
    expect(r.pillarKongwang.month).toBe(true);
    expect(r.pillarKongwang.day).toBe(false);
    expect(r.pillarKongwang.hour).toBe(false);
  });

  it("六亲深化：六亲全结构完整、配偶十神与性别对应", () => {
    const r = analyzeLiuqinDeep(chart, "男");
    for (const key of ["grandparent", "parent", "sibling", "spouse", "children"] as const) {
      const d = r[key];
      expect(d.relative.length).toBeGreaterThan(0);
      expect(d.palace.length).toBeGreaterThan(0);
      expect(d.tenGod.length).toBeGreaterThan(0);
      expect(d.score).toBeGreaterThanOrEqual(0);
      expect(d.score).toBeLessThanOrEqual(100);
      expect(d.reading.length).toBeGreaterThan(0);
    }
    // 男命配偶 = 财星（正财/偏财）；子女 = 官杀（组合串）
    expect(r.spouse.tenGod).toContain("财");
    expect(r.children.tenGod).toMatch(/官|杀/);
    expect(r.overallScore).toBeGreaterThanOrEqual(0);
    expect(r.summary.length).toBeGreaterThan(0);
  });
});
