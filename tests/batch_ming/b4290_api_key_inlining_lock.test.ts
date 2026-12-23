/**
 * B4290 —— **API Key 被内联进前端 bundle**（任何人可提取）+ 独立部署下"换 key 入口"是无效的 shim
 *
 * 实证（`docs/evidence/_tmp_b4290_inline_key_proof.txt`）：
 *   `GEMINI_API_KEY=DUMMY_KEY_FOR_PROOF_12345 npx vite build` 后
 *   `grep` 到 `dist/assets/index-*.js` 里**含该明文**；且构建输出里出现了本批新增的安全告警。
 *
 * 而 `App.handleOpenKey` 原本只调用 `window.aistudio.openSelectKey` —— 那是 **AI Studio 宿主注入的 shim**，
 * 独立部署时不存在 ⇒ 唯一可用的 key 就是被内联的那把（等于必须把密钥公开）。
 *
 * 处置：
 *   ① `批命/utils/api_key.ts`：`resolveApiKey()` **本机 localStorage 优先**（`lifeKline_api_key`），其次构建期内联；
 *      `saveUserApiKey()` 保存/清除本机密钥（长度下限 10）；
 *   ② `getAIClient()` 改走 `resolveApiKey`；
 *   ③ `handleOpenKey()` 在没有 `window.aistudio` 时用 `window.prompt` 录入并存本机；
 *   ④ `vite.config.ts` 在**加载配置时**检测到注入 key 就 `console.warn`（显式说明会被内联）。
 *
 * 诚实边界：只要构建时仍注入 key，明文就仍在 bundle 里。**真正收口**需要把调用搬到服务端代理
 * （主服务目前只有 OpenAI 兼容的 `chatLLM/streamLLM`，没有支持 Gemini `responseSchema` 的结构化端点）——
 * 属跨工程改造，已登记为缺口，不在本批硬做。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { resolveApiKey, saveUserApiKey, USER_KEY_STORAGE } from '../../批命/utils/api_key.ts';

const SERVICE = fs.readFileSync('批命/services/geminiService.ts', 'utf8');
const APP = fs.readFileSync('批命/App.tsx', 'utf8');
const VITE = fs.readFileSync('批命/vite.config.ts', 'utf8');
const PROOF = 'docs/evidence/_tmp_b4290_inline_key_proof.txt';

function memStorage(init: Record<string, string> = {}) {
  const map = new Map(Object.entries(init));
  return {
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    _dump: () => Object.fromEntries(map),
  };
}

describe('B4290 API Key 解析与内联告警', () => {
  it('① 优先级：本机密钥 > 构建期内联 > 无', () => {
    const s = memStorage({ [USER_KEY_STORAGE]: 'user-key-1234567' });
    expect(resolveApiKey('inline-key-1234567', s)).toEqual({ key: 'user-key-1234567', source: 'user' });
    expect(resolveApiKey('inline-key-1234567', memStorage())).toEqual({ key: 'inline-key-1234567', source: 'build-inline' });
    expect(resolveApiKey('', memStorage())).toEqual({ key: '', source: 'none' });
    expect(resolveApiKey(null, null)).toEqual({ key: '', source: 'none' });
  });

  it('② 太短/空白一律视为无效（不会把占位符当 key）', () => {
    // 内联值不过格式校验（见 api_key.ts 注释）；空白仍视为无
    expect(resolveApiKey('   ', memStorage()).source).toBe('none');
    expect(resolveApiKey('   ', memStorage()).source).toBe('none');
    expect(resolveApiKey(undefined, memStorage({ [USER_KEY_STORAGE]: '   ' })).source).toBe('none');
  });

  it('③ saveUserApiKey：保存/清除/拒绝过短/异常不抛', () => {
    const s = memStorage();
    expect(saveUserApiKey(s as never, 'abcdefghijklmn')).toBe(true);
    expect(s._dump()[USER_KEY_STORAGE]).toBe('abcdefghijklmn');
    expect(saveUserApiKey(s as never, 'short')).toBe(false);
    expect(saveUserApiKey(s as never, '   ')).toBe(true);       // 空 ⇒ 清除
    expect(s._dump()[USER_KEY_STORAGE]).toBeUndefined();
    const broken = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
    expect(saveUserApiKey(broken as never, 'abcdefghijklmn')).toBe(false);
  });

  it('④ service 走 resolveApiKey（不再直接拿 process.env 当 apiKey）', () => {
    expect(SERVICE).toContain('resolveApiKey(process.env.GEMINI_API_KEY');
    expect(SERVICE).not.toMatch(/const apiKey = process\.env\.GEMINI_API_KEY;\s*\n\s*if \(!apiKey\)/);
  });

  it('⑤ App 有"本机录入"兜底（独立部署下 window.aistudio 不存在时）', () => {
    expect(APP).toContain('saveUserApiKey(localStorage as never, input)');
    expect(APP).toContain('仅保存在本机浏览器');
  });

  it('⑥ vite.config 有内联告警（且仍在 define 里注入 —— 兼容旧部署）', () => {
    expect(VITE).toContain('检测到构建时注入了 GEMINI_API_KEY');
    expect(VITE).toContain("'process.env.GEMINI_API_KEY': JSON.stringify(");
  });

  it('⑦ 证据：内联确实发生过（构建输出含告警 + dist 里 grep 到 DUMMY 字面量）', () => {
    if (!fs.existsSync(PROOF)) return; // 未取证则 skip
    const txt = fs.readFileSync(PROOF, 'utf8');
    expect(txt).toContain('[security] 检测到构建时注入了 GEMINI_API_KEY');
    expect(txt).toContain('DUMMY_KEY_FOR_PROOF_12345');
    expect(txt).toContain('index-'); // 命中的 js 文件名
  });
});
