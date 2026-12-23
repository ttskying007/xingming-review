/** B5474 —— 导出「水口关拦」单字段缺失仍印 0m（宽度/左右夹护各自可缺） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5474 水口关拦部分缺失', () => {
  const src = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
  it('① 逐字段 mOr + 未判 0', () => {
    expect(src).toContain('const wgM = (v: number) => (Number.isFinite(v) && v > 0');
    expect(src).toContain('水口宽 ${wgM(wgWidth)} · 左右夹护 ${wgM(wgL)} / ${wgM(wgR)}');
  });
  it('② 去掉 ?? 0 与裸 toFixed', () => {
    expect(src).not.toContain('Number(wg.width ?? 0)');
    expect(src).not.toContain('${wgWidth.toFixed(0)}m');
  });
});
