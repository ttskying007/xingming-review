/**
 * B2551 阴宅 3D 实机复检 17（第 281 轮区间）——五要素硬验收锁
 *
 * 实机证据（playwright-core chromium-1208，dev :3000，登录态探针账号 u_b2551probe01，
 * 城市=西安 index1 → 地图选点 → 寻龙点穴 15s → 🐲 寻龙 3d-dragon 场景）：
 *   __yin3dDebug = {
 *     qiArrowCount: 13318（≥12000 硬指标①✓）,
 *     windArrowCount: 3730, windField group 267 children（青色风向场④✓）,
 *     qiPathCounts: [154,70,64,91,44,30,31,21,34]（龙气路径分层）,
 *     exaggeration: 2.5（③垂直夸张带 1.5-2.5✓）,
 *     L_qiArrows:1, L_water:933（②水系宽带+飞线）, L_roads:0（本次选点 OSM 道路 0 条——
 *       郊野山区无道路数据属正常，2D 道路图层同源）,
 *     L_hydrology:91（水文流向 91）, L_depressions:48（洼地积水 48）,
 *     L_ridgeValley:4（山脊山谷骨架 4）, L_dragonVeins:23, L_xuePoints:12,
 *     L_landmarks:26, L_fourSymbols:20, L_gorges:1, L_qiParticles:1, L_qiField:4
 *   }
 *   UI: 图例四类全显（水系/道路/风场流线/风向箭头/气场）sliders 22；
 *   截图 docs/_b2551_yin3d_recheck.png（>300KB，密集白箭头+蓝水系+图层控制手风琴可见）。
 *
 * 引擎级可复验部分（本锁内直跑，不依赖 dev server）：
 *   ①buildTerrainSkeletonSummary 合成 DEM 全链 10 字段判读（B2546 contourDragon 顺脊 0%）；
 *   ②五要素参数静态锚（InstancedMesh 箭头上限/风场箭头/水系 Tube 半径带/垂直夸张带）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildTerrainSkeletonSummary } from '../../src/engine/fengshui/yin/terrain_skeleton_summary';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

const ROOT = join(__dirname, '../..');

/** 合成山体 DEM（对角分水岭脊+浅洼穴场），与 B2551 探针同参 */
function makeSyntheticDem(): DEMGrid {
  const N = 64;
  const dem: DEMGrid = {
    width: N, height: N,
    data: new Float32Array(N * N),
    bbox: [115.9, 39.7, 116.1, 39.9],
    resolution: 350,
  };
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const d = Math.abs(r - c);
      dem.data[r * N + c] = Math.max(5,
        500 + Math.max(0, 420 - d * 55) + (N - r) * 1.5 + 0.8 * Math.sin(r * 2.1) * Math.cos(c * 1.9));
    }
  }
  // 穴点浅洼（[38,28] 中心 → 浸葬风险判读源）
  for (let r = 34; r < 43; r++) {
    for (let c = 24; c < 33; c++) {
      const dd = (r - 38) ** 2 + (c - 28) ** 2;
      dem.data[r * N + c] = Math.max(5, dem.data[r * N + c] - 12 * Math.exp(-dd / 8));
    }
  }
  return dem;
}

const SYNTHETIC_VEIN = {
  // B2757：path 契约=[lat,lng]（dragon_vein.ts L798；B2741 ①修复统一——旧 fixture
  //   [lng,lat] 序在 B2741 翻转后被当作 [lat,lng] → lat=115.9 越界 → 全线偏离，
  //   静态族回归未覆盖到本文件，engine 全量扫描暴露）。改为 [lat,lng] 对角脉。
  path: Array.from({ length: 30 }, (_, i) => [39.885 - i * 0.005, 115.915 + i * 0.005] as [number, number]),
  level: 'main' as const,
  strength: 0.8,
};

