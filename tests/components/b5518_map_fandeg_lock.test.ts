/** B5518 —— 朝案山扇区 `fanDeg ?? 30` 伪造 30°；展示层缺失不写 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const src = fs.readFileSync('src/components/visualizations/terrain_map/terrain_map_extra_layers.ts', 'utf8');

describe('B5518 扇区角度', () => {
  it('① 不再有 fanDeg ?? 30（两处）', () => {
    expect(src).not.toContain('Number(b.fanDeg ?? 30)');
  });
  it('② 缺失时省略 ± 段，正常时取整', () => {
    expect(src).toContain("Number.isFinite(Number(b.fanDeg)) ? `±${Math.round(Number(b.fanDeg))}°` : ''");
  });
});
