/**
 * API Key 解析（B4290）
 *
 * 背景：`批命/vite.config.ts` 用 `define` 把构建时的 `GEMINI_API_KEY` **内联进前端 bundle**
 * （实测：`GEMINI_API_KEY=DUMMY… npm run build` 后 `dist/assets/index-*.js` 里能 grep 到明文）。
 * 也就是说，任何拿到这个站点 JS 的人都能提取密钥 —— 这在"独立部署、公开可访问"的形态下是**真实泄漏**。
 *
 * 而 App 里原本的换 key 入口 `window.aistudio.openSelectKey` 是 AI Studio 宿主注入的 shim，
 * **独立部署时并不存在** ⇒ 那唯一可用的 key 就是被内联的那把。
 *
 * 本模块提供**优先级解析**：
 *   ① 本机 localStorage 里的用户密钥（`lifeKline_api_key`，只存在用户浏览器，不上传）；
 *   ② 构建期内联的 `process.env.GEMINI_API_KEY`（历史形态，兼容保留）；
 * 并回报来源，便于 UI/日志说清"现在用的是谁的密钥"。
 *
 * 诚实边界：这不是"消除泄漏"——只要构建时仍注入 key，bundle 里就仍有明文。
 * 真正的收口是把调用搬到服务端代理（需主服务提供支持结构化输出的端点），见台账 B4290 的修法。
 */

export const USER_KEY_STORAGE = 'lifeKline_api_key';

export interface StorageLike {
  getItem(key: string): string | null;
}

export type KeySource = 'user' | 'build-inline' | 'none';

export interface ApiKeyResolution {
  key: string;
  source: KeySource;
}

const MIN_LEN = 10;

/** 解析实际使用的 key（localStorage 优先，其次构建期内联） */
export function resolveApiKey(
  inlineKey: string | undefined | null,
  storage?: StorageLike | null,
): ApiKeyResolution {
  let userKey = '';
  try {
    userKey = (storage?.getItem(USER_KEY_STORAGE) || '').trim();
  } catch {
    userKey = '';
  }
  // 用户手输需要长度下限（防误填）；构建期内联值**不做格式校验**（那是构建方的事，且测试会用短占位符）
  if (userKey.length >= MIN_LEN) return { key: userKey, source: 'user' };

  const inl = (inlineKey || '').trim();
  if (inl.length > 0) return { key: inl, source: 'build-inline' };

  return { key: '', source: 'none' };
}

/** 保存用户密钥（空串 = 清除） */
export function saveUserApiKey(storage: StorageLike & { removeItem?: (k: string) => void }, raw: string): boolean {
  const k = (raw || '').trim();
  try {
    if (!k) {
      storage.removeItem?.(USER_KEY_STORAGE);
      return true;
    }
    if (k.length < MIN_LEN) return false;
    (storage as unknown as { setItem(k: string, v: string): void }).setItem(USER_KEY_STORAGE, k);
    return true;
  } catch {
    return false;
  }
}
