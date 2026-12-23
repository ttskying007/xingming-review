/**
 * B4277 —— 模型名硬编码 4 处、且**没有任何 fallback**（模型下线 ⇒ 全 App 无输出）
 *
 * 现场（`批命/services/geminiService.ts`）：`gemini-3-pro-preview` ×3、`gemini-3-flash-preview` ×1，
 * 直接写在 4 个调用点里；一旦模型 ID 被下线/改名/该账号无权限，所有调用 404，
 * 用户只看到"分析失败"，无法知道是"模型不对"。
 *
 * 处置（`批命/utils/model_select.ts` + service）：
 *   - `resolveModels(kind)`：默认 prose `gemini-3-pro-preview` → 备 `gemini-2.5-pro`；
 *     flash `gemini-3-flash-preview` → 备 `gemini-2.5-flash`；可用 `VITE_GEMINI_MODEL` / `VITE_GEMINI_FALLBACK_MODEL` 覆盖；
 *   - `isModelUnavailableError(err)`：只把"模型不在/无权限/不支持"判为可降级（网络/限流不换模型）；
 *   - `withModelFallback()` / `withModelFallbackStream()`：命中该类错误时 warn 一次并换模型重试一次。
 *
 * 诚实边界：不保证"某个具体模型一定存在"，只保证**降级路径存在且可观测**。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { resolveModels, isModelUnavailableError } from '../../批命/utils/model_select.ts';

const SERVICE = fs.readFileSync('批命/services/geminiService.ts', 'utf8');

describe('B4277 模型选择与降级', () => {
  beforeEach(() => {
    delete process.env.VITE_GEMINI_MODEL;
    delete process.env.VITE_GEMINI_FALLBACK_MODEL;
  });

  it('① 默认主/备：prose 与 flash 各不相同，且主备不同名', () => {
    const p = resolveModels('prose');
    const f = resolveModels('flash');
    expect(p.primary).not.toBe(p.fallback);
    expect(f.primary).not.toBe(f.fallback);
    expect(p.primary).toContain('gemini');
    expect(f.primary).toContain('gemini');
  });

  it('② 环境变量可覆盖（部署方无需改代码换模型）', () => {
    process.env.VITE_GEMINI_MODEL = 'custom-model-x';
    process.env.VITE_GEMINI_FALLBACK_MODEL = 'custom-model-y';
    expect(resolveModels('prose')).toEqual({ primary: 'custom-model-x', fallback: 'custom-model-y' });
    expect(resolveModels('flash').primary).toBe('custom-model-x');
  });

  it('③ 只有"模型不可用"才算可降级（网络/限流不算）', () => {
    expect(isModelUnavailableError(new Error('404 Model not found: gemini-9'))).toBe(true);
    expect(isModelUnavailableError({ message: 'models/gemini-x is not found for API version' })).toBe(true);
    expect(isModelUnavailableError(new Error('INVALID_ARGUMENT: model not supported'))).toBe(true);
    expect(isModelUnavailableError(new Error('permission denied for model gemini-9'))).toBe(true);
    // 不该换模型的情形
    expect(isModelUnavailableError(new Error('429 Resource exhausted'))).toBe(false);
    expect(isModelUnavailableError(new Error('fetch failed'))).toBe(false);
    expect(isModelUnavailableError(new Error('Requested entity was not found'))).toBe(false); // 旧代码把它当确定性错误
  });

  it('④ 服务端不再硬编码模型名（字符串只允许出现在 model_select.ts）', () => {
    expect(SERVICE).not.toMatch(/gemini-3-pro-preview/);
    expect(SERVICE).not.toMatch(/gemini-3-flash-preview/);
    expect(SERVICE).toContain('withModelFallback(ai,');
    expect(SERVICE).toContain('withModelFallbackStream(ai,');
    expect(SERVICE).toContain("console.warn('[ai] 模型不可用，降级重试'");
  });

  it('⑤ 降级只在 fallback≠primary 时发生（防止配置相同导致无限重试）', () => {
    expect(SERVICE).toContain('fallback === primary) throw err');
  });

  it('⑥ 反证：把一段"429"喂给判据必须为 false（否则限流会触发换模型，掩盖真实故障）', () => {
    expect(isModelUnavailableError('HTTP 429: rate limit exceeded')).toBe(false);
    expect(isModelUnavailableError('HTTP 404: model not found')).toBe(true);
  });
});
