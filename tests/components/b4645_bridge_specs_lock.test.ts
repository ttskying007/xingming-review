/**
 * B4645 —— 2D 桥梁层的纯函数选择逻辑（OSM 不稳定时仍可验证"有桥会怎样"）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { pickBridgeLabelIndices, bridgePopupHtml, bridgeLabelText } from '../../src/components/visualizations/yin2d_bridge_specs';

describe('B4645 桥梁规格纯函数', () => {
  it('① 最近 N 座（按距离升序选，输出保持原索引升序；distance 缺失排最后）', () => {
    const bs = [
      { name: 'far', distance: 900 },
      { name: 'near', distance: 50 },
      { name: 'none' },
      { name: 'mid', distance: 300 },
    ];
    expect(pickBridgeLabelIndices(bs, 2)).toEqual([1, 3]);      // near / mid
    expect(pickBridgeLabelIndices(bs, 10)).toEqual([0, 1, 2, 3]);
    expect(pickBridgeLabelIndices([], 5)).toEqual([]);
    expect(pickBridgeLabelIndices(undefined, 5)).toEqual([]);
  });

  it('② popup 文案含名称/距穴/固定提示；缺字段时不留空括注', () => {
    expect(bridgePopupHtml({ name: '长江大桥', distance: 1234 })).toBe('<b>桥梁·长江大桥</b><br>距穴: 1234m<br><span style="color:#f59e0b">截气/渡水跨断（气脉在此过水）</span>');
    expect(bridgePopupHtml({})).toContain('<b>桥梁</b>');
    expect(bridgePopupHtml({})).not.toContain('距穴');
  });

  it('③ 标签文本最多 10 字（防串行遮挡），空名仍带图标', () => {
    expect(bridgeLabelText({ name: '一二三四五六七八九十十一' })).toBe('🌉 一二三四五六七八九十');
    // B4672：无名桥不再渲染成空标签
    expect(bridgeLabelText({})).toBe('🌉 桥');
    expect(bridgeLabelText({ distance: 320 })).toBe('🌉 桥 320m');
  });

  it('④ 接线：TerrainMap 用这三个函数，不再内联选择逻辑', () => {
    const src = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    expect(src).toContain('pickBridgeLabelIndices(data.bridges, 5)');
    expect(src).toContain('bridgePopupHtml(br)');
    expect(src).toContain('bridgeLabelText(br)');
    // B4684：标签条件**不得再要求 name**（否则无名桥一个标签都不出，B4672 的退化分支成死代码）
    expect(src).not.toContain('labelIdx.includes(bi) && br.name');
    // B4684c：桥梁必须在重绘判据与依赖里，否则"后到数据"永远画不出来
    // B5645：判据改成 `layerChangedAll([...])`（修 `||` 短路导致后几层指纹不记账），
    // 断言从"精确调用式"改为"桥梁键在指纹账本里"，保住原意
    expect(src).toContain("['桥梁', { osmBridges }]");
    expect(src).toContain('layerChangedAll([');
    expect(src).toContain('osmRoads, osmWaterBodies, osmBridges, veinHiddenRoute');
    // 增量路径的 drawManmadeLayers 调用必须把 bridges 传进去（否则判据加了也白搭）
    expect(src).toContain('towers: osmTowersList, railways: osmRailwaysList, buildings: osmBuildingsList, bridges: osmBridges,');
    expect(src).not.toContain('.slice(0, 5)\n      .map((x) => x.bi)');
  });

  it('⑤ 反证：把选择改成"取前 N 个" ⇒ ① 会红（不按距离）', () => {
    const wrong = (bs: Array<{ distance?: number }>, n: number) => bs.slice(0, n).map((_, i) => i);
    expect(wrong([{ distance: 900 }, { distance: 50 }, { distance: 300 }], 2)).toEqual([0, 1]);
    expect(pickBridgeLabelIndices([{ distance: 900 }, { distance: 50 }, { distance: 300 }], 2)).toEqual([1, 2]);
  });
});
