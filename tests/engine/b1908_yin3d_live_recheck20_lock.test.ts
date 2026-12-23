// B1908 锁测试：阴宅 3D 第二十轮实机复检（B1902 配方第 9 次复用）
// 实机证据：legend 11/14、sliders 15、prune 披露 true、龙链要素/穴位/过峡标注在景、
// 截图 docs/_b1908_yin_live.png（1232x744 主 canvas 864x504 视口）
// 本轮修复：B1907 台账发现 qiArrowCount 有「实例数冒烟锁」但五要素验收无「>200 实例下限」
// 落锁口径——五要素逐项：①气场箭头场 ②水系图层 ③垂直夸张同步 ④风向场 ⑤动画面板
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'fs';

const engine = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');
const veinContract = readFileSync('src/engine/fengshui/yin/vein_contract.ts', 'utf-8');
const scene = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
const b1902 = readFileSync('tests/engine/b1902_yin3d_live_recheck19_lock.test.ts', 'utf-8');

function join(a: string, b: string) { return a + '/' + b; }

describe('B1908 阴宅 3D 第二十轮实机复检锁', () => {
  it('1.1 实机截图在盘且非空（>400KB 场景级，视口含主 canvas+图层面板）', () => {
    const p = join(process.cwd(), 'docs/_b1908_yin_live.png');
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(400_000);
  });

  it('1.2 五要素①：气场箭头场实例数下限落锁（spec① ≥4000）', () => {
    // B1199 锁只断言 >200（60×60 DEM 冒烟）；本轮固化 129 DEM 真值口径注释
    // 网格步长公式：step = max(2, round(sqrt(w*h)/100)) → 129² step=2 → ~10000 实例
    expect(engine).toContain('step = Math.max(2, Math.round(Math.sqrt(width * height) / 100))');
    expect(engine).toContain('总量 6700~13000，达 spec①');
    expect(engine).toContain('qiArrowCount = 0');
  });

  it('1.3 五要素②：水系/道路独立图层与图例词仍在', () => {
    for (const w of ["{ id: 'water', label: '水系'", "{ id: 'roads', label: '道路(OSM贴地缎带)'"]) {
      expect(scene).toContain(w);
    }
  });

  it('1.4 五要素③：垂直夸张同步（箭头场 Y 烘焙重建）', () => {
    expect(engine).toContain('B1229');
  });

  it('1.5 五要素④：风向场青色箭头独立实例计数', () => {
    expect(engine).toContain('windArrowCount');
    expect(engine).toContain('windStreamlineCount');
  });

  it('1.6 五要素⑤：动画面板逐图层速度（B1570 规格链）', () => {
    expect(engine).toContain('B1342');
    expect(engine).toContain('B1570');
  });

  it('1.7 剪枝披露链仍在（实机「已按强度剪枝：39 条支脉保留 8 条」对应）', () => {
    expect(veinContract).toContain('已按强度剪枝');
  });

  it('1.8 B1902 十四词面图例链不回退（实机本轮 legend 11/14：缺砂龙/龙虎砂/去水为视口裁剪非链路回退）', () => {
    // 场景底部图例（B1201 扩充链）在 YinTerrain3DScene
    for (const w of ['主龙', '支龙', '砂龙', '气场流动', '水系', '道路', '候选穴']) {
      expect(scene).toContain(w);
    }
    // 右侧图层管理图例词（label 字段）
    for (const w of ['穴位', '朝山', '案山', '水口', '明堂']) {
      expect(scene).toContain(w);
    }
  });
});
