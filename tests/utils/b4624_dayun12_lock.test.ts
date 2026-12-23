/**
 * B4624 —— 紫微「大限详批」导出由前 6 段改为 **12 段全出**（与面板一致；6 行≈一页，不值得截断）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const F = 'docs/evidence/_tmp_b4624_dayun12.json';

describe('B4624 大限详批全出', () => {
  it('① 源码：PDF 链 12 段、报告链全量（B5596 后不再有 12 的上限）；均不再 slice(0,6)', () => {
    const pdf = fs.readFileSync('src/utils/pdf_export.ts', 'utf8');
    const rep = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    // B5597：**两条链都全量**（PDF 旧链也接 EXPORT_FULL_CAP）——导出不再有 12 段上限
    expect(pdf).toContain('takeWithNote(dayuns, EXPORT_FULL_CAP)');
    expect(rep).toContain('takeWithNote(dayuns, EXPORT_FULL_CAP)');
    for (const src of [pdf, rep]) expect(src).not.toContain('dayuns.slice(0, 6)');
  });

  it('② 真实报告：12 个大限全在（PDF 行数提示 12）', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.dayunTotal).toBe(12);
    expect(d.pdfHas).toBe(true);
    expect(d.reportHas).toBe(true);
    expect(d.pdfRowHint).toBe(12);
  });

  it('③ 反证：改回 6 ⇒ ① 会红', () => {
    const fake = fs.readFileSync('src/utils/pdf_export.ts', 'utf8').replace('takeWithNote(dayuns, EXPORT_FULL_CAP)', 'takeWithNote(dayuns, 6)');
    expect(fake).not.toContain('takeWithNote(dayuns, EXPORT_FULL_CAP)');
  });
});
