/**
 * B4807 —— 流式路径的两处不对称：
 *  ① HTTP 非 200 时**不读上游正文** ⇒ 用户只看到裸 `HTTP 402`（非流式分支会带 `error.message`）；
 *  ② HTTP 200 但返回的不是 SSE（HTML/普通 JSON）⇒ 每行"解析失败即忽略" ⇒ 流**安静地什么都不产出**，
 *    调用方只看到"AI 返回空内容"（B4806 的流式孪生）。
 *
 * 判据：两处都要抛**可归因**的错误，且文案能被"上游 LLM 故障"分类认出（否则 `verify:prod` 仍会红）。
 * 测试直接驱动**单次**流式调用（`openaiStreamOnceForTest`）—— 走完整 `streamLLM` 会带 3 次重试 + 端点故障转移（60s+）。
 */
import { describe, expect, it, beforeAll, afterAll, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  llmHealthSnapshot,
  openaiStreamOnceForTest,
  resetLlmHealthForTest,
  resolveLLMConfig,
} from '../../server/llm_client.ts';
import { isUpstreamLlmRow } from '../../scripts/lib/prod_check_rules.mjs';

const ROOT = path.resolve(__dirname, '../..');
vi.unstubAllGlobals();   // B5195：先解除别人的 fetch stub 再取真 fetch
const realFetch = globalThis.fetch;
let envBackup: Record<string, string | undefined> = {};

beforeAll(() => {
  envBackup = { ...process.env };
  process.env.LLM_PROVIDER = 'openai';
  process.env.LLM_BASE_URL = 'https://llm.test/v1';
  process.env.LLM_API_KEY = 'test-key';
  process.env.LLM_MODEL = 'test-model';
  resetLlmHealthForTest();
});

afterAll(() => {
  globalThis.fetch = realFetch;
  for (const [k, v] of Object.entries(envBackup)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

const drain = async (gen: AsyncGenerator<string>) => {
  const out: string[] = [];
  for await (const c of gen) out.push(c);
  return out;
};
const runOnce = () => openaiStreamOnceForTest(resolveLLMConfig(), { prompt: 'hi' } as any);

describe('B4807 流式路径非 JSON/非 SSE', () => {
  it('① HTTP 200 + HTML ⇒ 抛「上游返回非 SSE/非 JSON」并带正文头（不是静默空输出）', async () => {
    globalThis.fetch = (async () => new Response('<!DOCTYPE html><html><body>gateway</body></html>', {
      status: 200, headers: { 'content-type': 'text/html' },
    })) as any;
    let err: any = null;
    try { await drain(runOnce()); } catch (e) { err = e; }
    expect(err).not.toBeNull();
    expect(String(err?.message)).toContain('非 SSE');
    expect(String(err?.message)).toContain('<!DOCTYPE html>');
    expect(isUpstreamLlmRow(String(err?.message))).toBe(true); // 能被上游分类认出
    expect(llmHealthSnapshot().ready).toBe(false);              // 健康面也要记一笔（B4203）
  });

  it('② HTTP 402 流式 ⇒ 错误信息里带上游正文（与非流式同口径）', async () => {
    resetLlmHealthForTest();
    globalThis.fetch = (async () => new Response(
      JSON.stringify({ error: { message: 'Make a single top-up of $5 to unlock quota' } }),
      { status: 402, headers: { 'content-type': 'application/json' } },
    )) as any;
    let err: any = null;
    try { await drain(runOnce()); } catch (e) { err = e; }
    expect(err).not.toBeNull();
    expect(String(err?.message)).toContain('402');
    expect(String(err?.message)).toContain('top-up'); // 关键：不再只有裸状态码
    expect(isUpstreamLlmRow(String(err?.message))).toBe(true);
  });

  it('③ 反证：正常 SSE 照常逐块产出（不许把合法流当异常）', async () => {
    resetLlmHealthForTest();
    const sse = [
      'data: {"choices":[{"delta":{"content":"你"}}]}',
      '',
      'data: {"choices":[{"delta":{"content":"好"}}]}',
      '',
      'data: [DONE]',
      '',
    ].join('\n');
    globalThis.fetch = (async () => new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream' } })) as any;
    expect((await drain(runOnce())).join('')).toBe('你好');
  });

  it('④ 源码：流式失败分支必须读正文，结束时要有 parsedCount 兜底', () => {
    const s = fs.readFileSync(path.join(ROOT, 'server/llm_client.ts'), 'utf8');
    expect(s).toContain("const raw = await resp.text().catch(() => '');");
    expect(s).toContain('const detail = errBody ? `：${errBody}` :');
    expect(s).toContain('if (parsedCount === 0) {');
    expect(s).toContain('LLM 上游返回非 SSE/非 JSON（HTTP 200');
  });

  it('⑤ 反证：B4806 的转义事故不许复活（`/s+/` 匹配的是字母 s，不是空白）', () => {
    const s = fs.readFileSync(path.join(ROOT, 'server/llm_client.ts'), 'utf8');
    const BS = String.fromCharCode(92);
    expect(s.includes('replace(/s+/g')).toBe(false);                 // accident (matches literal s)
    expect(s.includes('replace(/' + BS + 's+/g')).toBe(true);         // correct (whitespace)
  });
});
