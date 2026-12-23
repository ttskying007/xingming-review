/**
 * B5418 —— 面板五大水局只有结论，没有依据/置信（导出有）
 *
 * 真报告 waterJu = { ju:'聚水局', verdict:'…', evidence:'穴前664m 有面状水体…', confidence:0.8 }
 * 导出 B5392 已显示依据/置信；面板只显示「聚水局 · 裁断」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5418 阴宅水局依据', () => {
  it('① 面板渲染 waterJu.evidence 与 confidence 百分比', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('waterExtendedData.waterJu.evidence');
    expect(src).toContain('waterExtendedData.waterJu.confidence');
    expect(src).toContain('依据：');
  });
});
