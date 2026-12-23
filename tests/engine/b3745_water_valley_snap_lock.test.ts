/**
 * B3745 — 水系折线吸附到谷底
 *
 * 实测（秦始皇陵 20km）：龙脉高程分位 0.875（主脉 0.995）✓，而**来水 162 点只有 0.527**
 * —— 与随机一条线无异，说明它只是"从水口方向拉出的几何连线"，没跟着地形排水走。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { snapPathToValley, meanElevationPercentile } from '../../src/engine/fengshui/yin/water_valley_snap.ts';
import { sampleElevationAt } from '../../src/engine/fengshui/yin/terrain.ts';

/** 折线平均高程（米）——比"分位"更能分辨"到底有没有下到谷底" */
const meanElev = (path: Array<[number, number]>, dem: DEMGrid): number =>
  path.reduce((s, [lat, lng]) => s + sampleElevationAt(dem, lat, lng), 0) / path.length;
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

/** 造一个"中间一条谷、两侧是山脊"的合成 DEM（南北向谷地） */
const makeDem = (): DEMGrid => {
  const width = 41; const height = 41;
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r += 1) {
    for (let c = 0; c < width; c += 1) {
      // 谷在 c=20；越远越高（每格 +8m）
      data[r * width + c] = 100 + Math.abs(c - 20) * 8 + Math.sin(r / 5) * 0.4;
    }
  }
  return { width, height, data, bbox: [109.0, 34.0, 109.4, 34.4], resolution: 30 } as DEMGrid;
};

/** 一条明显偏离谷底的南北向直线（c=26 处，比谷底高 48m） */
const offPath = (): Array<[number, number]> => {
  const dem = makeDem();
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  const lng = minLng + ((26 - 0) / (dem.width - 1)) * (maxLng - minLng);
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= 20; i += 1) {
    const lat = maxLat - (i / 20) * (maxLat - minLat) * 0.8 - (maxLat - minLat) * 0.1;
    out.push([lat, lng]);
  }
  return out;
};

describe('B3745 水系吸附谷底', () => {
  it('锁1：偏离谷底的直线吸附后平均高程分位显著下降', () => {
    const dem = makeDem();
    const src = offPath();
    const before = meanElev(src, dem);
    const snapped = snapPathToValley(src, dem, { searchCells: 4, iterations: 6 });
    const after = meanElev(snapped, dem);
    // 合成 DEM：谷底 100m，起点在 c=26（高出 48m）→ 吸附后应贴近谷底（降 ≥30m）
    expect(before - after).toBeGreaterThan(30);
    expect(meanElevationPercentile(snapped, dem)!).toBeLessThan(meanElevationPercentile(src, dem)!);
  });

  it('锁2：首尾锁定（水口/穴位不该被挪走）', () => {
    const dem = makeDem();
    const src = offPath();
    const out = snapPathToValley(src, dem, { lockEnds: true });
    expect(out[0]).toEqual(src[0]);
    expect(out[out.length - 1]).toEqual(src[src.length - 1]);
  });

  it('锁3：位移有上限（不许吸到很远的另一条沟）', () => {
    const dem = makeDem();
    const src = offPath();
    const out = snapPathToValley(src, dem, { searchCells: 6, iterations: 8, maxShiftCells: 4 });
    const cellLng = Math.abs(dem.bbox[2] - dem.bbox[0]) / (dem.width - 1);
    const cellLat = Math.abs(dem.bbox[3] - dem.bbox[1]) / (dem.height - 1);
    for (let i = 0; i < out.length; i += 1) {
      const dx = Math.abs(out[i][1] - src[i][1]) / cellLng;
      const dy = Math.abs(out[i][0] - src[i][0]) / cellLat;
      expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(4.001);
    }
  });

  it('锁4：点数与点序保持不变（下游 uv/粒子依赖点序）', () => {
    const dem = makeDem();
    const src = offPath();
    const out = snapPathToValley(src, dem);
    expect(out.length).toBe(src.length);
    expect(out[10][0]).toBeLessThan(out[0][0]);   // 仍是北→南（纬度递减）
  });

  it('锁5：引擎真的用了吸附，并且开了最陡下降（垂直搜索修不了横切沟谷）', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'yin', 'yin_terrain_3d_engine.ts'), 'utf8');
    expect(s).toContain('snapPathToValley');
    expect(s).toContain('gradientSteps:');
  });

  it('锁6：垂直搜索必须从下降后的点继续（首版互相覆盖：0.418→0.434）', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'yin', 'water_valley_snap.ts'), 'utf8');
    expect(s).toContain('lat0 = curLat;');
    expect(s).toContain('lng0 = curLng;');
  });

  it('锁7：引擎提供落位自证接口（按实际渲染路径算分位，不只报输入）', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'yin', 'yin_terrain_3d_engine.ts'), 'utf8');
    expect(s).toContain('getElementAccuracy()');
    expect(s).toContain('this.waterRenderPaths.push');
  });
});
