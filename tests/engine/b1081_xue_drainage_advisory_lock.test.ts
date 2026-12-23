/**
 * B1081 永久测试：择穴排水 advisory（首穴有险而后穴无险 → 摘要提示）
 *
 * advisory-only：不改 bestPoints 排序、不触碰评分链（B1040 锁）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildTerrainSkeletonSummary } from '../../src/engine/fengshui/yin/terrain_skeleton_summary.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

// 15×15 碗形 DEM（同 b1027 口径）：中心洼地
const bowl: DEMGrid = {
  width: 15, height: 15, resolution: 30,
  data: new Float32Array(225).map((_, i) => {
    const c = i % 15, r = Math.floor(i / 15);
    return 1000 + Math.hypot(c - 7, r - 7) * 7;
  }),
  bbox: [110.0, 30.0, 110.0042, 30.0042],
};
const d2r = 0.0042 / 14; // 每格度数
const pt = (c: number, r: number): [number, number] => [30.0 + (14 - r) * d2r, 110.0 + c * d2r];

describe('B1081 择穴排水 advisory', () => {
  it('首穴（洼心）有险 + 后穴（高地）无险 ⇒ 摘要含「择穴提示」', () => {
    const sum = buildTerrainSkeletonSummary(bowl, undefined, undefined, {
      xuePoints: [pt(7, 7), pt(1, 1), pt(13, 13)],
    });
    expect(sum.siteDrainage?.level).toBe('浸葬风险');
    expect(sum.xueDrainageAdvisory).toBeTruthy();
    expect(sum.xueDrainageAdvisory).toContain('择穴提示');
    expect(sum.xueDrainageAdvisory).toContain('穴1');
    expect(sum.xueDrainageAdvisory).toContain('不评分');
    expect(sum.note).toContain('择穴提示');
  });

  it('全穴无险 ⇒ 无 advisory（诚实省略）', () => {
    // 平缓坡地：无洼地
    const slope: DEMGrid = {
      width: 15, height: 15, resolution: 30,
      data: new Float32Array(225).map((_, i) => {
        const c = i % 15, r = Math.floor(i / 15);
        return 1000 + c * 3 + r;
      }),
      bbox: [110.0, 30.0, 110.0042, 30.0042],
    };
    const sum = buildTerrainSkeletonSummary(slope, undefined, undefined, {
      xuePoints: [pt(3, 3), pt(11, 11)],
    });
    expect(sum.xueDrainageAdvisory).toBeNull();
    expect(sum.note).not.toContain('择穴提示');
  });

  it('单穴（仅 xuePoint）⇒ 不产 advisory（无对比对象）', () => {
    const sum = buildTerrainSkeletonSummary(bowl, undefined, undefined, {
      xuePoint: pt(7, 7),
    });
    expect(sum.xueDrainageAdvisory).toBeNull();
  });

  it('锁：接线（xuePoints 注入）+ advisory-only（无排序/评分改动）', () => {
    const s = read('src/engine/fengshui/yin/index.ts');
    expect(s).toContain('xuePoints: (bestPoints ?? []).slice(0, 5).map');
    const src = read('src/engine/fengshui/yin/terrain_skeleton_summary.ts');
    const i = src.indexOf('B1081：择穴提示');
    const seg = src.slice(i, i + 900);
    expect(seg).toContain('供参考不评分');
    expect(seg).not.toMatch(/\.score|sort\(/);
  });
});
