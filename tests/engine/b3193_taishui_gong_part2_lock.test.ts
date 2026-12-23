/**
 * B3193 锁：太岁小限十二宫吉凶诀批二（午未申酉戌亥）——语证：《全书》卷末
 *   【论立命行限宫歌】「论太岁小限星辰庙陷遇十二宫中吉凶」段后半（wikisource @71530-73160）。
 * 与 b3192（批一·子丑寅卯辰巳）合璧=十二支全量收官。
 * 口径：①午段「贪狼在丙午壬癸生人」——「丙午」整柱判据+「壬癸」生年干两条照录（原文讹疑拆判）；
 *   ②申段「廉侦破军紫微甲庚癸生人发福」——「廉侦」讹字 quote 逐字照录、判据用正字「廉贞」；
 *   ③申段「庚生人亦发财发福」=无星判据（主星存在性近似）；
 *   ④申紫微=安星死码（紫微居午酉亥卯，不居申）——同句廉贞申宫触达锁断言；
 *   ⑤戌年群判凶面含「紫微」原文照录；亥年群判凶面仅廉贞破军七杀三星。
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

describe("B3193 太岁小限十二宫吉凶诀批二", () => {
  it("午宫紫微甲生人进财遂心+群判紫微（原文「紫微太阳武曲天同天梁廉贞七杀破军丁己甲癸生人进财遂心」）", () => {
    const chart = mkChart(1924, 1, 1, 7); // 甲子年，午宫紫微独坐
    const tags = detectTaishuiSuixianTrigger("午", chart);
    expect(
      tags.some(
        (t) =>
          t.includes("流年太岁并小限到午宫，紫微守岁限，甲生人进财遂心") &&
          t.includes("原文「紫微太阳武曲天同天梁廉贞七杀破军丁己甲癸生人进财遂心」"),
      ),
    ).toBe(true);
    expect(
      tags.some((t) => t.includes("岁限宫值紫微，人财兴旺，婚姻喜事重重") && t.includes("午年所值吉凶星")),
    ).toBe(true);
  });

  it("午宫贪狼壬生人破财官灾口舌（原文「贪狼在丙午壬癸生人破财官灾口舌」壬癸拆判）", () => {
    const chart = mkChart(1932, 1, 5, 0); // 壬申年，午宫贪狼
    const tags = detectTaishuiSuixianTrigger("午", chart);
    expect(
      tags.some(
        (t) =>
          t.includes("贪狼守岁限，壬生人破财官灾口舌") &&
          t.includes("原文「贪狼在丙午壬癸生人破财官灾口舌」"),
      ),
    ).toBe(true);
  });

  it("午宫贪狼丙午整柱生人破财官灾口舌（原文讹疑拆判照录，tag 不重复缀干）", () => {
    const chart = mkChart(1966, 1, 5, 7); // 丙午年，午宫贪狼
    const tags = detectTaishuiSuixianTrigger("午", chart);
    expect(
      tags.some(
        (t) =>
          t.includes("流年太岁并小限到午宫，丙午生人，破财官灾口舌（整柱丙午判，原文讹疑拆判照录）") &&
          t.includes("原文「贪狼在丙午壬癸生人破财官灾口舌」"),
      ),
    ).toBe(true);
  });

  it("未宫紫微破军乙生人发福+群判紫微（原文「紫微天机天府天相天梁壬乙生人发福」）", () => {
    const chart = mkChart(1925, 1, 6, 0); // 乙丑年，未宫紫微破军
    const tags = detectTaishuiSuixianTrigger("未", chart);
    expect(
      tags.some(
        (t) =>
          t.includes("紫微守岁限，乙生人发福") &&
          t.includes("原文「紫微天机天府天相天梁壬乙生人发福」"),
      ),
    ).toBe(true);
    expect(
      tags.some((t) => t.includes("岁限宫值紫微，人财增益，作事如意，婚姻产育之喜") && t.includes("未年所值吉凶星")),
    ).toBe(true);
  });

  it("未宫武曲贪狼壬生人生灾招官非横祸（原文「武曲壬癸生人生灾招官非横祸」）", () => {
    const chart = mkChart(1932, 1, 1, 0); // 壬申年，未宫武曲贪狼
    const tags = detectTaishuiSuixianTrigger("未", chart);
    expect(
      tags.some(
        (t) =>
          t.includes("武曲守岁限，壬生人生灾招官非横祸") &&
          t.includes("原文「武曲壬癸生人生灾招官非横祸」"),
      ),
    ).toBe(true);
  });

  it("未宫太阳太阴甲生人多灾晦（原文「太阳甲乙生人多灾晦」）", () => {
    const chart = mkChart(1924, 1, 7, 0); // 甲子年，未宫太阳太阴
    const tags = detectTaishuiSuixianTrigger("未", chart);
    expect(
      tags.some((t) => t.includes("太阳守岁限，甲生人多灾晦") && t.includes("原文「太阳甲乙生人多灾晦」")),
    ).toBe(true);
  });

  it("申宫巨门太阳丁生人不宜+群判太阳（原文「巨门丁生人不宜」）", () => {
    const chart = mkChart(1927, 1, 1, 0); // 丁卯年，申宫太阳巨门
    const tags = detectTaishuiSuixianTrigger("申", chart);
    expect(tags.some((t) => t.includes("巨门守岁限，丁生人不宜") && t.includes("原文「巨门丁生人不宜」"))).toBe(true);
    expect(
      tags.some((t) => t.includes("岁限宫值太阳，人财利益，喜事重重") && t.includes("申年所值吉凶星")),
    ).toBe(true);
  });

  it("申宫天机太阴乙生人灾晦+甲生人吉面同宫两面互见（原文「天机乙戊生人灾晦」/「天机丁甲癸生人发福」）", () => {
    const chart = mkChart(1925, 1, 1, 1); // 乙丑年，申宫天机太阴
    const tags = detectTaishuiSuixianTrigger("申", chart);
    expect(tags.some((t) => t.includes("天机守岁限，乙生人灾晦") && t.includes("原文「天机乙戊生人灾晦」"))).toBe(true);
    const chart2 = mkChart(1924, 1, 1, 0); // 甲子年同宫
    const tags2 = detectTaishuiSuixianTrigger("申", chart2);
    expect(tags2.some((t) => t.includes("天机守岁限，甲生人发福") && t.includes("原文「天机丁甲癸生人发福」"))).toBe(true);
  });

  it("申宫廉贞甲生人发福（原文「廉侦破军紫微甲庚癸生人发福」——廉侦讹字 quote 照录、判据正字；紫微申宫=安星死码照录）", () => {
    const chart = mkChart(1924, 1, 1, 9); // 甲子年，申宫廉贞
    const tags = detectTaishuiSuixianTrigger("申", chart);
    expect(
      tags.some(
        (t) =>
          t.includes("廉贞守岁限，甲生人发福") &&
          t.includes("原文「廉侦破军紫微甲庚癸生人发福」"),
      ),
    ).toBe(true);
    // 安星死码照录：紫微不居申，此判据在实盘不可达（死码即原文 any-of 语义的忠实保留）
    const dead = mkChart(1928, 1, 1, 1); // 申宫无紫微盘
    expect(dead.palaces[DIZHI_INDEX["申"]].mainStars.includes("紫微")).toBe(false);
  });

  it("酉宫紫微贪狼乙生人进财吉利+群判紫微（原文「紫微天机太阴酉宫守命丙戊乙辛生人进财吉利」）", () => {
    const chart = mkChart(1925, 1, 1, 1); // 乙丑年，酉宫紫微贪狼
    const tags = detectTaishuiSuixianTrigger("酉", chart);
    expect(
      tags.some(
        (t) =>
          t.includes("紫微守岁限，乙生人进财吉利") &&
          t.includes("原文「紫微天机太阴酉宫守命丙戊乙辛生人进财吉利」"),
      ),
    ).toBe(true);
    expect(
      tags.some((t) => t.includes("岁限宫值紫微，人财兴旺，作事遂心") && t.includes("酉年所值吉凶星")),
    ).toBe(true);
  });

  it("酉宫天府甲生人不宜（原文「天府甲庚壬生人不宜」）", () => {
    const chart = mkChart(1924, 1, 6, 7); // 甲子年，酉宫天府
    const tags = detectTaishuiSuixianTrigger("酉", chart);
    expect(
      tags.some((t) => t.includes("天府守岁限，甲生人不宜") && t.includes("原文「天府甲庚壬生人不宜」")),
    ).toBe(true);
  });

  it("戌宫紫微天相甲生人进财+群判右弼（原文「紫微壬甲丁己生人进财」）", () => {
    const chart = mkChart(1924, 1, 7, 0); // 甲子年，戌宫紫微天相
    const tags = detectTaishuiSuixianTrigger("戌", chart);
    expect(
      tags.some((t) => t.includes("紫微守岁限，甲生人进财") && t.includes("原文「紫微壬甲丁己生人进财」")),
    ).toBe(true);
    expect(
      tags.some((t) => t.includes("岁限宫值右弼，人财利益，作事遂心，家道兴隆") && t.includes("戌年所值吉凶星")),
    ).toBe(true);
  });

  it("戌宫巨门己生人发福（原文「巨门己辛癸生人发福」）", () => {
    const chart = mkChart(1929, 1, 1, 0); // 己巳年，戌宫巨门
    const tags = detectTaishuiSuixianTrigger("戌", chart);
    expect(tags.some((t) => t.includes("巨门守岁限，己生人发福") && t.includes("原文「巨门己辛癸生人发福」"))).toBe(true);
  });

  it("戌宫天同庚生人不宜（原文「天同庚生人不宜」）", () => {
    const chart = mkChart(1930, 1, 4, 5); // 庚午年，戌宫天同
    const tags = detectTaishuiSuixianTrigger("戌", chart);
    expect(tags.some((t) => t.includes("天同守岁限，庚生人不宜") && t.includes("原文「天同庚生人不宜」"))).toBe(true);
  });

  it("亥宫天相丙生人发福（原文「天相丁己生人及丙戊生人发福」）", () => {
    const chart = mkChart(1926, 1, 1, 5); // 丙寅年，亥宫天相
    const tags = detectTaishuiSuixianTrigger("亥", chart);
    expect(
      tags.some((t) => t.includes("天相守岁限，丙生人发福") && t.includes("原文「天相丁己生人及丙戊生人发福」")),
    ).toBe(true);
  });

  it("亥宫廉贞贪狼丙生人不宜（原文「廉贞丙壬癸生人不宜」）", () => {
    const chart = mkChart(1926, 1, 6, 1); // 丙寅年，亥宫廉贞贪狼
    const tags = detectTaishuiSuixianTrigger("亥", chart);
    expect(
      tags.some((t) => t.includes("廉贞守岁限，丙生人不宜") && t.includes("原文「廉贞丙壬癸生人不宜」")),
    ).toBe(true);
  });

  it("亥宫紫微七杀戊生人吉庆+群判紫微（原文「紫微天同巨门天梁壬癸戊生人吉庆」）", () => {
    const chart = mkChart(1928, 1, 1, 1); // 戊辰年，亥宫紫微七杀
    const tags = detectTaishuiSuixianTrigger("亥", chart);
    expect(
      tags.some(
        (t) =>
          t.includes("紫微守岁限，戊生人吉庆") &&
          t.includes("原文「紫微天同巨门天梁壬癸戊生人吉庆」"),
      ),
    ).toBe(true);
    expect(
      tags.some(
        (t) => t.includes("岁限宫值紫微，人财进益，喜气重重，谋事俱称心怀") && t.includes("亥年所值吉凶星"),
      ),
    ).toBe(true);
  });

  it("全部 tag 均带《全书》行限宫歌太岁小限语证（批二六支扫描）", () => {
    for (const [y, m, d, h] of [
      [1924, 1, 1, 7],
      [1966, 1, 5, 7],
      [1925, 1, 6, 0],
      [1927, 1, 1, 0],
      [1924, 1, 6, 0],
      [1929, 1, 1, 0],
    ] as const) {
      const chart = mkChart(y, m, d, h);
      for (const zhi of BRANCHES.split("")) {
        for (const t of detectTaishuiSuixianTrigger(zhi, chart)) {
          expect(t.includes("《全书》论立命行限宫歌·太岁小限")).toBe(true);
        }
      }
    }
  });

  it("批一回归：子丑寅卯辰巳六支判据仍全量可触达（跨批回归哨兵）", () => {
    // 子宫破军己生人发福（b3192 锚例复用）
    const zi = detectTaishuiSuixianTrigger("子", mkChart(1929, 1, 2, 1));
    expect(zi.some((t) => t.includes("破军守岁限，己生人发福"))).toBe(true);
    // 丑宫天机丙生人两面互见
    const chou = detectTaishuiSuixianTrigger("丑", mkChart(1926, 1, 2, 9));
    expect(chou.some((t) => t.includes("天机守岁限，丙生人发旺"))).toBe(true);
    expect(chou.some((t) => t.includes("天机守岁限，丙生人悔吝"))).toBe(true);
    // 卯宫廉贞甲生人横破财
    const mao = detectTaishuiSuixianTrigger("卯", mkChart(1924, 1, 1, 5));
    expect(mao.some((t) => t.includes("廉贞守岁限，甲生人横破财"))).toBe(true);
  });
});
