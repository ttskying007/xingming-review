/**
 * B4236 — **地心不变量**：行星经度与观测者经纬无关（这条前提支撑着若干"按 JD 缓存"的设计）
 *
 * ## 由来（一次被自己否掉的优化）
 * 想把 `calculateMonthlyTriggers` 里"月中气星历"按 **(年份, 月)** 跨盘缓存：
 * 进程内 A/B 显示 `81 年循环 2,211ms → 5ms`，看上去很美。
 * 但**换到生产**（每个命盘的年份窗口不同：1988→1988–2068、1992→1992–2072）后实测
 * `monthly` 冷 2,035ms → 暖 **114 / 129ms**（改前暖态 99ms）⇒ **没有可测收益**，代码已回退。
 *
 * 原因：已有的 `ORBITAL_CACHE`（按 quantizeJD）早就覆盖了跨盘复用，我那层只是"多一次查表"。
 * **教训**：进程内 A/B 若让两次跑同一批年份，就会把这个成本藏起来 ——
 * **A/B 的输入必须与生产一致**（不同出生年 ⇒ 窗口平移）。
 *
 * ## 本锁保留的价值
 * 那次尝试依赖一个前提：**经度是地心的，与观测者经纬无关**。
 * 这个前提同时支撑着 `ORBITAL_CACHE`（按 JD 缓存，键里没有经纬）、
 * 以及七政/流月等"同一时刻同一星度"的既有口径 —— 值得钉住：
 * 一旦有人改成站心/地平视差口径，**所有按 JD 的缓存都会开始返回错值**，本锁会先红。
 */
import { describe, expect, it } from 'vitest';
import { calculateHighPrecisionOrbitalPositions } from '../../src/engine/astro_ephemeris.ts';

describe('B4236 地心不变量：经度与观测者经纬无关', () => {
  it('三个差异极大的观测点，五大天体经度完全一致', () => {
    const jd = 2451545.0;   // J2000
    const a = calculateHighPrecisionOrbitalPositions(jd, 116.4, 39.9, { withSpeed: false });   // 北京
    const b = calculateHighPrecisionOrbitalPositions(jd, -60.0, -30.0, { withSpeed: false });  // 南半球
    const c = calculateHighPrecisionOrbitalPositions(jd, 0.0, 0.0, { withSpeed: false });
    for (const name of ['太阴', '木星', '火星', '土星', '太阳']) {
      expect(a[name]?.longitude, `${name} 北京 vs 南半球`).toBe(b[name]?.longitude);
      expect(a[name]?.longitude, `${name} 北京 vs (0,0)`).toBe(c[name]?.longitude);
    }
  });

  it('反证：不同时刻经度必须不同（否则上面那条"相等"可能是空值/常量）', () => {
    const a = calculateHighPrecisionOrbitalPositions(2451545.0, 116.4, 39.9, { withSpeed: false });
    const b = calculateHighPrecisionOrbitalPositions(2451546.0, 116.4, 39.9, { withSpeed: false });
    // 太阴每天走 ~13°，一日差必然显著
    const moon = Math.abs((a['太阴']?.longitude ?? 0) - (b['太阴']?.longitude ?? 0));
    expect(moon).toBeGreaterThan(1);
  });
});
