/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI 对话错误文案映射（纯函数，可单测）
 *
 * 规则：status 优先（服务端/代理透传真实码，如 413/401/403/404/5xx），
 * 仅无 status 的网络层错误才走 err.message/通用兜底——
 * 封堵"未知错误"等劣质文案穿透（AI 请求错误对象由 ai_chat_engine 附带 status/statusText）。
 */

export interface ChatErrorLike {
  status?: number;
  statusText?: string;
  message?: string;
}

/**
 * 将 AI 聊天错误对象映射为面向用户的提示文案。
 *
 * - 413 → 对话过长提示；401/403 → API Key 提示；404 → 模型不可用提示；
 * - 其他 status → statusText（缺失时 `请求失败 (${status})`）；
 * - 无 status 且 message 非劣质占位（'未知错误'/'请求失败，请检查网络连接后重试'）→ err.message；
 * - 其余（网络层无信息）→ 通用兜底 '请求失败，请检查网络连接后重试'。
 */
export function mapChatErrorMessage(err?: ChatErrorLike | null): string {
  const status = err?.status;
  if (status === 413) {
    return '对话内容过长，请精简问题或清除历史对话后再试';
  }
  if (status === 401 || status === 403) {
    // 服务端 error 文案优先（userEnforce 登录拦截返回「请先登录」，非 API Key 问题）；
    // 仅当服务端无明确文案（代理透传 401/403）时才归因 API Key
    if (err?.message && !/^请求失败/.test(err.message) && err.message !== 'Forbidden') {
      return err.message;
    }
    return 'API Key 无效，请检查配置';
  }
  if (status === 404) {
    return 'AI 服务模型不可用，请稍后再试';
  }
  if (status === 429) {
    // B3527：B3524 给 /api/chat 加了 30 次/分钟配额 —— 429 必须有可执行文案，
    // 否则会落到 `请求失败 (429)`，用户不知道是限流还是坏了。服务端文案优先。
    if (err?.message && !/^请求失败/.test(err.message)) return err.message;
    return 'AI 对话过于频繁（30 次/分钟），请稍后再试';
  }
  // B3567：5xx 也**优先展示服务端文案**。
  // 由来（B3566 的服务端改进在界面上被吞掉）：服务端现在会给出可诊断文案，
  // 例如「AI 上游暂不可用（网络/端点故障），请稍后重试。」+ kind，但这里旧逻辑对任意 status
  // 都先走 `statusText || 请求失败 (status)`，把服务端那句**有信息量的话**丢了，
  // 用户只看到「请求失败 (502)」——改了服务端等于白改。
  const serverMsg = typeof err?.message === 'string' ? err.message.trim() : '';
  const isPlaceholder = !serverMsg
    || /^请求失败/.test(serverMsg)
    || serverMsg === '未知错误'
    || serverMsg === '请求失败，请检查网络连接后重试'
    || serverMsg === 'Forbidden'
    || serverMsg === 'Bad Gateway'      // 代理透传的裸状态短语，不算"服务端文案"
    || serverMsg === 'Internal Server Error'
    || serverMsg === 'Service Unavailable'
    || serverMsg === 'Gateway Timeout';
  if (status) {
    if (status >= 500 && !isPlaceholder) return serverMsg;
    return err?.statusText || `请求失败 (${status})`;
  }
  if (err?.message && err.message !== '未知错误' && err.message !== '请求失败，请检查网络连接后重试') {
    return err.message;
  }
  return '请求失败，请检查网络连接后重试';
}
