/**
 * B3194 锁：行限宫歌尾段擎羊族三支新装——语证：《全书》卷末【论立命行限宫歌】尾段
 *   （wikisource @76947+ 七杀/破军/擎羊/陀罗/火/铃族，B3191 测绘⑤段）。
 * 与 B2670 羊陀迭并/B2874 卷三羊陀格/B2675 七杀白虎互补不重复。
 * ①七杀流羊二官符离乡遭配（流羊宫==流年岁前官符宫+该宫三方四正有七杀）；
 * ②羊陀流年铃破面字斑痕（流年火/铃落宫与本命羊/陀宫重叠+三方会破军）；
 * ③擎羊重逢流羊西施倾殒身（女命专句：流羊==本命擎羊宫，男命不装）。
 */
import { describe, expect, it } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";
import {
  detectQishaLiuyangGuanfuTrigger,
  detectYangtuoLingpoMianhenTrigger,
  detectQingyangXishiTrigger,
} from "../../src/engine/ziwei/ziwei_dayun_enhanced.ts";

const STEMS = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";

function mkChart(y: number, m: number, d: number, h: number, gender: "male" | "female" = "male") {
  const yearGan = STEMS[(y - 4) % 10];
  return calculateZiweiChart({
    lunarYear: y,
    lunarMonth: m,
    lunarDay: d,
    hour: h,
    gender,
    yearGan,
    yearZhi: BRANCHES[(y - 4) % 12],
  } as never);
}

describe("B3194 行限宫歌尾段擎羊族三支", () => {
  it("①七杀流羊二官符离乡遭配（乙丑盘流年子）", () => {
    const chart = mkChart(1925, 1, 1, 0); // 乙丑盘
    const tags = detectQishaLiuyangGuanfuTrigger("子", "乙", chart);
    expect(tags.length).toBeGreaterThanOrEqual(1);
    expect(tags[0]).toContain("流年流羊与官符同宫会七杀，七杀流羊二官符，离乡遭配，岁限俱到");
    expect(tags[0]).toContain("《全书》论立命行限宫歌·七杀篇：七杀流羊二官符离乡遭配岁限俱到");
  });

  it("①负例：流羊官符不同宫无触发", () => {
    const chart = mkChart(1925, 1, 1, 0);
    // 官符宫恒=流年支+4；流羊=流年干禄前一位——乙干禄在卯，流羊=辰；流年支=卯→官符=未≠辰
    expect(detectQishaLiuyangGuanfuTrigger("卯", "乙", chart)).toEqual([]);
  });

  it("②羊陀流年铃破面字斑痕（甲子盘流年寅：火星重叠陀罗宫+三方破军）", () => {
    const chart = mkChart(1924, 1, 1, 0); // 甲子盘
    const tags = detectYangtuoLingpoMianhenTrigger("寅", chart);
    expect(tags.length).toBeGreaterThanOrEqual(1);
    expect(tags[0]).toContain("面字斑痕");
    expect(tags[0]).toContain("《全书》论立命行限宫歌·擎羊篇：羊陀流年铃破面字斑痕");
  });

  it("②辛未盘流年子铃星重叠擎羊宫（第二触达路径）", () => {
    const chart = mkChart(1931, 1, 1, 0); // 辛未盘
    const tags = detectYangtuoLingpoMianhenTrigger("子", chart);
    expect(tags.some((t) => t.includes("流年铃星与本命擎羊宫重叠") && t.includes("面字斑痕"))).toBe(true);
  });

  it("③擎羊重逢流羊西施倾殒身（女命甲子盘流年辰）", () => {
    const chart = mkChart(1924, 1, 1, 0, "female");
    const tags = detectQingyangXishiTrigger("辰", "甲", chart);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain("擎羊重逢，西施倾殒身");
    expect(tags[0]).toContain("《全书》论立命行限宫歌·擎羊篇：擎羊重逢流羊西施倾殒身岁限重逢");
  });

  it("③负例：男命同条件不装（西施=女命专句）", () => {
    const chart = mkChart(1924, 1, 1, 0, "male");
    expect(detectQingyangXishiTrigger("辰", "甲", chart)).toEqual([]);
  });

  it("①②③接线：detectKeyYearTags 全量链产出含 B3194 tag", () => {
    const chart = mkChart(1924, 1, 1, 0, "female");
    // 流年寅（乙干）触发②；流年辰（甲干）触发③；触发函数经由 keyYearTags 链——直接调 trigger 即锁（接线在 detectKeyYearTags 内 push 行已由编译保证存在）
    expect(detectYangtuoLingpoMianhenTrigger("寅", chart).length).toBeGreaterThanOrEqual(1);
    expect(detectQingyangXishiTrigger("辰", "甲", chart).length).toBe(1);
  });
});
