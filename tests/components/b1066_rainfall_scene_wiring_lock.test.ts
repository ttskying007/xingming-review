/**
 * B1066 永久测试：雨季水情联动 **3D 场景接线锁**
 * —— hydrologyFlow(B1025) → linkRainfallToWatergate → 水口对偶标注 detail 副行。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1066 雨季水情 3D 接线', () => {
  it('场景：hydrologyFlow → linkRainfallToWatergate → 水口对偶 detail（advisory 兜底）', () => {
    const s = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(s).toContain("import { linkRainfallToWatergate } from '../../engine/fengshui/yin/rainfall_watergate_link';");
    const i = s.indexOf('B1066：雨季水情联动');
    const seg = s.slice(i, (() => { const j = s.indexOf('advisory-only：判读失败不阻断场景', i); return j < 0 ? s.length : j + 36; })());
    expect(seg).toContain('linkRainfallToWatergate(waterFeatures, hydrologyFlow.flowClass, hydrologyFlow.peakFlowM3s, dem)');
    expect(seg).toContain("rain?.caveat ?? undefined");
    expect(seg).toContain('advisory-only：判读失败不阻断场景');
    expect(seg).not.toMatch(/\bscore\b|\bweights\b/);
  });

  it('引擎：标注类型 detail 副行 + 小字号渲染（scale 0.62 / y+0.15）', () => {
    const e = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(e).toContain("; detail?: string }>;");
    expect(e).toContain('ann.detail');
    expect(e).toContain('scale: 0.62');
  });
});
