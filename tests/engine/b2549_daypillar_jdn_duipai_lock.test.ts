/**
 * B2549 六十甲子日柱·儒略日 JDN 独立公式对拍锁（A 方向·择日/八字共同地基）
 *
 * 审计背景：getDayPillar（utils.ts）为 date_selection 全部 15 模块地基；
 * getGanzhiDayIndex（bazi_engine.ts）为八字日柱地基——B2542 已锁 120 格月日组合，
 * 本锁换**独立算法源**：标准 Gregorian JDN 公式（Meeus ch.7）+ 甲子日锚点回归。
 *
 * 独立参考实现（锁内直写，不复用引擎）：
 *   JDN = C + day + E + F - 1524.5（C=2-A+B 世纪闰修正，E/F 年月累积）
 *   dayIdx = (floor(JDN+0.5) + 49) % 60
 * 甲子锚：JDN 2451550.5 = 2000-01-07（北京时）为甲子日 → floor(JDN+0.5)=2451550，
 *   (2451550+49)%60 = 0 ✓ 与引擎常量 +49 自洽。
 */
import { describe, it, expect } from "vitest";
import { getGanzhiDayIndex } from "../../src/engine/bazi/bazi_engine";
import { getDayPillar } from "../../src/engine/date_selection/utils";

const GAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

/** 独立参考实现：Gregorian JDN（Meeus ch.7 标准式，整数日） */
function refJDN(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = Math.floor(A / 4);
  const C = 2 - A + B;
  const E = Math.floor(365.25 * (y + 4716));
  const F = Math.floor(30.6001 * (m + 1));
  return Math.floor(C + day + E + F - 1524.5 + 0.5);
}

/** 独立参考实现：日干支序（2000-01-07 甲子锚） */
function refDayIdx(year: number, month: number, day: number): number {
  return (((refJDN(year, month, day) + 49) % 60) + 60) % 60;
}

describe("B2549 六十甲子日柱 JDN 独立对拍", () => {
  it("锁1 甲子锚点：2000-01-07=甲子；历史/未来已知干支日 5 例", () => {
    expect(refDayIdx(2000, 1, 7)).toBe(0);
    const anchor = getGanzhiDayIndex(2000, 1, 7, 12);
    expect(anchor).toBe(0);
    // 已知锚（历史通例）：
    // 1949-10-01 开国大典日 甲子日（史实锚，广泛记载）
    expect(getGanzhiDayIndex(1949, 10, 1, 12)).toBe(refDayIdx(1949, 10, 1));
    expect(refDayIdx(1949, 10, 1)).toBe(0);
    // 2024-01-01 = 甲辰前……独立算：仅对拍锚（引擎=参考），并核干支语义
    for (const [y, m, d] of [
      [2024, 1, 1],
      [2025, 2, 5],
      [1984, 2, 2],
      [2100, 3, 1],
    ] as const) {
      expect(getGanzhiDayIndex(y, m, d, 12), `${y}-${m}-${d}`).toBe(refDayIdx(y, m, d));
    }
    // 干支语义回核：2000-01-07 日柱=甲子
    const p = getDayPillar(2000, 1, 7);
    expect(p.stem).toBe("甲");
    expect(p.branch).toBe("子");
  });

  it("锁2 连续性：以 2000-01-07 甲子为 0，±700 日逐日推进 %60 环连续", () => {
    // 从锚日向前/向后各 700 天（JDN 整数日推进），引擎与参考逐日相等，且参考自身模 60 环连续
    const anchor = refJDN(2000, 1, 7);
    let prevRef = 0;
    for (let off = 1; off <= 700; off++) {
      // 加 off 天：把 JDN 直接加（Gregorian 连续，跨月/年无界）
      const jdn = anchor + off;
      const ref = (((jdn + 49) % 60) + 60) % 60;
      // 反推 y/m/d（用 JDN→Gregorian 标准逆变换，Meeus ch.7）
      const [y, m, d] = jdnToGregorian(jdn);
      expect(getGanzhiDayIndex(y, m, d, 12), `+${off}d ${y}-${m}-${d}`).toBe(ref);
      // 环连续：日推进 1 → 序 +1 mod 60
      expect((prevRef + 1) % 60).toBe(ref);
      prevRef = ref;
    }
    // 往回 100 天抽查
    for (const off of [1, 7, 30, 60, 100]) {
      const jdn = anchor - off;
      const ref = (((jdn + 49) % 60) + 60) % 60;
      const [y, m, d] = jdnToGregorian(jdn);
      expect(getGanzhiDayIndex(y, m, d, 12), `-${off}d ${y}-${m}-${d}`).toBe(ref);
    }
  });

  it("锁3 getDayPillar ⇔ getGanzhiDayIndex 同源：随机 40 例干支逐位一致", () => {
    // 伪随机确定性序列（线性同余，固定种子，跨平台可复现）
    let s = 123456789;
    const rnd = () => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return s;
    };
    for (let i = 0; i < 40; i++) {
      const y = 1900 + (rnd() % 220);
      const m = 1 + (rnd() % 12);
      const d = 1 + (rnd() % 28);
      const seq = getGanzhiDayIndex(y, m, d, 12);
      const p = getDayPillar(y, m, d);
      expect(p.stem, `${y}-${m}-${d} 干`).toBe(GAN[seq % 10]);
      expect(p.branch, `${y}-${m}-${d} 支`).toBe(ZHI[seq % 12]);
      expect(seq, `${y}-${m}-${d} 与参考`).toBe(refDayIdx(y, m, d));
    }
  });
});

/** JDN → Gregorian（Meeus ch.7 逆变换，返回 [y, m, d]） */
function jdnToGregorian(jdn: number): [number, number, number] {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const dd = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * dd) / 4);
  const mm = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * mm + 2) / 5) + 1;
  const month = mm + 3 - 12 * Math.floor(mm / 10);
  const year = 100 * b + dd - 4800 + Math.floor(mm / 10);
  return [year, month, day];
}
