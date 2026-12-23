/**
 * B1051 永久测试：龙脉走向 × DEM 主脊线**一致性交叉校验**
 *
 * 合成场景验证：主脉沿脊线（贴合）/ 主脉平行偏移（基本贴合或偏离）/ 红线锁。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { crosscheckDragonWithRidges } from '../../src/engine/fengshui/yin/dragon_ridge_crosscheck.ts';
import type { RidgeValleyLine } from '../../src/engine/fengshui/yin/ridge_valley_lines.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DragonVein } from '../../src/engine/fengshui/types.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

const dem: DEMGrid = {
  width: 64, height: 64, data: new Float32Array(64 * 64).fill(50),
  bbox: [110.0, 30.0, 110.03, 30.03], resolution: 30,
};
// 1° lng @30°N ≈ 96.4km ⇒ bbox 0.03° ≈ 2.9km；脊线：沿 lng=110.015 南北向直线
const ridge: RidgeValleyLine = {
  kind: 'ridge',
  coords: Array.from({ length: 11 }, (_, i) => [110.015, 30.0 + i * 0.003] as [number, number]),
  elevations: Array.from({ length: 11 }, () => 100),
  strength: 5,
  lengthM: 3000,
};

// B2741：DragonVein.path 契约=[lat, lng]（dragon_vein.ts L798；旧测试误用 [lng,lat] 与旧实现
// 的经纬互换错误恰好相消——修复后按真实契约构造）
const veinAlongRidge = (lngOffset: number, synthetic = false): DragonVein => ({
  level: 'main',
  synthetic,
  strength: 60,
  path: Array.from({ length: 11 }, (_, i) => [30.0 + i * 0.003, 110.015 + lngOffset] as [number, number]),
});

describe('B1051 龙脉×山脊交叉校验', () => {
  it('主脉贴合脊线（偏移≈0）⇒ level=贴合，ratio≈1', () => {
    const r = crosscheckDragonWithRidges([veinAlongRidge(0)], [ridge], dem)!;
    expect(r.level).toBe('贴合');
    expect(r.onRidgeRatio).toBeGreaterThan(0.95);
    expect(r.meanDeviationM).toBeLessThan(30);
    expect(r.sampledPoints).toBeGreaterThanOrEqual(8);
    expect(r.note).toContain('DEM');
  });

  it('主脉偏移 ~200m ⇒ 偏离；note 含人工复核建议', () => {
    // 0.002° lng @30°N ≈ 193m
    const r = crosscheckDragonWithRidges([veinAlongRidge(0.002)], [ridge], dem)!;
    expect(r.level).toBe('偏离');
    expect(r.onRidgeRatio).toBeLessThan(0.55);
    expect(r.note).toContain('复核');
  });

  it('合成兜底脉排除；无脊线/无主脉 ⇒ null', () => {
    expect(crosscheckDragonWithRidges([veinAlongRidge(0, true)], [ridge], dem)).toBeNull();
    expect(crosscheckDragonWithRidges([veinAlongRidge(0)], [], dem)).toBeNull();
    expect(crosscheckDragonWithRidges(undefined, [ridge], dem)).toBeNull();
    // 仅支脉 ⇒ null（只校验主脉）
    const branch = { ...veinAlongRidge(0), level: 'branch' as const };
    expect(crosscheckDragonWithRidges([branch], [ridge], dem)).toBeNull();
  });

  it('确定性与红线锁：advisory-only、口径声明、无评分引用', () => {
    const a = crosscheckDragonWithRidges([veinAlongRidge(0.0005)], [ridge], dem);
    const b = crosscheckDragonWithRidges([veinAlongRidge(0.0005)], [ridge], dem);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const src = read('src/engine/fengshui/yin/dragon_ridge_crosscheck.ts');
    expect(src).not.toMatch(/\bscore\b|\bweights\b|point_selection|Math\.random|Date\.now/);
    expect(src).toContain('advisory-only');
    expect(src).toContain('红线 5');
    expect(src).toContain('平面近似');
  });
});
