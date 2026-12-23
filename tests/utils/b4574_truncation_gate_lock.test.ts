/**
 * B4574 —— 「截断必须可见」的**闸门**（B4571–B4573 清完三片后要防止回潮）
 *
 * 判据：导出/报告 4 个文件里，每处 `.slice(0, N)`（列表类）必须要么用 `takeWithNote/truncNote`，
 * 要么带 `trunc-ok: <理由>` 注释。当前**未标注 0**，其中 31 处已逐条写明理由。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { findUnmarkedSlices, summarize } from '../../scripts/lib/truncation_visibility.mjs';

const FILES = [
  'src/utils/pdf_export.ts',
  'src/utils/report_section_content.ts',
  'src/utils/report_mingli_event_sections.ts',
  'src/utils/fengshui_pdf_export.ts',
];

describe('B4574 截断可见性闸门', () => {
  it('① 现状：未标注 0', () => {
    const hits = FILES.flatMap((f) => findUnmarkedSlices(fs.readFileSync(f, 'utf8'), f));
    const s = summarize(hits);
    expect(s.total, JSON.stringify(hits.slice(0, 3))).toBe(0);
  });

  it('② 判据有效性：裸 slice 必被报（含注释里的示例不算）', () => {
    const src = ['const a = list.slice(0, 3);', '// const b = list.slice(0, 4);'].join(String.fromCharCode(10));
    expect(findUnmarkedSlices(src, 'x.ts').length).toBe(1);
  });

  it('③ 文本裁剪不报（String/escapeHtml/join/|| \'\'）', () => {
    const src = [
      "const a = String(x).slice(0, 40);",
      "const b = escapeHtml(y).slice(0, 60);",
      "const c = (z.join(',')).slice(0, 10);",
      "const d = (w || '').slice(0, 80);",
    ].join(String.fromCharCode(10));
    expect(findUnmarkedSlices(src, 'x.ts')).toEqual([]);
  });

  it('④ 已标注（takeWithNote / trunc-ok）放行；trunc-ok 必须带理由文字', () => {
    const src = [
      "const p = takeWithNote(list, 5);",
      "const a = list.slice(0, 3);   // trunc-ok: 只展示前 3 个候选穴",
    ].join(String.fromCharCode(10));
    expect(findUnmarkedSlices(src, 'x.ts')).toEqual([]);
  });

  it('④b 演练证据：注入 1 处 ⇒ exit 1；还原 ⇒ exit 0（闸门真会红）', () => {
    const f = 'docs/evidence/_tmp_b4574_drill.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.note).toContain('演练');
    expect(d.injected.unmarkedSlices).toBe(1);
    expect(d.injected.exit).toBe(1);
    expect(d.restored.unmarkedSlices).toBe(0);
    expect(d.restored.exit).toBe(0);
  });

  it('⑤ CLI --gate 在 0 处未标注时 exit 0（真跑）', async () => {
    const { execFileSync } = await import('node:child_process');
    const out = execFileSync('node', ['scripts/audit_truncation_visibility.mjs', '--gate'], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    expect(out).toContain('未标注列表截断 0');
  });
});
