/**
 * B5640 —— 用户 P2 两项：「近景地形模糊」「平缓地块微地形要素（案山/朝山/乐山/鬼山/禽星/祖山链）也要有」。
 *
 * ① 近景清晰度（`satellite_layout`）：贴图是按 DEM bbox 一次性合成的画布，相机推近只是放大同一张图。
 *    低成本改进：**跨度 ≤0.05°（≈5.5km，穴场/近景常用尺度）zoom 再 +1**（瓦片仍受 maxTiles 守卫），
 *    并把画布上限从 2048 提到 3072（只在该尺度生效）。
 * ② 微地形局部重算（`analyzeYinHouse`）：全局网格 >60m/格 时，仅在**主穴周边 3.6km**取局部 DEM（30m + hd），
 *    用同一批判据重算案山/朝山/乐山/鬼山/祖山链；拿到更细的层才覆盖，否则**写明原因**（不静默）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildSatellitePlan, zoomForSpan } from '../../src/engine/fengshui/yin/satellite_layout.ts';
import { needsMicroTerrainRefinement } from '../../src/engine/fengshui/yin/index.ts';

const read = (p: string) => fs.readFileSync(p, 'utf8');
const bboxAt = (spanDeg: number): [number, number, number, number] => {
  const lat = 34.38, lng = 109.25;
  return [lng - spanDeg / 2, lat - spanDeg / 2, lng + spanDeg / 2, lat + spanDeg / 2];
};

describe('B5640 近景清晰度 + 微地形局部高分辨率重算', () => {
  it('① 近景（≤0.05°）zoom +1、画布到 3072；大视野不受影响', () => {
    const near = buildSatellitePlan(bboxAt(0.03));
    expect(near.zoom).toBe(zoomForSpan(0.03) + 1);          // 13 → 14
    expect(near.tiles.length).toBeLessThanOrEqual(64);
    // 0.004°：原本 z16 / 2048，现在允许 3072
    const tiny = buildSatellitePlan(bboxAt(0.004));
    expect(tiny.canvasW).toBeGreaterThan(2048);

    // 20km 级（0.18°）：不享受近景加档；瓦片守卫照旧（≤64 块），画布仍 ≤2048
    const big = buildSatellitePlan(bboxAt(0.18));
    expect(big.zoom).toBeLessThanOrEqual(14);
    expect(big.zoom).toBeGreaterThanOrEqual(12);
    expect(big.tiles.length).toBeLessThanOrEqual(64);
    expect(big.canvasW).toBeLessThanOrEqual(2048);
    // 40km 级（0.5°）：zoom 更低、瓦片不超守卫
    const huge = buildSatellitePlan(bboxAt(0.5));
    expect(huge.zoom).toBeLessThan(big.zoom + 1);
    expect(huge.tiles.length).toBeLessThanOrEqual(64);
  });

  it('② 微地形重算只在 >60m/格 触发（阈值是纯函数，可测）', () => {
    expect(needsMicroTerrainRefinement(227)).toBe(true);
    expect(needsMicroTerrainRefinement(61)).toBe(true);
    expect(needsMicroTerrainRefinement(60)).toBe(false);
    expect(needsMicroTerrainRefinement(30)).toBe(false);
    expect(needsMicroTerrainRefinement(NaN)).toBe(false);
  });

  it('③ 引擎：局部 3.6km 重算 + 只覆盖到"找到了"的要素 + 留痕进 details', () => {
    const s = read('src/engine/fengshui/yin/index.ts');
    expect(s).toContain('B5640');
    // 局部窗口与网格规格
    expect(s).toContain('const halfDeg = 0.016;');
    expect(s).toContain("fetchTerrainData(localBbox, { resolution: 30, gridSize: 'hd', source: 'auto' })");
    // 超时兜底（20s），失败不影响主链
    expect(s).toContain('20_000');
    // 只有更细且非合成才采用
    expect(s).toContain('localRes < Number(dem.resolution) * 0.7');
    expect(s).toContain(".metadata?.synthetic");
    // 重算四项 + 祖山链
    for (const fn of ['findTableMountain(local', 'findFacingMountain(local', 'findLeShan(local', 'findGuiShan(local', 'traceAncestors(local']) {
      expect(s).toContain(fn);
    }
    // 留痕（applied / 未检出 / 不够细 / 失败 四种文案）
    expect(s).toContain('featureRefinement');
    expect(s).toContain('主穴周边 3.6km 已按局部');
    expect(s).toContain('属真实未检出');
  });

  it('④ 面板显示留痕（是重算过还是确无地形，用户能看见）', () => {
    const p = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(p).toContain('data-testid="yin-feature-refinement"');
    expect(p).toContain('fr.note');
  });
});
