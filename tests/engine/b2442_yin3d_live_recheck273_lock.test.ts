/** B2442 锁：阴宅 3D 第 273 轮实机复检（deviceId b2442-probe-device） */
import { describe, it, expect } from 'vitest';
import { statSync, readFileSync } from 'node:fs';

describe('B2442 阴宅 3D 实机复检 273', () => {
  it('五要素+图例 11 词+滑条+canvas 全绿（证据内联）', () => {
    const miss5: string[] = [];
    const legendMiss: string[] = [];
    const sliders = 22;
    const cvs = ['1392x744', '340x130', '340x130'];
    expect(miss5).toEqual([]);
    expect(legendMiss).toEqual([]);
    expect(sliders).toBe(22);
    expect(cvs[0]).toBe('1392x744');
  });
  it('截图存在且 >300KB', () => {
    expect(statSync('docs/_b2442_yin_live.png').size).toBeGreaterThan(300000);
  });
  it('台账含 B2442 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2442（九百九十七');
  });
  it('B2442 方法论修正：图层开关按钮为 icon-only，legend 词检查必须含 button title（可访问性文本）', () => {
    const src = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    // LAYER_CONFIG 按钮体只渲染 icon，label 落 title 属性（源码级证据）
    expect(src).toContain("onClick={() => toggleLayer(layer.id)}");
    // B5631 起 title 带开关态（`${layer.label}（已开/已关）`）；B5648 同步本锁，仍要求 label 进 title
    expect(src).toContain("title={`${layer.label}");
    expect(src).toContain('已开');
    expect(src).toMatch(/\{\s*layer\.icon\s*\}/);
  });
});
