/**
 * B3601b 锁：行为上报（telemetry）**不能因为一个坏字段就丢整条事件**
 *
 * 与 `logger` 同一类问题：`reportActivity` 里原来是 `JSON.stringify(payload)` 包在 `try { } catch { }` 里，
 * 一旦 payload 里混进 DOM 节点/循环结构，**整条事件被静默丢弃**——既不报错也无日志，
 * 结果是"用户明明点了，数据里什么都没有"，排查时只会怀疑统计坏了。
 *
 * 现在：载荷走安全序列化（DOM → `<TAG>`、循环 → `[Circular]`），服务端收到的仍是合法 JSON。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { reportActivity } from '../../src/services/telemetry.ts';

vi.unstubAllGlobals();   // B5195：先解除别人的 fetch stub 再取真 fetch
const realFetch = globalThis.fetch;
const realLocalStorage = (globalThis as { localStorage?: unknown }).localStorage;
const calls: Array<{ url: string; body: string }> = [];

beforeEach(() => {
  calls.length = 0;
  // 最小 localStorage 桩（telemetry 用它缓存 sessionId）
  (globalThis as { localStorage?: unknown }).localStorage = {
    _m: new Map<string, string>(),
    getItem(k: string) { return this._m.get(k) ?? null; },
    setItem(k: string, v: string) { this._m.set(k, v); },
    removeItem(k: string) { this._m.delete(k); },
  };
  globalThis.fetch = vi.fn(async (url: unknown, init?: { body?: unknown }) => {
    calls.push({ url: String(url), body: String(init?.body ?? '') });
    return new Response('{}', { status: 200 });
  }) as unknown as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  if (realLocalStorage === undefined) delete (globalThis as { localStorage?: unknown }).localStorage;
  else (globalThis as { localStorage?: unknown }).localStorage = realLocalStorage;
});

describe('B3601b telemetry 安全序列化', () => {
  it('锁1：循环 + DOM 节点载荷 → 事件照样发出，且是合法 JSON', async () => {
    const cyclic: Record<string, unknown> = { kind: 'yin' };
    cyclic.me = cyclic;
    const btn = { nodeType: 1, nodeName: 'BUTTON' };
    reportActivity('panel', { extra: cyclic, target: btn, note: '阴宅面板' } as unknown as Record<string, unknown>);
    await new Promise((r) => setTimeout(r, 10));
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('/api/telemetry/activity');
    const j = JSON.parse(calls[0].body);
    expect(j.type).toBe('panel');
    expect(JSON.stringify(j)).toContain('[Circular]');
    expect(JSON.stringify(j)).toContain('<BUTTON>');
    expect(JSON.stringify(j)).toContain('阴宅面板');
  });

  it('锁2：正常载荷不受影响（字段原样）', async () => {
    reportActivity('stay', { seconds: 12, page: 'yin' } as unknown as Record<string, unknown>);
    await new Promise((r) => setTimeout(r, 10));
    const j = JSON.parse(calls[0].body);
    expect(j.seconds).toBe(12);
    expect(j.type).toBe('stay');
  });

  it('锁3：源码里载荷必须走 safeTelemetryJson（不得回到裸 stringify）', () => {
    const src = readFileSync(path.resolve(process.cwd(), 'src/services/telemetry.ts'), 'utf8');
    expect(src).toContain('function safeTelemetryJson');
    expect(src).toContain('const body = safeTelemetryJson({');
    // 反证：不得再出现 `const body = JSON.stringify({`
    expect(src).not.toContain('const body = JSON.stringify({');
  });
});
