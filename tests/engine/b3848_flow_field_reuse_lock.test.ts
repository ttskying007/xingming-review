/**
 * B3848 — `buildHydrologyFlow` 里流向场"每个种子重算一遍整幅网格"
 *
 * 现场（B3846 的逐层计时）：`buildMs.hydrology = 198–208ms`，是跳过地形后最大的一块。
 * 根因：`traceFlowPath(dem, seed, maxSteps)` 的不传 `opts.field` 版本内部会
 * `computeFlowDirectionField(dem)` —— **整幅网格**一遍扫描（176×176 = 31k 格）；
 * 而这里每个种子追一次、追不到还要上溯两跳（≤24×3 = 72 次）⇒ **72 遍全网格扫描**。
 * （B1163 早就加了 `opts.field` 复入口，只是调用点没用上。）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { traceFlowPath, computeFlowDirectionField } from '../../src/engine/fengshui/yin/hydrology_flow';
import type { DEMGrid } from '../../src/engine/fengshui/dem_client';

const SRC = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

function makeDEM(): DEMGrid {
  const w = 32, h = 32;
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) data[r * w + c] = 1000 - r * 5 - Math.abs(c - 16) * 2;
  return { width: w, height: h, data, bbox: [109.2, 34.3, 109.4, 34.5], resolution: 30, source: 'test' } as unknown as DEMGrid;
}

describe('B3848 流向场复用', () => {
  it('锁1：调用点必须传共享场（两个 traceFlowPath 调用都不许裸调）', () => {
    expect(SRC).toContain('const hydroFlowField = this.hydroFlowFieldFor(dem);');
    expect(SRC).toContain('let trace = traceFlowPath(dem, seedIdx, 1200, { field: hydroFlowField });');
    expect(SRC).toContain('trace = traceFlowPath(dem, cur, 1200, { field: hydroFlowField });');
    // 裸调（不传 field）在**代码行**里必须为 0（注释里那处说明不算）
    const codeLines = SRC.split(String.fromCharCode(10)).filter((l) => {
      const s2 = l.trim();
      return !s2.startsWith('*') && !s2.startsWith('//') && !s2.startsWith('/*');
    });
    const naked: string[] = [];
    for (const l of codeLines) {
      for (const m of l.matchAll(/traceFlowPath\(dem, [^)]*\)/g)) {
        if (!m[0].includes('field:')) naked.push(m[0]);
      }
    }
    expect(naked).toEqual([]);
  });

  it('锁2：共享场与逐次重算结果一致（等价性，不是"应该一样"）', () => {
    const dem = makeDEM();
    const field = computeFlowDirectionField(dem);
    for (const seed of [16 * 32 + 16, 5 * 32 + 3, 30 * 32 + 30]) {
      const withField = traceFlowPath(dem, seed, 500, { field });
      const withoutField = traceFlowPath(dem, seed, 500);
      expect(withField.coords).toEqual(withoutField.coords);
      expect(withField.lengthM).toBeCloseTo(withoutField.lengthM, 6);
    }
  });

  it('锁3：流向场有按 DEM 内容键的缓存（同一网格不重算，换网格必重算）', () => {
    expect(SRC).toContain('private flowFieldCache: { key: string; field: ReturnType<typeof computeFlowDirectionField> } | null = null;');
    expect(SRC).toContain('if (this.flowFieldCache && this.flowFieldCache.key === key) {');
    expect(SRC).toContain('this.layerCounters.flowFieldHits = (this.layerCounters.flowFieldHits ?? 0) + 1;');
    expect(SRC).toContain('this.layerCounters.flowFieldComputes = (this.layerCounters.flowFieldComputes ?? 0) + 1;');
  });
});
