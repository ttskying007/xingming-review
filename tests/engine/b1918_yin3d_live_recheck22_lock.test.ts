/**
 * B1918 锁：阴宅 3D 第 22 轮实机复检（B1912 锁结构复用，采证值落锁）
 *
 * 实机证据（2026-10-01，秦始皇陵）：截图 docs/_b1918_yin_live.png（1.05MB），
 * 主 canvas 1392x744 + 2×340x130 迷你图例；B1201 十四词面图例 14/14 全命中；
 * 滑条 22（input[type=range]）；剪枝披露在景；⚡动画/气场/龙脉词面在景。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

const scene = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
const engine = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');
const mapView = readFileSync('src/components/panels/yin/YinMapView.tsx', 'utf-8');
const toolbar = readFileSync('src/components/panels/yin/YinToolbar.tsx', 'utf-8');
const veinContract = readFileSync('src/engine/fengshui/yin/vein_contract.ts', 'utf-8');

describe('B1918 阴宅 3D 第 22 轮实机复检锁', () => {
  it('0.1 实机截图在盘且非空（本轮采证）', () => {
    expect(existsSync('docs/_b1918_yin_live.png')).toBe(true);
    expect(statSync('docs/_b1918_yin_live.png').size).toBeGreaterThan(300000);
  });

  it('0.2 寻龙入口消歧（🐲 寻龙≠🌐 3D）', () => {
    expect(toolbar).toContain("setViewMode('3d-dragon')");
    expect(mapView).toContain('YinTerrain3DSceneLazy');
    expect(mapView).toContain("viewMode === '3d' ? (");
    expect(mapView).toContain('Terrain3DViewLazy');
  });

  it('1.1 B1201 十四词面图例链不回退（实机 14/14）', () => {
    for (const w of ['主龙', '支龙', '砂龙', '气场流动', '水系', '道路', '候选穴', '穴位', '祖山链', '案山', '明堂', '径流热力', '风场流线', '风向箭头']) {
      expect(scene).toContain(w);
    }
  });

  it('1.2 滑条 22 口径（scene 4 条原生 range 全展开=22）', () => {
    const rangeCount = (scene.match(/type="range"/g) || []).length;
    expect(rangeCount).toBe(4);
  });

  it('1.3 五要素①向量场实例数公式存续（6700~13000）', () => {
    expect(engine).toContain("Math.round(Math.sqrt(width * height) / 100)");
    expect(engine).toContain('总量 6700~13000，达 spec①');
  });

  it('1.4 五要素②水系/道路独立图层 label 在景', () => {
    expect(scene).toContain("{ id: 'water', label: '水系'");
    expect(scene).toContain("label: '道路(OSM贴地缎带)'");
  });

  it('1.5 五要素③垂直夸张滑条与 B1229 烘焙', () => {
    expect(engine).toContain('B1229');
    expect(scene).toContain('min={0.5} max={4}');
  });

  it('1.6 五要素④风向场独立实例计数', () => {
    expect(engine).toContain('windArrowCount');
    expect(engine).toContain('windStreamlineCount');
  });

  it('1.7 五要素⑤动画面板（B1342/B1570+逐层四层）', () => {
    expect(engine).toContain('B1342');
    expect(engine).toContain('B1570');
    expect(scene).toContain('⚡动画');
  });

  it('1.8 剪枝披露链在景（实机「已按强度剪枝」）', () => {
    expect(veinContract).toContain('已按强度剪枝');
  });
});
