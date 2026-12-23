/**
 * B4747 —— 行内预览截断也要可见（`joinWithNote`），并把闸门判据补上"join 在 slice 之后"这一类。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { joinWithNote } from '../../src/utils/trunc_note';
import { findUnmarkedSlices } from '../../scripts/lib/truncation_visibility.mjs';

describe('B4747 行内截断提示', () => {
  it('① 未截断：原样拼接，无"共 N"后缀', () => {
    expect(joinWithNote(['a', 'b'], 3)).toBe('a；b');
    expect(joinWithNote([], 3)).toBe('');
  });

  it('② 截断：带"（共 M，列前 N）"后缀', () => {
    expect(joinWithNote(['a', 'b', 'c', 'd'], 2)).toBe('a；b（共 4，列前 2）');
  });

  it('③ mapper 生效（分数/置信度这类格式化预览）', () => {
    expect(joinWithNote([{ s: 1 }, { s: 2 }, { s: 3 }], 2, ' · ', (x: any) => `${x.s}分`)).toBe('1分 · 2分（共 3，列前 2）');
  });

  it('④ 闸门判据：`arr.slice(0,N).join(...)` 必须被识别为列表截断（旧判据会跳过）', () => {
    const bad = "const x = (list ?? []).slice(0, 3).join('；');";
    const hits = findUnmarkedSlices(bad, 'tmp.ts');
    expect(hits.length).toBe(1);
    // 文本裁剪仍不报
    const okText = "const y = String(s).slice(0, 3);";
    expect(findUnmarkedSlices(okText, 'tmp.ts').length).toBe(0);
    // 带标注不报
    const marked = "const x = (list ?? []).slice(0, 3).join('；'); // trunc-ok: 摘要";
    expect(findUnmarkedSlices(marked, 'tmp.ts').length).toBe(0);
  });

  it('⑤ 真仓当前为 0（三处导出的行内预览都已收口）', () => {
    const files = ['src/utils/pdf_export.ts', 'src/utils/report_section_content.ts', 'src/utils/report_mingli_event_sections.ts', 'src/utils/fengshui_pdf_export.ts'];
    let total = 0;
    for (const f of files) total += findUnmarkedSlices(fs.readFileSync(f, 'utf8'), f).length;
    expect(total).toBe(0);
  });
});
