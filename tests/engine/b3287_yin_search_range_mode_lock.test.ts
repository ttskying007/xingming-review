/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3287 锁：寻穴范围硬/软模式 + 出界透明化（用户需求④首片）
 *
 * 现状：B1198 只有**硬约束**（圆外候选直接排除）；用户要求「系统在该范围内寻穴，
 * **或尽量靠近该范围**寻找最合适穴位」。本批加 `searchRangeMode`：
 *  - strict（缺省）：维持圆外排除；
 *  - prefer：圆外候选进入评分，按出界距离分级扣分（≤0.5km -8 / ≤1km -18 / 更远 -30），
 *    结果携 `outOfRangeM` 并出 `searchRange` 报告（mode/bestInRange/bestOutOfRangeM/note）。
 * 两种模式共用同一龙脉/砂水/穴场计算链（仅候选过滤与出界扣分不同）。
 * 红线：不新增判据、不改既有 strict 行为（缺省严格向后兼容）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateXueCandidates } from '../../src/engine/fengshui/yin/point_selection.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DragonVein } from '../../src/engine/fengshui/yin/dragon_vein.ts';

const kLng = 111320 * Math.cos(40 * Math.PI / 180);

/** 合成 DEM：南北向低槽（易成脉），10m 格 */
function makeDem(): DEMGrid {
  const W = 120, H = 120, RES = 10;
  const bbox: [number, number, number, number] = [
    116.0 - (W / 2) * RES / kLng, 40.0 - (H / 2) * RES / 110540,
    116.0 + (W / 2) * RES / kLng, 40.0 + (H / 2) * RES / 110540,
  ];
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const ridge = 100 + Math.abs(c - W / 2) * 1.2; // 中央脊线
      data[r * W + c] = ridge;
    }
  }
  return { width: W, height: H, data, bbox, resolution: RES };
}

/** 中央脊线上的脉（贯穿南北） */
function makeVein(dem: DEMGrid): DragonVein {
  const path: [number, number][] = [];
  const [w, s, e, n] = dem.bbox as [number, number, number, number];
  const lng = (w + e) / 2;
  for (let i = 0; i <= 40; i++) path.push([s + ((n - s) * i) / 40, lng]);
  return {
    id: 'v1', name: '合成主脉', level: 'main', strength: 80,
    path, pathFull: path, lengthMeters: 1200, sinuosity: 1.1,
  } as unknown as DragonVein;
}

describe('B3287 寻穴范围模式', () => {
  it('锁1：strict——圆外候选被排除（B1198 既有行为保持）', () => {
    const dem = makeDem();
    const vein = makeVein(dem);
    // 半径 0.2km：仅圆内脊线段可产出
    const mask = { centerLat: 40.0, centerLng: 116.0, radiusKm: 0.2 };
    const strict = generateXueCandidates(dem, [vein], undefined, undefined, mask, 'strict');
    for (const [la, ln] of strict) {
      const dLat = (la - 40.0) * 110540;
      const dLng = (ln - 116.0) * kLng;
      expect(Math.hypot(dLat, dLng)).toBeLessThanOrEqual(0.2 * 1000 + 1);
    }
  });

  it('锁2：prefer——圆外候选保留（候选集合不小于 strict，实现「尽量靠近范围」）', () => {
    const dem = makeDem();
    const vein = makeVein(dem);
    const mask = { centerLat: 40.0, centerLng: 116.0, radiusKm: 0.2 };
    const strict = generateXueCandidates(dem, [vein], undefined, undefined, mask, 'strict');
    const prefer = generateXueCandidates(dem, [vein], undefined, undefined, mask, 'prefer');
    expect(prefer.length).toBeGreaterThanOrEqual(strict.length);
  });

  it('锁3：缺省参数=strict（向后兼容，不传模式即旧行为）', () => {
    const dem = makeDem();
    const vein = makeVein(dem);
    const mask = { centerLat: 40.0, centerLng: 116.0, radiusKm: 0.2 };
    const a = generateXueCandidates(dem, [vein], undefined, undefined, mask);
    const b = generateXueCandidates(dem, [vein], undefined, undefined, mask, 'strict');
    expect(a.length).toBe(b.length);
  });

  it('锁4：引擎锚——出界分级扣分（8/18/30）+ outOfRangeM 透出 + searchRange 报告', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/point_selection.ts'), 'utf-8');
    expect(src).toContain('B3287：范围优先模式下的出界距离');
    expect(src).toContain('const outPenalty = outKm <= 0.5 ? 8 : outKm <= 1 ? 18 : 30;');
    expect(src).toContain('...(outOfRangeM > 0 ? { outOfRangeM } : {})');
    expect(src).toContain('rangeMode === \'prefer\' && distToEdge < 0');
    const idx = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(idx).toContain('B3287：寻穴范围报告');
    expect(idx).toContain('searchRange: xueCircleMask ? {');
    expect(idx).toContain('范围优先模式：范围内无合格穴，已就近外扩约');
  });

  it('锁5：类型与透传锚——YinHouseInput.searchRangeMode + 前端状态与 UI', () => {
    const ty = readFileSync(join(__dirname, '../../src/engine/fengshui/types.ts'), 'utf-8');
    expect(ty).toContain("searchRangeMode?: 'strict' | 'prefer';");
    expect(ty).toContain('outOfRangeM?: number;');
    const panel = readFileSync(join(__dirname, '../../src/components/panels/FengshuiYinPanel.tsx'), 'utf-8');
    expect(panel).toContain("useState<'strict' | 'prefer'>('strict')");
    expect(panel).toContain('onSearchRangeModeChange={setSearchRangeMode}');
    const tb = readFileSync(join(__dirname, '../../src/components/panels/yin/YinToolbar.tsx'), 'utf-8');
    expect(tb).toContain('严格限定');
    expect(tb).toContain('范围优先');
    const hook = readFileSync(join(__dirname, '../../src/components/panels/yin/useYinAnalysis.ts'), 'utf-8');
    expect(hook).toContain("searchRangeMode: searchRangeMode ?? 'strict',");
    const results = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(results).toContain('寻穴范围');
    expect(results).toContain('bestOutOfRangeM');
  });
});
