/**
 * B4517 —— 阴宅「分数构成」上屏（`scoreExplanation` 引擎早就算、前端一直没人读）
 *
 * 现场（真实报告）：`bestPoints[0].score = 40`，而 `scoreExplanation = {weightedBase:75,
 * adjustments:[OSM水系-3, 向不合龙-10], final:62}` —— **硬否决降档**才到 40。
 * 只显示 40 会让人以为算错；这一块正好回答"为什么 5 个穴里 4 个都是 40"。
 *
 * 判据：①面板有 `yin_score_explanation` 且有 `p.scoreExplanation` 判空；
 * ②字段读全（weightedBase/adjustments/floor/final）；③反证：不显示"零构成"（无该字段时不渲染）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

describe('B4517 阴宅分数构成', () => {
  it('① 面板接线 + 判空', () => {
    expect(PANEL).toContain('data-testid="yin_score_explanation"');
    expect(PANEL).toContain('{p.scoreExplanation && (');
  });

  it('② 读全四个字段（加权/逐项调整/硬否决/终值）', () => {
    expect(PANEL).toContain('p.scoreExplanation.weightedBase');
    expect(PANEL).toContain('p.scoreExplanation.adjustments');
    expect(PANEL).toContain('p.scoreExplanation.floor');
    expect(PANEL).toContain('p.scoreExplanation.final');
    expect(PANEL).toContain('硬否决降档');
  });

  it('③ 反证：调整项符号必须显式（正数带 +），否则读者分不清加减', () => {
    // B5629：符号与"0/残差不显示"统一收敛到 `formatAdjustments`（返回 text 已带符号）
    expect(PANEL).toContain('formatAdjustments(p.scoreExplanation.adjustments)');
    expect(PANEL).toContain('{a.text}（{a.kind}）');
    const { formatAdjustments } = require('../../src/utils/score_delta.ts') as typeof import('../../src/utils/score_delta.ts');
    expect(formatAdjustments([{ kind: 'x', points: 3 }])[0].text).toBe('+3');
    expect(formatAdjustments([{ kind: 'x', points: -2 }])[0].text).toBe('-2');
  });
});
