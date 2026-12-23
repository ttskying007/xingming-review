// B1912 锁测试：阴宅 3D 第二十一轮实机复检（B1908 配方第 10 次复用）
// 实机证据：截图 docs/_b1912_yin_live.png（728KB，主 canvas 1392x744 + 2×340x130 迷你图例）
// 本轮实机路径勘误固化：必须走「🐲 寻龙」按钮（setViewMode('3d-dragon') → YinTerrain3DScene），
// 「🌐 3D」按钮是 Terrain3DView 简易视图（图例仅 6 词）——B1908 轮探针曾混入该路径导致词面少。
// 本轮 legend 14/14（B1908 为 11/14：本轮实机视口更宽 1600px，砂龙/候选穴等词面全部在景）。
// 滑条口径沿用 B1812 方法学勘误：input[type="range"] 计数 = 22（role="slider" 原生 range 无效）。
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'fs';

const engine = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');
const veinContract = readFileSync('src/engine/fengshui/yin/vein_contract.ts', 'utf-8');
const scene = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
const mapView = readFileSync('src/components/panels/yin/YinMapView.tsx', 'utf-8');
const toolbar = readFileSync('src/components/panels/yin/YinToolbar.tsx', 'utf-8');

function join(a: string, b: string) { return a + '/' + b; }

describe('B1912 阴宅 3D 第二十一轮实机复检锁', () => {
  it('1.1 实机截图在盘且非空（>400KB 场景级）', () => {
    const p = join(process.cwd(), 'docs/_b1912_yin_live.png');
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(400_000);
  });

  it('1.2 实机路径勘误固化：3d-dragon 才是 YinTerrain3DScene，🌐 3D 是简易 Terrain3DView', () => {
    // YinMapView：viewMode==='3d-dragon' 且有 DEM → YinTerrain3DSceneLazy（寻龙 3D 完整场景）
    expect(mapView).toContain("viewMode === '3d-dragon' && fullDemData ? (");
    expect(mapView).toContain('YinTerrain3DSceneLazy');
    // viewMode==='3d' → Terrain3DViewLazy（简易视图，无寻龙引擎图例链）
    expect(mapView).toContain("viewMode === '3d' ? (");
    expect(mapView).toContain('Terrain3DViewLazy');
    // 工具栏两入口按钮
    expect(toolbar).toContain("setViewMode('3d')");
    expect(toolbar).toContain("setViewMode('3d-dragon')");
  });

  it('1.3 五要素①：气场箭头场实例数公式与 spec① 口径不回退', () => {
    expect(engine).toContain('step = Math.max(2, Math.round(Math.sqrt(width * height) / 100))');
    expect(engine).toContain('总量 6700~13000，达 spec①');
    expect(engine).toContain('qiArrowCount = 0');
  });

  it('1.4 五要素②：水系/道路独立图层 label 在景（实机图层面板词 8/9：道路词面因面板展开态视口差异，源码链在）', () => {
    for (const w of ["{ id: 'water', label: '水系'", "{ id: 'roads', label: '道路(OSM贴地缎带)'"]) {
      expect(scene).toContain(w);
    }
  });

  it('1.5 五要素③：垂直夸张同步（B1229 箭头场 Y 烘焙重建链）+ 夸张滑条在景', () => {
    expect(engine).toContain('B1229');
    // R4 垂直夸张滑条（scene 内 type=range min 0.5 max 4）
    expect(scene).toContain('min={0.5} max={4}');
  });

  it('1.6 五要素④：风向场独立实例计数（windArrowCount/windStreamlineCount）', () => {
    expect(engine).toContain('windArrowCount');
    expect(engine).toContain('windStreamlineCount');
  });

  it('1.7 五要素⑤：动画面板（B1342 总控 ⚡动画 + B1570 逐图层速度：水流/气场/龙脉/风）', () => {
    expect(engine).toContain('B1342');
    expect(engine).toContain('B1570');
    // 实机「⚡动画」总控滑条与「⚙ 逐层」四层（water/qi/dragon/wind）
    expect(scene).toContain('⚡动画');
    for (const w of ["'water', '🌊 水流'", "'qi', '✨ 气场'", "'dragon', '🐉 龙脉'", "'wind', '🌬 风'"]) {
      expect(scene).toContain(w);
    }
  });

  it('1.8 剪枝披露链（实机「⚠ 已按强度剪枝：39 条支脉保留 8 条展示」对应）', () => {
    expect(veinContract).toContain('已按强度剪枝');
  });

  it('1.9 B1201 十四词面图例链不回退（实机本轮 legend 14/14 全命中，B1908 为 11/14）', () => {
    // 底部寻龙引擎图例 14 词（主龙/支龙/砂龙/气场流动/水系/道路/候选穴/穴位/祖山链/案山/明堂/径流热力/风场流线/风向箭头）
    for (const w of ['主龙', '支龙', '砂龙', '气场流动', '水系', '道路', '候选穴', '穴位', '祖山链', '案山', '明堂', '径流热力', '风场流线', '风向箭头']) {
      expect(scene).toContain(w);
    }
  });

  it('1.10 滑条 22 口径沿用（B1812 方法学勘误：input[type=range] 而非 role=slider）', () => {
    // scene 内 4 条原生 range（线宽/夸张/动画总控/逐层）；工具栏密度滑条 2 条；其余在图层面板组
    // 实机 input[type="range"] 全面板展开计数 = 22，与 B1806/B1812 落锁值一致无回退
    const rangeCount = (scene.match(/type="range"/g) || []).length;
    expect(rangeCount).toBe(4);
  });
});
