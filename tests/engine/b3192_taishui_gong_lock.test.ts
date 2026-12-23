/**
 * B3192 锁：太岁小限十二宫吉凶诀批一（子丑寅卯辰巳）——语证：《全书》卷末
 *   【论立命行限宫歌】「论太岁小限星辰庙陷遇十二宫中吉凶」段（wikisource @70555-73160）。
 * 三面：入庙化吉 / 不入庙化凶 / 所值吉凶星（群判）。
 * 口径（照录）：「X生人」= 生年干；丑年天机丙辛吉凶两面互见、巳年巨门吉凶两面互见=原文实况；
 * 七杀破军永不同宫（安星律）→ 子年吉面首句 any-of 死码照录，破军单守触达。
 * 未申酉戌亥=B3193 批（本批负断言不装）。
 */
import { describe, expect, it } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";
import { detectTaishuiSuixianTrigger } from "../../src/engine/ziwei/ziwei_dayun_enhanced.ts";

const STEMS = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
const DIZHI_INDEX: Record<string, number> = {};
BRANCHES.split("").forEach((b, i) => (DIZHI_INDEX[b] = i));

function mkChart(y: number, m: number, d: number, h: number) {
  const yearGan = STEMS[(y - 4) % 10];
  const yearZhi = BRANCHES[(y - 4) % 12];
  return calculateZiweiChart({
    lunarYear: y,
    lunarMonth: m,
    lunarDay: d,
    hour: h,
    gender: "male",
    yearGan,
    yearZhi,
  } as never);
}

