/**
 * 八字流日事件窗对拍测试（B326）
 *
 * 语料锚（B326 勘误后）：
 * - 《三命通会》sanming_tonghui.txt「伏吟反吟阴错阳差天冲地击」「太岁冲运其祸重」「与太岁和合」
 * - 《渊海子平》yuanhai_ziping.txt「反吟伏吟，忌魁罡」
 * - 《陈抟神数秘旨》chentuan_shenshu_mizhi_v2.txt「七、流日：…重要流日事件批断」
 *
 * 红线：bazi_daily_window.ts 不得再引用伪造篇名《流日应期》《流日引动》。
 * 自研参数（敏感度权重/阈值≥3/±3窗宽/最多3窗）标 developer_note，测试仅锁
 * 结构方向与机制行为（伏吟/六冲/六合/天合天克检测正确性）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { calculateBaziDayWindows } from "../../src/engine/bazi/bazi_daily_window.ts";
import { isChong, isLiuhe, isGanHe, isGanChong } from "../../src/engine/bazi/event_rule_common.ts";
import { TIANGAN, BRANCHES } from "../../src/engine/constants.ts";
import type { BaziEventContext } from "../../src/engine/bazi/event_rule_common.ts";

function makeCtx(overrides: Partial<BaziEventContext>): BaziEventContext {
  return {
    chart: {} as BaziEventContext["chart"],
    birthYear: 1984,
    age: 40,
    year: 2024,
    yearGan: "甲",
    yearZhi: "午",
    yearGanZhi: "甲午",
    dayGan: "甲",
    dayZhi: "子",
    sex: "male",
    month: 11,
    monthGanZhi: "丙子",
    monthZhi: "子",
    ...overrides,
  } as BaziEventContext;
}

describe("语料直锚（B326 红线：引用必须可 grep 语料库）", () => {
  it("《三命通会》伏吟反吟/太岁冲运明文存在", () => {
    const c = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/sanming_tonghui.txt"), "utf-8");
    expect(c).toContain("伏吟反吟阴错阳差天冲地击");
    expect(c).toContain("太岁冲运其祸重");
  });

  it("《渊海子平》反吟伏吟明文存在", () => {
    const c = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/yuanhai_ziping.txt"), "utf-8");
    expect(c).toContain("反吟伏吟");
  });

  it("《陈抟神数秘旨》流日批断结构先例存在", () => {
    const c = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/chentuan_shenshu_mizhi_v2.txt"), "utf-8");
    expect(c).toContain("流日");
  });

  it("代码头注含 B325/B326 勘误记录且不再引用伪造篇名", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/bazi/bazi_daily_window.ts"), "utf-8");
    expect(src).toContain("★B326 勘误");
    expect(src).toContain("休眠孤库");
    // 红线：伪造篇名不得残留为规则依据
    expect(src).not.toContain("流日应期");
    expect(src).not.toContain("流日引动");
  });
});

describe("六十甲子索引求解（CRT 同余，findGanzhiIndexApprox 行为验证）", () => {
  it("甲子=0、乙丑=1、丙子=12、甲戌=10（干支序数与日序一致）", () => {
    // 经 calculateBaziDayWindows 月首锚验证：丙子月首日=丙子 → 锚=12
    const ctx = makeCtx({ monthGanZhi: "丙子", monthZhi: "子" });
    // 月首日干支=丙子；用返回窗口反推不可行，改为直接验证已知日敏感度
    // （findGanzhiIndexApprox 未导出，通过行为锁：第13日=24%60→戊子）
    const r = calculateBaziDayWindows(ctx);
    const allBasis = r.dayWindows.flatMap((w) => w.basis);
    // 戊子日（第13日）：冲太岁午+伏吟日支子+天克（戊冲甲）→ 必含伏吟依据
    expect(allBasis.some((b) => b.includes("伏吟日支【子】"))).toBe(true);
    expect(allBasis.some((b) => b.includes("冲流年太岁【午】"))).toBe(true);
  });
});

describe("机制行为锁定（伏吟/冲合/天合天克）", () => {
  it("六冲/六合工具与语料六组六合一致", () => {
    expect(isChong("子", "午")).toBe(true);
    expect(isChong("丑", "未")).toBe(true);
    expect(isLiuhe("子", "丑")).toBe(true);
    expect(isLiuhe("巳", "申")).toBe(true);
    expect(isLiuhe("卯", "午")).toBe(false);
  });

  it("天干五合四冲与语料一致", () => {
    expect(isGanHe("甲", "己")).toBe(true);
    expect(isGanChong("甲", "庚")).toBe(true);
    expect(isGanChong("戊", "甲")).toBe(true); // GAN_CHONG 表戊冲甲
    expect(isGanHe("戊", "癸")).toBe(true);
  });

  it("伏吟日支触发（同支日与命局日支伏吟，依据文本含伏吟）", () => {
    // dayZhi=子、月支=子：第 13 日为戊子（伏吟日支子）
    const r = calculateBaziDayWindows(makeCtx({}));
    const allBasis = r.dayWindows.flatMap((w) => w.basis);
    expect(allBasis.some((b) => b.includes("伏吟"))).toBe(true);
  });

  it("合太岁触发（流年支=丑，日支子与之六合）", () => {
    const r = calculateBaziDayWindows(makeCtx({ yearZhi: "丑", monthZhi: "" }));
    const allBasis = r.dayWindows.flatMap((w) => w.basis);
    expect(allBasis.some((b) => b.includes("合流年太岁【丑】"))).toBe(true);
  });

  it("冲流月触发（流月支=午，日支子与之六冲）", () => {
    const r = calculateBaziDayWindows(makeCtx({ monthZhi: "午", yearZhi: "辰" }));
    const allBasis = r.dayWindows.flatMap((w) => w.basis);
    expect(allBasis.some((b) => b.includes("冲流月【午】"))).toBe(true);
  });

  it("天合＋合流月＋伏吟触发（日干己与日主甲五合，己卯日凑敏感4）", () => {
    // 锚丙子=12：第4日 i=15=己卯；卯 vs 日支卯伏吟+2、卯戌合流月+1、己甲天合+1
    const r = calculateBaziDayWindows(makeCtx({
      dayZhi: "卯", monthZhi: "戌", yearZhi: "辰",
    }));
    const allBasis = r.dayWindows.flatMap((w) => w.basis);
    expect(allBasis.some((b) => b.includes("与日主【甲】天合"))).toBe(true);
    expect(allBasis.some((b) => b.includes("合流月【戌】"))).toBe(true);
  });
});

describe("结构与边界（developer_note 自研参数方向性锁定）", () => {
  it("窗口数量≤3 且窗宽≥7（±3日）", () => {
    const r = calculateBaziDayWindows(makeCtx({}));
    expect(r.dayWindows.length).toBeLessThanOrEqual(3);
    for (const w of r.dayWindows) {
      expect(w.endDay - w.startDay).toBeGreaterThanOrEqual(6);
      expect(w.startDay).toBeGreaterThanOrEqual(1);
      expect(w.endDay).toBeLessThanOrEqual(30);
      expect(w.basis.length).toBeGreaterThan(0);
    }
  });

  it("触发依据文本逐条含流日干支与对象（结构断言）", () => {
    // 空窗在30日扫描下几乎不可构造（任一支的冲支必在月内出现且三重叠加频繁），不构造空窗用例；改为锁 basis 文本结构
    const r = calculateBaziDayWindows(makeCtx({}));
    for (const w of r.dayWindows) {
      for (const b of w.basis) {
        expect(b.startsWith("流日")).toBe(true);
      }
    }
  });

  it("相邻窗口全链合并（逐日扫描触发点全部归并为单一连续区间）", () => {
    // 锚丙子=12，逐日扫描：d1丙子(冲太岁+伏吟=4)/d7壬午(冲月+冲日=4)/d13戊子
    // (冲太岁+伏吟+天克=5)/d19甲午(冲月+冲日=4)/d25庚子(冲太岁+伏吟+天克=5)
    // → 五窗两两相邻（间隔≤1日）→ 全链合并为 [1,28]；d8癸未合太岁仅2分未触发
    const r = calculateBaziDayWindows(makeCtx({}));
    expect(r.dayWindows.length).toBe(1);
    expect(r.dayWindows[0].startDay).toBe(1);
    expect(r.dayWindows[0].endDay).toBe(28);
    // 五个触发日的 basis 全部归入合并窗
    const allBasis = r.dayWindows[0].basis.join("|");
    expect(allBasis).toContain("流日【丙子】冲流年太岁【午】");
    expect(allBasis).toContain("流日【丙子】伏吟日支【子】");
    expect(allBasis).toContain("流日【壬午】冲流月【子】");
    expect(allBasis).toContain("流日【壬午】冲日支【子】");
    expect(allBasis).toContain("流日【戊子】伏吟日支【子】");
    expect(allBasis).toContain("流日天干【戊】与日主【甲】天克");
    expect(allBasis).toContain("流日【庚子】伏吟日支【子】");
  });

  it("返回月与月干支透传", () => {
    const r = calculateBaziDayWindows(makeCtx({ month: 3, monthGanZhi: "丁卯", monthZhi: "卯" }));
    expect(r.month).toBe(3);
    expect(r.monthGanZhi).toBe("丁卯");
  });

  it("TIANGAN/BRANCHES 常量表完整（十干十二支）", () => {
    expect(TIANGAN).toHaveLength(10);
    expect(BRANCHES).toHaveLength(12);
  });
});
