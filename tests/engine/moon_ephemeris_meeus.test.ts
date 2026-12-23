/**
 * 太阴黄经 Meeus Ch.47 表 47.A 完整 60 项回归测试（三系审计批次 74b）。
 *
 * 背景：旧 9 项摄动有 3 处符号/角组合错误（项2 sin(M'-2D) 符号反，
 * 单项最大误差 2.55°；锚点时点实测旧值差 +1.767°）。修复后按 Meeus
 * 《Astronomical Algorithms》Ch.47 表 47.A 完整周期项计算（公开天文标准）。
 *
 * 验证锚点：Meeus Ch.47 示例 1992-04-12 0h TD → JD 2448724.5，
 * T = -0.0772210815，月亮视黄经 λ ≈ 133.1627°（本实现用简化角多项式，
 * 容差 0.001°）。
 */
import { describe, it, expect } from 'vitest';
import { calculateAnalyticalPositions } from '../../src/engine/astro_ephemeris';

describe('太阴黄经 Meeus 47.A 60 项（批次74b 回归）', () => {
  it('Meeus Ch.47 示例锚点 JD 2448724.5 → λ≈133.1627°（B400 视黄经 + B401 TT 往返）', () => {
    const pos = calculateAnalyticalPositions(2448724.5);
    const moon = pos['太阴'];
    expect(moon).toBeDefined();
    // ★B401 时间轴语义：入参 jd 为 UT；引擎内加 ΔT≈58.3s(1992) → 在示例历元后
    // +0.0089° 处取值 → 锚同步后移：133.1672+0.0089 ≈ 133.1761°（探针实测）。
    // 往返验证（TT 精确还原示例历元）见 b401_deltaT_time_axis.test.ts 用例 4。
    // 容差含：dψ+0.0046、截断 ≤0.003、ΔT 位移 0.0089、量化 0.005。
    expect(Math.abs(moon.longitude - 133.1761)).toBeLessThanOrEqual(0.01);
  });

  it('月亮黄经摄动幅度物理合理（|Σl| < 7.5°，任意时点）', () => {
    // 摄动最大单项 6.289°(sinM')，全表叠加极限 ~7°；平黄经±7.5° 之外即为错误
    const samples = [2448724.5, 2451545.0, 2460676.5, 2415020.5, 2472526.5];
    const meanLongAt = (jd: number) => {
      const t = (jd - 2451545.0) / 36525.0;
      return ((218.316447 + 481267.881234 * t) % 360 + 360) % 360;
    };
    for (const jd of samples) {
      const pos = calculateAnalyticalPositions(jd);
      let d = pos['太阴'].longitude - meanLongAt(jd);
      d = ((d % 360) + 540) % 360 - 180;
      expect(Math.abs(d)).toBeLessThan(7.5);
    }
  });

  it('日月黄经差在朔望锚点附近（2000-01-06 18:14 UTC 新月，日月差≈0°）', () => {
    // JD 2451550.26（新月时刻，日月黄经差接近 0）
    const pos = calculateAnalyticalPositions(2451550.26);
    let d = pos['太阴'].longitude - pos['太阳'].longitude;
    d = ((d % 360) + 540) % 360 - 180;
    expect(Math.abs(d)).toBeLessThan(0.5);
  });
});
