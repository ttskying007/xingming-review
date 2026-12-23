/**
 * B422 — 《千里命稿》名人命造对拍 第八组（吴佩孚 / 杜月笙 / 阎锡山）
 *
 * ⚠ 重复锚定声明（B423 审计补记）：本组三例分别与 B409（吴佩孚/阎锡山）、
 *   B410（杜月笙）重复覆盖，千里命稿名人排层人物计数不新增；本文件价值在
 *   叙述锚加强（大运位次/流年冲合锚）与 B409 时辰口径的统一（阎锡山）。
 *   千里命稿名人排层累计 25 例 = B409(2)+B410(3)+B412(4)+B413(4)+B414(1)
 *   +B415(4)+B416(5)+B420(蒋介石/吴经熊 2)。
 *
 * 吴佩孚（L2899）：谱列两版本——版一「甲戍戊辰已酉丁卯」（已=己 OCR 讹字，
 *   韦千里先据此批「土重身强」），版二「甲戍戊辰戊申壬子」（山东蓬莱李洁盒来函
 *   称真命，韦后倾向版二叙述）。历史生日裁决：吴佩孚生于 1874-04-22（农历三月
 *   十七），引擎排得 甲戌/戊辰/己酉/丁卯 与谱版一逐字全合 → 版一为与史实自洽
 *   之排，版二登记为谱中他人异说（1874-04-22 非戊申日，两版本日柱互斥）。
 *
 * 杜月笙（L3009）：谱未列完整四柱但叙述三重锚——「乙生申月」（乙日申月）+
 *   「干透戊庚壬」（年戊/月庚/时壬透干）+「时上见午火」（午时）→ 历史生日
 *   1888-08-22（农历七月十五）午时排得 戊子/庚申/乙丑/壬午 全合；大运顺行，
 *   「五十一之丑运」= 第5运乙丑（start≈5.36，虚岁6起，46-55 岁段）✓。
 *
 * 阎锡山（L2911）：谱叙述锚——「秋木凋零…杀重身轻」（乙日辛酉月）+「癸印
 *   生身」（年干癸）+「丁火食神制杀」（时干丁）+「已运适以冲亥」（命局须有
 *   亥支 → 时柱丁亥非丁丑，丑与巳不冲，B422 初版丑时口径废除）→ 历史生日
 *   1883-10-08（农历九月初八）亥时排得 癸未/辛酉/乙酉/丁亥 与 B409 口径一致；癸未年阴男逆行，
 *   谱「午丁二运」= 第3/4运 戊午/丁巳 ✓，「辛亥年应乡革命」巳亥冲流年锚。
 */
import { describe, expect, it } from "vitest";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";

const gz = (p: { gan: string; zhi: string }) => `${p.gan}${p.zhi}`;

describe("B420 千里命稿对拍 第八组（B422）", () => {
  it("吴佩孚：1874-04-22 卯时 蓬莱 → 甲戌 戊辰 己酉 丁卯（谱版一，历史生日裁决），大运顺行", () => {
    const c = calculateBazi("1874-04-22 06:00", 120.76, 37.81, "Asia/Shanghai", "男", true);
    expect(gz(c.year)).toBe("甲戌");
    expect(gz(c.month)).toBe("戊辰");
    expect(gz(c.day)).toBe("己酉");
    expect(gz(c.hour)).toBe("丁卯");
    expect(c.luckDirection).toBe("顺");
    // 顺行从戊辰起：己巳/庚午/辛未/壬申/癸酉——谱「未运…辛未年一鸣惊人」「午运丁火得禄」「甲运最危」
    expect(c.majorLucks.slice(0, 5).map((l) => l.ganzhi)).toEqual([
      "己巳", "庚午", "辛未", "壬申", "癸酉",
    ]);
    expect(c.luckStartAge).toBeGreaterThan(4.5);
    expect(c.luckStartAge).toBeLessThan(4.7);
  });

  it("杜月笙：1888-08-22 午时 上海 → 戊子 庚申 乙丑 壬午（叙述三重锚），大运顺行丑运位次合谱", () => {
    const c = calculateBazi("1888-08-22 12:00", 121.5, 31.2, "Asia/Shanghai", "男", true);
    expect(gz(c.year)).toBe("戊子");
    expect(gz(c.month)).toBe("庚申");
    expect(gz(c.day)).toBe("乙丑");
    expect(gz(c.hour)).toBe("壬午");
    expect(c.luckDirection).toBe("顺");
    // 顺行从庚申起：辛酉/壬戌/癸亥/甲子/乙丑——「五十一之丑运」= 第5运乙丑
    const lucks = c.majorLucks.map((l) => l.ganzhi);
    expect(lucks.slice(0, 5)).toEqual(["辛酉", "壬戌", "癸亥", "甲子", "乙丑"]);
    expect(lucks[4]).toBe("乙丑");
    expect(c.luckStartAge).toBeCloseTo(5.36, 1);
  });

  it("阎锡山：1883-10-08 亥时 五台 → 癸未 辛酉 乙酉 丁亥（巳运冲亥叙述锚裁决），阴男逆行「午丁二运」合谱", () => {
    const c = calculateBazi("1883-10-08 22:00", 113.25, 38.72, "Asia/Shanghai", "男", true);
    expect(gz(c.year)).toBe("癸未");
    expect(gz(c.month)).toBe("辛酉");
    expect(gz(c.day)).toBe("乙酉");
    expect(gz(c.hour), "时干丁火制杀 + 时支亥供「已运适以冲亥」冲命锚（丑时丁丑版与此叙述矛盾，废除）").toBe("丁亥");
    expect(c.luckDirection).toBe("逆");
    // 逆行从辛酉起：庚申/己未/戊午/丁巳——谱「午丁二运春风和煦」= 戊午/丁巳
    expect(c.majorLucks.slice(0, 4).map((l) => l.ganzhi)).toEqual([
      "庚申", "己未", "戊午", "丁巳",
    ]);
    expect(c.luckStartAge).toBeGreaterThan(10.0);
    expect(c.luckStartAge).toBeLessThan(10.4);
  });
});
