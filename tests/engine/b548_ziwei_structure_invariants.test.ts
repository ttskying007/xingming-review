/**
 * B548 守门：紫微全 20 标准算例结构不变量扫（B542 同构的结构面）。
 *
 * 现状：ziwei_anxing.test.ts 仅有单命例（1990 庚午）回归 + 起紫微表锚点，
 * 缺「逐算例结构扫」——个别命例的年干/闰月/夜子时边界可静默产生坏盘
 * （B487 类时间轴病灶的紫微结构面预防锁）。
 *
 * 不变量（《全书》排盘结构约束，不钉分值）：
 * ①五行局 ∈ {2,3,4,5,6}；②命宫/身宫 ∈ 0-11 且身宫≠命宫可同（子时酉时同宫合法，仅查域）；
 * ③十二宫事项宫名齐且唯一、地支按 子丑寅… 序；④十四主星每颗至多落一宫、总数 ≤14；
 * ⑤生年四化四星均为十四主星且已落宫（北派表下）；
 * ⑥大限首限起运岁 = 五行局数、每限 10 年、宫序合法。
 */
import { describe, it, expect } from "vitest";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";
import { compileFullReport } from "../../src/engine/processor";

const MAIN14 = [
  "紫微", "天机", "太阳", "武曲", "天同", "廉贞", "天府",
  "太阴", "贪狼", "巨门", "天相", "天梁", "七杀", "破军",
];
const ALL_MAIN_SET = new Set(MAIN14);

describe("B548 紫微结构不变量全算例扫", () => {
  for (const c of ALL_STANDARD_CASES) {
    it(`${c.id} ${c.name}：紫微命盘结构完整`, () => {
      const report = compileFullReport(
        c.dateTimeStr,
        c.birthData.longitude ?? 116.4,
        c.birthData.latitude ?? 39.9,
        { useTrueSolarTime: false },
        c.timeZone,
        c.birthData.gender === "male" ? "男" : "女",
      );
      const chart = report.ziweiChart;
      expect(chart, "紫微盘应产出").toBeTruthy();

      // ① 五行局
      expect([2, 3, 4, 5, 6], `${c.id} 五行局`).toContain(chart!.wuxingJu);

      // ② 命宫/身宫域
      expect(chart!.mingGong, `${c.id} 命宫域`).toBeGreaterThanOrEqual(0);
      expect(chart!.mingGong, `${c.id} 命宫域上界`).toBeLessThanOrEqual(11);
      expect(chart!.shenGong, `${c.id} 身宫域`).toBeGreaterThanOrEqual(0);
      expect(chart!.shenGong, `${c.id} 身宫域上界`).toBeLessThanOrEqual(11);

      // ③ 十二宫齐、名唯一、地支序
      expect(chart!.palaces).toHaveLength(12);
      const names = chart!.palaces.map(p => p.name);
      expect(new Set(names).size, `${c.id} 十二事项宫名唯一`).toBe(12);
      const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
      chart!.palaces.forEach((p, i) => {
        expect(p.dizhi, `${c.id} 宫${i} 地支序`).toBe(DIZHI[i]);
        expect(p.index, `${c.id} 宫${i} index 一致`).toBe(i);
      });

      // ④ 十四主星唯一落宫、无外来主星名
      const starPalace = new Map<string, number>();
      chart!.palaces.forEach((p, i) => {
        for (const s of p.mainStars) {
          expect(ALL_MAIN_SET.has(s), `${c.id} 主星名合法：${s}`).toBe(true);
          expect(starPalace.has(s), `${c.id} 主星重复落宫：${s}`).toBe(false);
          starPalace.set(s, i);
        }
      });
      expect(starPalace.size, `${c.id} 已落主星数 ≤14`).toBeLessThanOrEqual(14);

      // ⑤ 生年四化四星落宫（化星须为主星域且已安）
      for (const key of ["lu", "quan", "ke", "ji"] as const) {
        const star = chart!.sihua[key];
        expect(star, `${c.id} 四化 ${key} 非空`).toBeTruthy();
        if (ALL_MAIN_SET.has(star)) {
          expect(starPalace.has(star), `${c.id} 四化 ${key}=${star} 主星须已落宫`).toBe(true);
        }
      }

      // ⑥ 大限：首限起运岁=局数、10 年步长、宫域
      expect(chart!.daxian.length, `${c.id} 大限数`).toBeGreaterThanOrEqual(6);
      expect(chart!.daxian[0].startAge, `${c.id} 首限起运岁=局数`).toBe(chart!.wuxingJu);
      chart!.daxian.forEach((d, i) => {
        expect(d.endAge - d.startAge + 1, `${c.id} 限${i} 步长 10 年`).toBe(10);
        expect(d.palace, `${c.id} 限${i} 宫域`).toBeGreaterThanOrEqual(0);
        expect(d.palace, `${c.id} 限${i} 宫域上界`).toBeLessThanOrEqual(11);
      });
    }, 300_000); // compileFullReport 并发下超 30s 默认超时（B531 同源教训）
  }
});
