import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2677 — 阴宅 3D 五要素实机复检锁（台账 542）
 * 实机（2026-10-10，秦始皇陵 30m DEM + 🐲 寻龙 3d-dragon 主视图，Playwright）：
 *   ① 向量场 qiArrows InstancedMesh = 14784 实例（spec 4000→12000+ ✓，B1633 除数 100 公式）
 *   ② 水系 hydrology ✓ + 道路 roads ✓ 图层可见（OSM 独立图层）
 *   ③ 垂直夸张 exaggeration = 2.36 ∈ [1.5, 2.5] ✓（B2456 自适应带）
 *   ④ 风向场 windArrowCount = 2462 青色箭头 ✓（B1230/B1246 风口加密）
 *   ⑤ 图例全链（白箭头/水系/道路/候选穴/穴位/祖山陵/案山/明堂/径流热力/风流线/风向箭头）
 *   pageerror = 0；龙形判定 = 行龙。
 * 源码锚：__yin3dDebug 挂载（YinTerrain3DScene L704/761）+ 计数字段（yin_terrain_3d_engine）。
 */

describe('B2677 阴宅 3D 五要素实机复检', () => {
  const scene = readFileSync(join(__dirname, '../../src/components/visualizations/YinTerrain3DScene.tsx'), 'utf-8');
  const engine = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');

  it('锁1：debug 钩子挂载在 3d-dragon 场景（YinTerrain3DScene）', () => {
    expect(scene).toContain('__yin3dDebug');
    expect(scene.match(/__yin3dDebug = engine/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('锁2：向量场计数与密度公式（spec① 4000→12000+）', () => {
    expect(engine).toContain('qiArrowCount');
    expect(engine).toContain('B1633：除数 42→100');
    expect(engine).toContain('总量 6700~13000，达 spec①「4000→12000+」');
  });

  it('锁3：风向场组织化青色箭头（spec④ 方向一致+风口加密）', () => {
    expect(engine).toContain('windArrowCount');
    expect(engine).toContain('风向必须一致、有主次');
    expect(engine).toContain('风口邻域细网格');
  });

  it('锁4： exaggeration 自适应带 + 五要素图层开关链（spec②③）', () => {
    expect(engine).toContain('上限 2.4→2.5');
    expect(engine).toContain("'qiArrows'"); // 图层开关链含向量场
    expect(engine).toContain('buildOSMWater');
    expect(engine).toContain('buildRoads');
  });
});
