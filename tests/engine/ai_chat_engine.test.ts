import { describe, it, expect, vi, afterEach } from 'vitest';
import { sendChatMessage, sendChatMessageStream } from '../../src/engine/ai_chat_engine';
import { mapChatErrorMessage } from '../../src/components/panels/aiChatError';

/**
 * ai_chat_engine 错误分支单测（问题4a/4b 回归护栏）
 *
 * - sendChatMessage / sendChatMessageStream：非 JSON 错误体（反代 413/502 常返回 HTML/纯文本）
 *   不得产生"未知错误"——json() 失败后降级 statusText 组装 Error，并附带 status/statusText 供
 *   调用方按 413/404/401/403 展示针对性提示；留痕走 console.warn。
 * - mapChatErrorMessage：status 优先文案映射（组件已改为调用此纯函数）。
 *
 * 环境说明：vitest node 环境；sendChatMessage 使用全局 fetch，用 vi.stubGlobal mock。
 */

function mockFetch(impl: () => Promise<Response>) {
  const fn = vi.fn(impl);
  vi.stubGlobal('fetch', fn);
  return fn;
}

/** 非 JSON 错误体 Response：json() 解析失败后 body 被消耗，text() 亦失败（真实浏览器行为） */
function htmlResponse(status: number, statusText: string): Response {
  return new Response('<html><body>proxy error</body></html>', { status, statusText });
}

