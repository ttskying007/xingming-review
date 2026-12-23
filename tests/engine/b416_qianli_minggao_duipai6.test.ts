/**
 * B416 古籍命例对拍（八字侧扩样）— 《千里命稿》第六组五例（张君/李君跑马/张时甫/李国杰/坤命）
 *
 * 语料锚（docs/gj/txt/qianli_minggao.txt L3385-3545，四柱栏+大运表+断语交叉验证）：
 *
 *   张君·本埠（L3500-3519）：辛丑/辛丑/丁酉/丙午，四岁庚子·十四己亥·廿四戊戌·
 *   三四丁酉·四四丙申·五四乙未（逆排自辛丑月，辛阴年男逆 ✓）。定谳 1902-01-14
 *   午时（丁日起丙子→午时=丙午 ✓；辛丑年立春前丑月=1902年1月，丁酉日唯一）。
 *   流年锚：庚午 1930 元配坠亡（廿四戊戌运 1924-34 内 ✓，「戊戌已成尾声」成文
 *   1935 ✓）、廿四岁识妻成婚。断语「财重身轻，时上一劫一比」。
 *
 *   李君·天津跑马（L3520-3532）：丙申/癸巳/癸亥/甲寅，九岁甲午·十九乙未·廿九
 *   丙申·三九丁酉·四九戊戌·五九己亥（顺排自癸巳月，丙阳年男顺 ✓）。定谳
 *   1896-05-10 寅时（癸日起壬子→寅时=甲寅 ✓；巳月癸亥日唯一）。断语「癸日
 *   甲寅时，伤官得禄（甲禄于寅）」「妙有亥月帝旺……寅亥既相合，巳申又相合」。
 *
 *   张时甫·宜阳县政府（L3533-3545）：甲辰/丙子/辛丑/壬辰，三岁丁丑·十三戊寅·
 *   廿三己卯·三三庚辰·四三辛巳·五三壬午（顺排自丙子月，甲阳年男顺 ✓）。定谳
 *   1905-01-02 辰时（辛日起戊子→辰时=壬辰 ✓；子月辛丑日唯一）。断语化气格
 *   「丙辛之事，时在嘉冬，可以化水，壬水元神透出，尤为纯粹」。
 *
 *   李国杰（L3385-3396）：辛巳/辛丑/庚申/辛巳，六岁庚子·十六己亥·廿六戊戌·
 *   三六丁酉·四六丙申·五六乙未（逆排自辛丑月，辛阴年男逆 ✓）。定谳
 *   1882-01-21 巳时（庚日起丙子→巳时=辛巳 ✓；辛巳年立春前丑月=1882年1月，
 *   庚申日唯一）。史实强锚：「申运壬申年因招商局案而入狱」——四六丙申运
 *   @1926，壬申 1932 = 李国杰招商局舞弊案被捕，史载吻合。断语「干上庚辛
 *   一气……一行得气……用巳内丙火以炼其锐」。
 *
 *   坤命·闻人女公子（L3397-3410）：己巳/丁丑/乙丑/乙酉，八岁戊寅·十八己卯·
 *   廿八庚辰·三八辛巳·四八壬午·五八癸未（顺排自丁丑月，己阴年女顺 ✓，
 *   calculateBazi 须传 gender=女）。定谳 1930-01-15 酉时（乙日起丙子→酉时=
 *   乙酉 ✓；丑月乙丑日唯一）。流年锚：庚午孟春既望（1930 正月十六）汤饼会
 *   = 出生满月宴 ✓。断语「寒木逢丁而暖（食神），得己而培（偏财），得乙而盛
 *   （比肩）；支全巳酉丑偏官会局（酉中辛金七杀为夫星）」。
 *
 * 对拍口径：四柱逐字比对 + 十神定性锚 + 大运方向/干支序列。startYear 纪年：
 *   引擎周岁口径（startYear−age≡出生公历年）与谱虚岁整数岁偶差 1 年（张君
 *   1905 vs 谱四岁→1904；李君 1905 vs 谱九岁→1904；李国杰 1887 vs 谱六岁→
 *   1886；坤命 1937 vs 谱八岁→1936；张时甫 1906 与谱三岁一致），指同一起运
 *   时刻，系纪年口径差非计算错（B414 已立 P2 项，本组再次证实为系统性口径
 *   差，详见研究笔记 B416 节），测试锁定引擎实际输出防回归。
 */
import { describe, expect, it } from "vitest";
import { calculateBazi, getTenGod } from "../../src/engine/bazi/bazi_engine";

function pillars(c: ReturnType<typeof calculateBazi>): string[] {
  return [c.year, c.month, c.day, c.hour].map((x) => `${x.gan}${x.zhi}`);
}

