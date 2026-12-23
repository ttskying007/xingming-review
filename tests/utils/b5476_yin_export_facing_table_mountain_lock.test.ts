/** B5476 —— 导出缺「朝山/案山」：面板有卡，导出 0 行 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5476 导出朝案', () => {
  const src = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
  it('① 从 bestPoints[0].features 读朝/案并输出', () => {
    expect(src).toContain("fmtMt((bp0 as any).features?.facingMountain, '朝山')");
    expect(src).toContain("fmtMt((bp0 as any).features?.tableMountain, '案山')");
  });
  it('② 距离走 mOr（缺字段 —m）', () => {
    expect(src).toContain('（距 ${mOr(mt.distance)}）');
  });
});
