/**
 * B4284 —— Word/HTML 导出把 LLM 正文**原样拼进 HTML**（注入风险）+ 错误用阻塞式 `alert`
 *
 * 现场（`handleExportWord`）：
 * ```ts
 * let htmlContent = analysis.replace(/^# (.*$)/gim, '<h1>$1</h1>') … .replace(/\n/g, '<br/>');
 * ```
 * 正文里若出现 `<script>`、`<img onerror=…>`（模型完全可能输出 HTML 片段），导出件会**原样带着它们**，
 * 用浏览器打开即执行。另：两处导出失败都用 `alert()`（阻塞、无样式，且在无 window.alert 的环境会再抛一次）。
 *
 * 处置：`批命/utils/export_html.ts` —— `escapeHtml()` + `markdownToSafeHtml()`（**先整体转义再替换**，
 * 输出只含 h1/h2/h3/strong/li/br）；`alert` → 非阻塞 `ErrorNotice`（`exportError` 状态）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { escapeHtml, markdownToSafeHtml } from '../../批命/utils/export_html.ts';

const PANEL = fs.readFileSync('批命/components/AnalysisPanel.tsx', 'utf8');

describe('B4284 导出转义', () => {
  it('① escapeHtml：五个特殊字符全转义', () => {
    expect(escapeHtml('<a href="x">\'&\'</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
    expect(escapeHtml('')).toBe('');
    expect(escapeHtml(null as unknown as string)).toBe('');
  });

  it('② markdownToSafeHtml：脚本/事件属性被转义（不可执行）', () => {
    const html = markdownToSafeHtml('# 标题\n<script>alert(1)</script>\n<img src=x onerror=alert(2)>');
    expect(html).toContain('<h1>标题</h1>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&lt;img');
  });

  it('③ 结构转换：## / ### / 粗体 / 列表 / 换行', () => {
    const html = markdownToSafeHtml('## 二级\n### 三级\n**粗**\n- 项一\n- 项二');
    expect(html).toContain('<h2>二级</h2>');
    expect(html).toContain('<h3>三级</h3>');
    expect(html).toContain('<strong>粗</strong>');
    expect(html.match(/<li>/g)?.length).toBe(2);
    expect(html).toContain('<br/>');
  });

  it('④ 转义顺序正确：`&lt;` 不会被二次转义成 `&amp;lt;`', () => {
    const html = markdownToSafeHtml('<b>');
    expect(html).toBe('&lt;b&gt;');
    expect(html).not.toContain('&amp;lt;');
  });

  it('⑤ 面板已改：导出用 markdownToSafeHtml，且不再用 alert', () => {
    expect(PANEL).toContain('const htmlContent = markdownToSafeHtml(analysis);');
    expect(PANEL).not.toContain('alert(');
    expect(PANEL).toContain("setExportError({ title: 'PDF 导出失败'");
    expect(PANEL).toContain("setExportError({ title: 'Word 导出失败'");
    expect(PANEL).toContain('{exportError && (');
  });

  it('⑥ 反证：旧写法（不转义）会保留 `<script>` —— 用等价替换演示差异', () => {
    const dangerous = '<script>alert(1)</script>';
    const oldWay = dangerous.replace(/^# (.*$)/gim, '<h1>$1</h1>');
    expect(oldWay).toContain('<script>');
    expect(markdownToSafeHtml(dangerous)).not.toContain('<script>');
  });
});
