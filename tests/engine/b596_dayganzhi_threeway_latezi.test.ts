/**
 * B596 守门：日干支三方全等锁 + 六爻晚子时换日统一
 *
 * ① 三方等值：liuyao getDayGanZhi（2000-01-07 甲子锚）≡ 阳宅 riri_feixing
 *    getDayGanzhiIndex（1949-10-01 甲子锚）≡ 八字 bazi_engine getGanzhiDayIndex
 *    （JDN+49）——1900-2100 采样无分歧（B596 探针 0 bad），1949-10-01/2000-01-07
 *    甲子日历史锚双过。
 * ② 晚子时（≥23 时）换次日日辰：全库统一口径（bazi hour>=23 / riri lateZiNextDay
 *    默认 true / 六爻《增删卜易》系夜子时属次日）；B596 前 liuyao 缺此处理，
 *    23:00-23:59 起卦日辰错退一日（装卦六亲/旬空全链失真）。
 */
import { describe, it, expect } from "vitest";
import { getDayGanZhi } from "../../src/engine/liuyao/liuyao_engine.ts";
import { getDayGanzhiIndex } from "../../src/engine/fengshui/yang/riri_feixing.ts";
import { getGanzhiDayIndex } from "../../src/engine/bazi/bazi_engine.ts";

const GANS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const ZHIS = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

describe("B596 日干支三方全等 + 晚子时换日", () => {
  it("历史甲子锚双过：1949-10-01 与 2000-01-07 三方均为甲子", () => {
    for (const [y, m, d] of [[1949, 10, 1], [2000, 1, 7]] as const) {
      const dt = new Date(y, m - 1, d, 12);
      const a = getDayGanZhi(dt);
      const b = getDayGanzhiIndex(dt, false);
      const idx = getGanzhiDayIndex(y, m, d, 12);
      expect(`${a.gan}${a.zhi}`, `liuyao ${y}-${m}-${d}`).toBe("甲子");
      expect(`${b.gan}${b.zhi}`, `riri ${y}-${m}-${d}`).toBe("甲子");
      expect(`${GANS[idx % 10]}${ZHIS[idx % 12]}`, `bazi ${y}-${m}-${d}`).toBe("甲子");
    }
  });

  it("1900-2100 采样三方全等（12:00 采样，避开 23 时界）", () => {
    let checked = 0;
    for (let ts = Date.UTC(1900, 0, 1, 4); ts < Date.UTC(2100, 0, 1, 4); ts += 37 * 86400000) {
      const local = new Date(ts + new Date(ts).getTimezoneOffset() * 60000);
      const a = getDayGanZhi(local);
      const b = getDayGanzhiIndex(local, false);
      const idx = getGanzhiDayIndex(local.getFullYear(), local.getMonth() + 1, local.getDate(), 12);
      expect(`${a.gan}${a.zhi}`).toBe(`${b.gan}${b.zhi}`);
      expect(`${b.gan}${b.zhi}`).toBe(`${GANS[idx % 10]}${ZHIS[idx % 12]}`);
      checked++;
    }
    expect(checked).toBeGreaterThan(1900);
  });

  it("晚子时换日：23:00 起卦日辰=次日；22:59=当日（六爻《增删卜易》夜子时属次日）", () => {
    // 2000-01-07 甲子 → 01-10 = 丁卯；23:30 → 应为次日 01-11（戊辰）日辰
    const late = new Date(2000, 0, 10, 23, 30);
    expect(`${getDayGanZhi(late).gan}${getDayGanZhi(late).zhi}`).toBe("戊辰");
    const early = new Date(2000, 0, 10, 22, 59);
    expect(`${getDayGanZhi(early).gan}${getDayGanZhi(early).zhi}`).toBe("丁卯");
    // 分野出口：lateZiNextDay=false 回退子正派
    expect(`${getDayGanZhi(late, false).gan}${getDayGanZhi(late, false).zhi}`).toBe("丁卯");
    // 与 riri 默认口径等值
    expect(getDayGanzhiIndex(late).zhi).toBe("辰");
  });
});
