/**
 * B1052 永久测试：OSM 水系 × DEM 谷线**一致性交叉校验**
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { crosscheckWaterWithValleys } from '../../src/engine/fengshui/yin/water_valley_crosscheck.ts';
import type { RidgeValleyLine } from '../../src/engine/fengshui/yin/ridge_valley_lines.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { WaterFeature } from '../../src/engine/fengshui/types.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

const dem: DEMGrid = {
  width: 64, height: 64, data: new Float32Array(64 * 64).fill(50),
  bbox: [110.0, 30.0, 110.03, 30.03], resolution: 30,
};
// 谷线：沿 lng=110.015 南北向（[lng, lat]）
const valley: RidgeValleyLine = {
  kind: 'valley',
  coords: Array.from({ length: 11 }, (_, i) => [110.015, 30.0 + i * 0.003] as [number, number]),
  elevations: Array.from({ length: 11 }, () => 100),
  strength: 300,
  lengthM: 3000,
};
// OSM 水系：coordinates 为 **[lat, lng]**（引擎 3D 约定）
const streamAlong = (lngOffset: number): WaterFeature => ({
  direction: '东', distance: 100, flowType: '常年',
  path: Array.from({ length: 11 }, (_, i) => [30.0 + i * 0.003, 110.015 + lngOffset] as [number, number]), // [lat, lng]
});

describe('B1052 水系×谷线交叉校验', () => {
  it('水系沿谷（偏移≈0）⇒ 贴合，ratio≈1；坐标系转换正确', () => {
    const r = crosscheckWaterWithValleys([streamAlong(0)], [valley], dem)!;
    expect(r.level).toBe('贴合');
    expect(r.onValleyRatio).toBeGreaterThan(0.95);
    expect(r.featureCount).toBe(1);
    expect(r.note).toContain('DEM');
  });

  it('水系偏移 ~200m ⇒ 偏离；note 含人工复核建议', () => {
    const r = crosscheckWaterWithValleys([streamAlong(0.002)], [valley], dem)!;
    expect(r.level).toBe('偏离');
    expect(r.onValleyRatio).toBeLessThan(0.55);
    expect(r.note).toContain('复核');
  });

  it('多水系聚合 + 无谷线/无水系 ⇒ null', () => {
    const r = crosscheckWaterWithValleys([streamAlong(0), streamAlong(0.0005)], [valley], dem)!;
    expect(r.featureCount).toBe(2);
    expect(r.sampledPoints).toBe(48);
    expect(crosscheckWaterWithValleys([streamAlong(0)], [], dem)).toBeNull();
    expect(crosscheckWaterWithValleys([], [valley], dem)).toBeNull();
    expect(crosscheckWaterWithValleys(undefined, undefined, dem)).toBeNull();
  });

  it('确定性 + 红线锁：advisory-only、[lat,lng]→[lng,lat] 转换声明、无评分引用', () => {
    const a = crosscheckWaterWithValleys([streamAlong(0.0007)], [valley], dem);
    const b = crosscheckWaterWithValleys([streamAlong(0.0007)], [valley], dem);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const src = read('src/engine/fengshui/yin/water_valley_crosscheck.ts');
    expect(src).not.toMatch(/\bscore\b|\bweights\b|point_selection|Math\.random|Date\.now/);
    expect(src).toContain('advisory-only');
    expect(src).toContain('[lat, lng]');
    expect(src).toContain('红线 5');
  });
});
