/**
 * 共享 HTML 转义工具（C5 安全修复）
 *
 * 统一收敛各处私有 escapeHtml 实现：
 * - 完整转义 & < > " '（含引号，可安全用于 HTML 属性值插值）
 * - escapeHtmlKeepBr 供 PDF/popup 富文本 detail 使用：
 *   转义后将字面 <br> / <br/> / <br /> 还原为换行标签（白名单式），
 *   既阻断脚本注入又保留既有描述文本的换行观感（S4）。
 */

export function escapeHtml(text: unknown): string {
  const s = text == null ? '' : String(text);
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 转义后白名单还原 <br> 换行标签（用于 detail/描述类富文本输出） */
export function escapeHtmlKeepBr(text: unknown): string {
  return escapeHtml(text).replace(/&lt;br\s*\/?&gt;/gi, '<br/>');
}
