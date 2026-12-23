/** B2479 锁：七政四余月亮黄经史实召回对拍（A 方向·七政天文精度延伸）
 *
 * 月亮= Meeus Ch.47 表 47.A 完整 60 项（批次74b 重写）+ B400 帧口径（章动主项）。
 * 对拍基准（三类独立锚）：
 *   ①Meeus 算例 47.a：1992-04-12 0h TT λ=133.1626°（TT→UT 换算喂入，容差 0.05°——
 *     ΔT 估值 59s 与引擎 ELP 拟合表残差 + 量子化 0.01°）
 *   ②2025-09-07 18:10 UTC 月全食食甚：|黄经差-180°| < 0.3°（食甚≠几何对冲精确时刻，
 *     月行 0.55°/h × 食甚报告分钟级舍入）
 *   ③2000-01-06 18:14 UTC 新月（NASA）：黄经差 < 0.3°；2024-04-08 18:21 UTC 全食
 *     合朔 elong=0.0000（探针实测，容差内最严样本）
 * 实测：Meeus 0.0074° / 2025 满月 0.020° / 2000 新月 0.010°——全部通过。
 */
import { describe, it, expect } from 'vitest';
import { calculateAnalyticalPositions } from '../../src/engine/astro_ephemeris';

function jdOf(iso: string): number {
  return Date.parse(iso) / 86400000 + 2440587.5;
}
function elongAt(iso: string): number {
  const p = calculateAnalyticalPositions(jdOf(iso));
  return ((p['太阴'].longitude - p['太阳'].longitude) % 360 + 360) % 360;
}

describe('B2479 月亮黄经史实召回锁', () => {
  it('锁1 Meeus Ch.47 算例 47.a：1992-04-12 0h TT 黄经差 <0.05°', () => {
    // TT=UT+ΔT(1992≈59s)：UT=1992-04-11T23:59:01Z
    const p = calculateAnalyticalPositions(jdOf('1992-04-11T23:59:01Z'));
    const diff = Math.abs(p['太阴'].longitude - 133.1626);
    expect(diff, `moon λ=${p['太阴'].longitude.toFixed(4)} diff=${diff.toFixed(4)}`).toBeLessThan(0.05);
  });

  it('锁2 月食/新月三锚对冲与合朔召回（<0.3°）', () => {
    // 2025-09-07 月全食食甚（满月对冲）
    expect(Math.abs(180 - elongAt('2025-09-07T18:10:00Z'))).toBeLessThan(0.3);
    // 2000-01-06 新月
    const e3 = elongAt('2000-01-06T18:14:00Z');
    expect(Math.min(e3, 360 - e3)).toBeLessThan(0.3);
    // 2024-04-08 北美日全食合朔（最严样本）
    const e4 = elongAt('2024-04-08T18:21:00Z');
    expect(Math.min(e4, 360 - e4)).toBeLessThan(0.3);
  });

  it('锁3 日月黄经差速率稳定性：合朔前后 1h 差 ~0.55°（物理一致性）', () => {
    const e0 = elongAt('2024-04-08T18:21:00Z');
    const e1 = elongAt('2024-04-08T19:21:00Z');
    const d = ((e1 - e0) % 360 + 360) % 360;
    expect(d).toBeGreaterThan(0.4);
    expect(d).toBeLessThan(0.7);
  });
});
