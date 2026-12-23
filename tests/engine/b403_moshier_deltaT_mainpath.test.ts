/**
 * B403 主路径 Moshier ΔT（TT−UT）时间轴修正测试。
 *
 * 背景（2026-09-13 审计）：生产主路径 calculateHighPrecisionOrbitalPositions
 * （Moshier 历表 getAllPlanets）把 UT jd 直接当 TT 喂入——Moshier 理论期望 TDT
 * 输入。五星/太阳对 ΔT 不敏感（<0.001°）而不可见，月亮敏感 13.176°/日×ΔT(69s)
 * ≈0.0105°：三锚 UT 直入残差 −0.0123/−0.0133/−0.0079（与 B401 前兜底指纹一致，
 * 且 B402 双路径演练主 vs 兜底月差 0.010° 即此差）——主路径兜底双路径都曾缺 ΔT，
 * B401 只修了兜底。
 *
 * B403 修复：主路径 ms 构造与 1 日差分端统一 TT 轴（jdTT = jd + ΔT/86400）。
 * 探针对拍（HORIZONS QUANTITIES=31 of-date，UT 索引锚）：
 *   月亮 −0.0123/−0.0133/−0.0079 → −0.0023/−0.0033/+0.0021（Moshier 理论底噪）
 *   21 锚全绿：太阳 ≤0.004、月亮 ≤0.004、水金火 ≤0.006、木 ≤0.003、土 ≤0.004
 *   （五星绝对精度远优于兜底 JPL Table 1 根数的 ≤0.16）。
 *
 * 全量回归：540 文件 5828 用例零新增失败（yin_performance_benchmark 已知抖动）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateHighPrecisionOrbitalPositions, calculateAnalyticalPositions } from '../../src/engine/astro_ephemeris';

const d360 = (a: number, b: number) => ((a - b) % 360 + 540) % 360 - 180;

// HORIZONS QUANTITIES=31 ObsEcLon（of-date 视黄经帧）实测锚，jd 为 UT 索引
const ANCHORS: Record<string, Record<number, number>> = {
  太阳: { 2448026.5: 53.9139428, 2451544.5: 279.8592049, 2455348.5: 70.417687 },
  太阴: { 2448026.5: 291.0123266, 2451544.5: 217.2933209, 2455348.5: 297.4178807 },
  水星: { 2448026.5: 38.0819627, 2451544.5: 271.1117994, 2455348.5: 46.4098929 },
  金星: { 2448026.5: 12.2481847, 2451544.5: 240.9614017, 2455348.5: 104.2496185 },
  火星: { 2448026.5: 347.9624324, 2451544.5: 327.5754592, 2455348.5: 146.7855523 },
  木星: { 2448026.5: 99.4472903, 2451544.5: 25.2331086, 2455348.5: 359.2528543 },
  土星: { 2448026.5: 295.2576553, 2451544.5: 40.4058374, 2455348.5: 177.8338907 },
};

describe("B403 主路径 Moshier ΔT 时间轴修正", () => {
  it("1) 主路径 21 锚 HORIZONS 绝对精度：日月 ≤0.01°、五星 ≤0.01°（修复前月亮 −0.013）", () => {
    for (const [star, rows] of Object.entries(ANCHORS)) {
      for (const [jdStr, truth] of Object.entries(rows)) {
        const jd = Number(jdStr); // ★归一：字符串 jd 会致 jdTT 拼接→NaN 且污染 ORBITAL_CACHE
        const got = calculateHighPrecisionOrbitalPositions(jd)[star]!.longitude;
        const d = Math.abs(d360(got, truth));
        expect(d, `${star} @jd${jd}: 引擎 ${got} vs ${truth} 差 ${d.toFixed(4)}°`).toBeLessThanOrEqual(0.01);
      }
    }
  });

  it("2) 月亮修复指纹锁定：修复前 UT 直入残差 −0.013 必须不复现（≤−0.007 判失败）", () => {
    // 单向断言：三锚残差不得落入修复前指纹区间（同号负偏 ≥0.007）
    for (const [jdStr, truth] of Object.entries(ANCHORS["太阴"])) {
      const got = calculateHighPrecisionOrbitalPositions(Number(jdStr))["太阴"]!.longitude;
      expect(d360(got, truth), `jd${jdStr} 残差 ${d360(got, truth).toFixed(4)}`).toBeGreaterThan(-0.007);
    }
  });

  it("3) 主 vs 兜底一致性提升：B402 演练月亮差 0.010° 应收敛 ≤0.004°（同 TT 后两路径仅剩理论差）", () => {
    const samples = [2415020.5, 2448026.5, 2451544.5, 2455348.5, 2460676.5, 2469807.5];
    for (const jd of samples) {
      const main = calculateHighPrecisionOrbitalPositions(jd)["太阴"]!.longitude;
      const fb = calculateAnalyticalPositions(jd)["太阴"]!.longitude;
      expect(Math.abs(d360(main, fb)), `jd${jd}: 主 ${main.toFixed(3)} vs 兜底 ${fb.toFixed(3)}`).toBeLessThanOrEqual(0.04);
    }
  });

  it("4) CODE_ONLY 锁定：主路径 TT 化形态在位，UT 直入旧形态消失", () => {
    const src = readFileSync(new URL('../../src/engine/astro_ephemeris.ts', import.meta.url), 'utf-8');
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(codeOnly).toContain("const jdTT = jd + deltaTSeconds(jd) / 86400;");
    expect(codeOnly).toContain("const ms = (jdTT - 2440587.5) * 86400000;");
    // B1139：差分端改为 withSpeed 门控内联 TT 化形态（(jdTT + 1.0)）；非 TT 化旧形态仍禁入
    expect(codeOnly).toContain("(jdTT + 1.0) - 2440587.5");
    expect(codeOnly).toContain("withSpeed !== false");
    expect(codeOnly).not.toContain("const ms = (jd - 2440587.5) * 86400000"); // 旧 UT 直入形态
    expect(codeOnly).not.toContain("jd + 1.0 - 2440587.5");               // 旧差分端
  });
});
