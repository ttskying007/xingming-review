/**
 * B1056 永久测试：龙脉入首段 × 主脊段**角度级**对偶交叉校验
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { crosscheckDragonRidgeBearing } from '../../src/engine/fengshui/yin/dragon_ridge_bearing_crosscheck.ts';
import type { RidgeValleyLine } from '../../src/engine/fengshui/yin/ridge_valley_lines.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

// 脊线：南北向（[lng, lat]），lng=110.015
const northSouthRidge: RidgeValleyLine = {
  kind: 'ridge',
  coords: Array.from({ length: 13 }, (_, i) => [110.015, 30.0 + i * 0.002] as [number, number]),
  elevations: Array.from({ length: 13 }, () => 200),
  strength: 20,
  lengthM: 2600,
};

// B2758 契约迁移：DragonVein.path 权威=[lat,lng]（dragon_vein.ts L798；B2741 统一，
// bearing 校验 B2758 对齐——旧 fixture [lng,lat] 在翻转修复后语义镜像错）。纬度固定 30.004、
// 经度沿 lngs 变化 = 仍为南北向入首；东西向用例 path 同步迁移。
const mainVeinAlong = (lngs: number[]): { level: string; synthetic: boolean; strength: number; path: Array<[number, number]> } => ({
  level: 'main', synthetic: false, strength: 60,
  path: lngs.map((lng, i) => [30.004 + i * 0.002, lng] as [number, number]), // [lat, lng]
});

describe('B1056 龙脊角度级对偶', () => {
  it('入首南北向 ⇒ 与南北脊同轴（diff≈0）', () => {
    const vein = mainVeinAlong([110.014, 110.0145, 110.015, 110.015, 110.015, 110.015]);
    const r = crosscheckDragonRidgeBearing([vein], [northSouthRidge])!;
    expect(r.level).toBe('同轴');
    expect(r.angleDiffDeg).toBeLessThanOrEqual(15);
    expect(r.proximityM).toBeLessThan(150);
    expect(r.note).toContain('轴差');
  });

  it('入首东西向 ⇒ 与南北脊分歧（diff≈90）', () => {
    // 末 4 点横走：纬度不变、经度递增（B2758：[lat,lng] 契约）
    const path: Array<[number, number]> = [
      [30.004, 110.010], [30.004, 110.012], [30.004, 110.014],
      [30.004, 110.016], [30.004, 110.018], [30.004, 110.020],
    ];
    const r = crosscheckDragonRidgeBearing([{ level: 'main', synthetic: false, strength: 60, path }], [northSouthRidge])!;
    expect(r.level).toBe('分歧');
    expect(r.angleDiffDeg).toBeGreaterThan(60);
    expect(r.note).toContain('复核');
  });

  it('无主脉/合成脉排除/无脊线 ⇒ null；确定性', () => {
    expect(crosscheckDragonRidgeBearing([], [northSouthRidge])).toBeNull();
    expect(crosscheckDragonRidgeBearing(undefined, undefined)).toBeNull();
    const synth = { level: 'main', synthetic: true, strength: 60, path: mainVeinAlong([110.015, 110.015, 110.015]).path };
    expect(crosscheckDragonRidgeBearing([synth], [northSouthRidge])).toBeNull();
    const vein = mainVeinAlong([110.015, 110.015, 110.015, 110.015, 110.015, 110.015]);
    const a = JSON.stringify(crosscheckDragonRidgeBearing([vein], [northSouthRidge]));
    const b = JSON.stringify(crosscheckDragonRidgeBearing([vein], [northSouthRidge]));
    expect(a).toBe(b);
  });

  it('红线锁：advisory-only、坐标系翻转声明、无评分引用', () => {
    const src = read('src/engine/fengshui/yin/dragon_ridge_bearing_crosscheck.ts');
    expect(src).not.toMatch(/\bscore\b|\bweights\b|Math\.random|Date\.now/);
    expect(src).toContain('advisory-only');
    expect(src).toContain('[lng, lat]');
    expect(src).toContain('B1029');
  });
});
