/**
 * B1428 永久测试：缠护重数摘要（summarizeChanhu 引擎侧单一来源 → 面板/PDF 直注）
 *
 * B1427 诚实差距收口：chanhu token 已触发 HNL_001 评分，但用户不可见。
 * advisory-only：不触碰评分链；合成 DEM 端到端验证 classifyDragonAdvanced 装配。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { summarizeChanhu } from '../../src/engine/fengshui/yin/dragon_classify.ts';
import { classifyDragonAdvanced } from '../../src/engine/fengshui/yin/dragon_classify.ts';
import { countWrappingLayers } from '../../src/engine/fengshui/yin/dragon_vein_trace.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

// ── 合成 DEM：主脊沿 col=100（lat 主轴），两侧各两道次级脊（对称缠护 2 重）
function makeDEM(sideLevels: Array<[number, number]>, elev = 150): DEMGrid {
  const size = 201;
  const grid = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      let h = col === 100 ? elev : 30;
      for (const [offset, height] of sideLevels) {
        if (Math.abs(col - 100) === offset) h = Math.max(h, height);
      }
      grid[row * size + col] = h;
    }
  }
  return {
    bbox: [115.5, 30.0, 115.6, 30.1],
    width: size,
    height: size,
    data: grid,
    resolution: (115.6 - 115.5) / (size - 1),
  } as unknown as DEMGrid;
}

const mainPath: [number, number][] = [];
for (let row = 190; row >= 10; row -= 2) mainPath.push([30.0 + (200 - row) * 0.0005, 115.55]);

describe('B1428 缠护重数摘要', () => {
  it('summarizeChanhu 分档短语与 advisory 标注', () => {
    expect(summarizeChanhu(3).note).toContain('重关紧锁');
    expect(summarizeChanhu(2).note).toContain('关锁已成');
    expect(summarizeChanhu(1).note).toContain('仅一重纒');
    expect(summarizeChanhu(0).note).toContain('非关锁之局'); // 0 亦诚实呈现
    expect(summarizeChanhu(2).layers).toBe(2);
    expect(summarizeChanhu(4).note).toContain('不评分');
  });

  it('端到端：两侧各两道次级脊 → chanhuSummary.layers≥2 且装配进分类结果', () => {
    const dem = makeDEM([[40, 100], [55, 100]]);
    const wrap = countWrappingLayers(mainPath, dem);
    expect(wrap.layers).toBeGreaterThanOrEqual(2);
    const vein = {
      path: mainPath,
      pathFull: mainPath,
      gorgeWidthRatio: 0.3,
    } as unknown as Parameters<typeof classifyDragonAdvanced>[1];
    const morphology = {
      length: 1800, strength: 75, ridgeContinuity: 0.7, sinuosity: 1.4, undulation: 60,
    };
    const cls = classifyDragonAdvanced(dem, vein, [30.05, 115.55], 180, morphology, 3, 1);
    expect(cls.chanhuSummary).not.toBeNull();
    expect(cls.chanhuSummary!.layers).toBe(wrap.layers);
    expect(cls.chanhuSummary!.note).toContain(`缠护 ${wrap.layers} 重`);
  });

  it('平地（无次级脊）→ layers=0，chanhuSummary 仍非空（诚实呈现）', () => {
    const dem = makeDEM([], 150);
    expect(countWrappingLayers(mainPath, dem).layers).toBe(0);
    const vein = { path: mainPath, pathFull: mainPath, gorgeWidthRatio: 0.3 } as never;
    const morphology = {
      length: 1800, strength: 75, ridgeContinuity: 0.7, sinuosity: 1.4, undulation: 60,
    };
    const cls = classifyDragonAdvanced(dem, vein, [30.05, 115.55], 180, morphology, 0, 0);
    expect(cls.chanhuSummary!.layers).toBe(0);
  });

  it('接线锁：DragonClassification 字段 + 面板/PDF 直注', () => {
    const src = read('src/engine/fengshui/yin/dragon_classify.ts');
    expect(src).toContain('chanhuSummary: ChanhuSummary | null;');
    expect(src).toContain('const chanhuSummary = summarizeChanhu(chanhu.layers);');
    expect(src).toContain('countWrappingLayers');
    expect(read('src/components/panels/yin/YinResultsPanel.tsx')).toContain('chanhuSummary.note');
    expect(read('src/utils/fengshui_pdf_export.ts')).toContain('chanhuSummary');
    // advisory：summarizeChanhu 无评分/sort 副作用
    const i = src.indexOf('export function summarizeChanhu');
    const seg = src.slice(i, i + 700);
    expect(seg).not.toMatch(/\.score|\.sort\(/);
  });
});
