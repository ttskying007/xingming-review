import { describe, it, expect } from "vitest";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";

/**
 * B2538 八字大运链独立真值对拍锁
 *
 * 语证锚（通行子平法）：
 *   ①阳男阴女顺行、阴男阳女逆行（年干阴阳 × 性别四象限）
 *   ②大运干支从月柱起，顺行/逆行 60 甲子环逐柱推进
 *   ③起运岁 = 距节（顺行取下一节/逆行取上一节）时数 ÷ 72（三日一年）
 *   ④每运 10 年；startYear − age ≡ 公历出生年（P1 修复不变量）
 *
 * 参考实现独立写在锁内（GANZHI60 环 + 方向四象限 + 10 年等差），
 * 跨 4 性别×阴阳干×立春界/月末边界共 8 命例全对拍。
 */

const GAN = "甲乙丙丁戊己庚辛壬癸";
const ZHI = "子丑寅卯辰巳午未申酉戌亥";
const GANZHI60: string[] = [];
for (let i = 0; i < 60; i++) GANZHI60.push(GAN[i % 10] + ZHI[i % 12]);

function refLuckDir(yearGan: string, gender: string): "顺" | "逆" {
  const isYang = GAN.indexOf(yearGan) % 2 === 0;
  const isMale = gender === "男" || gender === "乾造";
  return (isMale && isYang) || (!isMale && !isYang) ? "顺" : "逆";
}

describe("B2538 八字大运独立真值对拍（阳男阴女顺行×60甲子环×10年等差）", () => {
  // 8 命例：覆盖阳男/阴男/阳女/阴女 × 年中/立春界/年末界
  const CASES: Array<{ dt: string; gender: string; expectDir: "顺" | "逆" }> = [
    { dt: "1990-06-15 12:00", gender: "男", expectDir: "顺" },  // 庚午 阳男→顺
    { dt: "1990-06-15 12:00", gender: "女", expectDir: "逆" },  // 庚午 阳女→逆
    { dt: "1985-02-20 08:30", gender: "女", expectDir: "顺" },  // 乙丑 阴女→顺（立春后）
    { dt: "1985-02-20 08:30", gender: "男", expectDir: "逆" },  // 乙丑 阴男→逆
    { dt: "1984-12-10 10:00", gender: "男", expectDir: "顺" },  // 甲子 阳男→顺（年末）
    { dt: "1984-12-10 10:00", gender: "女", expectDir: "逆" },  // 甲子 阳女→逆
    { dt: "2024-02-04 18:00", gender: "男", expectDir: "顺" },  // 甲辰 阳男（2024 立春 16:26 后→甲辰；真值年界实机核）
    { dt: "1972-05-08 06:00", gender: "女", expectDir: "逆" },  // 壬子 阳女→逆（壬=阳干）
  ];

  it("锁1 方向四象限：阳男阴女顺/阴男阳女逆（8 命例）", () => {
    for (const c of CASES) {
      const chart = calculateBazi(c.dt, 116.4, 39.9, "Asia/Shanghai", c.gender, false);
      expect(chart.luckDirection, `${c.dt} ${c.gender}`).toBe(c.expectDir);
      // 参考实现同步校验（含引擎与参考一致）
      expect(refLuckDir(chart.year.gan, c.gender)).toBe(c.expectDir);
    }
  });

  it("锁2 大运干支 = 月柱±idx 沿 60 甲子环逐柱推进（8 命例全链）", () => {
    for (const c of CASES) {
      const chart = calculateBazi(c.dt, 116.4, 39.9, "Asia/Shanghai", c.gender, false);
      const mIdx = GANZHI60.indexOf(chart.month.ganzhi);
      const sign = chart.luckDirection === "顺" ? 1 : -1;
      chart.majorLucks.forEach((luck, i) => {
        expect(luck.ganzhi, `${c.dt} ${c.gender} 第${i + 1}运`).toBe(
          GANZHI60[(mIdx + sign * (i + 1) + 60 * 2) % 60],
        );
      });
    }
  });

  it("锁3 起运结构：每运 10 年等差 + startYear−age≡公历出生年 + 起运岁∈(0,10)", () => {
    for (const c of CASES) {
      const chart = calculateBazi(c.dt, 116.4, 39.9, "Asia/Shanghai", c.gender, false);
      const birthYear = Number(c.dt.slice(0, 4));
      chart.majorLucks.forEach((luck, i) => {
        if (i > 0) expect(luck.age - chart.majorLucks[i - 1].age).toBe(10);
        expect(luck.startYear - luck.age, `${c.dt} ${c.gender} 第${i + 1}运 startYear锚`).toBe(birthYear);
      });
      expect(chart.luckStartAge).toBeGreaterThan(0);
      expect(chart.luckStartAge).toBeLessThan(10);
      // 起运详情结构完整（批次 42 精确迭代口径）
      expect(chart.luckStartDetails.luckStartMethod).toBe("solar_longitude_iterative");
      expect(chart.luckStartDetails.diffHours).toBeGreaterThan(0);
    }
  });
});
