/**
 * B4782 —— 九星扇形**只有一份实现**（2D 曾内联手算，3D 另写 ⇒ 必然漂移，B4711 同族）。
 *
 * 判据：
 *  ① 2D 侧不再出现 `a += 2.5` 的内联循环，改为调用 `sectorPolygon(..., 18)`；
 *  ② `steps=18` 的产出**逐点等价**于旧实现（19 个弧点 / 2.5° 一采 / 半径 520m / 45° 跨度）；
 *  ③ 反证：`steps` 变化必须改变点数（否则这个参数是假的）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { sectorPolygon, nineStarColor } from '../../src/components/visualizations/terrain_map/nine_star_sector';

const LAT = 34.38;
const LNG = 109.25;
const M_PER_DEG_LAT = 111000;
const bearingOf = (p: number[]): number => {
  const dLat = (p[0] - LAT) * M_PER_DEG_LAT;
  const dLng = (p[1] - LNG) * M_PER_DEG_LAT * Math.cos((LAT * Math.PI) / 180);
  return ((Math.atan2(dLng, dLat) * 180) / Math.PI + 360) % 360;
};
const distM = (p: number[]): number => {
  const dLat = (p[0] - LAT) * M_PER_DEG_LAT;
  const dLng = (p[1] - LNG) * M_PER_DEG_LAT * Math.cos((LAT * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
};

describe('B4782 九星扇形单一实现', () => {
  it('① 2D 侧改为共用 sectorPolygon（不再内联手算角度）', () => {
    const s = fs.readFileSync('src/components/visualizations/terrain_map/terrain_map_extra_layers.ts', 'utf8');
    expect(s).toContain("import { sectorPolygon, nineStarColor } from './nine_star_sector'");
    expect(s).toContain('sectorPolygon(xueCoord, ns.angle, 22.5, R, 18)');
    // 反证：旧的手算循环必须已删除（否则两份实现又回来了）
    expect(s).not.toContain('for (let a = ns.angle - 22.5; a <= ns.angle + 22.5');
    expect(s).not.toContain('pts.push(offsetCoord(xueCoord, a, R))');
    // 颜色也必须走同一个函数（不许再内联三元）
    expect(s).not.toContain("ns.luck === 'auspicious' ? '#22c55e' : ns.luck === 'inauspicious' ? '#ef4444' : '#94a3b8'");
  });

  it('② 与旧实现逐点等价：19 个弧点 / 2.5° 一采 / 半径 520m / 45° 跨度', () => {
    const ring = sectorPolygon([LAT, LNG], 90, 22.5, 520, 18);
    expect(ring).toHaveLength(21);                       // 1 + 19 + 1
    expect(ring[0]).toEqual([LAT, LNG]);
    expect(ring[20]).toEqual([LAT, LNG]);

    const arc = ring.slice(1, -1);
    expect(arc).toHaveLength(19);                        // 旧循环的条数
    // 方位：67.5 → 112.5，步长 2.5
    arc.forEach((p, i) => {
      expect(bearingOf(p)).toBeCloseTo(67.5 + i * 2.5, 6);
      expect(distM(p)).toBeCloseTo(520, -1);             // 半径（±10m）
    });
  });

  it('③ 反证：steps 必须真的改变点数（默认 6 ≠ 18）', () => {
    expect(sectorPolygon([LAT, LNG], 0, 22.5, 520, 6)).toHaveLength(9);
    expect(sectorPolygon([LAT, LNG], 0, 22.5, 520, 18)).toHaveLength(21);
    // 步长变化 ⇒ 第 2 个弧点的方位不同（不是同一个环）
    // 第 2 个弧点：steps=6 ⇒ 345°，steps=18 ⇒ 340°（起点相同，间距不同）
    expect(bearingOf(sectorPolygon([LAT, LNG], 0, 22.5, 520, 6)[2])).toBeCloseTo(345, 6);
    expect(bearingOf(sectorPolygon([LAT, LNG], 0, 22.5, 520, 18)[2])).toBeCloseTo(340, 6);
  });

  it('④ 颜色：2D/3D/图例三处同值（吉 #22c55e / 凶 #ef4444 / 平 #94a3b8）', () => {
    expect(nineStarColor('auspicious')).toBe('#22c55e');
    expect(nineStarColor('inauspicious')).toBe('#ef4444');
    expect(nineStarColor('neutral')).toBe('#94a3b8');
    const legend = fs.readFileSync('src/components/visualizations/LegendPanel.tsx', 'utf8');
    expect(legend).toContain("九星水法吉方: '#22c55e'");
    expect(legend).toContain("九星水法凶方: '#ef4444'");
  });
});
