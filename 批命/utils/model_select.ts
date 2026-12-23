/**
 * 模型选择与"模型不存在"降级（B4277）
 *
 * 现状：`geminiService.ts` 里硬编码了 4 处模型名（`gemini-3-pro-preview` ×3、`gemini-3-flash-preview` ×1），
 * 且**没有任何 fallback**：一旦模型 ID 被下线/改名/该账号无权限，所有调用直接 404，
 * 用户看到的是"分析失败"——却不知道是"模型不对"。
 *
 * 本模块提供两件事（纯函数，便于测试）：
 *  1. `resolveModels()`：允许用 `VITE_GEMINI_MODEL` / `VITE_GEMINI_FALLBACK_MODEL` 覆盖，
 *     默认主 = `gemini-3-pro-preview`、备 = `gemini-2.5-pro`（正文），
 *     以及 flash 侧主 = `gemini-3-flash-preview`、备 = `gemini-2.5-flash`（K 线 JSON）；
 *  2. `isModelUnavailableError(msg)`：识别"模型不在/无权限/不支持"这一类错误，
 *     使调用方能**只针对这一类**换模型重试（网络错误、限流不应换模型）。
 *
 * 诚实边界：这里不猜测"哪个模型一定存在"——只保证**换模型这条路径确实存在且可观测**。
 */

export type ModelKind = 'prose' | 'flash';

export interface ModelPlan {
  primary: string;
  fallback: string;
}

const DEFAULT_PROSE: ModelPlan = { primary: 'gemini-3-pro-preview', fallback: 'gemini-2.5-pro' };
const DEFAULT_FLASH: ModelPlan = { primary: 'gemini-3-flash-preview', fallback: 'gemini-2.5-flash' };

function envValue(key: string): string {
  // 批命是 Vite 应用：优先读 import.meta.env（构建期注入），再退回 process.env（vitest/node）
  try {
    const im = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
    if (im && im[key]) return String(im[key]);
  } catch {
    /* 非 Vite 环境 */
  }
  try {
    const pe = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    if (pe && pe[key]) return String(pe[key]);
  } catch {
    /* ignore */
  }
  return '';
}

/** 解析当前应使用的模型主/备（env 可覆盖） */
export function resolveModels(kind: ModelKind = 'prose'): ModelPlan {
  const base = kind === 'flash' ? DEFAULT_FLASH : DEFAULT_PROSE;
  const primary = envValue('VITE_GEMINI_MODEL') || base.primary;
  const fallback = envValue('VITE_GEMINI_FALLBACK_MODEL') || base.fallback;
  return { primary, fallback };
}

/** 是否属于"模型不可用"这一类错误（可换模型重试）；网络/限流不算 */
export function isModelUnavailableError(err: unknown): boolean {
  const msg = String(
    (err as { message?: string })?.message ?? (err as { error?: { message?: string } })?.error?.message ?? err ?? '',
  ).toLowerCase();
  if (!msg) return false;
  // 明确的"模型不存在/无权限/不支持"
  if (msg.includes('not_found') || msg.includes('model not found') || msg.includes('is not found')) return true;
  if (msg.includes('not supported') && msg.includes('model')) return true;
  if (msg.includes('does not exist') && msg.includes('model')) return true;
  if (msg.includes('permission') && msg.includes('model')) return true;
  // 404 + 提到 model
  if (msg.includes('404') && msg.includes('model')) return true;
  return false;
}
