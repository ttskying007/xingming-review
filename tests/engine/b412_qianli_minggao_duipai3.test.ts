/**
 * B412 古籍命例对拍（八字侧扩样）— 《千里命稿》第三组名人命造四例
 *
 * 语料锚（docs/gj/txt/qianli_minggao.txt，四柱栏+大运表+断语交叉验证）：
 *   夏应堂（L2984-2989）：戊子/癸亥/庚寅/戊寅；断语「金水居于年月，木火居于
 *   日时」「时上戊土之偏印」交叉全合（庚日/亥子水/寅木/戊偏印）；谱载日期扫描
 *   定谳 1888-11-15 寅时（上海 121.53/31.22，立冬后亥月）。
 *   虞洽卿（L2922-2933）：丁卯/丙午/庚午/己卯；大运表 五岁乙巳·十五甲辰·廿五
 *   癸卯·三五壬寅·四五辛丑·五五庚子·六五己亥（逆排自月柱丙午）；断语「庚生
 *   午月，干透丁已（丁官已印），全得力于时上正印」。日期扫描定 1867-06-19 卯时
 *   （庚日起丙子，卯时=己卯 ✓）。
 *   梅兰芳（L3012-3019）：甲午/甲戌/丁酉/癸卯；大运表 六岁乙亥·十六丙子·廿六
 *   丁丑·三六戊寅·四六己卯·五六庚辰（顺排自月柱甲戌）；断语「喜日坐酉金，
 *   时得癸水」。日期扫描定 1894-10-22 卯时（丁壬日起庚子，卯时=癸卯 ✓）。
 *   许世英（L3236-3247）：癸酉/辛酉/乙丑/辛巳；大运表 二岁庚申·十二己未·廿二
 *   戊午·三二丁巳·四二丙辰·五二乙卯·六二甲寅（逆排自月柱辛酉）；断语「乙木
 *   凋零，支金已酉丑，四柱纯金……年头癸水进气，泄金生木，乙有根原，不能从杀，
 *   应作身弱用印」。日期扫描定 1873-09-10 巳时（乙日起丙子，巳时=辛巳 ✓）。
 *
 * 对拍口径：四柱由 calculateBazi（真太阳时）独立排出逐字比对 + 十神定性锚 +
 * 大运方向/干支序列/起运虚岁（虚岁=引擎周岁 floor+1）。
 * 诚实标注：夏应堂引擎起运 7.27 周岁（虚岁 8）vs 谱载「九岁起甲子」差 1 岁，
 * 系韦谱三日折一年粗算与引擎精确节气折算（solar_longitude_iterative）之差；
 * 其余三案起运虚岁逐一吻合。夏谱「现行癸水正官运」一句与谱载大运表无癸运且
 * 庚日癸水为伤官，疑刊误/OCR 误，不作锁定。
 */
import { describe, expect, it } from "vitest";
import { calculateBazi, getTenGod } from "../../src/engine/bazi/bazi_engine";

function pillars(c: ReturnType<typeof calculateBazi>): string[] {
  return [c.year, c.month, c.day, c.hour].map((x) => `${x.gan}${x.zhi}`);
}

