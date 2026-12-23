/**
 * AI 失败 → 用户能看懂的中文提示（B4278）
 *
 * 现场：`App.tsx` 的 `handleGenerate` catch 里只做两件事（`Requested entity was not found` ⇒ 清 key；
 * 其余一律 `setStatus(ERROR)`），而 `AnalysisPanel` 在 ERROR 状态下**什么都不渲染** ⇒
 * 模型失败 = **空白页**，用户既不知道原因、也没有重试入口。
 *
 * 本模块把常见失败翻成「一句结论 + 一句可做动作」，并标明是否值得重试。
 * 诚实边界：不认识的一律归 `unknown`，并把**原始错误摘要**附在 hint 里（便于用户/开发者定位），
 * 不假装什么都知道。
 */

export interface FailureText {
  title: string;
  hint: string;
  /** 是否建议用户直接重试 */
  retryable: boolean;
  /** 归类（用于打点/统计） */
  kind: 'no-key' | 'auth' | 'model' | 'quota' | 'network' | 'too-large' | 'empty' | 'unknown';
}

function msgOf(err: unknown): string {
  const anyErr = err as { message?: string; status?: number; error?: { message?: string; code?: number } };
  return String(anyErr?.message ?? anyErr?.error?.message ?? err ?? '');
}

function statusOf(err: unknown): number | undefined {
  const anyErr = err as { status?: number; code?: number; error?: { code?: number } };
  const s = anyErr?.status ?? anyErr?.code ?? anyErr?.error?.code;
  return typeof s === 'number' ? s : undefined;
}

/** 把错误翻成中文提示 */
export function describeAiFailure(err: unknown): FailureText {
  const raw = msgOf(err);
  const low = raw.toLowerCase();
  const status = statusOf(err);

  if (low.includes('api_key') || low.includes('api key') || low.includes('key is not defined')) {
    return { kind: 'no-key', title: '未配置 AI 密钥', hint: '请在右上角「密钥」处填入可用密钥后重试。', retryable: false };
  }
  if (status === 401 || status === 403 || low.includes('permission_denied') || low.includes('unauthenticated')) {
    return { kind: 'auth', title: '密钥无效或无权限', hint: '请确认密钥有效、且该账号可访问所选模型。', retryable: false };
  }
  if (low.includes('model not found') || low.includes('is not found') || (status === 404 && low.includes('model'))) {
    return { kind: 'model', title: '所选模型不可用', hint: '系统已尝试备用模型；若仍失败，请稍后在配置中更换模型再试。', retryable: true };
  }
  if (status === 429 || low.includes('resource_exhausted') || low.includes('rate limit') || low.includes('quota')) {
    return { kind: 'quota', title: '请求过于频繁或额度用尽', hint: '请等待约 1 分钟后重试；免费额度通常在次日恢复。', retryable: true };
  }
  if (status === 413 || low.includes('too large') || low.includes('exceeds the maximum') || low.includes('context length')) {
    return { kind: 'too-large', title: '内容超出模型上限', hint: '请缩短补充说明或减少历史积累后重试。', retryable: false };
  }
  if (low.includes('fetch failed') || low.includes('network') || low.includes('timeout') || low.includes('etimedout')) {
    return { kind: 'network', title: '网络连接失败', hint: '请检查网络/代理后重试。', retryable: true };
  }
  if (!raw.trim()) {
    return { kind: 'empty', title: 'AI 未返回内容', hint: '可稍后重试；若持续如此，请更换模型。', retryable: true };
  }
  const brief = raw.length > 120 ? raw.slice(0, 120) + '…' : raw;
  return { kind: 'unknown', title: '推演失败', hint: `错误摘要：${brief}`, retryable: true };
}
