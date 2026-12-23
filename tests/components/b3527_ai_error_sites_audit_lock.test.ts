import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3527 — 三个 AI 调用点必须「状态码可执行化」（收口 B3526 的同类待办）
 *
 * B3526 只修了 `useAiInterpretation`。本批把三处 AI 调用点一次性核过：
 *   ① `useAiInterpretation`（/api/interpret）：B3526 已改为读 body.error + 状态码兜底
 *   ② `AIChatPanel` 聊天（/api/chat）：走 `mapChatErrorMessage`（status 优先）——但**原来没有 429 分支**，
 *      B3524 加了 30 次/分钟后会落到「请求失败 (429)」→ 本批补 429 可执行文案
 *   ③ `AIChatPanel` 圆桌（/api/roundtable）：读 `body.error`（服务端已含「6 次/分钟」）
 */
const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

describe('B3527 AI 错误文案三处收口', () => {
  it('锁1：聊天映射含 429 分支且服务端文案优先', () => {
    const s = read('src/components/panels/aiChatError.ts');
    expect(s).toContain('if (status === 429)');
    expect(s).toContain('AI 对话过于频繁（30 次/分钟）');
    // 服务端文案优先（不被本地兜底覆盖）
    expect(s.slice(s.indexOf('status === 429'), s.indexOf('status === 429') + 260)).toContain('err?.message');
  });

  it('锁2：三处调用点都是「状态码/服务端文案」驱动，而不是笼统一句', () => {
    const interpret = read('src/hooks/useAiInterpretation.ts');
    expect(interpret).toContain('body?.error?.trim() ? body.error : fallbackByStatus');

    const chat = read('src/components/panels/AIChatPanel.tsx');
    expect(chat).toContain('mapChatErrorMessage(err)');
    expect(chat).toContain("圆桌会议请求失败");
  });

  it('锁3：不再抛出笼统的「服务器响应异常」（注释里提到历史文案不算）', () => {
    const interpret = read('src/hooks/useAiInterpretation.ts');
    // 只看代码行：不得再有 throw new Error("AI解盘服务器响应异常")
    const code = interpret.split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
    expect(code).not.toContain('AI解盘服务器响应异常');
    expect(read('src/components/panels/AIChatPanel.tsx')).not.toContain('AI解盘服务器响应异常');
  });
});
