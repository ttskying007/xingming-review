import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B822：阴宅剥换/节点显示链守门
 *
 * 缺口：useYinDerived displayFeatures（剥换 peel/节点 node 密度过滤清单）
 * 全链路零渲染——YinToolbar「剥换」图层开关/密度滑块为幽灵开关（只有
 * gorge 子集经 filteredGorges→VeinListPanel 有效）。修复：filteredPeels/
 * filteredNodes 派生 → VeinListPanel 剥换/节点段展示。
 */
function read(p: string): string {
  return readFileSync(resolve(import.meta.dirname, '../../', p), 'utf-8');
}

describe('B822 剥换/节点显示链守门', () => {
  it('useYinDerived 派生 filteredPeels/filteredNodes 并返回', () => {
    const src = read('src/components/panels/yin/useYinDerived.ts');
    expect(src).toMatch(/const filteredPeels = useMemo/);
    expect(src).toMatch(/const filteredNodes = useMemo/);
    expect(src).toMatch(/filteredPeels, filteredNodes,/);
  });

  it('YinMapView 解构并传入 VeinListPanel', () => {
    const src = read('src/components/panels/yin/YinMapView.tsx');
    expect(src).toMatch(/filteredGorges, filteredPeels, filteredNodes,/);
    expect(src).toMatch(/peels=\{filteredPeels\}/);
    expect(src).toMatch(/nodes=\{filteredNodes\}/);
  });

  it('VeinListPanel 消费 peels/nodes props 渲染剥换/节点段', () => {
    const src = read('src/components/panels/yin/VeinListPanel.tsx');
    expect(src).toMatch(/peels\?: \{ coord: \[number, number\]; score: number \}\[\]/);
    expect(src).toContain("key: '剥换'");
    expect(src).toContain("key: '节点'");
    expect(src).toMatch(/\[dragonVeins, route, xuePoints, gorges, peels, nodes,/);
  });

  it('开关与密度链路保持：YinToolbar 剥换开关→useLayerDisplayStore', () => {
    const tb = read('src/components/panels/yin/YinToolbar.tsx');
    expect(tb).toMatch(/peelVisible = useLayerDisplayStore/);
    const ud = read('src/components/panels/yin/useYinDerived.ts');
    expect(ud).toMatch(/剥换/); // effectiveDensity('剥换') 链路保持
  });
});

describe('B886 剥换 kind 单列（引擎侧 peel 检测接入 buildDisplayFeatures）', () => {
  it('引擎 buildDisplayFeatures 对 bohuan 链节点输出 kind:peel', () => {
    const src = read('src/engine/fengshui/yin/index.ts');
    expect(src).toContain("if (fc.key === 'bohuan')");
    expect(src).toContain("kind: 'peel'");
    expect(src).toContain('peel_bohuan_');
  });
});

describe('B888 独立散点 kind 单列（星峰接入 buildDisplayFeatures）', () => {
  it('引擎对未入链星峰输出 kind:independent', () => {
    const src = read('src/engine/fengshui/yin/index.ts');
    expect(src).toContain("kind: 'independent'");
    expect(src).toContain('indep_star_');
    expect(src).toContain('chainPosKey');
  });
});
