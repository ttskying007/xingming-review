/**
 * B410 古籍命例对拍（八字侧扩样）— 《千里命稿》第二组名人命造三例
 *
 * 语料锚（docs/gj/txt/qianli_minggao.txt，四柱栏+大运表+断语交叉验证）：
 *   杜月笙（L2999-3012）：戊子/庚申/乙丑/壬午；断语「乙生申月…时上见午火，
 *   干透戊庚壬」交叉全合（乙日/申月/午时/戊庚壬三透）；历史生日 1888-08-22
 *   （上海高桥 121.63/31.35）午时。
 *   章太炎（L2969-2979）：戊辰/乙丑/癸卯/庚申；断语「官印两透（戊官庚印）、
 *   日坐文昌（癸文昌在卯）、财星绝迹（全局无丙丁）、未运冲提纲（未冲丑）」
 *   交叉全合；历史生日 1869-01-12（杭州余杭 119.98/30.28）申时（庚申=申时，
 *   韦谱时辰裁决：12:00 实测得戊午时，谱载庚申 → 取申时 16:00）。
 *   荣宗敬（L2956-2965）：癸酉/庚申/戊午/甲寅；断语「戊生庚申月，甲寅时，
 *   食神七杀均得禄（庚禄申/甲禄寅）、寅午会火局」交叉全合；谱载日期扫描定
 *   1873-09-03 寅时（无锡 120.33/31.58）。公开资料多作 1873-09-23，该日期
 *   排出辛酉月/戊寅日与谱载四柱不合 → 判日期传源歧异，以谱内自洽四柱为准。
 *
 * 对拍口径：四柱由 calculateBazi（真太阳时）独立排出逐字比对 + 十神定性锚。
 */
import { describe, expect, it } from "vitest";
import { calculateBazi, getTenGod } from "../../src/engine/bazi/bazi_engine";

function pillars(c: ReturnType<typeof calculateBazi>): string[] {
  return [c.year, c.month, c.day, c.hour].map((x) => `${x.gan}${x.zhi}`);
}

describe("B410 《千里命稿》名人命造对拍第二组（杜月笙/章太炎/荣宗敬）", () => {
  it("杜月笙 1888-08-22 午时：四柱 戊子 庚申 乙丑 壬午 逐字合谱", () => {
    const c = calculateBazi("1888-08-22 12:00:00", 121.63, 31.35, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["戊子", "庚申", "乙丑", "壬午"]);
    // 断语定性：乙生申月；干透戊庚壬 = 正财/正官/正印；乙庚合（化金说之源）
    expect(getTenGod(c.day.gan, c.year.gan), "乙见戊=正财").toBe("正财");
    expect(getTenGod(c.day.gan, c.month.gan), "乙见庚=正官").toBe("正官");
    expect(getTenGod(c.day.gan, c.hour.gan), "乙见壬=正印").toBe("正印");
  });

  it("章太炎 1869-01-12 申时：四柱 戊辰 乙丑 癸卯 庚申 逐字合谱", () => {
    const c = calculateBazi("1869-01-12 16:00:00", 119.98, 30.28, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["戊辰", "乙丑", "癸卯", "庚申"]);
    // 断语定性：官印两透 + 财星绝迹（全局无丙丁火）
    expect(getTenGod(c.day.gan, c.year.gan), "癸见戊=正官").toBe("正官");
    expect(getTenGod(c.day.gan, c.hour.gan), "癸见庚=正印").toBe("正印");
    const allGan = pillars(c).map((s) => s[0]).join("");
    expect(allGan).not.toMatch(/[丙丁]/);
  });

  it("荣宗敬 1873-09-03 寅时（谱载日期扫描定谳）：四柱 癸酉 庚申 戊午 甲寅 逐字合谱", () => {
    const c = calculateBazi("1873-09-03 04:00:00", 120.33, 31.58, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["癸酉", "庚申", "戊午", "甲寅"]);
    // 断语定性：食神七杀均得禄（庚禄在申=月支、甲禄在寅=时支）；日支午与会局
    expect(getTenGod(c.day.gan, c.month.gan), "戊见庚=食神（禄在申）").toBe("食神");
    expect(getTenGod(c.day.gan, c.hour.gan), "戊见甲=七杀（禄在寅）").toBe("七杀");
    expect(c.day.zhi).toBe("午");
    expect(c.hour.zhi, "甲禄在寅=时支寅").toBe("寅");
  });

  it("三例大运方向锁：戊子/戊辰/癸酉年男（戊阳顺排、癸阴逆排）", () => {
    const du = calculateBazi("1888-08-22 12:00:00", 121.63, 31.35, "Asia/Shanghai", "男", true);
    expect(du.luckDirection, "杜月笙戊阳年男顺排").toBe("顺");
    expect((du.majorLucks ?? []).slice(0, 3).map((l) => l.ganzhi)).toEqual(["辛酉", "壬戌", "癸亥"]);
    const zhang = calculateBazi("1869-01-12 16:00:00", 119.98, 30.28, "Asia/Shanghai", "男", true);
    expect(zhang.luckDirection, "章太炎戊阳年男顺排").toBe("顺");
    expect((zhang.majorLucks ?? []).slice(0, 3).map((l) => l.ganzhi)).toEqual(["丙寅", "丁卯", "戊辰"]);
    const rong = calculateBazi("1873-09-03 04:00:00", 120.33, 31.58, "Asia/Shanghai", "男", true);
    expect(rong.luckDirection, "荣宗敬癸阴年男逆排").toBe("逆");
    expect((rong.majorLucks ?? []).slice(0, 3).map((l) => l.ganzhi)).toEqual(["己未", "戊午", "丁巳"]);
  });
});
