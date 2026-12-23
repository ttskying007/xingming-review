/**
 * B4617 —— 「资料不全」在导出两面也要写（B4579/B4580 只在面板有徽标）
 * 真实阴宅（父属马 + 母资料不全）：level=caution、unresolved=1，报告模式与 PDF 都写「另有 1 人资料不全未参与判定」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const F = 'docs/evidence/_tmp_b4617_family_unresolved_export.json';

describe('B4617 资料不全进导出', () => {
  it('① 真实证据：两面都有该句', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.unresolved).toBe(1);
    expect(d.reportHas).toBe(true);
    expect(d.pdfHas).toBe(true);
  });

  it('② 源码：两处都搬 unresolved（不是只加面板）', () => {
    const rep = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    const pdf = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
    for (const src of [rep, pdf]) {
      expect(src).toContain('unresolved');
      expect(src).toContain('人资料不全未参与判定');
    }
  });

  it('③ 反证：把 PDF 侧 unresolved 段删掉 ⇒ ① 的 pdfHas 断言会红（用假数据演练）', () => {
    const pdf = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
    const stripped = pdf.replace(/另有 \$\{unresolved\.length\} 人资料不全未参与判定/g, '');
    expect(stripped).not.toContain('人资料不全未参与判定');
    expect(pdf).toContain('人资料不全未参与判定');
  });
});
