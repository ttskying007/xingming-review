/**
 * B1050 永久测试：DEM **山脊线/山谷线提取**（寻龙 3D 精准复刻 · 地形骨架对偶）
 *
 * 合成地形验证：
 *   · V 形谷 DEM（中央深谷 + 南向缓坡）⇒ 谷线应沿中央轴（水流真实汇流方向）；
 *   · 两侧高棱 ⇒ 脊线应沿左右边缘（TPI 高且无入流）；
 *   · 确定性：两次运行输出全等（无随机）；
 *   · 红线锁：模块 advisory-only，不引用评分；口径声明完整。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { extractValleyLines, extractRidgeLines, type RidgeValleyLine } from '../../src/engine/fengshui/yin/ridge_valley_lines.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

/** 合成 V 形谷 DEM：中央（c=W/2）最深，向两侧线性抬升；整体向南缓降 */
function makeVValleyDem(w = 48, h = 48): DEMGrid {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const v = 2.5 * Math.abs(c - (w - 1) / 2);   // V 形横剖面（陡棱，边缘 TPI 克服单侧窗口稀释）
      const southSlope = (h - 1 - r) * 0.05;        // 向南缓降（row 大 → 南）
      data[r * w + c] = 100 + v + southSlope;
    }
  }
  return {
    width: w, height: h, data,
    bbox: [110.0, 30.0, 110.0 + w * 0.001, 30.0 + h * 0.001],
    resolution: 10,
  };
}

const asLines = (ls: RidgeValleyLine[]) => ls;

describe('B1050 DEM 山谷线提取', () => {
  const dem = makeVValleyDem();

  it('V 形谷 ⇒ 谷线沿中央轴（真实汇流方向）', () => {
    const lines = asLines(extractValleyLines(dem));
    expect(lines.length).toBeGreaterThanOrEqual(1);
    const main = lines[0];
    expect(main.kind).toBe('valley');
    expect(main.coords.length).toBeGreaterThanOrEqual(4);
    // 谷线各点的 lng 应落在网格中央 1/3（V 谷底）
    const [minLng] = dem.bbox;
    const spanLng = dem.bbox[2] - dem.bbox[0];
    for (const [lng] of main.coords) {
      const frac = (lng - minLng) / spanLng;
      expect(frac).toBeGreaterThan(0.3);
      expect(frac).toBeLessThan(0.7);
    }
    // 谷线顺流：高程总体下降（首 ≥ 尾）
    expect(main.elevations[0]).toBeGreaterThanOrEqual(main.elevations[main.elevations.length - 1]);
  });

  it('谷线强度 = 汇流累积格数；长度按分辨率累计', () => {
    const lines = extractValleyLines(dem);
    const main = lines[0];
    expect(main.strength).toBeGreaterThan(0);
    expect(main.lengthM).toBeCloseTo((main.coords.length - 1) * dem.resolution, 6);
  });
});

describe('B1050 DEM 山脊线提取', () => {
  const dem = makeVValleyDem();

  it('V 形谷两侧高棱 ⇒ 脊线出现在左右边缘（TPI 高且无入流）', () => {
    const lines = asLines(extractRidgeLines(dem));
    expect(lines.length).toBeGreaterThanOrEqual(1);
    const [minLng] = dem.bbox;
    const spanLng = dem.bbox[2] - dem.bbox[0];
    for (const line of lines) {
      expect(line.kind).toBe('ridge');
      expect(line.coords.length).toBeGreaterThanOrEqual(4);
      // 脊线各点应靠近左右边缘（frac < 0.2 或 > 0.8）
      for (const [lng] of line.coords) {
        const frac = (lng - minLng) / spanLng;
        expect(frac < 0.22 || frac > 0.78).toBe(true);
      }
      // 脊线高程与 elevations 一一对应
      expect(line.elevations.length).toBe(line.coords.length);
    }
  });
});

describe('B1050 确定性与红线锁', () => {
  it('确定性：两次运行输出 JSON 全等', () => {
    const dem = makeVValleyDem();
    const a = JSON.stringify({ v: extractValleyLines(dem), r: extractRidgeLines(dem) });
    const b = JSON.stringify({ v: extractValleyLines(dem), r: extractRidgeLines(dem) });
    expect(a).toBe(b);
  });

  it('红线锁：模块 advisory-only，不引用评分/权重；口径声明完整', () => {
    const src = read('src/engine/fengshui/yin/ridge_valley_lines.ts');
    expect(src).not.toMatch(/\bscore\b|\bweights\b|point_selection|Math\.random|Date\.now/);
    expect(src).toContain('advisory-only');
    expect(src).toContain('DEM 地形推算');
    expect(src).toContain('红线 5');
    expect(src).toContain('B1024'); // 与水文流同源声明
  });

  it('健壮性：全平 DEM ⇒ 无脊线（TPI=0），谷线退化安全', () => {
    const w = 24, h = 24;
    const flat: DEMGrid = {
      width: w, height: h, data: new Float32Array(w * h).fill(50),
      bbox: [100, 20, 100 + w * 0.001, 20 + h * 0.001], resolution: 10,
    };
    expect(extractRidgeLines(flat)).toHaveLength(0);
    // 全平无出流 ⇒ 谷线为孤立格，minPoints 过滤后为空
    expect(extractValleyLines(flat)).toHaveLength(0);
  });
});
