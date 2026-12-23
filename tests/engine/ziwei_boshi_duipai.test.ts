/**
 * 紫微博士十二神对拍测试（B231，闭合 B226 defer 项）
 *
 * 权威基准：《紫微斗数全书》安十二宫太岁杀禄诀第三十四（docs/gj/txt/ziwei_quanshu_anxing_jue.txt L48-53）：
 *   「要知不论男女命寻禄存星起，阳男阴女顺推轮，阴男阳女逆流行」
 *   星序诀：「博士力士青龙续，小耗将军及奏书，蜚廉喜神病符录，天耗伏兵至宫府」
 *   ——博士起禄存宫（=年干禄位），十二神依诀序轮排，阳男/阴女顺行、阴男/阳女逆行。
 * 引擎实装：ziwei_misc_stars.ts BOSHI_START/BOSHI_STARS + ziwei_engine.ts 步骤 8（三系审计批次 18 修正）。
 * 注：将前十二神/岁前十二神语料库暂无独立安星诀（仅零星吉凶判语），维持现状待补库。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  BOSHI_START, BOSHI_STARS,
} from "../../src/engine/ziwei/ziwei_misc_stars.ts";
import { calculateZiweiChart, type ZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";

describe("B231 博士十二神语料锚点（诀第三十四）", () => {
  it("起法/顺逆/星序诀原文在语料库", () => {
    const corpus = readFileSync("docs/gj/txt/ziwei_quanshu_anxing_jue.txt", "utf-8");
    expect(corpus).toContain("安十二宫太岁杀禄诀");
    expect(corpus).toContain("寻禄存星起，阳男阴女顺推轮，阴男阳女逆流行");
    expect(corpus).toContain("博士力士青龙续，小耗将军及奏书，蜚廉喜神病符录，天耗伏兵至宫府");
  });

  it("十二神序与诀序逐字一致", () => {
    expect(BOSHI_STARS).toEqual([
      "博士", "力士", "青龙", "小耗", "将军", "奏书",
      "飞廉", "喜神", "病符", "大耗", "伏兵", "官府",
    ]);
  });

  it("BOSHI_START 十干禄位表对拍（甲寅乙卯丙戊巳丁己午庚申辛酉壬亥癸子）", () => {
    const LU_MAP: Record<string, number> = {
      "甲": 2, "乙": 3, "丙": 5, "丁": 6, "戊": 5,
      "己": 6, "庚": 8, "辛": 9, "壬": 11, "癸": 0,
    };
    for (const gan of Object.keys(LU_MAP)) {
      expect(BOSHI_START[gan], `${gan}干博士应起禄存宫`).toBe(LU_MAP[gan]);
    }
  });
});

describe("B231 盘上全对拍（博士=禄存宫，顺逆按阳男阴女）", () => {
  // 10 干 × 2 性别盘：博士必须落在禄存宫，力士在博士顺/逆一支
  const YARS: Array<{ y: number; m: number; d: number; gan: string; zhi: string }> = [
    { y: 1984, m: 6, d: 15, gan: "甲", zhi: "子" },   // 甲(阳)
    { y: 1985, m: 7, d: 20, gan: "乙", zhi: "丑" },   // 乙(阴)
    { y: 1986, m: 8, d: 10, gan: "丙", zhi: "寅" },   // 丙(阳)
    { y: 1987, m: 9, d: 25, gan: "丁", zhi: "卯" },   // 丁(阴)
    { y: 1988, m: 11, d: 3, gan: "戊", zhi: "辰" },   // 戊(阳)
    { y: 1989, m: 1, d: 8, gan: "己", zhi: "巳" },    // 己(阴)
    { y: 1990, m: 8, d: 10, gan: "庚", zhi: "午" },   // 庚(阳)
    { y: 1991, m: 7, d: 19, gan: "辛", zhi: "未" },   // 辛(阴)
    { y: 1992, m: 3, d: 5, gan: "壬", zhi: "申" },    // 壬(阳)
    { y: 1993, m: 12, d: 28, gan: "癸", zhi: "酉" },  // 癸(阴)
  ];

  const findStarPalace = (chart: ZiweiChart, star: string): number =>
    chart.palaces.findIndex((p) => p.miscStars.includes(star) || p.auxStars.includes(star));

  for (const { y, m, d, gan } of YARS) {
    for (const gender of ["male", "female"] as const) {
      const isYangGan = "甲丙戊庚壬".includes(gan);
      const forward = (isYangGan && gender === "male") || (!isYangGan && gender === "female");
      const label = `${y} ${gan} ${gender === "male" ? "男" : "女"}（${forward ? "顺行" : "逆行"}）`;

      it(`${label}: 博士@禄存宫、力士@博士${forward ? "+1" : "-1"}、官府@博士${forward ? "+11" : "-11"}`, () => {
        const chart = calculateZiweiChart({
          lunarYear: y, lunarMonth: m, lunarDay: d, hour: 5,
          yearGan: gan, yearZhi: "子", gender,
        });
        const lucun = findStarPalace(chart, "禄存");
        expect(lucun).toBeGreaterThanOrEqual(0);
        const boshi = findStarPalace(chart, "博士");
        const lishi = findStarPalace(chart, "力士");
        const guanfu = findStarPalace(chart, "官府");
        expect(boshi, `${label} 博士应起禄存宫`).toBe(lucun);
        expect(lishi).toBe((lucun + (forward ? 1 : 11)) % 12);
        expect(guanfu).toBe((lucun + (forward ? 11 : 1)) % 12);
      });
    }
  }
});
