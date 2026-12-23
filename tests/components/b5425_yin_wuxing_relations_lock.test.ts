/**
 * B5425 —— 面板五行校验只显示相克/相生，比和/未知不显示
 *
 * 真报告 relation='比和'、scoreAdjustment=+5；面板两个条件都不命中，
 * 用户在总评区看不到「五行比和 +5」，只有导出 B5424 有。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5425 阴宅面板五行关系', () => {
  it('① 面板覆盖 比和 / 未知 分支', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain("relation === '比和'");
    expect(src).toContain("String(activePoint?.wuxingValidation?.relation) === '未知'");
    expect(src).toContain('五行比和');
    expect(src).toContain('五行关系无法判定');
  });
});
