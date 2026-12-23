// 临时验证：合成山地 DEM 提取龙脉的方向变化均值（spec 3.4 断言可行性）——验证后删除
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { extractDragonVeins } from '../../src/engine/fengshui/yin/dragon_vein';

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 30,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width,
    height,
    data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / (111320 * Math.cos(39 * Math.PI / 180)), 39.0 + height * resolution / 110540],
    resolution,
  };
}

function avgTurnDeg(path: [number, number][]): number {
  const angles: number[] = [];
  for (let i = 1; i < path.length - 1; i++) {
    const prev = path[i - 1], curr = path[i], next = path[i + 1];
    const a1 = Math.atan2(curr[0] - prev[0], curr[1] - prev[1]) * 180 / Math.PI;
    const a2 = Math.atan2(next[0] - curr[0], next[1] - curr[1]) * 180 / Math.PI;
    let diff = Math.abs(a2 - a1);
    if (diff > 180) diff = 360 - diff;
    angles.push(diff);
  }
  return angles.length ? angles.reduce((s, a) => s + a, 0) / angles.length : 0;
}

describe('临时探测：方向变化均值', () => {
  it('打印山地龙脉转折均值', () => {
    const dem = createDEM(160, 90, (c, r) => {
      const ridgeRow = 40 + 10 * Math.sin(c / 40);
      const ridge = 250 * Math.exp(-((r - ridgeRow) ** 2) / 72);
      const along = 8 * Math.sin((c * 2 * Math.PI) / 60);
      return 100 + ridge + along;
    });
    const veins = extractDragonVeins(dem);
    console.log('veins:', veins.length);
    for (const v of veins) {
      console.log('len:', v.path.length, 'avgTurn:', avgTurnDeg(v.path).toFixed(2), 'strength:', v.strength, 'level:', v.level);
    }
    expect(veins.length).toBeGreaterThan(0);
  });
});
