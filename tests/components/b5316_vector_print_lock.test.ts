/**
 * B5316 —— 导出报告只有「位图 PDF」一条路：13.89MB、文字不可选中
 *
 * 用户要"便于导出观看"：位图 PDF 适合保真，但邮件/检索都不方便。
 * 本批**新增**一个「打印（矢量·文字可选中）」次级按钮（不改默认）：
 * 复用 `buildSectionBlocks + buildSelfContainedHtml`，`window.print` 出矢量 PDF。
 *
 * 锁：① 入口存在且用同一份 HTML；② 不改「导出 PDF」的位图路径；③ 仅命理出现。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANEL = 'src/components/panels/ExportPanel.tsx';

describe('B5316 矢量打印入口', () => {
  it('① 新增 handleVectorPrint：复用 buildSelfContainedHtml + window.print', () => {
    const s = fs.readFileSync(PANEL, 'utf8');
    expect(s).toContain('const handleVectorPrint = async () =>');
    expect(s).toContain('buildSelfContainedHtml({');
    const at = s.indexOf('const handleVectorPrint');
    const body = s.slice(at, at + 1600);
    expect(body).toContain('window.open');
    expect(body).toContain('w.print()');
    expect(s).toContain('打印（矢量·文字可选中）');
  });

  it('② 默认「导出 PDF」仍是位图路径（不被替换）', () => {
    const s = fs.readFileSync(PANEL, 'utf8');
    expect(s).toContain('onClick={() => handleExport("pdf")}');
    expect(s).toContain('导出 PDF');
  });

  it('③ 仅命理显示（风水走各自的快速打印）', () => {
    const s = fs.readFileSync(PANEL, 'utf8');
    const at = s.indexOf('B5316：矢量打印');
    expect(at).toBeGreaterThan(-1);
    expect(s.slice(at, at + 200)).toContain('category === "mingli"');
  });
});
