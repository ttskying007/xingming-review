/**
 * B415 古籍命例对拍（八字侧扩样）— 《千里命稿》第五组四例（黄君案后续三例+精神饱满案）
 *
 * 语料锚（docs/gj/txt/qianli_minggao.txt，四柱栏+大运表+断语交叉验证）：
 *
 *   郑君·纱业闻人（L3508-3520）：谱列 乙卯/丙子/乙丑/丁亥，一岁乙亥·十一甲戌·
 *   廿一癸酉·三一壬申·四一辛未·五一庚午（逆排自丙子月）。OCR 考证：乙年子月
 *   应为戊子（五虎遁），丙子月要求甲/己年干，且逆排要求阴年男 → 年柱应为
 *   「己卯」（乙↔己 为典型 OCR 讹字）。日柱扫描唯一解：1879-12-08 亥时 →
 *   己卯 丙子 乙丑 丁亥。流年锚全部吻合：三一壬申@1909（前运壬申十载积资三百万）、
 *   癸亥甲子 1923/24 倾家荡产、庚午@1929 庚运清偿、甲戌 1934 破财、乙亥 1935
 *   今年无余地、丙子 1936 明岁回春（成文于 1935 乙亥 ✓）。
 *   断语定性「天干丙丁与己，一派火土财乡；地支亥子丑卯，尽是水木帮身」。
 *
 *   某军人（L3521-3535）：癸卯/辛酉/乙卯/辛巳，六岁庚申·十六己未·廿六戊午·
 *   三六丁巳·四六丙辰·五六乙卯（逆排自辛酉月，癸阴年男逆 ✓）。定谳
 *   1903-09-24 巳时（乙日起庚子→巳时=辛巳 ✓，辛酉月内乙卯日唯一）。
 *   断语「乙木死於秋，患辛金根深」「幸有癸水之泄金生木」；癸酉 1933「本年
 *   即交午火运」（戊午运 1928-38 内 ✓），后投军得志应南方午火。
 *
 *   杨杏佛（前中央研究院院长，L3536-3546）：癸巳/丙辰/壬申/癸卯，一岁乙卯·
 *   十一甲寅·廿一癸丑·三一壬子·四一辛亥·五一庚戌（逆排自丙辰月，癸阴年男
 *   逆 ✓）。定谳 1893-04-05 卯时（壬日起庚子→卯时=癸卯 ✓；丙辰月内壬申日
 *   唯一，生于清明次日）。史实强锚：四十一岁交辛运（辛亥@1933 ✓）+ 流年癸酉
 *   1933 = 杨杏佛 1933-06-18 遇刺身亡，谱断「辛来合丙……酉更冲卯……不免为
 *   人狙击」逐项应验。
 *
 *   精神饱满案（L3478 附近，技人之子）：甲戌/丁卯/甲申/庚午，八岁戊辰·十八
 *   己巳·廿八庚午·三八辛未·四八壬申·五八癸酉（顺排自丁卯月，甲阳年男顺 ✓）。
 *   定谳 1934-03-14 午时（甲日起甲子→午时=庚午 ✓；丁卯月内甲申日唯一）。
 *   断语「甲生卯月，为至旺之乡。时透庚金，提禄於申」「月头丁火，得禄於时（午）」
 *   ——月刃用杀，杀有伤制。
 *
 * 对拍口径：四柱 calculateBazi（真太阳时）逐字比对 + 十神定性锚 + 大运方向/
 * 干支序列/startYear（startYear=生年+虚岁-1）+ luckStartAge 区间。
 * 诚实标注：郑君年柱按 OCR 考证取己卯（书文乙卯与其月柱/大运表自相矛盾）；
 * 本组四案 startYear 与谱虚岁口径全部吻合无差。
 */
import { describe, expect, it } from "vitest";
import { calculateBazi, getTenGod } from "../../src/engine/bazi/bazi_engine";

function pillars(c: ReturnType<typeof calculateBazi>): string[] {
  return [c.year, c.month, c.day, c.hour].map((x) => `${x.gan}${x.zhi}`);
}

