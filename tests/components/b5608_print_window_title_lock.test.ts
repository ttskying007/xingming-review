/**
 * B5608 —— **打印窗口标题 = 另存为 PDF 的默认文件名**（此前是空白窗口）
 *
 * 现场：ExportPanel 的「矢量打印」「风水快速打印」与 `previewReport` 都是
 * `window.open("")` 后 `document.write`，**从不设置 `document.title`** ⇒
 * Chrome/Edge「打印→另存为 PDF」的默认文件名是 `无标题.pdf` / `about:blank.pdf`，无法归档。
 *
 * 修法：写入「报告标题 · 报告编号」（编号与封面/页眉同源 B5598）；
 * 风水快速打印同时补 400ms 等待（与矢量通道同口径，等图片解码后再 print）。
 *
 * 本锁：①三处都设置 title；②标题含 XMSY- 编号；③风水打印不再"写完立即 print"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EXPORT = 'src/components/panels/ExportPanel.tsx';
const PDF = 'src/utils/pdf_export.ts';

describe('B5608 打印窗口标题', () => {
  it('① 矢量打印 / 风水打印 / previewReport 三处都设置 document.title', () => {
    const e = fs.readFileSync(EXPORT, 'utf8');
    const p = fs.readFileSync(PDF, 'utf8');
    expect((e.match(/document\.title =/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(p).toContain('win.document.title =');
    // 标题必须带报告编号（与封面/页眉同号）
    expect(e).toContain('reportDocId(');
    expect(p).toContain('reportDocId(config.title)');
  });

  it('② 风水快速打印：写完先设标题、等 400ms 再 print（不再空窗立即打印）', () => {
    const e = fs.readFileSync(EXPORT, 'utf8');
    const at = e.indexOf('const fsTitle = category === "yang"');
    expect(at).toBeGreaterThan(-1);
    const seg = e.slice(at, at + 600);
    expect(seg).toContain('w.document.title =');
    expect(seg).toContain('w.setTimeout(');
    expect(seg).toContain('w.print()');
    // 旧写法（write→close→print 紧邻）不得回归
    expect(e).not.toContain('w.document.write(html);\n      w.document.close();\n      w.print();');
  });
});
