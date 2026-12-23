/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3293 锁：沿岸水缘形态判定（多尺度环带采样）
 *
 * 用户提问「这些沿岸有纳入进去」——B3291 已纳入「像元级水缘距离」，本批补**形态层面**：
 * 以参照点为圆心做多环带 × 24 向采样，统计各环水体命中率，判读：
 *   环抱（近高远低）/ 反弓（近低中高）/ 围合（各环均高）/ 直水（近水偏侧）/ 无水。
 * 用途：影像侧给出「沿岸水势」提示（玉带/反弓水/围合的影像证据），与 OSM 实测几何互补。
 * 红线：仅形态提示（不改评分与判据）；10m/px 窄河漏检风险随注记与置信透出。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deriveShorelineShape } from '../../src/engine/fengshui/yin/satellite_shoreline.ts';
import type { SatelliteIndexResult } from '../../src/engine/fengshui/yin/satellite_index.ts';

const COORD: [number, number] = [40.0, 116.0];
const kLng = 111320 * Math.cos(40 * Math.PI / 180);

/** 构造以 COORD 为中心、1.2km 见方的 NDWI 栅格；predicate(lat,lng) 决定是否水体 */
function makeSat(predicate: (lat: number, lng: number) => boolean, size = 48): SatelliteIndexResult {
  const halfKm = 0.6;
  const minLat = COORD[0] - halfKm / 110.54;
  const maxLat = COORD[0] + halfKm / 110.54;
  const minLng = COORD[1] - halfKm / kLng;
  const maxLng = COORD[1] + halfKm / kLng;
  const grid = new Float32Array(size * size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const lat = maxLat - ((r + 0.5) / size) * (maxLat - minLat);
      const lng = minLng + ((c + 0.5) / size) * (maxLng - minLng);
      grid[r * size + c] = predicate(lat, lng) ? 0.5 : -0.3;
    }
  }
  return { grid, cols: size, rows: size, bounds: [minLng, minLat, maxLng, maxLat], min: -0.3, max: 0.5, validCount: size * size };
}

const dist = (lat: number, lng: number) =>
  Math.hypot((lat - COORD[0]) * 110540, (lng - COORD[1]) * kLng);

describe('B3293 沿岸水缘形态', () => {
  it('锁1：环抱——近环（<150m）全水、远环（>450m）无水', () => {
    const sat = makeSat((la, ln) => dist(la, ln) < 150);
    const r = deriveShorelineShape(sat, COORD, { radiusM: 600, ringCount: 4, sectors: 24 });
    expect(r).not.toBeNull();
    expect(r!.shape).toBe('embrace');
    expect(r!.ringWaterRatios[0]).toBeGreaterThan(0.6);
    expect(r!.ringWaterRatios[3]).toBeLessThan(0.2);
    expect(r!.note).toContain('环抱');
    expect(r!.note).toContain('漏检');
  });

  it('锁2：反弓——近环无水、中环（250-400m）有水', () => {
    const sat = makeSat((la, ln) => {
      const d = dist(la, ln);
      return d > 250 && d < 400;
    });
    const r = deriveShorelineShape(sat, COORD, { radiusM: 600, ringCount: 4, sectors: 24 });
    expect(r!.shape).toBe('reverse_bow');
    expect(r!.note).toContain('反弓');
  });

  it('锁3：围合——各环均高命中', () => {
    const sat = makeSat(() => true);
    const r = deriveShorelineShape(sat, COORD, { radiusM: 600, ringCount: 4, sectors: 24 });
    expect(r!.shape).toBe('enclosed');
    expect(r!.ringWaterRatios.every(x => x > 0.9)).toBe(true);
  });

  it('锁4：无水 → shape=none；无有效像元 → null', () => {
    const dry = makeSat(() => false);
    const r = deriveShorelineShape(dry, COORD);
    expect(r!.shape).toBe('none');
    expect(r!.maxRingRatio).toBe(0);
    const invalid: SatelliteIndexResult = { grid: new Float32Array(64).fill(NaN), cols: 8, rows: 8, bounds: [116, 40, 117, 41], min: NaN, max: NaN, validCount: 0 };
    expect(deriveShorelineShape(invalid, COORD)).toBeNull();
    expect(deriveShorelineShape(null, COORD)).toBeNull();
  });

  it('锁5：置信度随环差与采样数变化（区间约束 0.3-0.75）', () => {
    const strong = deriveShorelineShape(makeSat((la, ln) => dist(la, ln) < 150), COORD)!;
    const weak = deriveShorelineShape(makeSat((la, ln) => {
      const d = dist(la, ln);
      return d > 100 && d < 130;
    }), COORD)!;
    expect(strong.confidence).toBeGreaterThanOrEqual(0.3);
    expect(strong.confidence).toBeLessThanOrEqual(0.75);
    expect(strong.confidence).toBeGreaterThanOrEqual(weak.confidence - 0.05);
  });

  it('锁6：接线与前端锚——details 透出 + 影像卡沿岸形态行', () => {
    const idx = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(idx).toContain('B3293：沿岸水缘形态');
    /**
     * B4442 按能力迁移：`satelliteShorelineShape` 现在是 **NDWI → 影像 RGB 兜底** 两来源
     * （NDWI 源 DNS 永久失效，实测该字段曾恒 undefined）。
     */
    expect(idx).toContain('deriveShorelineShape(satelliteCtx, bestPoints[0]?.coordinates ?? null)');
    expect(idx).toContain('deriveShorelineShapeFromImagery(');
    expect(idx).toContain('satelliteShorelineShape:');
    const ui = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(ui).toContain('沿岸形态');
    expect(ui).toContain('水势环抱');
    expect(ui).toContain('水势反弓');
    const derived = readFileSync(join(__dirname, '../../src/components/panels/yin/useYinDerived.ts'), 'utf-8');
    expect(derived).toContain('satelliteShorelineShape:');
  });
});
