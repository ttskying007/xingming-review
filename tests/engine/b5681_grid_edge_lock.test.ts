/**
 * B5681（复审 GEO-01）—— 网格边缘：越界必须在**舍入前**判定。
 * 旧实现先 round ⇒ 东界外 0.25 格被 round 回合法边界索引，取到边界高程；零宽 bbox 产生 NaN。
 */
import { describe, it, expect } from 'vitest';
import { coordToGridUnclamped, coordToGrid, getElevation } from '../../src/engine/fengshui/yin/terrain.ts';

const DEM: any = {
  bbox: [108, 27, 111, 28], width: 137, height: 73,
  data: new Float32Array(137 * 73).fill(123),
  minElevation: 123, maxElevation: 123,
};

const lat = 27.5;
const spanLng = 3;
const oneCellLng = spanLng / (137 - 1);

describe('B5681 · 越界先判后舍入', () => {
  it('东界外 0.25 格 ⇒ 越界哨兵（旧实现 round 回 136）', () => {
    const [, col] = [0, 0];
    const [c] = coordToGridUnclamped(DEM, lat, 111 + oneCellLng * 0.25);
    expect(c).toBe(137);
  });

  it('四边 ±0.25 / ±0.5 / ±1 格：界外⇒哨兵，界内⇒合法索引', () => {
    const w = 137, h = 73;
    const spanLat = 1, cellLat = spanLat / (h - 1);
    const cases: Array<[[number, number], boolean]> = [
      [[lat, 108 - oneCellLng * 0.25], false],
      [[lat, 111 + oneCellLng * 0.25], false],
      [[27 - cellLat * 0.25, 108 + oneCellLng], false],
      [[28 + cellLat * 0.25, 108 + oneCellLng], false],
      [[lat, 108 + oneCellLng * 0.25], true],
      [[lat, 111 - oneCellLng * 0.25], true],
      [[27 + cellLat * 0.25, 109], true],
      [[28 - cellLat * 0.25, 109], true],
      [[lat, 108], true],
      [[lat, 111], true],
    ];
    for (const [[la, ln], inside] of cases) {
      const [c, r] = coordToGridUnclamped(DEM, la, ln);
      const ok = c >= 0 && c < w && r >= 0 && r < h;
      expect(ok, `(${la},${ln}) → [${c},${r}]`).toBe(inside);
    }
  });

  it('零宽 bbox / 宽高<2 ⇒ NaN（不返回看似合法的索引）', () => {
    const zero: any = { ...DEM, bbox: [108, 27, 108, 28] };
    const [c, r] = coordToGridUnclamped(zero, lat, 108);
    expect(Number.isNaN(c)).toBe(true);
    expect(Number.isNaN(r)).toBe(true);
    const tiny: any = { ...DEM, width: 1, height: 1 };
    expect(coordToGridUnclamped(tiny, lat, 109).every((v: number) => Number.isNaN(v))).toBe(true);
  });

  it('钳制变体语义不变（合法范围内与旧值一致）', () => {
    expect(coordToGrid(DEM, 27.5, 109.5)).toEqual([Math.round(((109.5 - 108) / 3) * 136), Math.round(((28 - 27.5) / 1) * 72)]);
    const [c, r] = coordToGrid(DEM, 27.5, 111.5);
    expect(c).toBe(136);
    expect(r).toBeGreaterThanOrEqual(0);
    expect(getElevation(DEM, 0, 0)).toBe(123);
  });
});
