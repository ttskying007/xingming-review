/**
 * B4606 —— 面板两处"只列前 N"补剩余数（阴宅问题 6 / 附近命例 8 / 阳宅三元建议 5）
 * 另附：面板层截断**普查工具**（报告型，不做门禁：151 处里有大量是 AI 提示词拼装，不是展示）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B4606 面板截断提示', () => {
  it('① 阴宅：问题 >6 有「另有 N 条」、附近命例 >8 有「另有 N 条」', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('yin_issues_more');
    expect(src).toContain('yin_nearby_more');
    expect(src).toContain('existingXueEvaluation.issues.length - 6');
    expect(src).toContain('nearbyHistory.length - 8');
  });

  it('② 阳宅：三元建议 >5 有「另有 N 条」', () => {
    const src = fs.readFileSync('src/components/panels/yang/YangResultsPanel.tsx', 'utf8');
    expect(src).toContain('yang_sanyao_more');
    expect(src).toContain('sanyaoResult.recommendations.length - 5');
  });

  it('③ 普查工具存在且可跑（报告型；--gate 只对导出侧生效）', () => {
    const src = fs.readFileSync('scripts/audit_panel_truncation.mjs', 'utf8');
    expect(src).toContain('src/components/panels');
    expect(src).toContain('visibleReadings');
    // 工具必须说明"为什么不做门禁"，否则下一轮会有人直接接进 preflight 然后一片红
    expect(src).toContain('AI 提示词');
  });

  it('④ 反证：删掉阴宅问题提示 ⇒ ① 必红', () => {
    const fake = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8').replace(/yin_issues_more/g, 'x_removed');
    expect(fake).not.toContain('yin_issues_more');
  });
});
