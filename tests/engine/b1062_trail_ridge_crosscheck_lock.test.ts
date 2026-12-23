/**
 * B1062 永久测试：山路/步道 × 山脊线距离级交叉校验（「路随山走」印证）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { crosscheckTrailsWithRidges } from '../../src/engine/fengshui/yin/trail_ridge_crosscheck.ts';
import type { RidgeValleyLine } from '../../src/engine/fengshui/yin/ridge_valley_lines.ts';
import type { GeoPolylineFeature } from '../../src/engine/fengshui/types.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

// 脊线：南北向（[lng, lat]），lng=110.015；步长 0.0008°（≈89m，半步≈44m<60m 容差）
const ridge: RidgeValleyLine = {
  kind: 'ridge',
  coords: Array.from({ length: 33 }, (_, i) => [110.015, 30.0 + i * 0.0008] as [number, number]),
  elevations: Array.from({ length: 33 }, () => 200),
  strength: 20,
  lengthM: 2880,
};
// 山径（[lat,lng]）：贴脊（lng≈110.015，~17m 内）
const trailOnRidge: GeoPolylineFeature = {
  category: '道路',
  name: '樵道',
  isTrail: true,
  coordinates: Array.from({ length: 11 }, (_, i) => [30.0 + i * 0.0024, 110.015] as [number, number]),
};
// 山径：远离脊线（东西向偏移 ~0.006° lng ≈ 578m）
const trailFar: GeoPolylineFeature = {
  category: '道路',
  name: '乡道',
  isTrail: true,
  coordinates: Array.from({ length: 11 }, (_, i) => [30.0 + i * 0.0024, 110.009] as [number, number]),
};

describe('B1062 山径×山脊交叉校验', () => {
  it('贴脊山径 ⇒ 贴合（ratio 高、平均偏差小）', () => {
    const r = crosscheckTrailsWithRidges([trailOnRidge], [ridge])!;
    expect(r.level).toBe('贴合');
    expect(r.onRidgeRatio).toBeGreaterThanOrEqual(0.75);
    expect(r.meanDeviationM).toBeLessThan(40);
    expect(r.note).toContain('路随山走');
  });

  it('远离脊线山径 ⇒ 偏离（附人工复核建议）', () => {
    const r = crosscheckTrailsWithRidges([trailFar], [ridge])!;
    expect(r.level).toBe('偏离');
    expect(r.maxDeviationM).toBeGreaterThan(300);
    expect(r.note).toContain('复核');
  });

  it('非 trail 排除 / 无输入 null / 确定性', () => {
    expect(crosscheckTrailsWithRidges([trailFar], [ridge])!.trailCount).toBe(1);
    const notTrail = { ...trailFar, isTrail: false };
    expect(crosscheckTrailsWithRidges([notTrail], [ridge])).toBeNull();
    expect(crosscheckTrailsWithRidges(undefined, undefined)).toBeNull();
    const a = JSON.stringify(crosscheckTrailsWithRidges([trailOnRidge], [ridge]));
    const b = JSON.stringify(crosscheckTrailsWithRidges([trailOnRidge], [ridge]));
    expect(a).toBe(b);
  });

  it('红线锁：advisory-only、坐标系声明、无评分引用', () => {
    const src = read('src/engine/fengshui/yin/trail_ridge_crosscheck.ts');
    expect(src).not.toMatch(/\bscore\b|\bweights\b|Math\.random|Date\.now/);
    expect(src).toContain('advisory-only');
    expect(src).toContain('[lat, lng]');
    expect(src).toContain('雪心赋');
  });
});
