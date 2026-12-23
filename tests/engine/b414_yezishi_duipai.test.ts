/**
 * B414 古籍命例对拍（八字侧扩样）— 《千里命稿》黄君夜子时案（晚子时换日边界）
 *
 * 语料锚（docs/gj/txt/qianli_minggao.txt L3455-3478，千里命稿著名的早子/夜子时
 * 之争原始文献）：
 *   黄君生于光绪十九年正月初七晚十一时半。韦千里主盘作 癸巳/甲寅/壬辰/庚子，
 *   持「子时既正，无所谓夜」说（子初即换日）。朱傲骨去信质疑，改作
 *   癸巳/甲寅/辛卯/庚子，持「日用今日、时用明日」说。韦氏后又撰文答辩。
 *
 * 历法定谳（清朝朔闰表，ytliu0.github.io/ChineseCalendar 1893 行）：
 *   光绪十九年正月初一 = 公历 1893-02-17（乙酉月建），故正月初七 = 1893-02-23，
 *   其日干支为 辛卯（Feb22 庚寅 / Feb23 辛卯 / Feb24 壬辰 / Feb25 癸巳）。
 *   据此三派裁决：
 *     ① 子初换日派（23:30 已入 24 日）：壬辰日 + 壬日起庚子 → 壬辰庚子 = 韦谱主盘 ✓
 *     ② 朱傲骨派（日用今日、时用明日）：辛卯日 + 明日壬日庚子 → 辛卯庚子 ✓ 自洽
 *     ③ 韦氏若以初七=Feb24（日柱壬辰）解释则与其自身历法矛盾（初七确为 Feb23）。
 *
 * 引擎裁决：calculateBazi 为「子初换日」派 —— 1893-02-23 23:30 →
 *   癸巳 甲寅 壬辰 庚子，与韦谱主盘逐字吻合（engine 主流派别锁定）。
 *
 * 大运：癸阴年男逆排自甲寅月。谱载「七岁癸丑·十七壬子……」。
 *   引擎 luckStartAge 6.70 周岁（起运时刻 1899 秋）→ round=7 周岁 →
 *   startYear = 1893+7 = 1900（周岁口径，startYear-age≡出生年）。
 *   谱「七岁」为虚岁口径 → 1893+7-1 = 1899。两者指同一起运时刻，柱位/方向
 *   完全一致，仅岁数纪年口径差 1 年（周岁 vs 虚岁），诚实标注不强凑。
 */
import { describe, expect, it } from "vitest";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";

function pillars(c: ReturnType<typeof calculateBazi>): string[] {
  return [c.year, c.month, c.day, c.hour].map((x) => `${x.gan}${x.zhi}`);
}

describe("B414 《千里命稿》黄君夜子时案（晚子时换日边界）", () => {
  it("晚子时 1893-02-23 23:30 → 癸巳 甲寅 壬辰 庚子，与韦谱主盘逐字合（子初换日派）", () => {
    const c = calculateBazi("1893-02-23 23:30", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(pillars(c)).toEqual(["癸巳", "甲寅", "壬辰", "庚子"]);
    // 时柱干支自新日干壬起：壬日起庚子 ✓
    expect(c.day.gan).toBe("壬");
    expect(c.hour.gan).toBe("庚");
  });

  it("日柱序列锚（正午）：Feb22 庚寅 / Feb23 辛卯 / Feb24 壬辰 / Feb25 癸巳", () => {
    const expectDay = (d: string, gz: string) => {
      const c = calculateBazi(`${d} 12:00`, 121.53, 31.22, "Asia/Shanghai", "男", true);
      expect(`${c.day.gan}${c.day.zhi}`, d).toBe(gz);
    };
    expectDay("1893-02-22", "庚寅");
    expectDay("1893-02-23", "辛卯"); // 正月初七本日干支（朔闰表）
    expectDay("1893-02-24", "壬辰"); // 韦谱主盘日柱 = 子初换日后的次日柱
    expectDay("1893-02-25", "癸巳");
  });

  it("朱傲骨修订盘（癸巳 甲寅 辛卯 庚子）为异派自洽解，引擎不采纳但历法可复核", () => {
    // 朱派「日用今日」= Feb23 辛卯日；「时用明日」= 次日壬日起庚子。
    // 引擎在 23:30 不产出该组合（engine 换日）；但辛卯日柱本身可由本日午时复核。
    const noon = calculateBazi("1893-02-23 12:00", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(`${noon.day.gan}${noon.day.zhi}`).toBe("辛卯");
    // 派别分歧属历法约定而非对错，文档层诚实披露（见文件头注释）。
  });

  it("大运：癸阴年男逆排，首运癸丑合谱；luckStartAge≈6.7 周岁；startYear 为周岁口径 1900（谱虚岁 1899，同一起运时刻）", () => {
    const c = calculateBazi("1893-02-23 23:30", 121.53, 31.22, "Asia/Shanghai", "男", true);
    expect(c.luckDirection).toBe("逆");
    const lucks = (c.majorLucks ?? []).slice(0, 3).map((l) => l.ganzhi);
    expect(lucks).toEqual(["癸丑", "壬子", "辛亥"]); // 逆排自甲寅月 ✓ 谱「七岁癸丑·十七壬子」
    expect(c.luckStartAge).toBeGreaterThan(6.5);
    expect(c.luckStartAge).toBeLessThan(7.0);
    // 引擎周岁口径：startYear - age ≡ 出生年（1893）
    expect((c.majorLucks ?? [])[0].startYear).toBe(1900);
    // 谱虚岁口径换算核验：起运时刻 1893+6.70 ≈ 1899 秋，虚岁七岁 ✓（文档披露，不断言 1899）
  });
});
