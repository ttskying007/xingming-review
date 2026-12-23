/**
 * B5458 —— DEM 精度行 validRate/estimatedAccuracy 缺失显示 NaN%/undefinedm
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5458 DEM 精度字段', () => {
  it('① validRate/estimatedAccuracy 均判 isFinite，缺失写 —', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('Number.isFinite(Number(q.validRate))');
    expect(src).toContain('Number.isFinite(Number(q.estimatedAccuracy))');
    expect(src).not.toContain('有效{(q.validRate * 100).toFixed(0)}%');
    expect(src).not.toContain('±{q.estimatedAccuracy}m');
  });
});
