/**
 * B561 守门：流日飞星三元日白真法锚定锁。
 *
 * 权威（《玉匣记·三元日白歌》，多源歌诀一致）：
 * 「冬至雨水及谷雨，阳顺一七四中游；夏至处暑霜降后，九三六星逆行求」
 * ——各节气后第一个甲子日分别起一/七/四（阳遁顺行）、九/三/六（阴遁逆行）。
 * B561 反正旧二元近似（甲子日恒一白/九紫，2/3 时段偏差 ±3/±6 星）。
 *
 * 锁定面：①六段甲子锚 = 各段基准星；②锚次日顺/逆行 +1/−1；
 * ③跨年冬至段连续性（段内无缝不重置）；④段尾→段首换元跳变正确；
 * ⑤1949 历史双甲子锚（B555 锚日交叉验证：开国甲子日=处暑段三碧）。
 */
import { describe, it, expect } from "vitest";
import { getDayFlyingStar, getDayGanzhiIndex } from "../../src/engine/fengshui/yang/riri_feixing";

/** 从某日起找第 n 日内第一个甲子日 */
function firstJiazi(y: number, m: number, d: number): { date: Date; star: number; next: number } {
  for (let i = 0; i < 60; i++) {
    const dt = new Date(y, m - 1, d + i);
    if (getDayGanzhiIndex(dt).index === 0) {
      const next = new Date(y, m - 1, d + i + 1);
      return { date: dt, star: getDayFlyingStar(dt), next: getDayFlyingStar(next) };
    }
  }
  throw new Error("60 日内无甲子（不可能）");
}

describe("B561 三元日白真法锚定锁", () => {
  it("① 六段甲子锚 = 基准星（一/七/四/九/三/六），2026 周期", () => {
    // 冬至段（阳上元一白）：2025-12-21 恰为甲子
    expect(getDayFlyingStar(new Date(2025, 11, 21))).toBe(1);
    // 雨水段（阳中元七赤）：2026-02-19 恰为甲子
    expect(getDayFlyingStar(new Date(2026, 1, 19))).toBe(7);
    // 谷雨段（阳下元四绿）：2026-04-20 后第一个甲子
    expect(firstJiazi(2026, 4, 20).star).toBe(4);
    // 夏至段（阴上元九紫）：2026-06-21 后第一个甲子
    expect(firstJiazi(2026, 6, 21).star).toBe(9);
    // 处暑段（阴中元三碧）：2026-08-23 后第一个甲子
    expect(firstJiazi(2026, 8, 23).star).toBe(3);
    // 霜降段（阴下元六白）：2026-10-23 后第一个甲子
    expect(firstJiazi(2026, 10, 23).star).toBe(6);
  });

  it("② 锚次日顺/逆行：阳遁 +1、阴遁 −1", () => {
    expect(getDayFlyingStar(new Date(2025, 11, 22))).toBe(2);  // 乙丑（冬至段顺）
    expect(getDayFlyingStar(new Date(2026, 1, 20))).toBe(8);   // 乙丑（雨水段顺）
    const xz = firstJiazi(2026, 6, 21);
    expect(xz.next).toBe(8); // 阴遁甲子次日乙丑八白（逆）
  });

  it("③ 跨年冬至段连续性：2025-12-21 甲子起一白，段内逐日顺推不重置", () => {
    // 2026-01-15 = 甲子后 25 日 → 1+25=26 → 8
    expect(getDayFlyingStar(new Date(2026, 0, 15))).toBe(8);
    expect(getDayFlyingStar(new Date(2026, 1, 17))).toBe(5); // 58 日 → 5
    expect(getDayFlyingStar(new Date(2026, 1, 18))).toBe(6); // 59 日 → 6
  });

  it("④ 段尾→段首换元跳变：阳上元末（六）→ 雨水甲子（七）", () => {
    expect(getDayFlyingStar(new Date(2026, 1, 19))).toBe(7);
  });

  it("⑤ 1949 历史双甲子锚交叉验证（B555 锚日）", () => {
    // 1949-06-03 甲子：谷雨段（下元）→ 四绿
    expect(getDayFlyingStar(new Date(1949, 5, 3, 12))).toBe(4);
    // 1949-10-01 甲子（开国大典）：处暑段（中元）→ 三碧
    expect(getDayFlyingStar(new Date(1949, 9, 1, 12))).toBe(3);
    // 夏至段锚 1949-08-02 → 九紫
    expect(firstJiazi(1949, 6, 21).star).toBe(9);
    // 霜降段锚 1949-11-30 → 六白
    expect(firstJiazi(1949, 10, 23).star).toBe(6);
  });
});
