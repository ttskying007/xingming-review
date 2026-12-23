/**
 * B5653（审计「错误定义与降级」）—— `AIUnavailableError` 不再只有一个 `fallback` 布尔。
 *
 * 审计原文：`AIUnavailableError` 的 `fallback` 同时承载取消 / 非平面图 / 超时 / 503 多种原因，
 * 调用方只能靠 `fallback === false` 猜。本批补 `code` + `retryable`，**回退语义零变化**。
 *
 * 断言矩阵：
 *   已取消        → code=aborted, fallback=false, retryable=false
 *   503 模型未就绪 → code=model-not-ready, fallback=true, retryable=true
 *   422 非平面图   → code=unrecognizable, fallback=false, retryable=false
 *   500 其它     → code=http-error, fallback=true, retryable=true
 *   超时         → code=timeout, fallback=true, retryable=true
 */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  recognizeFloorPlanAI,
  AIUnavailableError,
} from '../../src/engine/fengshui/yang/floorplan_ai_client.ts';

const fakeImageData = { width: 8, height: 8, data: new Uint8ClampedArray(8 * 8 * 4) } as unknown as ImageData;

beforeEach(() => {
  // jsdom 没有 canvas 2d ⇒ 给最小桩（只用于走完"压缩上传"这一步）
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    putImageData: () => {}, drawImage: () => {},
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mockFetch(status: number, body: unknown = {}) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json' },
  })));
}

async function expectCode(p: Promise<unknown>): Promise<AIUnavailableError> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(AIUnavailableError);
    return e as AIUnavailableError;
  }
  throw new Error('应当抛出 AIUnavailableError');
}

describe('B5653 · AI 通道错误代号', () => {
  it('已取消 ⇒ aborted / 不回退 / 不可重试', async () => {
    const ac = new AbortController();
    ac.abort();
    const err = await expectCode(recognizeFloorPlanAI(fakeImageData, { signal: ac.signal }));
    expect(err.code).toBe('aborted');
    expect(err.fallback).toBe(false);
    expect(err.retryable).toBe(false);
  });

  it('503 ⇒ model-not-ready / 回退 / 可重试', async () => {
    mockFetch(503, { error: '模型未加载' });
    const err = await expectCode(recognizeFloorPlanAI(fakeImageData));
    expect(err.code).toBe('model-not-ready');
    expect(err.fallback).toBe(true);
    expect(err.retryable).toBe(true);
  });

  it('422 ⇒ unrecognizable / 不回退 / 不可重试（提示换图）', async () => {
    mockFetch(422, { error: '不是平面图' });
    const err = await expectCode(recognizeFloorPlanAI(fakeImageData));
    expect(err.code).toBe('unrecognizable');
    expect(err.fallback).toBe(false);
    expect(err.retryable).toBe(false);
  });

  it('500 ⇒ http-error / 回退 / 可重试', async () => {
    mockFetch(500, { error: 'boom' });
    const err = await expectCode(recognizeFloorPlanAI(fakeImageData));
    expect(err.code).toBe('http-error');
    expect(err.retryable).toBe(true);
  });

  it('超时（AbortError 且用户未取消）⇒ timeout / 回退 / 可重试', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      const e = new Error('The operation was aborted');
      e.name = 'AbortError';
      throw e;
    }));
    const err = await expectCode(recognizeFloorPlanAI(fakeImageData));
    expect(err.code).toBe('timeout');
    expect(err.fallback).toBe(true);
    expect(err.retryable).toBe(true);
  });

  it('网络异常 ⇒ network / 可重试（反证：不是所有错误都叫 timeout）', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    const err = await expectCode(recognizeFloorPlanAI(fakeImageData));
    expect(err.code).toBe('network');
    expect(err.retryable).toBe(true);
  });

  it('旧构造签名仍然可用（fallback 为第二参，code 默认 network）', () => {
    const err = new AIUnavailableError('x', false);
    expect(err.fallback).toBe(false);
    expect(err.code).toBe('network');
  });
});
