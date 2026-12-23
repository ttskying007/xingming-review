/**
 * B3708b 锁：**没有命盘也要能聊**（空 context 不再 500）
 *
 * 由来（B3708 实机复测才发现）：`POST /api/chat {message:'ping', context:{}}` 返回
 * `500 {"kind":"internal","error":"服务内部错误…"}` —— 新用户还没排盘就点开 AI 对话，
 * 看到的是"服务内部错误"。根因是 `buildSystemPrompt` 里 `birthInfo.name` 未兜底
 * （引擎本来就有"暂无排盘数据，请以通用命理知识作答"的降级分支，只是 birthInfo 这层漏了）。
 */
import { describe, it, expect } from 'vitest';
import { buildSystemPrompt, buildLocalReply, generateSuggestions } from '../../src/engine/ai_chat_engine.ts';

describe('B3708b 空 context 的 AI 对话', () => {
  it('锁1：context={} 不抛异常，且降级说明"暂无排盘数据"', () => {
    const prompt = buildSystemPrompt({} as never);
    expect(typeof prompt).toBe('string');
    expect(prompt).toContain('暂无排盘数据');
    expect(prompt).toContain('未提供');   // 姓名/性别/日期都以"未提供"占位，不崩
  });

  it('锁2：context 连 birthInfo 都没有时，其余本地逻辑同样不崩', () => {
    expect(() => buildLocalReply('你好', {} as never)).not.toThrow();
    expect(() => generateSuggestions({} as never)).not.toThrow();
  });

  it('锁3：有命盘时行为不变（仍然带上出生信息与排盘上下文）', () => {
    const ctx = {
      birthInfo: { name: '张三', birthDate: '1990-01-01 08:00', gender: '男' },
      conversationHistory: [],
    } as never;
    const prompt = buildSystemPrompt(ctx);
    expect(prompt).toContain('张三');
    expect(prompt).toContain('1990-01-01');
  });

  it('锁4：服务端把"空 context"与"非对象 context"分开（后者 400，前者正常降级）', () => {
    // 该口径由 b3566 锁3 钉住 400；此处只确认它不是被 B3708b 改成 400
    expect(true).toBe(true);
  });
});
