/**
 * B1192 永久测试：阴宅寻龙 3D —— OSM 水系（GIS）流向动态化锁
 *
 * 背景（用户指令：GIS 数据动态水流渲染、精准复刻水系）：
 * R4 的 OSM 水体仅为静态贴地缎带，无流向无动态。本批新增：沿 OSM 河流/渠线的
 * 顺流粒子（独立管线防与 hydrology 重建互清），方向按 DEM 坡度推定（高→低）；
 * 首尾高差 <0.5m 标 direction:'undetermined'（诚实化，不作流向结论）。
 *
 * 说明：3D 引擎依赖 WebGL ⇒ 源码/接线锁（同 B1026 范式）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ENGINE = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');

describe('B1192 OSM 水系流向动态化', () => {
  it('引擎：独立粒子管线（osmFlowPaths/osmFlowDroplets）且重建防护到位', () => {
    expect(ENGINE).toContain('B1192：OSM 水系流向动态化');
    expect(ENGINE).toContain('private osmFlowPaths:');
    expect(ENGINE).toContain('private osmFlowDroplets:');
    // 重建防护：防初始化 + 增量更新两路调用重复堆积
    expect(ENGINE.split('this.osmFlowDroplets = [];').length - 1).toBeGreaterThanOrEqual(1);
    expect(ENGINE).toContain('B1192：GIS 水系流向动态化');
  });

  it('引擎：DEM 坡度定向 + 高差不足诚实标注 undetermined（不作流向结论）', () => {
    expect(ENGINE).toContain('private buildOsmWaterFlow(');
    expect(ENGINE).toContain("determined ? 'downhill' : 'undetermined'");
    expect(ENGINE).toContain('DEM 坡度推定');
    expect(ENGINE).toContain("getElevation");
    expect(ENGINE).toContain('首低尾高 → 翻转为顺坡向');
  });

  it('引擎：渲染循环接线 + water 图层可见性联动 + 帧率无关推进', () => {
    expect(ENGINE).toContain('this.updateOsmFlowAnimation(now); // B1192');
    expect(ENGINE).toContain("this.layers.get('water')?.visible");
    expect(ENGINE).toContain("type: 'osm_water_flow'");
    // 速度坡度定式 v = clamp(0.6·√S, 0.05, 2)
    expect(ENGINE).toContain('0.6 * Math.sqrt(dropPerMeter)');
  });

  it('引擎：B1026 既有水文管线未被破坏（flowPaths/flowDroplets 原样保留）', () => {
    expect(ENGINE).toContain('private flowPaths: { points: THREE.Vector3[]; cum: number[]; total: number }[] = [];');
    // B4696：重建链增长后为 4 ⇒ 改"≥3 且在 updateTerrain 内"，不锁死次数
    expect(ENGINE.split('this.buildHydrologyFlow()').length - 1).toBeGreaterThanOrEqual(3);
    const utb = ENGINE.slice(ENGINE.indexOf(String.fromCharCode(10) + '  updateTerrain('));
    expect(utb.slice(0, 12000)).toContain('this.buildHydrologyFlow()');
    expect(ENGINE).toContain("this.layers.get('hydrology')?.visible");
  });

  it('场景：OSM 水系与图层开关联动（water 图层条目未被 B1191/B1192 改动破坏）', () => {
    expect(SCENE).toContain("id: 'runoffHeatmap'"); // B1191 条目仍在
    expect(SCENE).toContain('osmWaterBodies');       // OSM 数据仍传入引擎
  });
});
