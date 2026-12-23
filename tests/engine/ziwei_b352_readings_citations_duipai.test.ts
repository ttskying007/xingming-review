/**
 * B352 紫微批断库全量引文对拍（ziwei_readings.ts 出处诚实化）
 *
 * 审计结论（B352）：全文件《》书名引文 45 条唯一句中，15 条不可逐字锚定语料：
 * - 13 条星性总论句被改写（加「第X星」「日之精也」等）却标《太微赋》→ 已换
 *   docs/gj/txt/ziwei_doushu_quanshu.txt 星性总论块逐字原文；
 * - 1 条「武曲贪狼同宫，先贫后富」→ 太微赋语料逐字「先贫后富武贪同身命之宫」；
 * - 1 条「紫微天相为福神，女命逢之最为奇」杜撰 → 女命骨髓赋语料逐字
 *   「左辅天魁为福寿，左弼天相福相临」；
 * - 4 条《斗数准绳》归属句实为《全书》卷一《太微赋》正文 → 归属纠错；
 * - 1 条《斗数准绳》「高艺随身」零锚 → 整句换《太微赋》「巨机同宫，公卿之位」。
 * 另外 buildFullBookReadings 312 条 originalText 系现代自撰概断，verification
 * 由 traditional 降为 developer_note。
 *
 * 本测试：①全部引文归一化子串锚定语料；②旧杜撰句回流锁；③FULL_BOOK_READINGS
 * verification 不再含 traditional/verified_original。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const src = readFileSync("src/engine/ziwei/ziwei_readings.ts", "utf-8");

function norm(s: string): string {
  const variants: Record<string, string> = { "殺": "杀", "煞": "杀", "歲": "岁", "祿": "禄", "爲": "为", "為": "为", "於": "于", "隂": "阴", "陰": "阴" };
  let out = s;
  for (const [a, b] of Object.entries(variants)) out = out.split(a).join(b);
  return out.replace(/[，。；、：？！\u201c\u201d「」『』（）\s\n\r]/g, "");
}

const CORPORA: Record<string, string> = {
  taiwei: norm(readFileSync("docs/gj/txt/ziwei_taiwei_gusui_fu.txt", "utf-8")),
  quanshu: norm(readFileSync("docs/gj/txt/ziwei_doushu_quanshu.txt", "utf-8")),
  nvming: norm(readFileSync("docs/gj/txt/ziwei_quanshu_nvming_ruge.txt", "utf-8")),
};

function anchoredInCorpus(q: string): boolean {
  const nq = norm(q);
  if (nq.length < 4) return true; // 过短句不作锚定要求
  return Object.values(CORPORA).some((c) => c.includes(nq));
}

/** 从源码抽取书名引用行内的引文：字面 \u201C/D 转义先换占位符，再抽「」段 */
function extractQuotes(text: string): string[] {
  const t = text
    .split("\\u201C").join("「")
    .split("\\u201D").join("」");
  const quotes: string[] = [];
  for (const line of t.split("\n")) {
    if (!line.includes("《") && !/（(太微赋|骨髓赋|女命骨髓赋|诸星问答论|全书)）/.test(line)) continue;
    for (const m of line.matchAll(/「([^「」]{2,80})」/g)) quotes.push(m[1]);
  }
  return quotes;
}

describe("B352 紫微批断库引文全量对拍", () => {
  it("全部行内书名引文逐字锚定语料（太微赋/全书/女命骨髓赋）", () => {
    const quotes = extractQuotes(src);
    expect(quotes.length).toBeGreaterThan(20);
    const bad = quotes.filter((q) => !anchoredInCorpus(q));
    expect(bad).toEqual([]);
  });

  it("星性总论句已换语料逐字原文（14 主星）", () => {
    const expected = [
      "紫微乃中天星主，为众星之枢纽，为造化也",
      "天机属木，南斗，化善，为兄弟主",
      "太阳属火，南北斗，化贵，为官禄主",
      "武曲属金，北斗，化财，为财帛主",
      "天同属水金，南斗，化福，为福德主",
      "廉贞属火，北斗，化殺囚，在官禄为官禄主，在身命为次桃花",
      "天府属土，南斗，化令星，为财帛、田宅主",
      "太阴属水，南北斗，化富，为财帛、田宅主",
      "贪狼属水木，北斗，化桃花殺，主祸福",
      "巨门属水，北斗，化暗，主是非",
      "天相属水，南斗，化印，为官禄主",
      "天梁属土，南斗，化荫，主寿星",
      "七杀属火金，南斗，将星，遇帝为权",
      "破军属水，北斗，化耗，司夫妻、子女、奴仆",
    ];
    for (const q of expected) {
      expect(src).toContain(q);
      expect(anchoredInCorpus(q)).toBe(true);
    }
  });

  it("旧杜撰星性句/伪赋句不得回流（B352 回流锁）", () => {
    const fabricated = [
      "为帝座之星", "日之精也", "月之精也", "南斗第四星", "南斗第五星",
      "南斗第六星", "南斗主星", "北斗第一星", "北斗第二星", "北斗第五星",
      "北斗第六星", "北斗第七星", "司财帛田宅", "高艺随身", "斗数准绳",
      "紫微天相为福神", "武曲贪狼同宫，先贫后富",
    ];
    for (const f of fabricated) expect(src).not.toContain(f);
  });

  it("《斗数准绳》归属四句已纠为《太微赋》语料逐字", () => {
    const fixed = [
      "天机七杀同宫，也善三分",
      "太阴火铃同位，反成十恶",
      "巨门为恶曜，得垣尤美",
      "紫微帝座在南极，不能施功",
    ];
    for (const q of fixed) {
      expect(src).toContain(q);
      expect(anchoredInCorpus(q)).toBe(true);
    }
  });

  it("武贪句与女命句已换语料逐字原文", () => {
    expect(src).toContain("先贫后富武贪同身命之宫");
    expect(anchoredInCorpus("先贫后富武贪同身命之宫")).toBe(true);
    expect(src).toContain("左辅天魁为福寿，左弼天相福相临");
    expect(anchoredInCorpus("左辅天魁为福寿，左弼天相福相临")).toBe(true);
  });

  it("FULL_BOOK_READINGS verification 不再谎称 traditional/verified_original", async () => {
    const { FULL_BOOK_READINGS } = await import("../../src/engine/ziwei/ziwei_readings");
    expect(FULL_BOOK_READINGS.length).toBe(312);
    const bad = FULL_BOOK_READINGS.filter(
      (r) => r.sourceVerification === "traditional" || r.sourceVerification === "verified_original"
    );
    expect(bad).toEqual([]);
    for (const r of FULL_BOOK_READINGS) expect(r.originalText.length).toBeGreaterThan(0);
  });
});
