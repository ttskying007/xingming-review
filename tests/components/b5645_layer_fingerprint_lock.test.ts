/**
 * B5645（审计 MAP-02 / MAP-03）—— 图层指纹：依赖要盖全，记账不能短路。
 *
 * MAP-02：穴位虚线连到"最近龙脉点"、砂手也吃龙脉；原指纹里
 *   - 穴位：完全没有 dragonVeins
 *   - 砂手：只有 `dragonVeins.map(v => v.level)`（同等级下路径变了也不重画）
 * MAP-03：`a() || b() || c() || d()` 短路 ⇒ 首项为真时后几层指纹**永远不写**，
 *   下一轮首项变假时它们又"首次为真"，同一份数据连续调用可重画多次。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createLayerFingerprints } from '../../src/components/visualizations/terrain_map/terrain_map_helpers.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const TERRAIN = read('src/components/visualizations/TerrainMap.tsx');

describe('B5645 MAP-03 · 指纹账本 changedAll（不短路）', () => {
  it('首次四键全部记账（旧实现短路后只写第一个）', () => {
    const fp = createLayerFingerprints();
    const first = fp.changedAll([
      ['铁路', { a: 1 }],
      ['塔类', { b: 2 }],
      ['高建筑', { c: 3 }],
      ['桥梁', { d: 4 }],
    ]);
    expect(first).toBe(true);
    expect(Object.keys(fp.snapshot()).sort()).toEqual(['塔类', '桥梁', '铁路', '高建筑'].sort());
  });

  it('同输入再调一次 ⇒ false，且不会因为短路而反复"首次为真"', () => {
    const fp = createLayerFingerprints();
    const entries: Array<[string, unknown]> = [
      ['铁路', { a: 1 }],
      ['塔类', { b: 2 }],
      ['高建筑', { c: 3 }],
      ['桥梁', { d: 4 }],
    ];
    expect(fp.changedAll(entries)).toBe(true);
    expect(fp.changedAll(entries)).toBe(false);
    expect(fp.changedAll(entries)).toBe(false);
  });

  it('只有第 3 项变化 ⇒ true，其余键指纹保持不变', () => {
    const fp = createLayerFingerprints();
    fp.changedAll([['铁路', 1], ['塔类', 2], ['高建筑', 3], ['桥梁', 4]]);
    const before = fp.snapshot();
    expect(fp.changedAll([['铁路', 1], ['塔类', 2], ['高建筑', 99], ['桥梁', 4]])).toBe(true);
    const after = fp.snapshot();
    expect(after['铁路']).toBe(before['铁路']);
    expect(after['塔类']).toBe(before['塔类']);
    expect(after['桥梁']).toBe(before['桥梁']);
    expect(after['高建筑']).not.toBe(before['高建筑']);
  });

  it('晚到的单项（桥梁）能被 changed 捕获（数据后到要重画）', () => {
    const fp = createLayerFingerprints();
    fp.changed('桥梁', { osmBridges: [] });
    expect(fp.changed('桥梁', { osmBridges: [] })).toBe(false);
    expect(fp.changed('桥梁', { osmBridges: [{ id: 1 }] })).toBe(true);
  });
});

describe('B5645 · TerrainMap 接线锁', () => {
  it('四层人工地物改用 layerChangedAll（不再写 || 链）', () => {
    expect(TERRAIN).toContain('layerChangedAll([');
    expect(TERRAIN).not.toContain("layerChanged('铁路', { osmRailwaysList }) || layerChanged('塔类'");
  });

  it('穴位 / 砂手都复用 dragonChanged（龙脉路径变化要带动它们）', () => {
    expect(TERRAIN).toContain("const dragonChanged = layerChanged('龙脉'");
    expect(TERRAIN).toContain("if (dragonChanged || layerChanged('穴位'");
    expect(TERRAIN).toContain("if (dragonChanged || layerChanged('砂手'");
  });

  it('砂手指纹不再只比 level 数组', () => {
    expect(TERRAIN).not.toContain('dragonVeins: dragonVeins?.map(v => v.level)');
  });

  it('指纹账本来自纯函数模块（可单测），不是 TerrainMap 内联闭包', () => {
    expect(TERRAIN).toContain('createLayerFingerprints()');
  });
});
