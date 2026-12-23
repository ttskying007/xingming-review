/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3291 锁：卫星影像派生——沿岸水缘与建成区（用户提问「如何通过地图图片/卫星图片来识别，
 *   这些有纳入进去吗」）
 *
 * 尽调结论：NDWI（水）/NDVI（植被）**已纳入**评分链（水口 gate 卫星水形 delta F7、童山交叉
 *   B2517/B2596）；**未纳入**的是：①沿岸/水缘几何（割脚/玉带判据依赖距水缘米数，此前只有
 *   场景级统计与 OSM 中点采样）；②影像对「建筑/道路」的识别边界（10m/px 不能识别单体建筑，
 *   但可判建成区 → 提示 OSM 建筑数据缺口）。
 * 本模块纯函数派生（无新数据源、不改评分阈值）：
 *   - deriveSatelliteWaterEdge：像元级水体掩膜 + 岸线像元 + 最近水缘距离/方位 + 分辨率不确定性；
 *   - deriveBuiltUpShare：低植被占比 → 建成区提示（并入 OSM 建筑缺失告警）。
 * 红线：诚实标注 10m/px 的定位不确定性；「建成区 ≠ 建筑」；云污染/枯水期差异入注记。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  deriveSatelliteWaterEdge,
  deriveBuiltUpShare,
  NDVI_LOW_VEG_THRESHOLD,
} from '../../src/engine/fengshui/yin/satellite_shoreline.ts';
import type { SatelliteIndexResult } from '../../src/engine/fengshui/yin/satellite_index.ts';

/** 合成 NDWI 栅格：中心 3×3 为水（>0），其余为陆（-0.3） */
function makeSat(kind: 'center3' | 'all_land' | 'half'): SatelliteIndexResult {
  const rows = 10, cols = 10;
  const grid = new Float32Array(rows * cols).fill(-0.3);
  if (kind === 'center3') {
    for (let r = 4; r <= 6; r++) for (let c = 4; c <= 6; c++) grid[r * cols + c] = 0.4;
  } else if (kind === 'half') {
    for (let r = 0; r < rows; r++) for (let c = 0; c < 5; c++) grid[r * cols + c] = 0.5;
  }
  // 1° 见方，10×10 → 像元约 11km（仅用于算术验证）
  return { grid, cols, rows, bounds: [116, 40, 117, 41], min: -0.3, max: 0.5, validCount: rows * cols };
}

