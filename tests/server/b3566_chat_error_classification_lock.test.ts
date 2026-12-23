import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { classifyLlmFailure } from '../../server/ai_failure.ts';

/**
 * B3566 — AI 对话失败必须**可诊断**（不只是"服务暂时不可用"）
 *
 * 由来（10-23 06:17 真实日志）：4 次失败全在 51 秒内，`durationMs` = **1 / 1 / 38 / 38 ms** ——
 * 这是**快失败**（无可用端点 / 鉴权被拒），而旧实现一律 `500` +「AI对话服务暂时不可用」，
 * 日志里也没有归类字段 ⇒ 事后无法统计"到底为什么失败"，用户也无从知道该不该重试。
 *
 * 本锁固定分类表（`classifyLlmError`）与三处接线：
 *  ① 非流式同步异常 → HTTP 状态按分类（402/额度→503、鉴权→502、限流→429、超时→504、过大→413）
 *  ② SSE 迭代异常 → error 事件带 `kind`/`retryable`
 *  ③ `chat_log` 落 `errorKind`（可 group by），文案仍走服务端优先
 */
const src = () => readFileSync('server.ts', 'utf8');

describe('B3566 AI 对话错误分类', () => {
  it('锁1：分类能力覆盖各上游状况（B3708 起上游判定委托给 classifyLlmFailure，不再自带第二套词表）', () => {
    const s = src();
    // 聊天独有的两类仍在本地：内容过大 413、自家编程错误 500
    expect(s).toContain('kind: "too_large"');
    expect(s).toContain('kind: "model_missing"');
    expect(s).toMatch(/kind: "internal", status: 500, msg: [^,]+, retryable: false/);
    expect(s).toContain('err instanceof TypeError || err instanceof ReferenceError');
    // 上游状况统一走 B3695 词表（B3708）：同一个 402/429 在五个端点必须给同一答案
    expect(s).toContain('classifyLlmFailure(err, "AI 对话")');
    const at = (status: number) => classifyLlmFailure(Object.assign(new Error(`HTTP ${status}`), { status }), 'X');
    expect(at(401).body.kind).toBe('upstream_account');
    expect(at(402).status).toBe(503);
    expect(at(402).body.retryable).toBe(false);
    expect(at(429).body.kind).toBe('upstream_rate_limit');
    expect(at(429).body.retryable).toBe(true);
    expect(at(502).status).toBe(502);
    expect(at(502).body.retryable).toBe(true);
  });

  it('锁2：非流式失败返回分类状态 + kind + retryAfterMs（不再一律 500）', () => {
    const s = src();
    expect(s).toContain('const c = classifyLlmError(err);');
    expect(s).toContain('return res.status(c.status).json({ error: c.msg, kind: c.kind,');
    expect(s).toContain('retryAfterMs: c.retryable ? 30_000 : undefined');
  });

  it('锁2b：context 非对象 → 400（此前传 {} 会在下游 TypeError → 500）', () => {
    const s = src();
    expect(s).toContain('if (typeof context !== "object" || Array.isArray(context)) {');
    expect(s).toContain('return res.status(400).json({ error: "context 必须是对象", kind: "bad_request", retryable: false });');
  });

  it('锁3：SSE 失败事件带 kind，且 chat_log 落 errorKind', () => {
    const s = src();
    // SSE 分支：把分类结果随 error 事件下发（kind/retryable 供前端决定是否让用户重试）
    expect(s).toContain('kind: c.kind, retryable: c.retryable');
    expect(s).toContain('errorKind: c.kind');
    // 落盘层字段
    const store = readFileSync('server/chat_log_store.ts', 'utf8');
    expect(store).toContain('errorKind?: string;');
    expect(store).toContain('errorKind: row.errorKind,');
  });
});
