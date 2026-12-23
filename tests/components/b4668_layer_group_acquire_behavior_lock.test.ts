/**
 * B4668 —— `acquireLayerGroup` 的**行为锁**（不只锁源码字面量）。
 *
 * 不变式：同一图层名**永远**拿到同一个组实例；每次取用时先清空子项；组不在图上就加回。
 * 依据（B4657/B4656）：原实现"建新组 + removeLayer 旧组"在 ref 被替换时会漏成孤儿，
 * zoomend 再把孤儿加回来 ⇒ 同名组并存、标签成倍。
 */
import { describe, it, expect } from 'vitest';
import { acquireLayerGroup } from '../../src/components/visualizations/terrain_map/terrain_map_helpers';

function makeStub() {
  const added: any[] = [];
  const removed: any[] = [];
  const map = {
    hasLayer: (g: any) => added.includes(g),
    addLayer: (g: any) => { if (!added.includes(g)) added.push(g); },
    removeLayer: (g: any) => { const i = added.indexOf(g); if (i >= 0) added.splice(i, 1); removed.push(g); },
  };
  const L = {
    layerGroup() {
      let count = 0;
      const g: any = {
        __children: 0,
        clearLayers() { count = 0; g.__children = 0; },
        addChild() { count++; g.__children = count; },
        getLayers() { return Array.from({ length: count }, () => ({})); },
        addTo(m: any) { m.addLayer(g); return g; },
      };
      return g;
    },
  };
  return { L, map, added, removed };
}

describe('B4668 acquireLayerGroup 行为', () => {
  it('① 同一名字两次取用 ⇒ 同一个实例，且第二次取用子项被清空', () => {
    const { L, map } = makeStub();
    const refs: Record<string, any> = {};
    const g1 = acquireLayerGroup(L, map, refs, '穴位');
    g1.addChild();
    g1.addChild();
    expect(g1.getLayers()).toHaveLength(2);

    const g2 = acquireLayerGroup(L, map, refs, '穴位');
    expect(g2).toBe(g1);          // 同一实例（重复从构造上不可能）
    expect(g2.getLayers()).toHaveLength(0); // 取用时已清空
  });

  it('② 组被移出地图后再取用 ⇒ 自动加回（缩放显隐后能恢复）', () => {
    const { L, map, added } = makeStub();
    const refs: Record<string, any> = {};
    const g = acquireLayerGroup(L, map, refs, '桥梁');
    expect(added).toContain(g);

    map.removeLayer(g);
    expect(added).not.toContain(g);

    const again = acquireLayerGroup(L, map, refs, '桥梁');
    expect(again).toBe(g);
    expect(added).toContain(g);
  });

  it('③ 不同名字拿到不同实例（不能串层）', () => {
    const { L, map } = makeStub();
    const refs: Record<string, any> = {};
    const a = acquireLayerGroup(L, map, refs, '穴位');
    const b = acquireLayerGroup(L, map, refs, '四象');
    expect(a).not.toBe(b);
    expect((a as any).__ylName).toBe('穴位');
    expect((b as any).__ylName).toBe('四象');
  });

  it('④ 反证：改成"每次新建实例" ⇒ ① 立刻红（这正是 B4657 之前的写法）', () => {
    const { L, map } = makeStub();
    const refs: Record<string, any> = {};
    const legacy = (name: string) => L.layerGroup().addTo(map); // 旧实现
    const g1 = legacy('穴位');
    const g2 = legacy('穴位');
    expect(g2).not.toBe(g1);           // 旧写法两次不同实例
    expect(acquireLayerGroup(L, map, refs, '穴位')).toBe(acquireLayerGroup(L, map, refs, '穴位')); // 新写法相同
  });
});
