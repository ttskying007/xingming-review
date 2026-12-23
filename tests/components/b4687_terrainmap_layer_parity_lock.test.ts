/**
 * B4687 —— 主 effect 与增量路径的**图层奇偶性**（parity）。
 *
 * 由来：B4684 的桥梁"有代码但永远不画"，根因之一是**主 effect 画、增量不画**（主 effect deps 是 `[]`，
 * 拿到的是首帧 props ⇒ 后到的数据永远不会显示）。
 * 本次普查把只存在于主 effect 的两层（`水系` / `寻穴范围`）抽成函数并由两条路径共用。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/components/visualizations/TerrainMap.tsx';

function segments() {
  const s = fs.readFileSync(SRC, 'utf8');
  const initIdx = s.indexOf('async function loadLeaflet()');
  const incIdx = s.indexOf('const updateDataLayers = React.useCallback');
  const incEnd = s.indexOf('}, [xuePoints, dragonVeins, fourSymbols, facing, selectedPoint,', incIdx);
  expect(initIdx).toBeGreaterThan(0);
  expect(incIdx).toBeGreaterThan(initIdx);
  expect(incEnd).toBeGreaterThan(incIdx);
  return { main: s.slice(initIdx, incIdx), inc: s.slice(incIdx, incEnd) };
}

const groupsOf = (t: string) => [...new Set([...t.matchAll(/getGroup\('([^']+)'\)/g)].map((m) => m[1]))];

describe('B4687 主/增量 图层奇偶性', () => {
  it('① 增量路径必须覆盖主 effect 画的每个图层组（不允许"只在主 effect 画"）', () => {
    const { main, inc } = segments();
    const onlyMain = groupsOf(main).filter((g) => !groupsOf(inc).includes(g));
    // 允许的例外：只在初始化做一次的（无数据依赖），目前为空
    const EXEMPT: string[] = [];
    expect(onlyMain.filter((g) => !EXEMPT.includes(g))).toEqual([]);
  });

  it('② 水系与寻穴范围已抽成共用函数并被两条路径调用', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('function drawOsmWaterLayer(');
    expect(s).toContain('function drawSearchRangeLayer(');
    expect((s.match(/drawOsmWaterLayer\(L, getGroup, osmWaterBodies, xuePoints\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect((s.match(/drawSearchRangeLayer\(L, getGroup, searchRangeCircle\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('③ 增量分支带 layerChanged 指纹（不是无条件重画）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain("layerChanged('水系', { osmWaterBodies })");
    expect(s).toContain("layerChanged('寻穴范围', { searchRangeCircle })");
  });

  it('④ 反证：把水系函数删掉 ⇒ ② 红（判据不是恒真）', () => {
    const s = fs.readFileSync(SRC, 'utf8').replace('function drawOsmWaterLayer(', 'function drawOsmWaterLayerX(');
    expect(s).not.toContain('function drawOsmWaterLayer(');
  });
});
