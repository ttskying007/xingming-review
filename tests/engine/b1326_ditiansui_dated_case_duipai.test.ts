/**
 * B1326 滴天髓阐微时间线命例对拍锁（古籍真值命例采集第一批）
 *
 * 语料：docs/gj/txt/ditiansui_chanwei.txt L497-506
 *   「此与前造只换一申字…交申运，戊辰年四月入学，九月登科，盖得太岁辰字暗会水局之妙」
 * 四柱：戊申 戊午 戊戌 戊午（1668-06-09 康熙七年，1658-1848 区间唯一戊午月含戊戌日之戊申年）
 * 真值：1688 戊辰年入学+登科（21 岁，庚申运内 19-29 ✓）
 *
 * 审计发现（详见 docs/古籍对拍报告_B1326_滴天髓时间线命例.md）：
 * - 1688 登科真值年八字 EXAM 缺席（FN）：流年干戊=比肩、辰无文昌/学堂/贵人/印；
 *   真值机理为「太岁辰字填实申辰拱水成用神局」——任氏单例批注，B1243/红线4 不实装；
 * - 1686 丙寅强 FP（bazi_study_01：寅=戊土学堂+丙印透）、1687 丁卯弱 FP（study_02）：
 *   yinXingTou 单通道印星两干流年每两年必触，「宽进」特征与案例 A 2002/exam FN 同构；
 * - n=3 不足以标定收紧阈值，判据不动，本文件锁现状基线防无意识漂移。
 */
import { describe, expect, it } from "vitest";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";
import { analyzeBaziMonthlyEvents } from "../../src/engine/bazi/bazi_monthly_event_engine.ts";

function chartOf(date: string) {
  return calculateBazi(`${date} 12:00`, 114.3, 30.6, "Asia/Shanghai", "男", false);
}

describe("B1326 滴天髓阐微「戊辰登科」造考证锚", () => {
  it("1668-06-09 午时四柱 = 戊申 戊午 戊戌 戊午（语料 L497-500 重建）", () => {
    const c = chartOf("1668-06-09") as ReturnType<typeof calculateBazi>;
    expect(`${c.year.gan}${c.year.zhi}`).toBe("戊申");
    expect(`${c.month.gan}${c.month.zhi}`).toBe("戊午");
    expect(`${c.day.gan}${c.day.zhi}`).toBe("戊戌");
    expect(`${c.hour.gan}${c.hour.zhi}`).toBe("戊午");
  });

  it("阳男顺排起运 9 岁：庚申运 1687-1697 覆盖真值年 1688（「交申运」自洽）", () => {
    const c = chartOf("1668-06-09") as ReturnType<typeof calculateBazi> & { majorLucks: Array<{ age: number; startYear: number; ganzhi: string }> };
    expect(c.luckDirection).toBe("顺");
    const gengShen = c.majorLucks.find((l) => l.ganzhi === "庚申");
    expect(gengShen).toBeDefined();
    expect(gengShen!.startYear).toBeLessThanOrEqual(1688);
    expect(gengShen!.startYear + 10).toBeGreaterThan(1688);
  });
});

describe("B1326 八字 EXAM FP/FN 审计现状锁（判据不动，改判据须显式重审）", () => {
  const c = chartOf("1668-06-09");

  function examWindows(year: number, dayun: string) {
    const r = analyzeBaziMonthlyEvents({ chart: c, birthYear: 1668, year, dayunGanZhi: dayun, sex: "male" } as never) as unknown as {
      yearlyWindows: Array<{ eventType: string; evidence: string[] }>;
    };
    return r.yearlyWindows.filter((w) => w.eventType === "EXAM_CERTIFICATION");
  }

  it("真值年 1688 戊辰：EXAM 缺席（诚实 FN 登记，勿静默修复）", () => {
    expect(examWindows(1688, "庚申")).toHaveLength(0);
  });

  it("1686 丙寅强 FP 现状：study_01 学堂+印透证据链（FP 归因锚定，非泛化锁）", () => {
    const wins = examWindows(1686, "己未");
    expect(wins.length).toBeGreaterThan(0);
    expect(wins.some((w) => w.evidence.some((s) => s.includes("临学堂")))).toBe(true);
    expect(wins.some((w) => w.evidence.some((s) => s.includes("印星透出")))).toBe(true);
  });

  it("1687 丁卯弱 FP 现状：仅印星透出单通道证据（manifestation 级）", () => {
    const wins = examWindows(1687, "庚申");
    expect(wins.length).toBeGreaterThan(0);
    for (const w of wins) {
      expect(w.evidence.some((s) => s.includes("印星透出"))).toBe(true);
      expect(w.evidence.some((s) => s.includes("学堂") || s.includes("文昌"))).toBe(false);
    }
  });
});
