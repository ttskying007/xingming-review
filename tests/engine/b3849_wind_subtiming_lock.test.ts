/**
 * B3849 — `buildWindField` 内部再分段（B3848 之后它成了最大的一块：199ms）
 *
 * B3846 只到"图层"粒度。把 `hydrology` 从 198ms 降到 49ms 之后，`windField 199ms` 变成第一，
 * 但它内部有起止分布 / 流线管 / 风口标记 + 组织化箭头三段，**不分开量就只能猜**。
 * 这里只在段边界打点，不做任何行为改动。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B3849 windField 分段计时', () => {
  it('锁1：三段打点齐全（starts / streamlines / markersArrows），且起点在早退之后', () => {
    expect(SRC).toContain("this.subMark('windField', 'starts', __wt0);");
    expect(SRC).toContain("this.subMark('windField', 'streamlines', __wt1);");
    expect(SRC).toContain("this.subMark('windField', 'markersArrows', __wt2);");
    // 没有 wind 数据时必须早退（不能先打点再 return，否则 subMs 会留下无意义的 0 段）
    const i = SRC.indexOf('const __wt0 = performance.now();');
    const early = SRC.lastIndexOf('if (!wind) return;', i);
    expect(early).toBeGreaterThan(0);
    expect(i - early).toBeLessThan(400);
  });

  it('锁2：每次 updateTerrain 都重置分段表，并透出到自证面', () => {
    expect(SRC).toContain('this.buildSubMs = {};');
    expect(SRC).toContain('buildSubMs: this.buildSubMs, // B3849：层内分段耗时');
    expect(SRC).toContain('private buildSubMs: Record<string, Record<string, number>> = {};');
  });

  it('锁3：打点不改变重建序列（windField 仍然一次构建、几何仍进 windField 组）', () => {
    expect(SRC).toContain("const group = this.layers.get('windField')!;");
    expect((SRC.match(/this\.buildWindField\(\);/g) ?? []).length).toBe(2); // 初始化 + 增量各一次
  });
});

describe('B3849b 烟雾测试实例（只填部分字段）不许被计时打点打挂', () => {
  it('锁4：subMark 必须惰性初始化（B1163/B3804 同类坑）', () => {
    expect(SRC).toContain('const store = (this.buildSubMs ??= {});');
    expect(SRC).toContain('(store[layer] ??= {})[part] = Math.round(performance.now() - t0);');
  });
});
