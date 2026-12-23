/**
 * B154 三车一览·卷八 古法断语对拍测试
 * 向量：《三车一览·卷八》自带三古例（石崇/陶朱/猗顿）——古籍原文即黄金标准，
 *       测试值为人工逐字推演所得（校勘记录见 docs/古籍候选规则校勘报告_B154_20260903.md）。
 * 诚实化：断语引擎不做权重评分，测试只验证结构化判定与引证完整。
 */
import { describe, it, expect } from "vitest";
import { analyzeGufaFuming, analyzeGufaFemale } from "../../src/engine/bazi/gufa_fuming.ts";
import type { GufaChart } from "../../src/engine/bazi/gufa_fuming.ts";
import { NAYIN_MAP } from "../../src/engine/bazi/ganzhi.ts";

function mk(year: string, month: string, day: string, hour: string): GufaChart {
  const p = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz, nayin: NAYIN_MAP[gz] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) };
}

describe("B154 三车一览·论富命 三古例对拍", () => {
  it("石崇：己卯 壬申 丙申 壬辰 → 巨富（财命有气，无破库）", () => {
    const r = analyzeGufaFuming(mk("己卯", "壬申", "丙申", "壬辰"));
    // 原文：己生人用壬为天财；己土壬水皆生于申库于辰；纳音土用水财，水生申库辰 → 财命有气
    const tiancai = r.caiChecks.find((c) => c.source.startsWith("天财"));
    expect(tiancai?.element).toBe("水");
    expect(tiancai?.stemsOnChart).toContain("壬");
    expect(tiancai?.dayStage).toBe("长生"); // 财水在申
    expect(tiancai?.hourStage).toBe("墓");   // 财水在辰
    expect(r.poKu).toBeNull();
    expect(r.level).toBe("巨富");
  });

  it("陶朱公：丙寅 己亥 庚申 辛巳 → 巨富（寅申冲仅警示不降级）", () => {
    const r = analyzeGufaFuming(mk("丙寅", "己亥", "庚申", "辛巳"));
    // 原文：丙用庚辛金天财，金临官在申长生在巳；纳音火用辛巳金为财 → 财命有气
    const tiancai = r.caiChecks.find((c) => c.source.startsWith("天财"));
    expect(tiancai?.element).toBe("金");
    expect(tiancai?.dayStage).toBe("临官"); // 金在申
    expect(tiancai?.hourStage).toBe("长生"); // 金在巳
    expect(r.poCai).not.toBeNull(); // 寅申冲（金长生申逢寅冲）
    expect(r.level).toBe("巨富");   // 原文断"可为敌国富"——校勘定案：破财不降级
    expect(r.caveats.join()).toContain("破财警示");
  });

  it("猗顿：壬辰 戊申 甲戌 丙寅 → 富而先盛后替（辰戌破库+寅申破财）", () => {
    const r = analyzeGufaFuming(mk("壬辰", "戊申", "甲戌", "丙寅"));
    // 原文：壬用丙火天财，火生寅库戌；辰戌相冲谓之破库，寅申相冲谓之破财
    const tiancai = r.caiChecks.find((c) => c.source.startsWith("天财"));
    expect(tiancai?.element).toBe("火");
    expect(tiancai?.dayStage).toBe("墓");    // 火在戌
    expect(tiancai?.hourStage).toBe("长生"); // 火在寅
    expect(r.poKu).not.toBeNull();
    expect(r.poKu?.zhi).toBe("戌");
    expect(r.poKu?.chong).toBe("辰");
    expect(r.level).toBe("富而先盛后替");
    expect(r.caveats.join()).toContain("破库");
  });

  it("财绝命衰反例：庚午 庚午 庚午 庚午（金命无木财无生旺）→ 不主富", () => {
    const r = analyzeGufaFuming(mk("庚午", "庚午", "庚午", "庚午"));
    const mucai = r.caiChecks.filter((c) => c.element === "木");
    expect(mucai.length).toBeGreaterThan(0);
    expect(mucai.every((c) => !c.youQi)).toBe(true);   // 木在午=死、在午=死
    expect(mucai.every((c) => c.stemsOnChart.length === 0)).toBe(true);
    expect(r.level).toBe("不主富");
  });

  it("中等富：三合成局路径（壬午 壬子 壬寅 壬戌 水命，财为火局寅午戌全见而天干不透）", () => {
    const r = analyzeGufaFuming(mk("壬午", "壬子", "壬寅", "壬戌"));
    expect(r.caiChecks.some((c) => c.element === "火")).toBe(true);
    expect(r.sanheJuYouQi).toBe(true);
    expect(r.level).toBe("中等富");
  });
});

describe("B154 三车一览·推阴人命吉凶 合成盘对拍", () => {
  it("桃花刹+贵人丛杂叠加盘", () => {
    // 卯年桃花位在子：两子齐见
    const r = analyzeGufaFemale(mk("乙卯", "丙子", "甲子", "甲戌"));
    const taohua = r.checks.find((c) => c.rule === "桃花刹");
    expect(taohua?.hit).toBe(true);
    // 乙年干贵在子申：双子即贵人丛杂
    const guiren = r.checks.find((c) => c.rule === "贵人丛杂");
    expect(guiren?.hit).toBe(true);
    expect(r.hits).toContain("桃花刹");
  });

  it("双鸳合：乙卯 庚辰 乙未 庚午 → 乙庚两两对合", () => {
    const r = analyzeGufaFemale(mk("乙卯", "庚辰", "乙未", "庚午"));
    const shuangyuan = r.checks.find((c) => c.rule === "双鸳合");
    expect(shuangyuan?.hit).toBe(true);
    expect(shuangyuan?.decisive).toBe(true);
  });

  it("朝元羊刃：卯年见甲日（原文唯一明示例）", () => {
    const r = analyzeGufaFemale(mk("癸卯", "丙寅", "甲申", "辛未"));
    const chaoyuan = r.checks.find((c) => c.rule === "朝元羊刃");
    expect(chaoyuan?.hit).toBe(true);
  });

  it("存疑条目诚实化：decisive=false 不入 hits", () => {
    const r = analyzeGufaFemale(mk("甲子", "甲戌", "辛巳", "丁卯"));
    const doubtful = r.checks.filter((c) => !c.decisive);
    expect(doubtful.length).toBeGreaterThanOrEqual(3); // 阴干变体+带禄生旺+临官帝旺全
    expect(doubtful.every((c) => !c.hit)).toBe(true);
    expect(r.hits).not.toContain("带禄入生旺（《神白经》）");
    expect(r.scoringNote).toContain("权重");
  });

  it("干净盘：无触发", () => {
    const r = analyzeGufaFemale(mk("甲子", "甲戌", "辛巳", "丁卯"));
    // 甲年桃花位在酉，四柱无酉
    const taohua = r.checks.find((c) => c.rule === "桃花刹");
    expect(taohua?.hit).toBe(false);
  });
});
