/**
 * B400 历算帧一致性重锚测试（analytical fallback：日月五星视黄经 of date）。
 *
 * 背景（2026-09-13 审计）：calculateAnalyticalPositions 帧口径不一致——
 *   ① 太阳分支 = 视黄经 of date（Meeus Ch.25 + 章动 4 项 + 光行差）✓
 *   ② 月亮分支旧版 = mean 帧真黄经（表 47.A 60 项，缺章动 Δψ ≤17.6″）
 *   ③ 五星分支旧版 = J2000 帧几何地心黄经（缺岁差 50.29″/yr、章动、周年光行差、光行时）
 * 与主路径 Moshier（ephemeris 库 planet.js：光行时→光行差→岁差→章动→视黄经 of date）
 * 口径不一致——兜底若触发，五星整体偏一岁差量（1990 年生人 −0.14°，HORIZONS 探针实证）。
 *
 * B400 修复管线（全有据）：
 *   1. 光行时 τ = r_geo/c，c = 173.1446327 AU/日（299792.458 km/s），行星 t−τ 重算（2 次迭代）
 *   2. 岁差 J2000→date：p(T) = 5029.0966″·T + 1.11113″·T²（Meeus Ch.21 / IAU 1976）
 *   3. 周年光行差黄经分量 Δλ = −20.4898″·cos(λ☉ − λ)（Meeus Ch.25 一级式）
 *   4. 章动 Δψ：4 项主项（Meeus Ch.22，与太阳分支共用）
 *
 * HORIZONS 真值锚（QUANTITIES=31 apparent ObsEcLon，地心 500@399，UT 0:00；
 * 实证口径 = of-date 视黄经：1990/2010 锚残差恰为 ±10yr 进动差，2000 锚 ≈0）：
 *   - 日月 6 锚（1990-05-15 / 2000-01-01 / 2010-06-01）：_tmp_b400_horizons 探针实抓
 *   - 五星 15 锚：承 B398 测试同一批锚值
 *
 * 已知残留（诚实化）：
 *   - 月亮 −0.008~−0.013° 系 60 项截断级数 + 简化角多项式固有残差
 *   - 木/土 2000 锚 +0.10/−0.16° 系 JPL Table 1 近似根数长期项缺失固有差（B398 已登记）
 *   - 速度差分保留 J2000 帧基准（帧旋/光行时日变 ≤1e-3°/日，远小于速度量子）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateAnalyticalPositions } from '../../src/engine/astro_ephemeris';

const d360 = (a: number, b: number) => ((a - b) % 360 + 540) % 360 - 180;
const rad = (d: number) => (d * Math.PI) / 180;

// HORIZONS QUANTITIES=31 of-date 视黄经锚（_tmp_b400_anchors.json，2026-09-13 实抓）
const SUN_MOON: Record<string, Record<string, number>> = {
  "太阳": { "1990-05-15": 53.9139428, "2000-01-01": 279.8592049, "2010-06-01": 70.417687 },
  "月亮": { "1990-05-15": 291.0123266, "2000-01-01": 217.2933209, "2010-06-01": 297.4178807 },
};
const JD_OF: Record<string, number> = {
  "1990-05-15": 2448026.5, "2000-01-01": 2451544.5, "2010-06-01": 2455348.5,
};

// 五星锚（承 B398：QUANTITIES=31，of-date 口径实证）
const PLANETS: Array<{ jd: number; vals: Record<string, number> }> = [
  { jd: 2448026.5, vals: { 水星: 38.0819627, 金星: 12.2481847, 火星: 347.9624324, 木星: 99.4472903, 土星: 295.2576553 } },
  { jd: 2451544.5, vals: { 水星: 271.1117994, 金星: 240.9614017, 火星: 327.5754592, 木星: 25.2331086, 土星: 40.4058374 } },
  { jd: 2455348.5, vals: { 水星: 46.4098929, 金星: 104.2496185, 火星: 146.7855523, 木星: 359.2528543, 土星: 177.8338907 } },
];

// 独立复算 J2000 帧几何地心黄经（JPL Table 1，与 B398 测试同款实现）
type Elem = { a0: number; aRate: number; e0: number; eRate: number; i0: number; iRate: number; LNode0: number; LNodeRate: number; LPeri0: number; LPeriRate: number; MLong0: number; MLongRate: number };
function helioJ2000Lon(el: Elem, t: number, tEarth: number): number {
  const solve = (e: Elem, tc: number) => {
    const a = e.a0 + e.aRate * tc, ecc = e.e0 + e.eRate * tc;
    const inc = rad(e.i0 + e.iRate * tc), node = rad(e.LNode0 + e.LNodeRate * tc);
    const periDeg = e.LPeri0 + e.LPeriRate * tc, mlong = e.MLong0 + e.MLongRate * tc;
    const M = rad(((mlong - periDeg) % 360 + 360) % 360);
    let E = M;
    for (let k = 0; k < 6; k++) E = E - (E - ecc * Math.sin(E) - M) / (1 - ecc * Math.cos(E));
    const xo = a * (Math.cos(E) - ecc), yo = a * Math.sqrt(1 - ecc * ecc) * Math.sin(E);
    const cw = Math.cos(rad(periDeg) - node), sw = Math.sin(rad(periDeg) - node);
    const cn = Math.cos(node), sn = Math.sin(node), ci = Math.cos(inc), si = Math.sin(inc);
    return {
      x: xo * (cw * cn - sw * sn * ci) - yo * (sw * cn + cw * sn * ci),
      y: xo * (cw * sn + sw * cn * ci) - yo * (sw * sn - cw * cn * ci),
    };
  };
  const earth = solve({
    a0: 1.00000261, aRate: 0.00000562, e0: 0.01671123, eRate: -0.00004392,
    i0: 0, iRate: 0, LNode0: 0, LNodeRate: 0, LPeri0: 102.93768193, LPeriRate: 0.32327364,
    MLong0: 100.46457166, MLongRate: 35999.37244981,
  }, tEarth);
  const p = solve(el, t);
  const lon = Math.atan2(p.y - earth.y, p.x - earth.x) * (180 / Math.PI);
  return ((lon % 360) + 360) % 360;
}

describe("B400 历算帧一致性重锚（日月五星视黄经 of date）", () => {
  it("1) 日月 6 锚 HORIZONS of-date 视黄经：太阳 ≤0.02°、月亮 ≤0.005°（★B401 ΔT 后收紧，原 0.05）", () => {
    for (const [name, vals] of Object.entries(SUN_MOON)) {
      for (const [date, truth] of Object.entries(vals)) {
        const pos = calculateAnalyticalPositions(JD_OF[date]);
        const got = pos[name === "太阳" ? "太阳" : "太阴"]!.longitude;
        const d = Math.abs(d360(got, truth));
        const tol = name === "太阳" ? 0.02 : 0.005;
        expect(d, `${name} ${date}: 引擎 ${got} vs HORIZONS ${truth} 差 ${d.toFixed(4)}°`).toBeLessThanOrEqual(tol);
      }
    }
  });

  it("2) 五星 15 锚：帧差消除后 max ≤0.2°（土星 Table 1 固有差）均值 ≤0.1°", () => {
    let maxAbs = 0, sum = 0, n = 0;
    for (const row of PLANETS) {
      const pos = calculateAnalyticalPositions(row.jd);
      for (const [star, truth] of Object.entries(row.vals)) {
        const got = pos[star]!.longitude;
        const d = Math.abs(d360(got, truth));
        maxAbs = Math.max(maxAbs, d); sum += d; n++;
        expect(d, `${star} @jd${row.jd}: 引擎 ${got} vs ${truth} 差 ${d.toFixed(3)}°`).toBeLessThanOrEqual(0.2);
      }
    }
    expect(sum / n, `均值 ${((sum / n)).toFixed(4)}°`).toBeLessThanOrEqual(0.1);
    // 旧帧差主导时代（1990 五星 ≈+0.14 同号偏移）不复存在：|同锚五星残差符号一致性|检查
    // （修复前 1990 全部 ≈+0.13~+0.18、2010 全部 ≈−0.13~−0.15；修复后水金火 |d|<0.01 且异号）
    for (const row of PLANETS) {
      const pos = calculateAnalyticalPositions(row.jd);
      for (const star of ["水星", "金星", "火星"] as const) {
        expect(Math.abs(d360(pos[star]!.longitude, row.vals[star])), `${star} @jd${row.jd} 应 <0.01°`).toBeLessThan(0.01);
      }
    }
  });

  it("3) 帧一致性不变量：五星输出 = J2000 几何 + p(T) + Δλ_ab + Δψ（残差 ≤0.02°，1990 锚）", () => {
    // 独立管线复算（非引擎代码），验证岁差+光行差+章动补偿精确到位
    const jd = 2448026.5;
    const t = (jd - 2451545.0) / 36525.0;
    const p = (5029.0966 * t + 1.11113 * t * t) / 3600;
    // 太阳几何黄经（独立复算）
    const Ms = rad((357.52911 + 35999.05029 * t) % 360);
    const LsDeg = ((280.46646 + 36000.76983 * t) % 360 + 360) % 360;
    const eqC = 1.914602 * Math.sin(Ms) + 0.019993 * Math.sin(2 * Ms) + 0.000289 * Math.sin(3 * Ms);
    const sunGeo = LsDeg + eqC;
    // 章动 4 项（独立复算）
    const nutOmega = rad(125.04452 - 1934.136261 * t);
    const dpsi = (-17.20 * Math.sin(nutOmega) - 1.32 * Math.sin(2 * rad(LsDeg)) - 0.23 * Math.sin(2 * rad(218.3165 + 481267.8813 * t)) + 0.21 * Math.sin(2 * nutOmega)) / 3600;

    const elems: Record<string, Elem> = {
      "水星": { a0: 0.38709927, aRate: 0.00000037, e0: 0.20563593, eRate: 0.00001906, i0: 7.00497902, iRate: -0.00594749, LNode0: 48.33076593, LNodeRate: -0.12534081, LPeri0: 77.45779628, LPeriRate: 0.16047689, MLong0: 252.2503235, MLongRate: 149472.67411175 },
      "金星": { a0: 0.72333566, aRate: 0.0000039, e0: 0.00677672, eRate: -0.00004107, i0: 3.39467605, iRate: -0.0007889, LNode0: 76.67984255, LNodeRate: -0.27769418, LPeri0: 131.60246718, LPeriRate: 0.00268329, MLong0: 181.979095, MLongRate: 58517.81538729 },
      "火星": { a0: 1.52371034, aRate: 0.00001847, e0: 0.0933941, eRate: 0.00007882, i0: 1.84969142, iRate: -0.00813131, LNode0: 49.55953891, LNodeRate: -0.29257343, LPeri0: -23.94362959, LPeriRate: 0.44441088, MLong0: -4.55343205, MLongRate: 19140.30268499 },
      "木星": { a0: 5.202887, aRate: -0.00011607, e0: 0.04838624, eRate: -0.00013253, i0: 1.30439695, iRate: -0.00183714, LNode0: 100.47390909, LNodeRate: 0.20469106, LPeri0: 14.72847983, LPeriRate: 0.21252668, MLong0: 34.39644051, MLongRate: 3034.74612775 },
      "土星": { a0: 9.53667594, aRate: -0.0012506, e0: 0.05386179, eRate: -0.00050991, i0: 2.48599187, iRate: 0.00193609, LNode0: 113.66242448, LNodeRate: -0.28867794, LPeri0: 92.59887831, LPeriRate: -0.41897216, MLong0: 49.95424423, MLongRate: 1222.49362201 },
    };
    const pos = calculateAnalyticalPositions(jd);
    for (const [star, el] of Object.entries(elems)) {
      const geoJ2000 = helioJ2000Lon(el, t, t);
      const expectLon = geoJ2000 + p - (20.4898 / 3600) * Math.cos(rad(((sunGeo - geoJ2000 - p) % 360 + 360) % 360)) + dpsi;
      const d = Math.abs(d360(pos[star]!.longitude, expectLon));
      expect(d, `${star}: 引擎 ${pos[star]!.longitude} vs 管线预期 ${expectLon.toFixed(4)} 差 ${d.toFixed(4)}°`).toBeLessThanOrEqual(0.02);
    }
  });

  it("4) 速度路径回归：五星 speed 同帧差分（HORIZONS 1990 实锚：金 1.1399/木 0.1892/土 −0.0164/水 −0.1203）", () => {
    // 防跨帧相减回归：若 dLong 混入帧变换/光行时位移，speed 将被放大（0.05~0.5°/日假速度）
    const pos = calculateAnalyticalPositions(2448026.5);
    // HORIZONS 实测锚：金星大距附近高速东行 1.1399°/日（2h 瞬时差分实抓）
    expect(Math.abs(pos["金星"]!.speed - 1.1399)).toBeLessThanOrEqual(0.01);
    // 木星 1990-05-15 顺行 +0.1892°/日（1 日差分实抓；引擎 0.01 日瞬时差分容差 0.01）
    expect(Math.abs(pos["木星"]!.speed - 0.1892)).toBeLessThanOrEqual(0.01);
    // 物理界：五星地心黄经日行 |speed| ≤1.3°/日（金星极值 ~1.2）
    for (const star of ["水星", "金星", "火星", "木星", "土星"] as const) {
      expect(Math.abs(pos[star]!.speed), `${star} speed 超物理界`).toBeLessThanOrEqual(1.3);
    }
    expect(pos["太阴"]!.speed).toBe(13.176);
  });

  it("5) 代码体锁定（CODE_ONLY）：岁差/光行时/光行差/月亮章动四要素在位，旧 mean 帧形态消失", () => {
    const src = readFileSync(new URL('../../src/engine/astro_ephemeris.ts', import.meta.url), 'utf-8');
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    // B400 新管线四要素
    expect(codeOnly).toContain("5029.0966 * t + 1.11113 * t * t");
    expect(codeOnly).toContain("173.1446327 / 36525");
    expect(codeOnly).toContain("20.4898 / 3600");
    expect(codeOnly).toContain("moonMeanLong + moonPerturbation + dpsiSun");
    // 旧月亮 mean 帧（无章动）形态消失
    expect(codeOnly).not.toContain("moonMeanLong + moonPerturbation + 360");
    // 旧五星裸几何直接输出形态消失：输出链路现在必经光行时迭代（x_geo 变量在位）
    expect(codeOnly).toContain("pHelIt.x - earthHel.x");
    expect(codeOnly).toContain("let geoLong = deg(Math.atan2(y_geo, x_geo));");
  });
});
