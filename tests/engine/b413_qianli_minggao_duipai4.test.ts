/**
 * B413 古籍命例对拍（八字侧扩样）— 《千里命稿》第四组名人命造四例
 *
 * 语料锚（docs/gj/txt/qianli_minggao.txt，四柱栏+大运表+断语交叉验证）：
 *   袁寒云（L3041-3046）：戊子/辛酉/乙未/己卯；断语「乙生辛酉月……庚金七杀，
 *   既旺且盛」「财星之两透」；大运表 七岁壬戌·十七癸亥·廿七甲子·三七乙丑·
 *   四七丙寅·五七丁卯（顺排自辛酉月，戊阳年男顺 ✓）；1931 辛未年殁佐证。
 *   引擎定谳 1888-09-21 卯时（乙日起丙子→卯时=己卯 ✓）。
 *   顾维钧（L3283-3291）：丁亥/癸丑/己亥/戊辰；断语「己生丑月，干透癸水，
 *   支见两亥……全得力于时上戊土之镇水帮身，用神应即归诸戊土劫财」；大运表
 *   九岁壬子·十九辛亥·廿九庚戌·三九己酉·四九戊申·五九丁未·六九丙午（逆排
 *   自癸丑月，丁阴年男逆 ✓）。引擎定谳 1888-01-29 辰时（己日起甲子→辰时=戊辰 ✓；
 *   与顾维钧史载生日 1888-01-29 完全吻合，强佐证）。
 *   刘鸿生（L3425-3435）：戊子/丙辰/丙子/戊子；断语「丙生辰月，干透戊土，
 *   为食神格……月上丙火比肩帮身，支下三子一辰」；大运表 一岁丁巳·十一戊午·
 *   廿一己未·三一庚申·四一辛酉·五一壬戌（顺排自丙辰月，丙阳年男顺 ✓）。
 *   引擎定谳 1888-05-05 子时（丙日起戊子→子时=戊子 ✓；起运 0.15 周岁与谱
 *   「一岁」丁巳相合，出生紧邻立夏）。
 *   蒋邦彦（L3547-3558）：庚辰/己卯/壬寅/辛丑；断语「壬日春生，寅卯辰会起
 *   木局……自取庚金为用，乃伤官用印」；大运表 八岁庚辰·十八辛巳·廿八壬午·
 *   三八癸未·四八甲申·五八乙酉·六八丙戌（顺排自己卯月，庚阳年男顺 ✓）；
 *   1928 戊辰年甲子月殁佐证。引擎定谳 1880-03-14 丑时（壬日起庚子→丑时=辛丑 ✓）。
 *
 * 对拍口径：四柱 calculateBazi（真太阳时）逐字比对 + 十神定性锚 + 大运方向/
 * 干支序列/startYear（startYear=生年+虚岁-1）+ luckStartAge 区间。
 * 诚实标注：起运岁为引擎精确节气折算，与韦谱整数岁表偶差 1 岁（B409-B412 已
 * 裁决口径），本组四案 startYear 全部吻合无差。
 */
import { describe, expect, it } from "vitest";
import { calculateBazi, getTenGod } from "../../src/engine/bazi/bazi_engine";

function pillars(c: ReturnType<typeof calculateBazi>): string[] {
  return [c.year, c.month, c.day, c.hour].map((x) => `${x.gan}${x.zhi}`);
}

