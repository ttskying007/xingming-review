/**
 * Word/HTML 导出：转义 + 轻量 Markdown 转换（B4284）
 *
 * 现场：`handleExportWord()` 把 LLM 生成的命书正文**直接**做正则替换后拼进 HTML 文档：
 * ```ts
 * analysis.replace(/^# (.*$)/gim, '<h1>$1</h1>') … .replace(/\n/g, '<br/>')
 * ```
 * 正文里若出现 `<script>`、`<img onerror=…>`、`<iframe>`（模型完全可能输出 HTML），
 * 生成出来的 `.doc`/HTML **原样带着它们**。用浏览器打开这个导出件就会执行。
 *
 * 处置：先**整体转义**，再做 Markdown → HTML 的替换；替换用的模板只含白名单标签。
 * 诚实边界：只处理 `#/##/###`、`**粗体**`、`- 列表`、段内换行；不追求完整 Markdown 兼容。
 */

/** HTML 特殊字符转义 */
export function escapeHtml(input: string): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 轻量 Markdown → 安全 HTML（**先转义再替换**，输出只含 h1/h2/h3/strong/li/br）
 * 注意：`replace(/\n/g,'<br/>')` 必须放在最后，否则会把生成标签里的换行也搅乱。
 */
export function markdownToSafeHtml(markdown: string): string {
  return escapeHtml(markdown)
    .replace(/^### (.*)$/gim, '<h3>$1</h3>')
    .replace(/^## (.*)$/gim, '<h2>$1</h2>')
    .replace(/^# (.*)$/gim, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/gim, '<strong>$1</strong>')
    .replace(/^- (.*)$/gim, '<li>$1</li>')
    .replace(/\r?\n/g, '<br/>');
}