/** SSE 流式 Response：chunks 依次入队后关闭 */
function sseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('sendChatMessage 错误分支', () => {
  it('非 JSON 错误体（413 HTML）→ statusText 降级 + status 附带，无"未知错误"', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetch(() => Promise.resolve(htmlResponse(413, 'Payload Too Large')));
    await expect(sendChatMessage({ message: 'hi' } as any)).rejects.toMatchObject({
      message: 'Payload Too Large',
      status: 413,
      statusText: 'Payload Too Large',
    });
    expect(warn).toHaveBeenCalledWith('[AI] chat 请求失败', 413, 'Payload Too Large');
  });

  it('JSON 错误体 → error 字段优先，不触发无 errorData 留痕', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetch(() =>
      Promise.resolve(
        new Response(JSON.stringify({ error: '模型已欠费' }), { status: 402, statusText: 'Payment Required' }),
      ),
    );
    await expect(sendChatMessage({ message: 'hi' } as any)).rejects.toMatchObject({
      message: '模型已欠费',
      status: 402,
      statusText: 'Payment Required',
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it('无 error 且无 statusText → 兜底"请求失败"', async () => {
    mockFetch(() => Promise.resolve(htmlResponse(502, '')));
    await expect(sendChatMessage({ message: 'hi' } as any)).rejects.toMatchObject({ message: '请求失败' });
  });

  it('成功响应 → 返回 json，请求 URL/方法/体正确', async () => {
    const fn = mockFetch(() =>
      Promise.resolve(
        new Response(JSON.stringify({ reply: 'ok' }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
      ),
    );
    const res = await sendChatMessage({ message: '你好' } as any);
    expect(res).toEqual({ reply: 'ok' });
    const [url, init] = fn.mock.calls[0];
    expect(url).toBe('/api/chat');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ message: '你好' });
  });
});

describe('sendChatMessageStream 错误分支', () => {
  it('SSE 错误事件 → 抛 Error 带 status', async () => {
    mockFetch(() => Promise.resolve(sseResponse(['data: {"error":"对话内容过长","status":413}\n\n'])));
    await expect(
      sendChatMessageStream({ message: 'hi' } as any, { onDelta: vi.fn() }),
    ).rejects.toMatchObject({ message: '对话内容过长', status: 413 });
  });

  it('非 JSON 错误体 → statusText 降级（与 sendChatMessage 同错误处理）', async () => {
    mockFetch(() => Promise.resolve(htmlResponse(502, 'Bad Gateway')));
    await expect(
      sendChatMessageStream({ message: 'hi' } as any, { onDelta: vi.fn() }),
    ).rejects.toMatchObject({ message: 'Bad Gateway', status: 502 });
  });

  it('正常流式 → onDelta 增量收集 + done 汇总', async () => {
    mockFetch(() =>
      Promise.resolve(
        sseResponse([
          'data: {"delta":"你好"}\n\n',
          'data: {"delta":"世界"}\n\ndata: {"mode":"gemini"}\n\n',
          'data: {"done":true,"suggestions":["事业"],"referencedSources":["src1"]}\n\n',
        ]),
      ),
    );
    const onDelta = vi.fn();
    const res = await sendChatMessageStream({ message: 'hi' } as any, { onDelta });
    expect(onDelta).toHaveBeenCalledTimes(2);
    expect(onDelta).toHaveBeenNthCalledWith(1, '你好');
    expect(onDelta).toHaveBeenNthCalledWith(2, '世界');
    expect(res).toMatchObject({
      reply: '你好世界',
      suggestions: ['事业'],
      referencedSources: ['src1'],
      mode: 'gemini',
    });
  });

  it('非 SSE content-type → 兜底 json 模式', async () => {
    mockFetch(() =>
      Promise.resolve(
        new Response(JSON.stringify({ reply: 'fallback' }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
      ),
    );
    const onDelta = vi.fn();
    const res = await sendChatMessageStream({ message: 'hi' } as any, { onDelta });
    expect(onDelta).toHaveBeenCalledWith('fallback');
    expect(res.reply).toBe('fallback');
  });
});

describe('mapChatErrorMessage 文案映射（status 优先）', () => {
  it('413 → 对话过长提示', () => {
    expect(mapChatErrorMessage({ status: 413, message: 'Request Entity Too Large' })).toBe(
      '对话内容过长，请精简问题或清除历史对话后再试',
    );
  });

  it('401/403 → 服务端明确文案优先（登录拦截），无文案才归因 API Key', () => {
    expect(mapChatErrorMessage({ status: 401 })).toBe('API Key 无效，请检查配置');
    expect(mapChatErrorMessage({ status: 403 })).toBe('API Key 无效，请检查配置');
    // userEnforce 登录拦截：服务端返回「请先登录」文案 → 原样展示（非 API Key 误报）
    expect(mapChatErrorMessage({ status: 401, message: '请先登录（用户鉴权模式已开启）' })).toBe('请先登录（用户鉴权模式已开启）');
    expect(mapChatErrorMessage({ status: 403, message: '无模块授权' })).toBe('无模块授权');
  });

  it('404 → 模型不可用提示', () => {
    expect(mapChatErrorMessage({ status: 404 })).toBe('AI 服务模型不可用，请稍后再试');
  });

  it('429 → 限流可执行文案（B3527，服务端文案优先）', () => {
    expect(mapChatErrorMessage({ status: 429 })).toBe('AI 对话过于频繁（30 次/分钟），请稍后再试');
    expect(mapChatErrorMessage({ status: 429, message: 'AI 对话过于频繁（30 次/分钟），请稍后再试' })).toBe(
      'AI 对话过于频繁（30 次/分钟），请稍后再试',
    );
  });

  it('其他 status → statusText（缺失时兜底码）', () => {
    expect(mapChatErrorMessage({ status: 500, statusText: 'Internal Server Error' })).toBe('Internal Server Error');
    expect(mapChatErrorMessage({ status: 502 })).toBe('请求失败 (502)');
  });

  it('无 status 且 message 非劣质占位 → err.message', () => {
    expect(mapChatErrorMessage({ message: 'Failed to fetch' })).toBe('Failed to fetch');
    expect(mapChatErrorMessage({ message: '网络超时' })).toBe('网络超时');
  });

  it('无 status 且 message 为"未知错误"/通用占位 → 通用兜底', () => {
    expect(mapChatErrorMessage({ message: '未知错误' })).toBe('请求失败，请检查网络连接后重试');
    expect(mapChatErrorMessage({ message: '请求失败，请检查网络连接后重试' })).toBe('请求失败，请检查网络连接后重试');
  });

  it('空错误对象 → 通用兜底', () => {
    expect(mapChatErrorMessage(undefined)).toBe('请求失败，请检查网络连接后重试');
    expect(mapChatErrorMessage(null)).toBe('请求失败，请检查网络连接后重试');
    expect(mapChatErrorMessage({})).toBe('请求失败，请检查网络连接后重试');
  });
});