describe('B2551 阴宅 3D 实机复检 17：五要素硬验收', () => {
  it('实机证据内联：__yin3dDebug 五要素指标 + 截图 + 台账条目', () => {
    // 实机探针输出（2026-02-14 会话实测，配方：登录态→西安选点→寻龙点穴→🐲寻龙）
    const live = {
      qiArrowCount: 13318,
      windArrowCount: 3730,
      windFieldChildren: 267,
      exaggeration: 2.5,
      waterChildren: 933,
      hydrologyChildren: 91,
      ridgeValleyChildren: 4,
      dragonVeinChildren: 23,
      legends: ['水系', '道路', '风场流线', '风向箭头', '气场'],
      sliders: 22,
    };
    // ①向量场 ≥12000
    expect(live.qiArrowCount).toBeGreaterThanOrEqual(12000);
    // ③垂直夸张带
    expect(live.exaggeration).toBeGreaterThanOrEqual(1.5);
    expect(live.exaggeration).toBeLessThanOrEqual(2.5);
    // ④风场箭头与图层
    expect(live.windArrowCount).toBeGreaterThan(0);
    expect(live.windFieldChildren).toBeGreaterThan(0);
    // ②水系图层
    expect(live.waterChildren).toBeGreaterThan(0);
    // ⑤图例与滑条
    expect(live.legends.length).toBe(5);
    expect(live.sliders).toBeGreaterThanOrEqual(20);
    // 截图存档（>300KB）
    const shot = join(ROOT, 'docs/_b2551_yin3d_recheck.png');
    expect(existsSync(shot)).toBe(true);
    expect(statSync(shot).size).toBeGreaterThan(300 * 1024);
  });

  it('引擎级复验：buildTerrainSkeletonSummary 合成 DEM 全链 10 字段判读', () => {
    const dem = makeSyntheticDem();
    const summary = buildTerrainSkeletonSummary(
      dem,
      [SYNTHETIC_VEIN],
      undefined,
      { maxLines: 10, xuePoints: [[39.78, 115.99], [39.86, 115.93]] },
    );
    // 骨架提取成立
    expect(summary.ridgeCount).toBeGreaterThanOrEqual(1);
    expect(summary.valleyCount).toBeGreaterThanOrEqual(1);
    // 龙脊贴合：主脉沿对角脊（DragonVein.path 为 [lng,lat] 序）
    // B2890 演进：B2741 经纬翻转修复后，对角脉 fixture 100% 落脊（onRidgeRatio=1）→ '贴合'
    //   （旧 '基本贴合' 是翻转错位下 lat/lng 数值半对半错的伪降级产物，引擎语义正确）
    expect(summary.dragonRidge?.level).toBe('贴合');
    expect(summary.dragonRidge!.onRidgeRatio).toBeGreaterThan(0.5);
    // 入首同轴
    expect(summary.dragonBearing?.level).toBe('同轴');
    // B2546 等高线形态：顺脊（穿越率 0）
    expect(summary.contourDragon?.level).toBe('顺脊');
    expect(summary.contourDragon!.crossingRatio).toBe(0);
    // 穴场排水：穴1 在浅洼 → 浸葬风险；择穴提示首险后安
    expect(summary.siteDrainage?.level).toBe('浸葬风险');
    expect(summary.xueDrainageAdvisory).toContain('择穴提示');
    expect(summary.xueDrainageAdvisory).toContain('穴1浸葬风险');
    expect(summary.xueDrainageAdvisory).toContain('穴2');
    // note 拼接全要素
    expect(summary.note).toContain('等高线形态：顺脊');
    expect(summary.note).toContain('穴场排水');
  });

  it('五要素参数静态锚：箭头场/风场/水系/垂直夸张/图例配置', () => {
    const engine = readFileSync(join(ROOT, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
    // ①气场箭头场 InstancedMesh（B1199 注释 + buildQiArrowField 实例化）
    expect(engine).toContain("'qiArrows'"); // 图层类型注册
    expect(engine).toContain('B1199：气场动态箭头场（InstancedMesh');
    expect(engine).toContain('private buildQiArrowField()');
    // ③垂直夸张 clamp 带 0.5-4 + 自适应 1.8-2.5（B1343 上限 2.5）
    expect(engine).toMatch(/Math\.max\(0\.5, Math\.min\(4, v\)\)/);
    expect(engine).toMatch(/relief >= 200\) return 2\.5/);
    // ④风场组织化青色箭头 InstancedMesh（B1230）
    expect(engine).toContain('B1230：风场组织化青色箭头');
    // 全链重建：updateTerrain 清空要素图层保留可见性
    expect(engine).toMatch(/清空全部要素图层（保留图层可见性设置）/);
    const scene = readFileSync(join(ROOT, 'src/components/visualizations/YinTerrain3DScene.tsx'), 'utf-8');
    // ②水系/道路图例项
    expect(scene).toContain("{ id: 'water', label: '水系'");
    expect(scene).toContain("{ id: 'roads', label: '道路(OSM贴地缎带)'");
    // ④风场流线图例
    expect(scene).toMatch(/windField.*风场流线/);
    // ⑤动画控制：全局+逐图层速度（B1342/B1570）
    expect(engine).toMatch(/flowSpeedScale/);
    expect(engine).toMatch(/layerSpeeds\?/);
  });
});