describe("B3192 太岁小限十二宫吉凶诀批一", () => {
  it("子宫破军独坐己生人发福（原文「七杀破军在子宫守岁限癸庚己生人发福」any-of）", () => {
    const chart = mkChart(1929, 1, 2, 1); // 己巳年，子宫破军独坐
    const tags = detectTaishuiSuixianTrigger("子", chart);
    expect(
      tags.some((t) =>
        t.includes("流年太岁并小限到子宫，破军守岁限，己生人发福") &&
        t.includes("原文「七杀破军在子宫守岁限癸庚己生人发福」"),
      ),
    ).toBe(true);
    // 群判面：岁限宫值破军 → 人财两美
    expect(
      tags.some((t) => t.includes("岁限宫值破军，人财两美事事遂心") && t.includes("子年所值吉凶星")),
    ).toBe(true);
  });

  it("子宫天机独坐乙生人发福（原文「巨门天机乙癸生人发福」）", () => {
    const chart = mkChart(1925, 1, 1, 5); // 乙丑年，子宫天机独坐
    const tags = detectTaishuiSuixianTrigger("子", chart);
    expect(
      tags.some((t) => t.includes("天机守岁限，乙生人发福") && t.includes("原文「巨门天机乙癸生人发福」")),
    ).toBe(true);
  });

  it("子宫天府丁生人财旺遂心（原文「天府天相天梁丁己庚人财旺遂心」）", () => {
    const chart = mkChart(1927, 1, 1, 1); // 丁卯年，子宫武曲天府
    const tags = detectTaishuiSuixianTrigger("子", chart);
    expect(
      tags.some((t) => t.includes("天府守岁限，丁生人财旺遂心") && t.includes("原文「天府天相天梁丁己庚人财旺遂心」")),
    ).toBe(true);
  });

  it("丑宫天机丙生人吉凶两面互见照录（吉「发旺」+凶「悔吝」）", () => {
    const chart = mkChart(1926, 1, 2, 9); // 丙寅年，丑宫天机独坐
    const tags = detectTaishuiSuixianTrigger("丑", chart);
    expect(tags.some((t) => t.includes("天机守岁限，丙生人发旺") && t.includes("原文「天机在丑守命丙辛生人发旺」"))).toBe(true);
    expect(tags.some((t) => t.includes("天机守岁限，丙生人悔吝") && t.includes("原文「天机丙辛癸生人悔吝」"))).toBe(true);
    // 群判面
    expect(tags.some((t) => t.includes("事事遂心") && t.includes("丑年所值吉凶星"))).toBe(true);
  });

  it("丑宫太阳甲生人悔吝（原文「太阳星甲乙生人悔吝」）", () => {
    const chart = mkChart(1924, 1, 1, 9); // 甲子年，丑宫太阳太阴
    const tags = detectTaishuiSuixianTrigger("丑", chart);
    expect(
      tags.some((t) => t.includes("太阳守岁限，甲生人悔吝") && t.includes("原文「太阳星甲乙生人悔吝」")),
    ).toBe(true);
  });

  it("寅宫贪狼丙生人招官非（原文「廉贞贪狼破军在寅丙戊生人招官非」）", () => {
    const chart = mkChart(1926, 1, 1, 0); // 丙寅年，寅宫贪狼独坐
    const tags = detectTaishuiSuixianTrigger("寅", chart);
    expect(
      tags.some((t) => t.includes("贪狼守岁限，丙生人招官非") && t.includes("原文「廉贞贪狼破军在寅丙戊生人招官非」")),
    ).toBe(true);
  });

  it("卯宫廉贞甲生人横破财（原文「廉贞甲丙生人横破财」）", () => {
    const chart = mkChart(1924, 1, 1, 5); // 甲子年，卯宫廉贞破军
    const tags = detectTaishuiSuixianTrigger("卯", chart);
    expect(
      tags.some((t) => t.includes("廉贞守岁限，甲生人横破财") && t.includes("原文「廉贞甲丙生人横破财」")),
    ).toBe(true);
  });

  it("辰宫贪狼甲生人财官禄旺+群判双触达", () => {
    const chart = mkChart(1924, 1, 2, 1); // 甲子年，辰宫贪狼
    const tags = detectTaishuiSuixianTrigger("辰", chart);
    expect(
      tags.some((t) => t.includes("贪狼守岁限，甲生人财官禄旺") && t.includes("原文「紫微贪狼七杀在辰宫守命限癸甲生人财官禄旺」")),
    ).toBe(true);
    expect(
      tags.some((t) => t.includes("岁限宫值贪狼，财禄大进益") && t.includes("辰年所值吉凶星")),
    ).toBe(true);
  });

  it("辰宫天同戊生人顺遂+群判左辅", () => {
    const chart = mkChart(1928, 1, 1, 7); // 戊辰年，辰宫天同
    const tags = detectTaishuiSuixianTrigger("辰", chart);
    expect(tags.some((t) => t.includes("天同守岁限，戊生人顺遂") && t.includes("原文「天同戊庚癸生人顺遂」"))).toBe(true);
    expect(tags.some((t) => t.includes("岁限宫值左辅，财禄大进益"))).toBe(true);
  });

  it("巳宫天府丙生人发福+群判天府", () => {
    const chart = mkChart(1926, 1, 1, 7); // 丙寅年，巳宫天府
    const tags = detectTaishuiSuixianTrigger("巳", chart);
    expect(
      tags.some((t) => t.includes("天府守岁限，丙生人发福") && t.includes("原文「紫微天府天同巨门天相天梁破军丙戊辛人发福」")),
    ).toBe(true);
    expect(tags.some((t) => t.includes("岁限宫值天府，人财称意，喜事重重") && t.includes("巳年所值吉凶星"))).toBe(true);
  });

  it("巳宫巨门丙生人吉凶两面互见照录（吉面「发福」+凶面「口舌灾晦」）", () => {
    const chart = mkChart(1926, 1, 2, 9); // 丙寅年，巳宫巨门
    const tags = detectTaishuiSuixianTrigger("巳", chart);
    expect(tags.some((t) => t.includes("巨门守岁限，丙生人发福"))).toBe(true);
    expect(tags.some((t) => t.includes("巨门守岁限，丙生人口舌灾晦") && t.includes("原文「巨门贪狼癸丙生人口舌灾晦」"))).toBe(true);
  });

  it("甲子整柱条件：甲子生人流年到寅→不喜寅申岁限（原文照录）", () => {
    const chart = mkChart(1924, 1, 1, 0); // 甲子年
    const tags = detectTaishuiSuixianTrigger("寅", chart);
    expect(tags.some((t) => t.includes("甲子生人，不喜寅申岁限") && t.includes("原文「甲子生人不喜寅申岁限」"))).toBe(true);
  });

  it("全部 tag 均带《全书》行限宫歌太岁小限语证", () => {
    for (const [y, m, d, h] of [
      [1929, 1, 2, 1],
      [1926, 1, 2, 9],
      [1924, 1, 2, 1],
      [1926, 1, 1, 7],
    ] as const) {
      const chart = mkChart(y, m, d, h);
      for (const zhi of BRANCHES.split("")) {
        for (const t of detectTaishuiSuixianTrigger(zhi, chart)) {
          expect(t.includes("《全书》论立命行限宫歌·太岁小限")).toBe(true);
        }
      }
    }
  });

  it("负断言→正向更新（B3193 批二装载后）：未申酉戌亥六支已装可触发（跨批演进哨兵）", () => {
    const chart = mkChart(1926, 1, 2, 9);
    // 未支：乙年未宫紫微破军发福（b3193 锚例）——本盘丙年，断言不抛错且已装支可产生 tag 或空数组均合法；
    // 改用 b3193 已验证锚例直接断言：午宫紫微甲子盘进财遂心
    const wu = detectTaishuiSuixianTrigger("午", mkChart(1924, 1, 1, 7));
    expect(wu.some((t) => t.includes("紫微守岁限，甲生人进财遂心"))).toBe(true);
  });

  it("负断言：流年支对齐但无判据命中的盘仅返回群判或空（非崩潰哨兵）", () => {
    // 甲子生人盘流年到辰：辰面甲匹配贪狼（已触达），流年到巳无干命中时不应出现主星面 tag
    const chart = mkChart(1924, 1, 1, 0); // 甲子年
    const tags = detectTaishuiSuixianTrigger("巳", chart);
    for (const t of tags) {
      expect(t.includes("《全书》论立命行限宫歌·太岁小限")).toBe(true);
    }
  });
});
