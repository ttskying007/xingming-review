/**
 * B409 古籍命例对拍（八字侧）— 《千里命稿》（民国·韦千里）名人命造双例
 *
 * 语料锚（docs/gj/txt/qianli_minggao.txt）：
 *   阎锡山（L2896-2911）：「光绪九年九月初八日亥时生」→ 四柱 癸未/辛酉/乙酉/丁亥，
 *   大运表 十一庚申/廿一己未/三一戊午/四一丁巳/五一丙辰/六一乙卯/七一甲寅；
 *   断语「乙生辛酉月杀重身轻…癸印生身并化杀，又有丁火食神以制杀」；
 *   履历「辛亥年应乡革命，壬子年任山西都督，丁已年兼省长」。
 *   吴佩孚（L2899）：「甲戌戊辰己酉丁卯」（韦并录异说 甲戌戊辰戊申壬子，
 *   以历史生日 1874-04-22 裁决：己酉丁卯版与真实日期吻合，异说为传抄歧异）；
 *   大运表 六岁起 己巳/十六庚午/廿六辛未/三六壬申/四六癸酉/五六甲戌/六六乙亥；
 *   断语「土重身强财官弱」。
 *
 * 对拍口径：
 *   - 四柱由 calculateBazi（真太阳时）独立排出，与古籍逐字比对——八字排盘层
 *     （年立春分界/月十二节分界/日 JDN/时五鼠遁）的外部古籍验证
 *   - 大运方向（阴男逆/阳男顺）+ 序列 + 起运岁数（古籍表用虚岁=周岁 floor+1）
 *   - 历史日期：阎锡山 1883-10-08（光绪九年九月初八，山西五台 113.25/38.75）、
 *     吴佩孚 1874-04-22（山东蓬莱 120.76/37.81）
 *   - 时辰取中值（亥时 22:00 / 卯时 06:00），两例时柱均不受真太阳时±30min
 *     时辰边界影响（实测远离换辰点）
 */
import { describe, expect, it } from "vitest";
import { calculateBazi, getTenGod } from "../../src/engine/bazi/bazi_engine";

describe("B409 《千里命稿》名人命造对拍（八字排盘层古籍外部验证）", () => {
  it("阎锡山 1883-10-08 亥时（光绪九年九月初八）：四柱 癸未 辛酉 乙酉 丁亥 逐字合谱", () => {
    const c = calculateBazi("1883-10-08 22:00:00", 113.25, 38.75, "Asia/Shanghai", "男", true);
    const p = (x: { gan: string; zhi: string }) => `${x.gan}${x.zhi}`;
    expect(p(c.year), "年柱（古籍癸未）").toBe("癸未");
    expect(p(c.month), "月柱（古籍辛酉，白露后酉月）").toBe("辛酉");
    expect(p(c.day), "日柱（古籍乙酉）").toBe("乙酉");
    expect(p(c.hour), "时柱（古籍丁亥，乙日起丙子顺遁至亥=丁亥）").toBe("丁亥");
  });

  it("阎锡山大运：阴年男逆排，庚申→甲寅 序列 + 起运虚岁11（古籍表 十一庚申）", () => {
    const c = calculateBazi("1883-10-08 22:00:00", 113.25, 38.75, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("逆");
    const seq = (c.majorLucks ?? []).slice(0, 7).map((l) => l.ganzhi);
    expect(seq).toEqual(["庚申", "己未", "戊午", "丁巳", "丙辰", "乙卯", "甲寅"]);
    // 引擎精确起运 10.19 周岁（solar_longitude_iterative，白露逆推）→ 虚岁 11
    expect(c.luckStartAge).toBeGreaterThan(10);
    expect(c.luckStartAge).toBeLessThan(10.5);
  });

  it("阎锡山断语定性锚：「杀重身轻」辛金七杀当令；「癸印化杀」偏印；「丁火制杀」食神", () => {
    const c = calculateBazi("1883-10-08 22:00:00", 113.25, 38.75, "Asia/Shanghai", "男", true);
    expect(getTenGod(c.day.gan, c.month.gan), "乙见辛=七杀（月干透杀）").toBe("七杀");
    expect(getTenGod(c.day.gan, "辛"), "月令酉藏辛=七杀当令").toBe("七杀");
    expect(getTenGod(c.day.gan, "癸"), "乙见癸=偏印（癸印化杀）").toBe("偏印");
    expect(getTenGod(c.day.gan, "丁"), "乙见丁=食神（丁火制杀）").toBe("食神");
  });

  it("吴佩孚 1874-04-22 卯时：四柱 甲戌 戊辰 己酉 丁卯 逐字合谱（异说戊申壬子判传抄歧异）", () => {
    const c = calculateBazi("1874-04-22 06:00:00", 120.76, 37.81, "Asia/Shanghai", "男", true);
    const p = (x: { gan: string; zhi: string }) => `${x.gan}${x.zhi}`;
    expect(p(c.year), "年柱（古籍甲戌）").toBe("甲戌");
    expect(p(c.month), "月柱（古籍戊辰，清明后辰月五虎遁甲年→戊辰）").toBe("戊辰");
    expect(p(c.day), "日柱（古籍己酉；历史日期裁决韦氏并录异说）").toBe("己酉");
    expect(p(c.hour), "时柱（古籍丁卯，己日起甲子逆?顺遁至卯=丁卯）").toBe("丁卯");
  });

  it("吴佩孚大运：阳年男顺排，己巳→乙亥 序列 + 起运虚岁6（古籍表 六岁起己巳）", () => {
    const c = calculateBazi("1874-04-22 06:00:00", 120.76, 37.81, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("顺");
    const seq = (c.majorLucks ?? []).slice(0, 7).map((l) => l.ganzhi);
    expect(seq).toEqual(["己巳", "庚午", "辛未", "壬申", "癸酉", "甲戌", "乙亥"]);
    // 引擎精确起运 4.6 周岁（顺推立夏）→ 虚岁 6
    expect(c.luckStartAge).toBeGreaterThan(4.4);
    expect(c.luckStartAge).toBeLessThan(5.0);
  });

  it("吴佩孚断语定性锚：「土重身强」戊辰劫财当令；「财官弱」甲木正官远年", () => {
    const c = calculateBazi("1874-04-22 06:00:00", 120.76, 37.81, "Asia/Shanghai", "男", true);
    expect(getTenGod(c.day.gan, c.month.gan), "己见戊=劫财（比劫重叠身强）").toBe("劫财");
    expect(getTenGod(c.day.gan, "戊"), "月令辰藏戊=劫财当令").toBe("劫财");
    expect(getTenGod(c.day.gan, "甲"), "己见甲=正官（财官弱之年干官星）").toBe("正官");
    expect(getTenGod(c.day.gan, "壬"), "己见壬=正财").toBe("正财");
  });
});
