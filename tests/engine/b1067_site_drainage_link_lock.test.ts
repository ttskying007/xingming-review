/**
 * B1067 永久测试：穴场标高 × 洼地/溢流水位联动（浸葬提示）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessSiteDrainage } from '../../src/engine/fengshui/yin/site_drainage_link.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DepressionResult } from '../../src/engine/fengshui/yin/hydrology_flow.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

// 4×4 DEM；洼心 idx0 格心 (110.0005, 30.0035)
const dem: DEMGrid = {
  width: 4, height: 4, resolution: 30,
  data: new Float32Array(16).fill(100),
  bbox: [110.0, 30.0, 110.004, 30.004],
};
const basin = {
  id: 0, sink: { col: 0, row: 0, elev: 98 },
  cellCount: 1, minElev: 98, maxElev: 100, spillElev: 101, maxDepth: 3,
  cells: [0], areaKm2: 0.001,
};
const dep = (fill0: number, siteId: number): DepressionResult => {
  const basinIdOf = new Int32Array(16).fill(-1);
  const fillDepth = new Float32Array(16);
  if (siteId >= 0) { basinIdOf[siteId] = 0; fillDepth[siteId] = fill0; }
  return { basins: [basin], basinIdOf, fillDepth, totalAreaKm2: 0.001 };
};
// 穴点 = idx0 格心
const site: [number, number] = [30.0035, 110.0005];

describe('B1067 穴场排水联动', () => {
  it('穴点在洼内且淤积≥0.5m ⇒ 浸葬风险（附复核提示）', () => {
    const r = assessSiteDrainage(site, dep(1.2, 0), dem)!;
    expect(r.inBasin).toBe(true);
    expect(r.level).toBe('浸葬风险');
    expect(r.fillDepthM).toBe(1.2);
    expect(r.caveat).toContain('浸葬');
    expect(r.caveat).toContain('非实测');
  });

  it('穴点侧临洼地且低于溢流面 ⇒ 侧临洼地（caution）', () => {
    // 穴点 idx5 格心 (110.0015, 30.0025)，距洼心 ~78m ≤150m，穴高 100 < 溢流 101
    const s5: [number, number] = [30.0025, 110.0015];
    const r = assessSiteDrainage(s5, dep(0, -1), dem)!;
    expect(r.inBasin).toBe(false);
    expect(r.level).toBe('侧临洼地');
    expect(r.nearestBasinDistM).toBeLessThanOrEqual(150);
  });

  it('远处/高于溢流面 ⇒ null level；缺输入 ⇒ null；确定性', () => {
    // 穴高 102（高于溢流面 101）
    const d2 = { ...dem, data: new Float32Array(16).fill(102) };
    expect(assessSiteDrainage(site, dep(0, -1), d2)!.level).toBeNull();
    expect(assessSiteDrainage(undefined, dep(1, 0), dem)).toBeNull();
    expect(assessSiteDrainage(site, undefined, dem)).toBeNull();
    const a = JSON.stringify(assessSiteDrainage(site, dep(1.2, 0), dem));
    expect(a).toBe(JSON.stringify(assessSiteDrainage(site, dep(1.2, 0), dem)));
  });

  it('红线锁：advisory-only、无评分/随机、非实测诚实标注', () => {
    const src = read('src/engine/fengshui/yin/site_drainage_link.ts');
    expect(src).not.toMatch(/\bscore\b|\bweights\b|Math\.random|Date\.now/);
    expect(src).toContain('非实测');
    expect(src).toContain('advisory-only');
  });
});