describe("B415 《千里命稿》第五组对拍（郑君/某军人/杨杏佛/精神饱满案）", () => {
  it("郑君 1879-12-08 亥时：四柱 己卯 丙子 乙丑 丁亥（乙卯系己卯 OCR 讹，考证见头注）", () => {
    const c = calculateBazi("1879-12-08 22:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["己卯", "丙子", "乙丑", "丁亥"]);
    // 断语定性：日主乙，天干丙丁己 = 火土财乡（食伤生财）；地支亥子卯水木帮身
    expect(getTenGod(c.day.gan, c.year.gan), "乙见己=偏财").toBe("偏财");
    expect(getTenGod(c.day.gan, c.hour.gan), "乙见丁=食神").toBe("食神");
    // 五虎遁自洽：己年 → 子月丙子 ✓
    expect(`${c.month.gan}${c.month.zhi}`).toBe("丙子");
  });

  it("郑君大运：己阴年男逆排，一岁乙亥@1879，三一壬申@1909 合谱", () => {
    const c = calculateBazi("1879-12-08 22:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("逆");
    expect((c.majorLucks ?? []).slice(0, 6).map((l) => l.ganzhi)).toEqual([
      "乙亥", "甲戌", "癸酉", "壬申", "辛未", "庚午",
    ]);
    expect((c.majorLucks ?? [])[3], "三一壬申（前运壬申十载积资三百万）").toEqual(
      expect.objectContaining({ ganzhi: "壬申", startYear: 1909 })
    );
  });

  it("某军人 1903-09-24 巳时：四柱 癸卯 辛酉 乙卯 辛巳 逐字合谱", () => {
    const c = calculateBazi("1903-09-24 10:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["癸卯", "辛酉", "乙卯", "辛巳"]);
    // 断语定性：乙死于秋，辛金七杀根深受克太重；癸水偏印泄金生木危而有救
    expect(getTenGod(c.day.gan, c.month.gan), "乙见辛=七杀").toBe("七杀");
    expect(getTenGod(c.day.gan, c.year.gan), "乙见癸=偏印").toBe("偏印");
  });

  it("某军人大运：癸阴年男逆排，六岁庚申@1908 合谱（虚岁口径）", () => {
    const c = calculateBazi("1903-09-24 10:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("逆");
    expect((c.majorLucks ?? []).slice(0, 3).map((l) => l.ganzhi)).toEqual([
      "庚申", "己未", "戊午",
    ]);
    expect((c.majorLucks ?? [])[0]).toEqual(
      expect.objectContaining({ ganzhi: "庚申", startYear: 1908 })
    );
  });

  it("杨杏佛 1893-04-05 卯时：四柱 癸巳 丙辰 壬申 癸卯 逐字合谱", () => {
    const c = calculateBazi("1893-04-05 06:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["癸巳", "丙辰", "壬申", "癸卯"]);
    // 断语定性：癸水劫财双透身强；丙火偏财为用，禄于巳（年支）
    expect(getTenGod(c.day.gan, c.year.gan), "壬见癸=劫财").toBe("劫财");
    expect(getTenGod(c.day.gan, c.month.gan), "壬见丙=偏财（用神）").toBe("偏财");
    expect(c.year.zhi, "用神丙禄于巳").toBe("巳");
  });

  it("杨杏佛大运：逆排一岁乙卯@1893；四一辛亥@1933+流年癸酉=1933 遇刺史实双锚", () => {
    const c = calculateBazi("1893-04-05 06:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("逆");
    expect((c.majorLucks ?? []).slice(0, 5).map((l) => l.ganzhi)).toEqual([
      "乙卯", "甲寅", "癸丑", "壬子", "辛亥",
    ]);
    expect((c.majorLucks ?? [])[4], "四十一岁交辛运").toEqual(
      expect.objectContaining({ ganzhi: "辛亥", startYear: 1933 })
    );
  });

  it("精神饱满案 1934-03-14 午时：四柱 甲戌 丁卯 甲申 庚午 逐字合谱", () => {
    const c = calculateBazi("1934-03-14 12:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["甲戌", "丁卯", "甲申", "庚午"]);
    // 断语定性：甲生卯月月刃至旺；庚金七杀时透提禄于申；丁火伤官得禄于午
    expect(getTenGod(c.day.gan, c.hour.gan), "甲见庚=七杀（提禄于申）").toBe("七杀");
    expect(getTenGod(c.day.gan, c.month.gan), "甲见丁=伤官（得禄于午）").toBe("伤官");
    expect(c.hour.zhi, "丁禄在午").toBe("午");
    expect(c.day.zhi, "庚禄在申").toBe("申");
  });

  it("精神饱满案大运：甲阳年男顺排，八岁戊辰@1941 合谱", () => {
    const c = calculateBazi("1934-03-14 12:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("顺");
    expect((c.majorLucks ?? []).slice(0, 3).map((l) => l.ganzhi)).toEqual([
      "戊辰", "己巳", "庚午",
    ]);
    expect((c.majorLucks ?? [])[0]).toEqual(
      expect.objectContaining({ ganzhi: "戊辰", startYear: 1941 })
    );
    expect(c.luckStartAge).toBeGreaterThan(7.3);
    expect(c.luckStartAge).toBeLessThan(7.6);
  });
});