describe("B413 《千里命稿》名人命造对拍第四组（袁寒云/顾维钧/刘鸿生/蒋邦彦）", () => {
  it("袁寒云 1888-09-21 卯时：四柱 戊子 辛酉 乙未 己卯 逐字合谱", () => {
    const c = calculateBazi("1888-09-21 06:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["戊子", "辛酉", "乙未", "己卯"]);
    // 断语定性：乙生辛酉月，七杀当令（谱称「庚金七杀」实指辛酉之杀，乙见辛=七杀）
    expect(c.month.gan === "辛" && c.month.zhi === "酉", "杀重身轻").toBe(true);
    expect(getTenGod(c.day.gan, c.year.gan), "乙见戊=正财（财星两透之一）").toBe("正财");
    expect(getTenGod(c.day.gan, c.hour.gan), "乙见己=偏财（财星两透之二）").toBe("偏财");
  });

  it("袁寒云大运：戊阳年男顺排，七岁虚起壬戌，序列合谱 startYear 1894", () => {
    const c = calculateBazi("1888-09-21 06:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("顺");
    expect((c.majorLucks ?? []).slice(0, 6).map((l) => l.ganzhi)).toEqual([
      "壬戌", "癸亥", "甲子", "乙丑", "丙寅", "丁卯",
    ]);
    expect(c.luckStartAge).toBeGreaterThan(5.5);
    expect(c.luckStartAge).toBeLessThan(5.8);
    expect((c.majorLucks ?? [])[0].startYear).toBe(1894);
  });

  it("顾维钧 1888-01-29 辰时：四柱 丁亥 癸丑 己亥 戊辰 逐字合谱（史载生日吻合）", () => {
    const c = calculateBazi("1888-01-29 08:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["丁亥", "癸丑", "己亥", "戊辰"]);
    // 断语定性：干透癸水（偏财）；时上戊土劫财为用神；支见两亥
    expect(getTenGod(c.day.gan, c.month.gan), "己见癸=偏财").toBe("偏财");
    expect(getTenGod(c.day.gan, c.hour.gan), "己见戊=劫财（用神）").toBe("劫财");
    expect(c.year.zhi).toBe("亥");
    expect(c.day.zhi).toBe("亥");
  });

  it("顾维钧大运：丁阴年男逆排，九岁虚起壬子，逆行序列合谱 startYear 1896", () => {
    const c = calculateBazi("1888-01-29 08:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("逆");
    expect((c.majorLucks ?? []).slice(0, 7).map((l) => l.ganzhi)).toEqual([
      "壬子", "辛亥", "庚戌", "己酉", "戊申", "丁未", "丙午",
    ]);
    expect(c.luckStartAge).toBeGreaterThan(7.6);
    expect(c.luckStartAge).toBeLessThan(7.9);
    expect((c.majorLucks ?? [])[0].startYear).toBe(1896);
  });

  it("刘鸿生 1888-05-05 子时：四柱 戊子 丙辰 丙子 戊子 逐字合谱", () => {
    const c = calculateBazi("1888-05-05 00:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["戊子", "丙辰", "丙子", "戊子"]);
    // 断语定性：丙生辰月食神格，双戊透干，月上丙火比肩，支下三子一辰
    expect(getTenGod(c.day.gan, c.year.gan), "丙见戊=食神").toBe("食神");
    expect(getTenGod(c.day.gan, c.hour.gan), "丙见戊=食神（双戊）").toBe("食神");
    expect(getTenGod(c.day.gan, c.month.gan), "丙见丙=比肩").toBe("比肩");
    expect(c.month.zhi).toBe("辰");
    expect([c.year.zhi, c.day.zhi, c.hour.zhi].filter((z) => z === "子").length, "三子").toBe(3);
  });

  it("刘鸿生大运：丙阳年男顺排，一岁虚起丁巳（起运 0.15 周岁近立夏），序列合谱", () => {
    const c = calculateBazi("1888-05-05 00:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("顺");
    expect((c.majorLucks ?? []).slice(0, 5).map((l) => l.ganzhi)).toEqual([
      "丁巳", "戊午", "己未", "庚申", "辛酉",
    ]);
    expect(c.luckStartAge).toBeGreaterThan(0.05);
    expect(c.luckStartAge).toBeLessThan(0.4);
    expect((c.majorLucks ?? [])[0].startYear).toBe(1888);
  });

  it("蒋邦彦 1880-03-14 丑时：四柱 庚辰 己卯 壬寅 辛丑 逐字合谱", () => {
    const c = calculateBazi("1880-03-14 02:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["庚辰", "己卯", "壬寅", "辛丑"]);
    // 断语定性：壬日春生，寅卯辰会木局（伤官）；庚金为用（偏印），伤官用印
    expect([c.year.zhi, c.month.zhi, c.day.zhi].sort()).toEqual(["寅", "卯", "辰"].sort());
    expect(getTenGod(c.day.gan, c.year.gan), "壬见庚=偏印（用神）").toBe("偏印");
    expect(getTenGod(c.day.gan, c.month.gan), "壬见己=正官").toBe("正官");
    expect(getTenGod(c.day.gan, c.hour.gan), "壬见辛=正印").toBe("正印");
  });

  it("蒋邦彦大运：庚阳年男顺排，八岁虚起庚辰，序列合谱 startYear 1887", () => {
    const c = calculateBazi("1880-03-14 02:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("顺");
    expect((c.majorLucks ?? []).slice(0, 7).map((l) => l.ganzhi)).toEqual([
      "庚辰", "辛巳", "壬午", "癸未", "甲申", "乙酉", "丙戌",
    ]);
    expect(c.luckStartAge).toBeGreaterThan(7.1);
    expect(c.luckStartAge).toBeLessThan(7.4);
    expect((c.majorLucks ?? [])[0].startYear).toBe(1887);
  });
});
