import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B5030 —— **降级建议上限 3 → 5**（实测 fallback 档会产出 4 条，旧上限静默丢一条）
 *
 * 现场：`POST /api/fengshui/yin`（不传 DEM/bbox ⇒ 合成地形）实测
 * `level=fallback ｜ causes 4 ｜ actions 4`，第 4 条是「结合实地勘察/历史名墓对照…」。
 * 而 PDF 与报告模式都 `.slice(0,3)` ⇒ **第 4 条被静默丢弃**（违反 B4571「截断必须可见」）。
 */

const PDF = 'src/utils/fengshui_pdf_export.ts';
const REPORT = 'src/utils/report_section_content.ts';

describe('B5030 降级建议上限与可见截断', () => {
  it('① PDF：actions 全量（B5597：上限改为 EXPORT_FULL_CAP，与 causes 同口径）', () => {
    const s = fs.readFileSync(PDF, 'utf8');
    expect(s).toContain('for (const a of (vd.actions ?? []).slice(0, EXPORT_FULL_CAP))');
    expect(s).not.toContain('for (const a of (vd.actions ?? []).slice(0, 3))');
  });

  it('② PDF：真超限时给"共 N 条"（不超限不加噪音）', () => {
    const s = fs.readFileSync(PDF, 'utf8');
    expect(s).toContain('处置建议共 ${totalActions} 条，列前 ${EXPORT_FULL_CAP} 条');
    expect(s).toContain('if (totalActions > EXPORT_FULL_CAP)');
  });

  it('③ 报告模式：同样 5 + "共 N 条"', () => {
    const s = fs.readFileSync(REPORT, 'utf8');
    expect(s).toContain('actionsAll.slice(0, EXPORT_FULL_CAP)');
    expect(s).toContain('处置建议共 ${actionsAll.length} 条，列前 ${EXPORT_FULL_CAP} 条');
  });

  it('④ 反证：不许回到 3 条上限（两处都查）', () => {
    expect(fs.readFileSync(PDF, 'utf8').includes('vd.actions ?? []).slice(0, 3)')).toBe(false);
    expect(fs.readFileSync(REPORT, 'utf8').includes('actions ?? []).slice(0, 3)')).toBe(false);
  });
});
