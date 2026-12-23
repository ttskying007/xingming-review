/**
 * B1031 永久测试：DEM 汇流**水口**（汇流出口识别 + 方位/面积估值 + 3D 标注）
 *
 * 形法依据：水口为「收水关拦之要」（《葬经翼》《雪心赋》皆重水口砂、罗城）。
 * 本批由 DEM 汇流给出**水口候选**（诚实标注：地形汇流口径，宜与 OSM/形法互参）。
 *
 * 三段验证：① `findRunoffOutlets`（出口识别 + 面积排序 + 质量守恒）；
 *          ② `estimateWaterGateFromRunoff`（就近大汇水 + 方位几何正确）；
 *          ③ 3D/场景接线（配置、标记与标签、场景计算与传参）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  findRunoffOutlets, estimateWaterGateFromRunoff,
} from '../../src/engine/fengshui/yin/hydrology_flow.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ENGINE = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');

function makeDem(w: number, h: number, f: (c: number, r: number) => number, res = 30): DEMGrid {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) data[r * w + c] = f(c, r);
  return { width: w, height: h, data, bbox: [114, 29, 115, 30], resolution: res };
}

describe('B1031 DEM 汇流水口', () => {
  it('汇流出口：东降坡的出口在**东边界**，且最大出口汇水≈全网格（质量守恒）', () => {
    const dem = makeDem(14, 14, (c) => 1000 - c * 8);
    const outlets = findRunoffOutlets(dem);
    expect(outlets.length).toBeGreaterThan(0);
    // 全部为边界出流（该地形无洼地）
    expect(outlets.every((o) => o.kind === 'edge')).toBe(true);
    expect(outlets.every((o) => o.col === dem.width - 1)).toBe(true);
    // 最大出口的汇水面积之和（各出口互不重复）≈ 全网格面积
    const sumArea = outlets.reduce((s, o) => s + o.areaM2, 0);
    const total = dem.width * dem.height * dem.resolution * dem.resolution;
    expect(sumArea).toBeCloseTo(total, -1); // 允许 10m² 级误差
    // 按面积降序
    for (let i = 1; i < outlets.length; i++) expect(outlets[i - 1].areaM2).toBeGreaterThanOrEqual(outlets[i].areaM2);
  });

  it('汇流出口：碗状地形产出**内流洼地**出口（kind=sink，水不出境）', () => {
    const bowl = makeDem(13, 13, (c, r) => 1000 + Math.hypot(c - 6, r - 6) * 6);
    const outlets = findRunoffOutlets(bowl);
    const sinks = outlets.filter((o) => o.kind === 'sink');
    expect(sinks.length).toBeGreaterThanOrEqual(1);
    // 洼心出口即盆地最低点
    const lowest = Math.min(...Array.from(bowl.data));
    expect(sinks[0].elevM).toBeCloseTo(lowest, 1);
    // maxOutlets 生效
    expect(findRunoffOutlets(bowl, { maxOutlets: 1 })).toHaveLength(1);
  });

  it('水口估值：取「汇水大且近穴」的出口，方位几何正确（东侧出口→正东）', () => {
    // 西高东低，出口在东边界；参照点设在西侧内部 ⇒ 方位应≈正东（90°）
    const dem = makeDem(20, 20, (c) => 1200 - c * 10);
    const outlets = findRunoffOutlets(dem);
    const refCell = 10 * 20 + 2; // col=2, row=10
    const gate = estimateWaterGateFromRunoff(dem, outlets, refCell);
    expect(gate).toBeTruthy();
    expect(gate!.bearingDeg).toBeGreaterThan(45);
    expect(gate!.bearingDeg).toBeLessThan(135);
    expect(gate!.outlet.col).toBe(dem.width - 1);
    expect(gate!.areaKm2).toBeGreaterThan(0);
    expect(gate!.distanceM).toBeGreaterThan(0);
    // 空出口列表 → null（不抛错）
    expect(estimateWaterGateFromRunoff(dem, [], refCell)).toBeNull();
    // 缺省参照点（网格中心）亦可工作
    expect(estimateWaterGateFromRunoff(dem, outlets)).toBeTruthy();
  });

  it('3D 接线：配置项 + 水口标记/标签（含方位词与面积，且标注为 DEM 推测）', () => {
    expect(ENGINE).toContain('waterGateEstimate?: WaterGateEstimate | null;');
    expect(ENGINE).toContain('waterGateEstimate: config.waterGateEstimate ?? null as any');
    expect(ENGINE).toContain("type: 'water_gate_marker'");
    expect(ENGINE).toContain("type: 'water_gate_label'");
    expect(ENGINE).toContain('水口 ${dir8} · 汇水 ${gate.areaKm2.toFixed(2)}km²（DEM汇流推测）');
    // 方位词按 45° 分档（与 B1029 口径同源）
    expect(ENGINE).toContain("['正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北'][");
  });

  it('场景接线：水口计算（以活动穴位为参照，缺省退回网格中心）并传入引擎', () => {
    expect(SCENE).toContain('const waterGateEstimate = useMemo(');
    expect(SCENE).toContain('const outlets = findRunoffOutlets(dem, { maxOutlets: 60 });');
    expect(SCENE).toContain('estimateWaterGateFromRunoff(dem, outlets, refCell)');
    expect(SCENE).toContain('const xue = xuePoints?.[activeXueIndex];');
    // 缺省参照点（refCell undefined）由引擎函数内部退回网格中心
    const ctor = SCENE.slice(SCENE.indexOf('new YinTerrain3DEngine({'));
    expect(ctor.slice(0, ctor.indexOf('});'))).toContain('waterGateEstimate,');
  });
});