describe('B3291 卫星影像派生（沿岸水缘与建成区）', () => {
  it('锁1：水体掩膜与岸线像元——中心 3×3 水块 → 9 水像元、8 岸线像元', () => {
    const e = deriveSatelliteWaterEdge(makeSat('center3'), [40.5, 116.5]);
    expect(e).not.toBeNull();
    expect(e!.waterPixels).toBe(9);
    // 3×3 水块：中心像元四邻皆水（非岸线）→ 岸线 8
    expect(e!.shorelinePixels).toBe(8);
    expect(e!.waterRatio).toBeCloseTo(0.09, 3);
    expect(e!.pixelSizeM).toBeGreaterThan(0);
    expect(e!.note).toContain('岸线像元');
    expect(e!.note).toContain('不确定性');
  });

  it('锁2：最近水缘距离/方位——参照点取水块中心 → 距离约半个水块', () => {
    // 水块中心像元 (5,5) 的中心经纬度
    const rows = 10, cols = 10;
    const bounds: [number, number, number, number] = [116, 40, 117, 41];
    const lat = 41 - ((5 + 0.5) / rows) * (41 - 40);
    const lng = 116 + ((5 + 0.5) / cols) * (117 - 116);
    const e = deriveSatelliteWaterEdge(makeSat('center3'), [lat, lng]);
    expect(e!.nearest).not.toBeNull();
    expect(e!.nearest!.distanceM).toBeLessThanOrEqual(1); // 点恰在像元中心
    // 偏离水块 → 距离增大
    const far = deriveSatelliteWaterEdge(makeSat('center3'), [40.05, 116.05]);
    expect(far!.nearest!.distanceM).toBeGreaterThan(10000);
  });

  it('锁3：无水场景——waterPixels=0 且注记明示漏检可能；无有效像元 → null', () => {
    const dry = deriveSatelliteWaterEdge(makeSat('all_land'), [40.5, 116.5]);
    expect(dry!.waterPixels).toBe(0);
    expect(dry!.nearest).toBeNull();
    expect(dry!.note).toContain('漏检');
    const invalid: SatelliteIndexResult = { grid: new Float32Array(100).fill(NaN), cols: 10, rows: 10, bounds: [116, 40, 117, 41], min: NaN, max: NaN, validCount: 0 };
    expect(deriveSatelliteWaterEdge(invalid, [40.5, 116.5])).toBeNull();
    expect(deriveSatelliteWaterEdge(null, null)).toBeNull();
  });

  it('锁4：水陆各半 → 岸线像元数与占比正确（阈值边界=陆）', () => {
    const e = deriveSatelliteWaterEdge(makeSat('half'), [40.5, 116.5]);
    expect(e!.waterPixels).toBe(50);
    expect(e!.waterRatio).toBeCloseTo(0.5, 3);
    // 只有水陆交界列（c=4 与 c=5）附近像元为岸线
    expect(e!.shorelinePixels).toBeGreaterThan(0);
    expect(e!.shorelinePixels).toBeLessThan(50);
  });

  it('锁5：建成区占比——低 NDVI 份额 + OSM 建筑缺失告警（回答「建筑能否影像识别」）', () => {
    const rows = 10, cols = 10;
    const grid = new Float32Array(100);
    for (let i = 0; i < 100; i++) grid[i] = i < 40 ? 0.05 : 0.6; // 40% 低植被
    const ndvi: SatelliteIndexResult = { grid, cols, rows, bounds: [116, 40, 117, 41], min: 0.05, max: 0.6, validCount: 100 };
    const b = deriveBuiltUpShare(ndvi, undefined, 0);
    expect(b!.lowVegRatio).toBeCloseTo(0.4, 2);
    expect(b!.note).toContain('建成区');
    expect(b!.note).toContain('不能识别单体建筑');
    expect(b!.note).toContain('OSM 覆盖可能不全');
    // OSM 有建筑 → 不告警
    expect(deriveBuiltUpShare(ndvi, undefined, 12)!.note).not.toContain('OSM 覆盖可能不全');
    // 阈值常量可配
    expect(NDVI_LOW_VEG_THRESHOLD).toBe(0.2);
    expect(deriveBuiltUpShare(null) ).toBeNull();
  });

  it('锁6：引擎接线锚——details 透出两项 + 经 bestPoints 与 ndviCtx/osmBuildings 取数', () => {
    const idx = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(idx).toContain('B3291：卫星影像派生');
    /**
     * B4441 按能力迁移：`satelliteWaterEdge` 现在是 **NDWI → 影像 RGB 兜底** 两来源
     * （NDWI 源 DNS 永久失效，实测该字段曾恒 undefined）。
     */
    expect(idx).toContain('deriveSatelliteWaterEdge(satelliteCtx, pts)');
    expect(idx).toContain('deriveWaterEdgeFromImagery(');
    expect(idx).toContain('satelliteWaterEdge:');
    expect(idx).toContain('satelliteBuiltUp: deriveBuiltUpShare(ndviCtx, undefined, osmBuildings.length)');
  });

  it('锁7：前端锚——卫星影像识别卡（水体像元/岸线/水缘/分辨率/?建成区占比与诚实注记）', () => {
    const ui = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(ui).toContain('卫星影像识别');
    expect(ui).toContain('影像水体像元');
    expect(ui).toContain('岸线像元');
    expect(ui).toContain('最近水缘');
    expect(ui).toContain('建成区/裸地占比');
    const derived = readFileSync(join(__dirname, '../../src/components/panels/yin/useYinDerived.ts'), 'utf-8');
    expect(derived).toContain('satelliteWaterEdge:');
    expect(derived).toContain('satelliteBuiltUp:');
  });
});