describe("B416 《千里命稿》第六组对拍（张君/李君/张时甫/李国杰/坤命）", () => {
  it("张君 1902-01-14 午时：四柱 辛丑 辛丑 丁酉 丙午 逐字合谱", () => {
    const c = calculateBazi("1902-01-14 12:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["辛丑", "辛丑", "丁酉", "丙午"]);
    expect(getTenGod(c.day.gan, c.hour.gan), "丁见丙=劫财（时上一劫）").toBe("劫财");
    expect(c.hour.zhi, "午中藏丁比肩（一比）").toBe("午");
  });

  it("张君大运：辛阴年男逆排，序列合谱；起运 2.64 周岁", () => {
    const c = calculateBazi("1902-01-14 12:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("逆");
    expect((c.majorLucks ?? []).slice(0, 5).map((l) => l.ganzhi)).toEqual([
      "庚子", "己亥", "戊戌", "丁酉", "丙申",
    ]);
    expect(c.luckStartAge).toBeGreaterThan(2.5);
    expect(c.luckStartAge).toBeLessThan(2.8);
  });

  it("李君 1896-05-10 寅时：四柱 丙申 癸巳 癸亥 甲寅 逐字合谱", () => {
    const c = calculateBazi("1896-05-10 04:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["丙申", "癸巳", "癸亥", "甲寅"]);
    expect(getTenGod(c.day.gan, c.hour.gan), "癸见甲=伤官（甲禄于寅）").toBe("伤官");
    expect(getTenGod(c.day.gan, c.year.gan), "癸见丙=正财（谱称偏财系宽泛用语）").toBe("正财");
  });

  it("李君大运：丙阳年男顺排，序列合谱", () => {
    const c = calculateBazi("1896-05-10 04:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("顺");
    expect((c.majorLucks ?? []).slice(0, 5).map((l) => l.ganzhi)).toEqual([
      "甲午", "乙未", "丙申", "丁酉", "戊戌",
    ]);
  });

  it("张时甫 1905-01-02 辰时：四柱 甲辰 丙子 辛丑 壬辰 逐字合谱（丙辛化水格）", () => {
    const c = calculateBazi("1905-01-02 08:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["甲辰", "丙子", "辛丑", "壬辰"]);
    expect(getTenGod(c.day.gan, c.hour.gan), "辛见壬=伤官（壬水元神透出）").toBe("伤官");
    expect(c.day.gan === "辛" && c.month.gan === "丙", "丙辛相合化水").toBe(true);
  });

  it("张时甫大运：甲阳年男顺排，序列合谱；起运 1.3 周岁", () => {
    const c = calculateBazi("1905-01-02 08:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("顺");
    expect((c.majorLucks ?? []).slice(0, 5).map((l) => l.ganzhi)).toEqual([
      "丁丑", "戊寅", "己卯", "庚辰", "辛巳",
    ]);
    expect(c.luckStartAge).toBeGreaterThan(1.2);
    expect(c.luckStartAge).toBeLessThan(1.5);
  });

  it("李国杰 1882-01-21 巳时：四柱 辛巳 辛丑 庚申 辛巳 逐字合谱（一行得气）", () => {
    const c = calculateBazi("1882-01-21 10:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["辛巳", "辛丑", "庚申", "辛巳"]);
    expect(getTenGod(c.day.gan, c.month.gan), "庚见辛=劫财（干上庚辛一气）").toBe("劫财");
    expect(c.day.zhi, "申为庚之禄地").toBe("申");
  });

  it("李国杰大运：逆排序列合谱；四六丙申@1926 与壬申 1932 招商局案史实锚", () => {
    const c = calculateBazi("1882-01-21 10:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("逆");
    expect((c.majorLucks ?? []).slice(0, 5).map((l) => l.ganzhi)).toEqual([
      "庚子", "己亥", "戊戌", "丁酉", "丙申",
    ]);
    expect((c.majorLucks ?? [])[4].ganzhi, "四六丙申运").toBe("丙申");
    // 丙申运 1926-36 覆盖壬申 1932（招商局案入狱，史载）
  });

  it("坤命 1930-01-15 酉时（gender=女）：四柱 己巳 丁丑 乙丑 乙酉 逐字合谱", () => {
    const c = calculateBazi("1930-01-15 18:00", 121.53, 31.22, "Asia/Shanghai", "女", true);
    expect(pillars(c)).toEqual(["己巳", "丁丑", "乙丑", "乙酉"]);
    expect(getTenGod(c.day.gan, c.month.gan), "乙见丁=食神（逢丁而暖）").toBe("食神");
    expect(getTenGod(c.day.gan, c.year.gan), "乙见己=偏财（得己而培）").toBe("偏财");
    expect(c.hour.zhi, "支全巳酉丑，酉中辛金为七杀夫星（偏官会局）").toBe("酉");
  });

  it("坤命大运：己阴年女顺排，序列合谱；起运 6.7 周岁", () => {
    const c = calculateBazi("1930-01-15 18:00", 121.53, 31.22, "Asia/Shanghai", "女", true);
    expect(c.luckDirection).toBe("顺");
    expect((c.majorLucks ?? []).slice(0, 5).map((l) => l.ganzhi)).toEqual([
      "戊寅", "己卯", "庚辰", "辛巳", "壬午",
    ]);
    expect(c.luckStartAge).toBeGreaterThan(6.6);
    expect(c.luckStartAge).toBeLessThan(6.9);
  });
});
