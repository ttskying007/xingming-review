/** B5473 —— 导出乐山/鬼山「高/距」曾用 `?? 0`：缺字段印 0m，NaN 印 NaNm */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5473 导出辅弼单位', () => {
  const src = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
  it('① 有 mOr 且判 isFinite', () => {
    expect(src).toContain('const mOr = (v: unknown) => (Number.isFinite(Number(v))');
    expect(src).toContain('乐山：${ls.found ? `有（高 ${mOr(ls.height)} · 距 ${mOr(ls.distance)}）`');
    expect(src).toContain('鬼山：${gs.found ? `有（高 ${mOr(gs.height)} · 距 ${mOr(gs.distance)}）`');
  });
  it('② 旧字面量不再存在', () => {
    expect(src).not.toContain('Number(ls.height ?? 0).toFixed(0)');
    expect(src).not.toContain('Number(gs.distance ?? 0).toFixed(0)');
  });
});
