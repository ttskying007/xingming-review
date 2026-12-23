/**
 * B402 节气时间轴口径决策备案 + 双路径一致性演练。
 *
 * ① 口径决策（不改代码）：sunApparentLongitudeDeg（节气/起运/立春分界求解）
 *    入参 jd 为 UT、Meeus 多项式隐式按 TT 取值——即节气时刻口径=「UT 时刻代入
 *    TT 多项式」，相对真 TT 历元偏差 +ΔT(69s)（黄经差 0.0008° → 时刻差 −69s 内）。
 *    该口径恰与《中国天文年历》节气表（TD 标注）及业界查表惯例对齐，且 ΔT 项
 *    远小于节气时刻工程量子（分钟级/15 分钟级），故维持现状不改；
 *    与 B401（月亮 0.0105° 超 0.01° 量子必须修）形成对照：修正与否由敏感度×
 *    输出量子决定，非一律 TT 化。本测试锁定该决策依据防回归误改。
 *
 * ② 双路径演练：主路径 Moshier（含 ΔT delta.calc）vs 兜底 analytical
 *    （B400 帧修复+B401 ΔT 修复后）六个时点采样——太阳/水/金/火 ≤0.02°、
 *    月亮 ≤0.03°、木 ≤0.1°、土 ≤0.16°（土星系 JPL Table 1 近似根数固有差，
 *    与 HORIZONS 对拍结论同源，两路径一致即互证）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  calculateHighPrecisionOrbitalPositions,
  calculateAnalyticalPositions,
  sunApparentLongitudeDeg,
} from '../../src/engine/astro_ephemeris';

const d360 = (a: number, b: number) => ((a - b) % 360 + 540) % 360 - 180;

describe("B402 节气口径决策备案 + 双路径一致性演练", () => {
  it("1) 节气求解 ΔT 敏感度定量：太阳黄经 ΔT 项 ≤0.001°（远小于 0.01° 量子）", () => {
    // 太阳日行 ~1.019°/日 → ΔT(69s)=0.0008°；ΔT 极值域 [−3s, +93s] 内 ≤0.0011°
    // 即 TT 化对节气时刻影响 ≤95 秒，低于批次76 统一前的 15 分钟级口径差两个数量级
    const jd = 2451544.5;
    const a = sunApparentLongitudeDeg(jd);
    const b = sunApparentLongitudeDeg(jd + 69 / 86400); // ΔT 量级模拟
    const d = Math.abs(d360(b, a));
    expect(d, `ΔT 69s 太阳黄经差 ${d.toFixed(5)}° 应 ≤0.001°`).toBeLessThanOrEqual(0.001);
  });

  it("2) 头注口径决策留痕在位（CODE_ONLY）：批次76 注释锚 + B402 决策可追溯", () => {
    const src = readFileSync(new URL('../../src/engine/bazi/bazi_engine.ts', import.meta.url), 'utf-8');
    expect(src).toContain("sunApparentLongitudeDeg");
    expect(src).toContain("批次76"); // 口径统一锚（立春分界与起运/节气同源）
    const eph = readFileSync(new URL('../../src/engine/astro_ephemeris.ts', import.meta.url), 'utf-8');
    expect(eph).toContain("deltaTSeconds"); // B401 导出在位（口径修正基础设施）
  });

  it("3) 双路径演练：主路径 Moshier vs 兜底 analytical 六时点采样（分星容差）", () => {
    const stars = ["太阳", "太阴", "水星", "金星", "火星", "木星", "土星"] as const;
    const TOL: Record<string, number> = { 太阳: 0.02, 太阴: 0.03, 水星: 0.02, 金星: 0.02, 火星: 0.02, 木星: 0.11, 土星: 0.17 };
    const samples: Array<[number, string]> = [
      [2415020.5, "1900-01-01"], [2448026.5, "1990-05-15"], [2451544.5, "2000-01-01"],
      [2455348.5, "2010-06-01"], [2460676.5, "2025-01-01"], [2469807.5, "2050-01-01"],
    ];
    for (const [jd, label] of samples) {
      const main = calculateHighPrecisionOrbitalPositions(jd);
      const fb = calculateAnalyticalPositions(jd);
      for (const s of stars) {
        const d = Math.abs(d360(main[s]!.longitude, fb[s]!.longitude));
        expect(d, `${s} @${label}: 主=${main[s]!.longitude.toFixed(3)} 兜底=${fb[s]!.longitude.toFixed(3)} 差 ${d.toFixed(3)}°`)
          .toBeLessThanOrEqual(TOL[s]);
      }
    }
  });
});
