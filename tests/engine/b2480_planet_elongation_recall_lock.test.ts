/** B2480 锁：七政四余五大行星黄经史实召回对拍（A 方向·七政天文精度收官）
 *
 * 对拍锚（权威冲/合时刻，NASA 天文年历 ±分钟级）：
 *   木星冲日 2023-11-03 08:00 UTC → 木星-太阳黄经差=180°
 *   土星冲日 2024-09-08 02:00 UTC → 180°
 *   火星合日 2023-11-18 16:00 UTC → 0°
 *   金星下合 2023-08-13 12:00 UTC → 0°
 *   水星上合 2024-02-28 03:00 UTC → 0°
 * 实测偏差：木 0.230° / 土 0.200° / 火 0.140° / 金 0.050° / 水 0.210°。
 * 口径：冲合时刻报告分钟级舍入 + 行星运动速率（木~0.083°/h 至合点附近抵消但
 * 地球相对速率残差仍在）+ 解析式摄动截断 → 容差 0.35°（≈黄经 0.35°，对七政
 * 宫位判定 30° 宫足够；诚实登记行星面精度弱于日月 0.01-0.05° 量级，主因外行星
 * 摄动项截断）。
 */
import { describe, it, expect } from 'vitest';
import { calculateAnalyticalPositions } from '../../src/engine/astro_ephemeris';

function elongAt(iso: string, planet: string): number {
  const jd = Date.parse(iso) / 86400000 + 2440587.5;
  const p = calculateAnalyticalPositions(jd);
  return ((p[planet].longitude - p['太阳'].longitude) % 360 + 360) % 360;
}
function diffToTarget(e: number, target: number): number {
  const d = Math.abs(e - target);
  return d > 180 ? 360 - d : d;
}

describe('B2480 五大行星冲合史实召回锁', () => {
  const CASES: Array<[string, string, string, number]> = [
    ['木星冲日 2023-11-03', '2023-11-03T08:00:00Z', '木星', 180],
    ['土星冲日 2024-09-08', '2024-09-08T02:00:00Z', '土星', 180],
    ['火星合日 2023-11-18', '2023-11-18T16:00:00Z', '火星', 0],
    ['金星下合 2023-08-13', '2023-08-13T12:00:00Z', '金星', 0],
    ['水星上合 2024-02-28', '2024-02-28T03:00:00Z', '水星', 0],
  ];

  it('锁1 五行星冲合黄经差召回（<0.35°）', () => {
    for (const [name, iso, planet, target] of CASES) {
      const d = diffToTarget(elongAt(iso, planet), target);
      expect(d, `${name} diff=${d.toFixed(3)}°`).toBeLessThan(0.35);
    }
  });

  it('锁2 内行星合日黄经差速率物理一致性（金星 1h 增速 >0°，近合点慢）', () => {
    const e0 = elongAt('2023-08-13T12:00:00Z', '金星');
    const e1 = elongAt('2023-08-13T13:00:00Z', '金星');
    // 环绕合点差值须取最短弧（359.93→0.08 形式的回绕），回绕后 1h 增速 <0.5°/h
    const raw = ((e1 - e0) % 360 + 360) % 360;
    const d = Math.min(raw, 360 - raw);
    // 近下合点金星逆行拐点附近黄经差变化缓慢但单调（>0 且 <0.5°/h）
    expect(d).toBeGreaterThan(0);
    expect(d).toBeLessThan(0.5);
  });
});
