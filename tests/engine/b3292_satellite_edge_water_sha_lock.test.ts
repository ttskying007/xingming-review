/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3292 锁：影像水缘并入水法判据（OSM 无水时的影像补盲）
 *
 * 背景：B3291 已能从卫星 NDWI 派生「像元级水缘距离」。但此前该能力只进结果展示，
 *   未参与水法判据——OSM 未标注的河流/池塘/水库（乡村、新建水面、季节性水面）因此
 *   在割脚水判定中完全缺席（「其实有，没识别到」的水侧形态）。
 * 本批：`detectWaterShas` 增影像水缘入参——**OSM 无水体要素**且影像水缘 <50m 时，
 *   产出「割脚水（影像）」**提示级**条目（basisKind=modern_standard、confidence 0.6、**不扣分**）。
 * 红线：①影像证据等级低于 OSM 实测（提示不扣分）；②明示像元分辨率与 ±1 像元不确定性；
 *   ③OSM 有水体时仍走原古籍几何判据，影像不干扰（零回归）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { detectWaterShas } from '../../src/engine/fengshui/yin/xue_qing.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const kLng = 111320 * Math.cos(40 * Math.PI / 180);

function makeDem(): DEMGrid {
  const W = 80, H = 80, RES = 10;
  const bbox: [number, number, number, number] = [
    116.0 - (W / 2) * RES / kLng, 40.0 - (H / 2) * RES / 110540,
    116.0 + (W / 2) * RES / kLng, 40.0 + (H / 2) * RES / 110540,
  ];
  const data = new Float32Array(W * H).fill(100);
  return { width: W, height: H, data, bbox, resolution: RES };
}

const XUE: [number, number] = [40.0, 116.0];

describe('B3292 影像水缘并入水法判据', () => {
  it('锁1：OSM 无水 + 影像水缘 <50m → 提示级「割脚水（影像）」，不扣分', () => {
    const r = detectWaterShas(makeDem(), XUE, [], 180, {
      nearest: { distanceM: 30, bearingDeg: 90, lat: 40.0, lng: 116.0004 },
      pixelSizeM: 10,
    });
    expect(r.shas.length).toBe(1);
    const s = r.shas[0];
    expect(s.name).toBe('割脚水（影像）');
    expect(s.type).toBe('gejiaoshui');
    expect(s.basisKind).toBe('modern_standard');
    expect(s.confidence).toBe(0.6);
    expect(s.description).toContain('OSM 无水体要素');
    expect(s.description).toContain('不确定性');
    expect(r.penalty).toBe(0); // 提示级不扣分
  });

  it('锁2：影像水缘 ≥50m 或无 nearest → 不产出（避免泛化）', () => {
    const far = detectWaterShas(makeDem(), XUE, [], 180, {
      nearest: { distanceM: 60, bearingDeg: 90, lat: 40.0, lng: 116.001 }, pixelSizeM: 10,
    });
    expect(far.shas.length).toBe(0);
    const none = detectWaterShas(makeDem(), XUE, [], 180, { nearest: null, pixelSizeM: 10 });
    expect(none.shas.length).toBe(0);
  });

  it('锁3：<20m 判 high、20-50m 判 medium（严重度分级）', () => {
    const near = detectWaterShas(makeDem(), XUE, [], 180, {
      nearest: { distanceM: 12, bearingDeg: 0, lat: 40.0001, lng: 116 }, pixelSizeM: 10,
    });
    expect(near.shas[0].severity).toBe('high');
    const mid = detectWaterShas(makeDem(), XUE, [], 180, {
      nearest: { distanceM: 35, bearingDeg: 0, lat: 40.0003, lng: 116 }, pixelSizeM: 10,
    });
    expect(mid.shas[0].severity).toBe('medium');
  });

  it('锁4：OSM 有水体时走原古籍判据，影像不干扰（零回归）', () => {
    const dem = makeDem();
    const water = [{ name: '实测河', coordinates: [[40.0, 116.0], [40.0, 116.002]] as [number, number][] }];
    // 给影像一个近距水缘，验证 OSM 路径仍按古籍几何判定（basisKind=classic_analogy 或无条目）
    const r = detectWaterShas(dem, XUE, water, 180, {
      nearest: { distanceM: 10, bearingDeg: 90, lat: 40.0, lng: 116.0001 }, pixelSizeM: 10,
    });
    for (const s of r.shas) {
      expect(s.basisKind).toBe('classic_analogy'); // 影像条目不应出现
      expect(s.name).not.toBe('割脚水（影像）');
    }
  });

  it('锁5：接线锚——point_selection 用同一 satCtx 派生水缘（零额外取数）', () => {
    const ps = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/point_selection.ts'), 'utf-8');
    expect(ps).toContain('B3292：影像水缘（卫星 NDWI 像元级）');
    expect(ps).toContain('detectWaterShas(dem, coord, osm?.waterBodies, facing,');
    expect(ps).toContain('const e = deriveSatelliteWaterEdge(satCtx, coord);');
    const xq = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/xue_qing.ts'), 'utf-8');
    expect(xq).toContain('B3292：影像派生水缘');
    expect(xq).toContain("basisKind: 'classic_analogy' | 'modern_standard';");
  });
});
