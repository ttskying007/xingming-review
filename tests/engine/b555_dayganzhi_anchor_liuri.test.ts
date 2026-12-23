/**
 * B555 守门：流日/流时层结构 + 日干支锚点对拍（B554 同构延伸 + P1 锚点 bug 修复锁）。
 *
 * B555 修复（P1 方向语义级锚点错位，非量化调优）：getDayGanzhi /
 * getDayGanzhiIndex 旧锚「1900-01-31=甲子日」差 20 天——三点互洽权威：
 * ①开国大典 1949-10-01=甲子日；②《命理探原》1864-07-18=甲申日（b426 对拍谱载，
 *   与①相距 31120 天≡40，甲子-40=甲申 ✓）；③2000-01-01=戊午日（甲子+54 ✓）。
 * 影响面：紫微流日四化、fortune_engine 日干支、风水日飞星（riri_feixing→cui_position_resolver）。
 *
 * 不变量：
 * ①日干支三锚点对拍 + 逐日 +1 连续性（跨月/跨年）；
 * ②五鼠遁时干：甲己→甲子起/乙庚→丙子/丙辛→戊子/丁壬→庚子/戊癸→壬子，逐时 +1；
 * ③流日命宫：流月命宫起初一顺数（日-1 mod12）——30 日 wrap；流时命宫：流日命宫起子时顺数；
 * ④晚子时归次日（riri_feixing lateZiNextDay）。
 */
import { describe, it, expect } from "vitest";
import { getDayGanzhi, getHourGanzhi, calcLiuriMingGong, calcLiushiMingGong } from "../../src/engine/ziwei/ziwei_transit";
import { getDayGanzhiIndex } from "../../src/engine/fengshui/yang/riri_feixing";
import { compileFullReport } from "../../src/engine/processor";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const mod = (n: number, m: number) => ((n % m) + m) % m;

describe("B555 日干支锚点与流日/流时结构", () => {
  it("三权威锚点对拍（1949 甲子 / 2000 戊午 / 1864 甲申）", () => {
    expect(getDayGanzhi(new Date(1949, 9, 1)), "开国大典=甲子").toEqual({ gan: "甲", zhi: "子" });
    expect(getDayGanzhi(new Date(2000, 0, 1)), "2000-01-01=戊午").toEqual({ gan: "戊", zhi: "午" });
    expect(getDayGanzhi(new Date(1864, 6, 18)), "命理探原 1864-07-18=甲申").toEqual({ gan: "甲", zhi: "申" });
    expect(getDayGanzhiIndex(new Date(1949, 9, 1)).index, "riri_feixing 同锚").toBe(0);
    expect(getDayGanzhiIndex(new Date(2000, 0, 1)).index).toBe(54);
  });

  it("逐日 +1 连续性（跨月/跨年/跨闰月）", () => {
    let d = new Date(2023, 11, 30); // 2023-12-30 → 2024-02-29 跨年跨闰二月
    let prev = getDayGanzhi(d);
    const zi = getDayGanzhiIndex(new Date(2023, 11, 30)).index;
    for (let i = 1; i <= 61; i++) {
      d = new Date(2023, 11, 30 + i);
      const cur = getDayGanzhi(d);
      expect(cur.zhi, `第${i}日支`).toBe(DIZHI[mod(DIZHI.indexOf(prev.zhi) + 1, 12)]);
      expect(getDayGanzhiIndex(d).index, `第${i}日 riri 索引连续`).toBe(mod(zi + i, 60));
      prev = cur;
    }
    // 61 日后回到起点（60 循环）
    expect(getDayGanzhi(new Date(2023, 11, 30 + 60))).toEqual(getDayGanzhi(new Date(2023, 11, 30)));
  });

  it("五鼠遁时干：全 10 日干×12 时辰", () => {
    const START: Record<string, number> = {
      "甲": 0, "己": 0, "乙": 2, "庚": 2, "丙": 4, "辛": 4, "丁": 6, "壬": 6, "戊": 8, "癸": 8,
    };
    const TIANGAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
    for (const gan of TIANGAN) {
      for (let h = 0; h < 12; h++) {
        const r = getHourGanzhi(gan, h);
        expect(r.zhi, `${gan}日${h}时时支`).toBe(DIZHI[h]);
        expect(r.gan, `${gan}日${h}时时干（五鼠遁）`).toBe(TIANGAN[mod(START[gan] + h, 10)]);
      }
    }
  });

  it("晚子时归次日（riri_feixing lateZiNextDay）", () => {
    const day = new Date(2024, 5, 1, 22, 0); // 22:00 → 当日
    const late = new Date(2024, 5, 1, 23, 30); // 23:30 → 次日干支
    expect(getDayGanzhiIndex(day, true).index).toBe(getDayGanzhiIndex(late, true).index - 1);
    expect(getDayGanzhiIndex(late, false).index).toBe(getDayGanzhiIndex(day, false).index);
  });

  for (const c of ALL_STANDARD_CASES.slice(0, 5)) {
    it(`${c.id}：流日/流时顺数结构`, () => {
      const report = compileFullReport(
        c.dateTimeStr,
        c.birthData.longitude ?? 116.4,
        c.birthData.latitude ?? 39.9,
        { useTrueSolarTime: false },
        c.timeZone,
        c.birthData.gender === "male" ? "男" : "女",
      );
      const chart = report.ziweiChart!;
      const lyGong = chart.mingGong; // 以命宫为流月命宫代表位
      for (let day = 1; day <= 30; day++) {
        const lr = calcLiuriMingGong(chart, lyGong, day, "甲");
        expect(lr.mingGong, `${c.id} 流日${day} 命宫`).toBe(mod(lyGong + day - 1, 12));
        expect(lr.dizhi, `${c.id} 流日${day} 地支对应`).toBe(DIZHI[lr.mingGong]);
        expect(lr.palaceName, `${c.id} 流日${day} 宫名合法`).not.toBe("未知");
        expect(lr.sourceGan, `${c.id} 流日${day} sourceGan 透传`).toBe("甲");
        for (let h = 0; h < 12; h++) {
          const ls = calcLiushiMingGong(chart, lr.mingGong, h);
          expect(ls.mingGong, `${c.id} 流时${h}`).toBe(mod(lr.mingGong + h, 12));
        }
      }
    }, 300_000);
  }
});
