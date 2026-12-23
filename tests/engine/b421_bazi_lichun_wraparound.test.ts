/**
 * B421 — 八字年柱立春分界「春分后黄经环绕」P0 回归测试
 *
 * Bug 根因（bazi_engine.ts calculateBazi 年界判定）：
 *   旧条件 `sunLong < 315 && utcDate.getUTCMonth() <= 2` 中，3 月下旬（春分后）
 *   太阳黄经绕回 0°~10°，同样满足 <315°，被误判为「立春前」→ 年柱回退一年，
 *   且五虎遁月干连带错。经探针确认 1895/1897/1898/1899/1901/1903 年
 *   3-21~3-31 全部复现（如 1899-03-28 误排「戊戌 乙卯」，应「己亥 丁卯」）。
 *
 * 修复：加黄经下界 270°（冬至）。黄经 ∈ [270,315) 仅出现在冬至→立春段，
 * 配合 month<=2（1-3 月）精确覆盖 1 月全月 + 2 月初，排除 3 月下旬 [0,10°)。
 *
 * 锚值经五虎遁校验：
 *   - 1899-03-28 → 己亥年二月丁卯（己年：甲己丙作首→丙寅/丁卯）✓（吴经熊生日）
 *   - 1895-03-28 → 乙未年二月己卯（乙庚戊寅头→戊寅/己卯）✓
 *   - 1897-03-28 → 丁酉年二月癸卯（丁壬壬寅头→壬寅/癸卯）✓
 *   - 1898-03-28 → 戊戌年二月乙卯（戊癸甲寅头→甲寅/乙卯）✓
 *   - 1901-03-28 → 辛丑年二月辛卯（丙辛庚寅头→庚寅/辛卯）✓
 *   - 1903-03-28 → 癸卯年二月乙卯（戊癸甲寅头→甲寅/乙卯）✓
 *   - 2000-03-25 → 庚辰年二月己卯（乙庚戊寅头→戊寅/己卯）✓
 * 立春分界原有行为回归（不因下界 270° 破坏）：
 *   - 1900-01-15 → 己亥年丁丑月（立春前属前一年）
 *   - 1900-02-01 → 己亥年丁丑月（1900 立春约 2-04）
 *   - 1900-02-06 → 庚子年戊寅月（立春后）
 */
import { describe, expect, it } from "vitest";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";

const SH = { lon: 121.47, lat: 31.23, tz: "Asia/Shanghai" };

function pillars(y: number, m: number, d: number, hh = 12, mm = 0) {
  const c = calculateBazi(
    `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")} ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`,
    SH.lon, SH.lat, SH.tz, "男", true,
  );
  return {
    yz: `${c.year.gan}${c.year.zhi}`,
    mz: `${c.month.gan}${c.month.zhi}`,
    luck: c.luckDirection,
  };
}

describe("B421 立春分界春分后黄经环绕（每年 3 月下旬年柱回退）回归", () => {
  // 修复前全部误回退一年的历史锚点（五虎遁逐组校验）
  const lateMarchAnchors: Array<[number, string, string]> = [
    [1895, "乙未", "己卯"],
    [1897, "丁酉", "癸卯"],
    [1898, "戊戌", "乙卯"],
    [1899, "己亥", "丁卯"],
    [1901, "辛丑", "辛卯"],
    [1903, "癸卯", "乙卯"],
    [2000, "庚辰", "己卯"],
  ];

  it.each(lateMarchAnchors)("3 月下旬年月柱不回退：%d-03-28 → %s %s", (y, yz, mz) => {
    const p = pillars(y, 3, 28);
    expect(p.yz).toBe(yz);
    expect(p.mz).toBe(mz);
  });

  it("吴经熊生日 1899-03-28 06:00 逐字合谱（己亥 丁卯 乙未 己卯）", () => {
    const c = calculateBazi("1899-03-28 06:00", 121.55, 29.87, "Asia/Shanghai", "男", true);
    expect(`${c.year.gan}${c.year.zhi}`).toBe("己亥");
    expect(`${c.month.gan}${c.month.zhi}`).toBe("丁卯");
    expect(`${c.day.gan}${c.day.zhi}`).toBe("乙未");
    expect(`${c.hour.gan}${c.hour.zhi}`).toBe("己卯");
    expect(c.luckDirection).toBe("逆");
  });

  it("3-20/3-21 边界连续性（黄经 0° 春分前后年柱不跳变）", () => {
    expect(pillars(1899, 3, 20).yz).toBe("己亥");
    expect(pillars(1899, 3, 21).yz).toBe("己亥");
    expect(pillars(1899, 3, 31).yz).toBe("己亥");
  });

  it("立春前回退行为保持：1 月与 2 月初属前一年", () => {
    // 1900-01-15：己亥年（庚子前一年）丁丑月
    const jan = pillars(1900, 1, 15);
    expect(jan.yz).toBe("己亥");
    expect(jan.mz).toBe("丁丑");
    // 1900-02-01：立春（约 2-04）前，仍己亥丁丑
    const feb1 = pillars(1900, 2, 1);
    expect(feb1.yz).toBe("己亥");
    expect(feb1.mz).toBe("丁丑");
    // 1900-02-06：立春后，庚子年戊寅月
    const feb6 = pillars(1900, 2, 6);
    expect(feb6.yz).toBe("庚子");
    expect(feb6.mz).toBe("戊寅");
  });

  it("2 月立春后不回退（下界 270° 不影响黄经 315-360 段）", () => {
    // 1899-02-04 立春当日后：己亥 丙寅
    const p = pillars(1899, 2, 5);
    expect(p.yz).toBe("己亥");
    expect(p.mz).toBe("丙寅");
  });

  it("12 月下旬（黄经 270° 附近）不触发回退分支", () => {
    // 1899-12-25 冬至后：己亥年丙子月（12 月不进 month<=2 分支）
    const p = pillars(1899, 12, 25);
    expect(p.yz).toBe("己亥");
    expect(p.mz).toBe("丙子");
  });
});
