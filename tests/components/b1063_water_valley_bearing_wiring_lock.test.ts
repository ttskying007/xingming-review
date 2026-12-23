/**
 * B1063 永久测试：水口对偶（水×谷角度级）**四端接线锁**
 * —— 摘要聚合（单一来源）/ PDF 行 / 面板行 / 3D 场景标注。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1063 水口对偶四端接线', () => {
  it('摘要：waterValleyBearing 字段 + note「水口对偶」行（单一来源）', () => {
    const s = read('src/engine/fengshui/yin/terrain_skeleton_summary.ts');
    expect(s).toContain('crosscheckWaterValleyBearing(waterFeatures, skeleton.valleys)');
    expect(s).toContain('waterValleyBearing: WaterValleyBearingCrosscheck | null');
    expect(s).toContain('水口对偶：${waterValleyBearing.level}');
    expect(s).toContain('waterValleyBearing,');
  });

  it('PDF：sk 类型扩展 + 第四行「水口对偶」（lvColor 复用）', () => {
    const p = read('src/utils/fengshui_pdf_export.ts');
    expect(p).toContain('waterValleyBearing?: { level: string; note: string } | null;');
    expect(p).toContain("['水口对偶', sk.waterValleyBearing],");
  });

  it('面板：水口对偶行（toneAxis 三档 + note）', () => {
    const s = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(s).toContain('{sk.waterValleyBearing && (');
    expect(s).toContain('水口对偶（{sk.waterValleyBearing.level}）');
  });

  it('3D 场景：水口对偶标注（三档 tone + advisory 兜底，无评分引用）', () => {
    const s = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(s).toContain("import { crosscheckWaterValleyBearing } from '../../engine/fengshui/yin/water_valley_bearing_crosscheck';");
    const i = s.indexOf('B1063：水口流向 × 谷线角度级对偶');
    const seg = s.slice(i, (() => { const j = s.indexOf('advisory-only：判读失败不阻断场景', i); return j < 0 ? s.length : j + 36; })());
    expect(seg).toContain('水口对偶：');
    expect(seg).toContain("wvb.level === '同轴' ? 'good' : wvb.level === '斜交' ? 'caution' : 'bad'");
    expect(seg).toContain('advisory-only：判读失败不阻断场景');
    expect(seg).not.toMatch(/\bscore\b|\bweights\b/);
  });
});
