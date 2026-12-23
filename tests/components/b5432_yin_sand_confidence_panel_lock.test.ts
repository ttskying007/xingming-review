/**
 * B5432 —— 面板扩展砂摘要有方位/距穴/吉凶，但没有 confidence
 *
 * B5428 已给导出砂法表补置信；面板仍只显示「插耳·亥·147m·吉」，
 * 读者不知道这条砂的判据强度（真报告 0.6）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5432 面板砂置信度', () => {
  it('① 摘要拼 confidence 百分比', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('const conf = Number(s.confidence)');
    expect(src).toContain('Math.round(conf * 100)');
  });

  it('② 类型含 confidence', () => {
    const src = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(src).toContain('confidence?: number');
  });
});
