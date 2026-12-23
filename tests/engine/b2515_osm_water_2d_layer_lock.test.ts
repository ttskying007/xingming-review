/**
 * B2515 测试锁：2D 主图 OSM 水系图层（用户反馈「物理河道/路/江/水识别不出来」修复）
 *
 * 背景：OSM 真实水体（river/lake/stream/canal）此前只在 3D YinTerrain3DScene 渲染，
 * 2D 主图 TerrainMap 只画引擎 waterFeatures（来去水主干 ≤15 条，OSM 近穴 3km 子集），
 * OSM 全形态水系在 2D 缺席 → 用户在 2D 图看不到河道/江/湖。
 *
 * 修复链（五件套）：
 *  1. TerrainMap.tsx 新增 osmWaterBodies prop + 「水系」图层组（蓝色 #0099ee 折线+popup+稀疏水名标注）
 *  2. 主 effect deps 含 osmWaterBodies（切穴/开关后不消失——同道路层 SHOULD-FIX 1 体例）
 *  3. MapLegend 图例补「OSM水系」token
 *  4. YinToolbar 地图组新增 { key: '水系' } 开关
 *  5. YinMapView TerrainMapLazy 透传 details.osmWaterBodies；FengshuiYinPanel 默认开
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const norm = (s: string) => s.replace(/\r\n/g, '\n');

describe('B2515 2D OSM 水系图层接线锁', () => {
  const terrainMap = norm(readFileSync(join(root, 'src/components/visualizations/TerrainMap.tsx'), 'utf-8'));
  const mapView = norm(readFileSync(join(root, 'src/components/panels/yin/YinMapView.tsx'), 'utf-8'));
  const toolbar = norm(readFileSync(join(root, 'src/components/panels/yin/YinToolbar.tsx'), 'utf-8'));
  const panel = norm(readFileSync(join(root, 'src/components/panels/FengshuiYinPanel.tsx'), 'utf-8'));

  it('TerrainMap 定义 osmWaterBodies prop 并解构', () => {
    expect(terrainMap).toContain('osmWaterBodies?: Array<{');
    expect(terrainMap).toContain('  osmWaterBodies,');
  });

  it('TerrainMap 注册「水系」图层组：蓝色折线 + popup + 水名标注', () => {
    expect(terrainMap).toContain("getGroup('水系')");
    expect(terrainMap).toContain("color: '#0099ee'");
    expect(terrainMap).toContain('水系${wb.name');
    expect(terrainMap).toContain('距穴');
    expect(terrainMap).toContain('💧 ${wb.name}');
  });

  it('主 effect deps 含 osmWaterBodies（防切穴/开关后消失）', () => {
    // B4696：B4686 在 deps 里插入了 osmBridges 等 ⇒ 不再锁字面量顺序，改为"四个键都在 deps 块内"
    const i = terrainMap.indexOf('}, [xuePoints, dragonVeins, fourSymbols, facing, selectedPoint,');
    expect(i).toBeGreaterThan(0);
    const deps = terrainMap.slice(i, terrainMap.indexOf(']);', i) + 3);
    for (const k of ['osmRoads', 'osmWaterBodies', 'osmBridges', 'veinHiddenRoute']) {
      expect(deps).toContain(k);
    }
  });

  it('图例含 OSM 水系 token', () => {
    expect(terrainMap).toContain('OSM水系');
  });

  it('YinToolbar 地图组新增「水系」开关', () => {
    expect(toolbar).toContain("{ key: '水系', label: '水系', accent: 'accent-sky-500' }");
  });

  it('YinMapView 向 TerrainMap 透传 details.osmWaterBodies', () => {
    expect(mapView).toContain('osmWaterBodies={mainResult?.details?.osmWaterBodies');
  });

  it('FengshuiYinPanel 图层默认开列表含「水系」', () => {
    expect(panel).toContain("'河流', '水系', '道路'");
  });

  it('引擎侧 osmWaterBodies 始终写入 details（空数组合法状态）', () => {
    const engine = norm(readFileSync(join(root, 'src/engine/fengshui/yin/index.ts'), 'utf-8'));
    expect(engine).toContain('osmWaterBodies,');
    expect(engine).toContain('osmRoads,');
  });
});
