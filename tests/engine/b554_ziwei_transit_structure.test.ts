/**
 * B554 守门：紫微流运层（流年/流月）结构不变量全域扫（B548/B551 同构——流运面）。
 *
 * 不变量：
 * ①流月干五虎遁：正月干=甲己→丙/乙庚→戊/丙辛→庚/丁壬→壬/戊癸→甲（寅首），逐月 +1（mod10）——全 10 干×12 月；
 * ②流年命宫太岁法（B463）：流年命宫=流年支所坐宫（index=支索引、dizhi=DIZHI[index]）——全 12 支×20 算例；
 * ③流月命宫安斗君法（B63）：斗君=流年太岁宫-(本命月-1)+本命时辰，m 月命宫=斗君+(m-1)——
 *   全 20 算例×12 流年支×12 流月，dizhi/palaceName 合法、sourceGan 与五虎遁一致。
 */
import { describe, it, expect } from "vitest";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";
import { getLiuyueGan, calcLiunianMingGong, calcLiuyueMingGong } from "../../src/engine/ziwei/ziwei_transit";
import { compileFullReport } from "../../src/engine/processor";

const TIANGAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
// 五虎遁正月（寅月）干索引：甲己→丙(2) 乙庚→戊(4) 丙辛→庚(6) 丁壬→壬(8) 戊癸→甲(0)
const WUHU_ZHENGYUE: Record<string, number> = {
  "甲": 2, "己": 2, "乙": 4, "庚": 4, "丙": 6, "辛": 6, "丁": 8, "壬": 8, "戊": 0, "癸": 0,
};
const mod = (n: number, m: number) => ((n % m) + m) % m;

describe("B554 紫微流运层结构不变量全域扫", () => {
  it("五虎遁流月干：全 10 干×12 月", () => {
    for (const gan of TIANGAN) {
      for (let m = 1; m <= 12; m++) {
        const expectGan = TIANGAN[mod(WUHU_ZHENGYUE[gan] + m - 1, 10)];
        expect(getLiuyueGan(gan, m), `流月干 ${gan}年${m}月`).toBe(expectGan);
      }
    }
  });

  for (const c of ALL_STANDARD_CASES) {
    it(`${c.id} ${c.name}：流年/流月命宫全域结构`, () => {
      const report = compileFullReport(
        c.dateTimeStr,
        c.birthData.longitude ?? 116.4,
        c.birthData.latitude ?? 39.9,
        { useTrueSolarTime: false },
        c.timeZone,
        c.birthData.gender === "male" ? "男" : "女",
      );
      const chart = report.ziweiChart!;

      for (let zhi = 0; zhi < 12; zhi++) {
        const gan = TIANGAN[zhi % 10];
        // ② 太岁法：流年命宫=流年支宫
        const ln = calcLiunianMingGong(chart, gan, DIZHI[zhi]);
        expect(ln.mingGong, `${c.id} 流年命宫（${DIZHI[zhi]}年太岁法）`).toBe(zhi);
        expect(ln.dizhi, `${c.id} 流年命宫地支对应`).toBe(DIZHI[zhi]);
        expect(ln.palaceName, `${c.id} 流年命宫事项宫名合法`).not.toBe("未知");

        // ③ 安斗君法：m 月命宫=斗君+(m-1)，干=五虎遁
        const douJun = mod(zhi - ((chart.birthLunarMonth ?? 1) - 1) + (chart.birthHourIdx ?? 0), 12);
        for (let m = 1; m <= 12; m++) {
          const ly = calcLiuyueMingGong(chart, zhi, m, gan);
          expect(ly.mingGong, `${c.id} 流月命宫 ${DIZHI[zhi]}年${m}月`).toBe(mod(douJun + m - 1, 12));
          expect(ly.dizhi, `${c.id} 流月地支 ${DIZHI[zhi]}年${m}月`).toBe(DIZHI[ly.mingGong]);
          expect(ly.sourceGan, `${c.id} 流月干五虎遁 ${DIZHI[zhi]}年${m}月`).toBe(getLiuyueGan(gan, m));
          expect(ly.palaceName, `${c.id} 流月事项宫名合法`).not.toBe("未知");
        }
      }
    }, 300_000);
  }
});
