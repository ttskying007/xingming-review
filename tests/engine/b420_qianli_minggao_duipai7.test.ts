/**
 * B420 — 《千里命稿》名人命造对拍 第七组（蒋介石 / 章太炎 / 吴经熊）
 *
 * 语料：docs/gj/txt/qianli_minggao.txt 名人命造区（L2855+）。
 * 方法论：①立春分界 ②虚岁起运=周岁 floor+1 ③阴男逆/阳男顺
 *         ④时辰取中值+真太阳时边界核验。
 *
 * 跳过登记（宁缺毋滥）：
 * - 宋子文（谱记 1894-12-04 午时，谱日柱庚申）：历史生日 1894-12-04 引擎排得庚辰，
 *   与谱庚申不合；谱「坐禄」断语与庚申自洽但与官方日期矛盾 → 判谱记异文，
 *   以历史生日裁决引擎，登记不改（无权威谱本原件佐证）。
 * - 马占山、商震：生辰史料歧义（农历公历换算/年份存疑），不强判。
 * - 袁寒云/郑正秋：L3041 段四柱属袁寒云（郑问袁命），郑本人四柱未显式出现。
 *
 * 吴经熊（1899-03-28 寅时宁波）即 B421 P0 年界 bug 的发现载体：
 *   旧引擎 3 月下旬黄经环绕误判立春前 → 年柱回退为戊戌；修复后 己亥 全合谱。
 */
import { describe, expect, it } from "vitest";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";

function bazi(
  dt: string, lon: number, lat: number, gender: "男" | "女" = "男",
) {
  return calculateBazi(dt, lon, lat, "Asia/Shanghai", gender, true);
}

const gz = (p: { gan: string; zhi: string }) => `${p.gan}${p.zhi}`;

describe("B420 千里命稿对拍 第七组", () => {
  it("蒋介石：1887-10-31 午时 奉化 → 丁亥 庚戌 己巳 庚午，大运逆行", () => {
    const c = bazi("1887-10-31 12:00", 121.41, 29.66);
    expect(gz(c.year)).toBe("丁亥");
    expect(gz(c.month)).toBe("庚戌");
    expect(gz(c.day)).toBe("己巳");
    expect(gz(c.hour)).toBe("庚午");
    expect(c.luckDirection).toBe("逆");
    // 谱：初九己酉、十九戊申、廿九丁未、三九丙午、四九乙巳
    const lucks = c.majorLucks.map((l) => l.ganzhi);
    expect(lucks.slice(0, 5)).toEqual(["己酉", "戊申", "丁未", "丙午", "乙巳"]);
    // startAge ≈ 7.52（虚岁 8，谱记初九）；沿用 B416 决策锁定引擎输出
    expect(c.luckStartAge).toBeCloseTo(7.52, 1);
  });

  it("章太炎：1869-01-12 申时 杭州 → 戊辰 乙丑 癸卯 庚申，大运顺行", () => {
    const c = bazi("1869-01-12 16:00", 120.16, 30.25);
    expect(gz(c.year)).toBe("戊辰");
    expect(gz(c.month)).toBe("乙丑");
    expect(gz(c.day)).toBe("癸卯");
    expect(gz(c.hour)).toBe("庚申");
    expect(c.luckDirection).toBe("顺");
    // 谱：七岁丙寅、十七丁卯、廿七戊辰、三十七己巳、四十七庚午
    const lucks = c.majorLucks.map((l) => l.ganzhi);
    expect(lucks.slice(0, 5)).toEqual(["丙寅", "丁卯", "戊辰", "己巳", "庚午"]);
    expect(c.luckStartAge).toBeCloseTo(7.47, 1);
  });

  it("吴经熊：1899-03-28 寅时 宁波 → 己亥 丁卯 乙未 己卯，大运逆行（B421 修复后）", () => {
    const c = bazi("1899-03-28 06:00", 121.55, 29.87);
    expect(gz(c.year)).toBe("己亥");
    expect(gz(c.month)).toBe("丁卯");
    expect(gz(c.day)).toBe("乙未");
    expect(gz(c.hour)).toBe("己卯");
    expect(c.luckDirection).toBe("逆");
    // 谱：八岁丙寅、十八乙丑、廿八甲子、三八癸亥、四八壬戌
    const lucks = c.majorLucks.map((l) => l.ganzhi);
    expect(lucks.slice(0, 5)).toEqual(["丙寅", "乙丑", "甲子", "癸亥", "壬戌"]);
    // startAge ≈ 7.38 → 虚岁 8，合谱「八岁」
    expect(c.luckStartAge).toBeCloseTo(7.38, 1);
  });
});
