import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3543 — LLM 端点巡检脚本（把「手工 curl 试哪个能用」变成可复用诊断）
 *
 * 背景：B3519 查 AI 失败三层原因时全靠手工试探；配置里 4 个端点、每个若干模型，
 * 用脚本逐条 ping 才能一眼看出「现在到底哪条链路可用」。
 *
 * 本次实测（`node scripts/check_llm_endpoints.mjs`，config.json 现读）：
 *   (primary) free/gemini-3.8-flash        → 402 Daily check-in required
 *   ExperientialLabs claude-fable-5.1/kimi-k3 → 401 未配置 key
 *   apinex 新key free/kimi-k3              → 402 仅订阅可用
 *   apinex 新key free/deepseek-v4.1-flash  → 402 需每日签到
 *   xkiro.com mistralai/ministral-14b      → **200 ✅（唯一可用）**
 */
const root = resolve(__dirname, '../..');

describe('B3543 LLM 端点巡检', () => {
  it('锁1：脚本在库，且安全约束到位（只读配置、不回显完整 key、小请求）', () => {
    const s = readFileSync(resolve(root, 'scripts/check_llm_endpoints.mjs'), 'utf8');
    expect(s).toContain('readFileSync');
    expect(s).toContain('max_tokens: 8');            // 成本可忽略
    expect(s).toContain('const mask =');             // key 只显示首尾
    expect(s).not.toMatch(/console\.log\([^)]*apiKey\)/);  // 不得整段打印 key
  });

  it('锁2：本次巡检证据在案，且记录到「可用组合」结论', () => {
    const f = resolve(root, 'docs/evidence/_tmp_b3543_llm_endpoints.txt');
    expect(existsSync(f)).toBe(true);
    const txt = readFileSync(f, 'utf8');
    expect(txt).toContain('可用组合');
    expect(txt).toContain('402');                    // 免费模型需签到/订阅
    expect(txt).toMatch(/✅.*xkiro/);                  // 至少一条真实可用链路
  });
});