describe("B412 《千里命稿》名人命造对拍第三组（夏应堂/虞洽卿/梅兰芳/许世英）", () => {
  it("夏应堂 1888-11-15 寅时：四柱 戊子 癸亥 庚寅 戊寅 逐字合谱", () => {
    const c = calculateBazi("1888-11-15 04:00:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["戊子", "癸亥", "庚寅", "戊寅"]);
    // 断语定性：时上戊土之偏印；月干癸水（谱称「正官」，实为伤官，疑刊误不作锁）
    expect(getTenGod(c.day.gan, c.hour.gan), "庚见戊=偏印").toBe("偏印");
    expect(getTenGod(c.day.gan, c.month.gan), "庚见癸=伤官").toBe("伤官");
    // 金水居于年月（子亥）、木火居于日时（寅木+戊寅纳音/时支寅木）
    expect(["子", "亥"]).toContain(c.year.zhi);
    expect(c.month.zhi).toBe("亥");
    expect(c.day.zhi).toBe("寅");
    expect(c.hour.zhi).toBe("寅");
  });

  it("夏应堂大运：戊阳年男顺排，甲子→乙丑→丙寅→丁卯→戊辰→己巳 序列合谱", () => {
    const c = calculateBazi("1888-11-15 04:00:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection, "戊阳年男顺排").toBe("顺");
    expect((c.majorLucks ?? []).slice(0, 6).map((l) => l.ganzhi)).toEqual([
      "甲子", "乙丑", "丙寅", "丁卯", "戊辰", "己巳",
    ]);
    // 谱载九岁起甲子；引擎 7.27 周岁（虚岁 8）差 1 岁（粗算 vs 精确节气折算），锁引擎精确区间
    expect(c.luckStartAge).toBeGreaterThan(7.0);
    expect(c.luckStartAge).toBeLessThan(7.5);
  });

  it("虞洽卿 1867-06-19 卯时：四柱 丁卯 丙午 庚午 己卯 逐字合谱", () => {
    const c = calculateBazi("1867-06-19 06:00:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["丁卯", "丙午", "庚午", "己卯"]);
    // 断语定性：庚生午月；干透丁（正官）已（正印）；时上正印
    expect(getTenGod(c.day.gan, c.month.zhi === "午" ? "丁" : "丁"), "庚见丁=正官").toBe("正官");
    expect(getTenGod(c.day.gan, "己"), "庚见己=正印").toBe("正印");
    expect(c.month.zhi, "庚生午月").toBe("午");
  });

  it("虞洽卿大运：丁阴年男逆排，五岁虚起乙巳，逆行序列合谱", () => {
    const c = calculateBazi("1867-06-19 06:00:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection, "丁阴年男逆排").toBe("逆");
    expect((c.majorLucks ?? []).slice(0, 7).map((l) => l.ganzhi)).toEqual([
      "乙巳", "甲辰", "癸卯", "壬寅", "辛丑", "庚子", "己亥",
    ]);
    const first = (c.majorLucks ?? [])[0];
    // 谱载五岁乙巳：引擎 4.2x 周岁（floor+1=虚岁 5）✓
    expect(c.luckStartAge).toBeGreaterThan(4.0);
    expect(c.luckStartAge).toBeLessThan(4.5);
    expect(first.ganzhi).toBe("乙巳");
  });

  it("梅兰芳 1894-10-22 卯时：四柱 甲午 甲戌 丁酉 癸卯 逐字合谱", () => {
    const c = calculateBazi("1894-10-22 06:00:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["甲午", "甲戌", "丁酉", "癸卯"]);
    // 断语定性：喜日坐酉金、时得癸水；全局木火太旺（甲甲丁+午戌卯）
    expect(c.day.zhi, "日坐酉金").toBe("酉");
    expect(c.hour.gan, "时得癸水").toBe("癸");
  });

  it("梅兰芳大运：甲阳年男顺排，六岁虚起乙亥，顺行序列合谱", () => {
    const c = calculateBazi("1894-10-22 06:00:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection, "甲阳年男顺排").toBe("顺");
    expect((c.majorLucks ?? []).slice(0, 6).map((l) => l.ganzhi)).toEqual([
      "乙亥", "丙子", "丁丑", "戊寅", "己卯", "庚辰",
    ]);
    const first = (c.majorLucks ?? [])[0];
    // 谱载六岁乙亥：引擎 5.5x 周岁（floor+1=虚岁 6）✓；age 字段处 5/6 舍入边界不锁
    expect(first.ganzhi).toBe("乙亥");
    expect(c.luckStartAge).toBeGreaterThan(5.3);
    expect(c.luckStartAge).toBeLessThan(5.7);
  });

  it("许世英 1873-09-10 巳时：四柱 癸酉 辛酉 乙丑 辛巳 逐字合谱", () => {
    const c = calculateBazi("1873-09-10 10:00:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["癸酉", "辛酉", "乙丑", "辛巳"]);
    // 断语定性：支金已酉丑四柱纯金（巳酉丑三合 + 两酉）；年头癸水（偏印）泄金生木
    expect(["酉", "丑", "巳"]).toContain(c.year.zhi);
    expect(c.month.zhi).toBe("酉");
    expect(c.day.zhi).toBe("丑");
    expect(c.hour.zhi).toBe("巳");
    expect(getTenGod(c.day.gan, c.year.gan), "乙见癸=偏印（年头癸水）").toBe("偏印");
    expect(getTenGod(c.day.gan, c.month.gan), "乙见辛=七杀（从杀格之杀）").toBe("七杀");
  });

  it("许世英大运：癸阴年男逆排，二岁虚起庚申，逆行序列合谱", () => {
    const c = calculateBazi("1873-09-10 10:00:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection, "癸阴年男逆排").toBe("逆");
    expect((c.majorLucks ?? []).slice(0, 7).map((l) => l.ganzhi)).toEqual([
      "庚申", "己未", "戊午", "丁巳", "丙辰", "乙卯", "甲寅",
    ]);
    const first = (c.majorLucks ?? [])[0];
    // 谱载二岁庚申：引擎 0.8x 周岁（floor+1=虚岁 2，startYear=生年+round(0.8x)=1874）✓
    expect(c.luckStartAge).toBeGreaterThan(0.7);
    expect(c.luckStartAge).toBeLessThan(0.95);
    expect(first.ganzhi).toBe("庚申");
    expect(first.startYear).toBe(1874);
  });
});
