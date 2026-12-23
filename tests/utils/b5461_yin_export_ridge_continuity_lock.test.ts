/**
 * B5461 —— 阴宅导出「山脊连续性」仍用 `!= null`，NaN 会印成 NaN%
 * （B5460 只修了面板；导出是第二个出口）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5461 导出山脊连续性', () => {
  it('① 导出改用 isFinite，旧 != null 表达式不存在', () => {
    const src = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
    expect(src).toContain('Number.isFinite(Number(v.ridgeContinuity))');
    expect(src).not.toContain('v.ridgeContinuity != null ?');
  });
});
