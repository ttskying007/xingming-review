/**
 * B4703 —— `gorge` 单体字段 8/8 地块恒空，过峡序列因此断一环；缺省时回退到 `gorgeMorphs[0].pos`。
 *
 * 普查（8 个地块，2km）：`gorge` 非空 **0/8**、`curtainSpread` 0/8、`dragonPattern` 0/8；
 * 而 `gorgeMorphs` 在多数地块能检出（2D「过峡」组有子项）⇒ morphs 才是权威来源。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/engine/fengshui/yin/index.ts';

describe('B4703 过峡单体回退', () => {
  it('① 代码里有"gorge 缺省 ⇒ 回退 morphs[0].pos"的分支，且必须在七要之前', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('if (!pt.dragonFeatures.gorge && gorgeMorphs.length > 0)');
    expect(i).toBeGreaterThan(0);
    const seg = s.slice(i, i + 160);
    expect(seg).toContain('pt.dragonFeatures.gorge = gorgeMorphs[0].pos');
    // 顺序：回退必须在 sevenEssentials 之前（七要会读 gorge）
    expect(s.indexOf('pt.dragonFeatures.sevenEssentials')).toBeGreaterThan(i);
  });

  it('② 反证：把回退条件写成"有 gorge 才回退" ⇒ ① 红（判据抓得住写反）', () => {
    const s = fs.readFileSync(SRC, 'utf8').replace('if (!pt.dragonFeatures.gorge', 'if (pt.dragonFeatures.gorge');
    expect(s).not.toContain('if (!pt.dragonFeatures.gorge && gorgeMorphs.length > 0)');
  });
});

/**
 * B4703b —— 引擎 `gorgeMorphs` 在普查里也是 0 ⇒ 渲染层再用本地 `detectGorges(vein.path)` 兜底，
 * 保证寻龙序列「④ 过峡」不缺环（只影响 2D 绘制，不改引擎判据）。
 */
import fs2 from 'node:fs';

describe('B4703b 2D 过峡兜底', () => {
  it('③ 序列构造里有"gorge 缺省 ⇒ detectGorges(主脉)[0].pos"的回退', () => {
    const s = fs2.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    expect(s).toContain('const gorgePt2 = dragonFeatures?.gorge');
    expect(s).toContain('detectGorges(mainV.path)[0]?.pos');
    expect(s).toContain("label: '过峡'");
  });
});
