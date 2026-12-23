/**
 * B4686 —— **数据 prop 必须在增量重绘的 deps 里**（否则"只有它变化"时 effect 不重跑，layerChanged 无从触发）。
 *
 * 由来：B4684 发现 2D 桥梁"有代码但永远不画"（增量调用漏参 + 判据缺 + deps 缺）。
 * 其中 deps 这一类是**最隐蔽**的：代码看起来全对，只是整个 effect 不跑。
 * 本次普查后补进 deps：osmTowersList / osmRailwaysList / osmBuildingsList / imageryResult / searchRangeCircle / sandOrientation。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/components/visualizations/TerrainMap.tsx';

function depsBlock(): string {
  const s = fs.readFileSync(SRC, 'utf8');
  const i = s.indexOf('}, [xuePoints, dragonVeins, fourSymbols, facing, selectedPoint,');
  expect(i).toBeGreaterThan(0);
  const j = s.indexOf(']);', i);
  return s.slice(i, j + 3);
}

describe('B4686 增量重绘 deps 完备性', () => {
  const MUST = [
    'xuePoints', 'dragonVeins', 'fourSymbols', 'facing',
    'waterFeatures', 'waterGate', 'facingMountain', 'tableMountain', 'leShan', 'guiShan', 'mingTang',
    'dragonFeatures', 'demData', 'luopanLayers', 'luopanOpacity', 'layers',
    'osmRoads', 'osmWaterBodies', 'osmBridges',
    // B4686 新补
    'osmTowersList', 'osmRailwaysList', 'osmBuildingsList', 'imageryResult', 'searchRangeCircle', 'sandOrientation',
  ];

  it('① 所有"会改变画面"的数据 prop 都在 deps 里', () => {
    const d = depsBlock();
    const missing = MUST.filter((k) => !new RegExp(`[\\s,\\[]${k}[,\\]]`).test(d));
    expect(missing).toEqual([]);
  });

  it('② 反证：从 deps 删掉 osmTowersList ⇒ ① 红（判据不是恒真）', () => {
    const d = depsBlock().replace('osmTowersList, ', '');
    expect(new RegExp('[\\s,\\[]osmTowersList[,\\]]').test(d)).toBe(false);
  });
});
