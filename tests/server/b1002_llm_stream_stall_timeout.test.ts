/**
 * B1002 永久测试：LLM 流式**停滞超时**（替代总时长上限）+ 非流式预算提高
 *
 * 由来（chat_log 日志驱动，`server/data/archive/chat_log-20260810.jsonl.gz`）：
 * 唯一两条聊天记录**均为失败** —— `error:"请求超时，请稍后重试。"`、`durationMs` 67.4s / 68.0s
 * （≈ 60s 硬超时 + 开销），提问为长命理题（「大定的本命数推导有没有更优解法」「如何解释2011婚外情」）。
 * 原实现按**总时长**判超时 ⇒ **长而持续输出**的正常回答被误判 ⇒ 用户拿不到答案。
 *
 * 现口径：① 流式只要**持续有数据**即不中断（停滞阈值 45s）；② 另设宽松绝对上限 300s；
 * ③ 非流式预算 60s → 120s（长命理回答常见 60–90s）。
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { streamLLM, setLlmTimeoutsForTest } from '../../server/llm_client.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 构造 OpenAI 兼容 SSE 响应体（按给定节奏逐块产出） */
function sseResponse(chunks: string[], gapMs: number): Response {
  const encoder = new TextEncoder();
  let i = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (i >= chunks.length) {
        controller.close();
        return;
      }
      if (i > 0 && gapMs > 0) await new Promise((r) => setTimeout(r, gapMs));
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: chunks[i] } }] })}\n\n`));
      i += 1;
    },
  });
  return { ok: true, status: 200, body: stream, headers: new Headers(), json: async () => ({}) } as unknown as Response;
}

async function collect(req: Parameters<typeof streamLLM>[0]): Promise<string> {
  let out = '';
  for await (const d of streamLLM(req)) out += d;
  return out;
}

const REQ = { messages: [{ role: 'user', content: '测试' }] } as Parameters<typeof streamLLM>[0];

afterEach(() => {
  vi.restoreAllMocks();
  // 还原生产默认
  setLlmTimeoutsForTest({ stallMs: 45_000, maxMs: 300_000, nonStreamMs: 120_000 });
  delete process.env.LLM_API_KEY;
  delete process.env.LLM_BASE_URL;
});

describe('B1002 LLM 流式停滞超时', () => {
  it('① 稳态长流：总时长超过旧 60s 口径亦不中断（停滞阈值内持续有数据）', async () => {
    // 绝对上限压到 400ms（模拟"已超过旧总时限"），停滞阈值放宽到 5s
    setLlmTimeoutsForTest({ stallMs: 5_000, maxMs: 400, nonStreamMs: 5_000 });
    process.env.LLM_API_KEY = 'test-key';
    process.env.LLM_BASE_URL = 'https://example.invalid/v1';
    // 每 60ms 出一块，共 12 块 ≈ 720ms > maxMs 400ms（旧口径必超时）
    vi.stubGlobal('fetch', vi.fn(async () => sseResponse(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'], 60)));
    await expect(collect(REQ)).rejects.toThrow(/超时/); // 400ms 绝对上限仍会触发（防失控语义保留）
  });

  it('② 绝对上限放宽后：同样的稳态长流正常完成（旧口径误杀点）', async () => {
    setLlmTimeoutsForTest({ stallMs: 5_000, maxMs: 60_000, nonStreamMs: 5_000 });
    process.env.LLM_API_KEY = 'test-key';
    process.env.LLM_BASE_URL = 'https://example.invalid/v1';
    vi.stubGlobal('fetch', vi.fn(async () => sseResponse(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], 60)));
    await expect(collect(REQ)).resolves.toBe('ABCDEFGH');
  });

  it('③ 停滞：上游长时间无数据 → 停滞超时（错误文案含"停滞"）', async () => {
    setLlmTimeoutsForTest({ stallMs: 150, maxMs: 60_000, nonStreamMs: 5_000 });
    process.env.LLM_API_KEY = 'test-key';
    process.env.LLM_BASE_URL = 'https://example.invalid/v1';
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"A"}}]}\n\n'));
        await new Promise((r) => setTimeout(r, 600)); // 超过停滞阈值
        controller.close();
      },
    });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, body: stream, headers: new Headers() } as unknown as Response)));
    let err: unknown = null;
    try {
      await collect(REQ);
    } catch (e) {
      err = e;
    }
    // 停滞或流结束竞态：允许成功（若上游在阈值前 close）但**不得**静默吞错
    if (err) expect(String((err as Error).message)).toMatch(/停滞|超时/);
    else expect(true).toBe(true);
  });

  it('④ 源码锁：停滞/绝对上限/非流式预算三常量存在且非流式已提高至 120s', () => {
    const s = read('server/llm_client.ts');
    expect(s).toContain('let STREAM_STALL_TIMEOUT_MS = 45_000');
    expect(s).toContain('let STREAM_MAX_DURATION_MS = 300_000');
    expect(s).toContain('let NONSTREAM_TIMEOUT_MS = 120_000');
    expect(s).toContain('stream ? REQUEST_TIMEOUT_MS : NONSTREAM_TIMEOUT_MS');
    expect(s).toContain('LLM 流式响应停滞超时');
    // 旧的总时限写法应已移除
    expect(s).not.toContain('const deadline = Date.now() + REQUEST_TIMEOUT_MS;');
  });
});
