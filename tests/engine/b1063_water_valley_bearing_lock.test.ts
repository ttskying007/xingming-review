/**
 * B1063 永久测试：水口流向轴 × 谷线角度级交叉校验
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { crosscheckWaterValleyBearing } from '../../src/engine/fengshui/yin/water_valley_bearing_crosscheck.ts';
import type { RidgeValleyLine } from '../../src/engine/fengshui/yin/ridge_valley_lines.ts';
import type { WaterFeature } from '../../src/engine/fengshui/types.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

// 谷线：东西向（[lng,lat]），lat=30.008
const valley: RidgeValleyLine = {
  kind: 'valley',
  coords: Array.from({ length: 41 }, (_, i) => [110.0 + i * 0.0008, 30.008] as [number, number]),
  elevations: Array.from({ length: 41 }, () => 100),
  strength: 20,
  lengthM: 3000,
};
// 水系（[lat,lng]）：同东西向（同轴）
const waterAligned: WaterFeature = {
  type: 'river',
  path: Array.from({ length: 7 }, (_, i) => [30.008, 110.01 + i * 0.002] as [number, number]),
};
// 水系：南北向斜穿谷线（~90°）
const waterCross: WaterFeature = {
  type: 'river',
  path: Array.from({ length: 7 }, (_, i) => [30.006 + i * 0.002, 110.016] as [number, number]),
};

describe('B1063 水口流向×谷线角度级', () => {
  it('同向水系 ⇒ 同轴（差≈0，proximity 小）', () => {
    const r = crosscheckWaterValleyBearing([waterAligned], [valley])!;
    expect(r.level).toBe('同轴');
    expect(r.angleDiffDeg).toBeLessThanOrEqual(15);
    expect(r.proximityM).toBeLessThan(60);
    expect(r.note).toContain('水口顺遂');
  });

  it('斜穿水系 ⇒ 分歧（附复核提示）', () => {
    const r = crosscheckWaterValleyBearing([waterCross], [valley])!;
    expect(r.level).toBe('分歧');
    expect(r.angleDiffDeg).toBeGreaterThan(35);
    expect(r.note).toContain('复核');
  });

  it('无有效水系/谷线 ⇒ null；确定性', () => {
    expect(crosscheckWaterValleyBearing(undefined, [valley])).toBeNull();
    expect(crosscheckWaterValleyBearing([waterAligned], undefined)).toBeNull();
    const a = JSON.stringify(crosscheckWaterValleyBearing([waterCross], [valley]));
    const b = JSON.stringify(crosscheckWaterValleyBearing([waterCross], [valley]));
    expect(a).toBe(b);
  });

  it('红线锁：advisory-only、坐标声明、无评分/随机', () => {
    const src = read('src/engine/fengshui/yin/water_valley_bearing_crosscheck.ts');
    expect(src).not.toMatch(/\bscore\b|\bweights\b|Math\.random|Date\.now/);
    expect(src).toContain('advisory-only');
    expect(src).toContain('[lat,lng]');
  });
});
