/**
 * B5448 —— 水系交叉校验 agreeRatio/gapShare 缺失显示 0%
 *
 * 旧代码 `?? 0` 把缺失比例写成 0%，读者会以为「完全不重合」；
 * 缺失应写「—」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5448 水系交叉比例', () => {
  it('① 缺失比例写 —，不写 0%', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain("Number.isFinite(Number(wcv.agreeRatio)) ?");
    expect(src).toContain("Number.isFinite(Number(wcv.gapShare)) ?");
    expect(src).not.toContain('(wcv.agreeRatio ?? 0) * 100');
  });
});
