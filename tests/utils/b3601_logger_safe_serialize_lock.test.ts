/**
 * B3601 锁：日志上报**不能把真错误换成序列化错误**
 *
 * 证据（10-21 真实用户 `client_errors`）：
 *   `分析失败: Converting circular structure to JSON --> starting at object with constructor 'HTMLButtonElement' …`
 * 调用方 `logger.error(模块, '分析失败:', err, 某个 DOM/事件对象)` 时，`JSON.stringify(参数)` 抛循环结构异常，
 * 被外层 catch 吞掉 → **真正的错误原因消失**，上报出去的是序列化错误本身，排查方向被带偏。
 *
 * 现在：`safeSerialize()` 永不抛错，DOM 节点降级成 `<DIV>`、循环引用标 `[Circular]`、异常对象取 stack。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { safeSerialize } from '../../src/utils/logger.ts';

describe('B3601 安全序列化', () => {
  it('锁1：循环引用 → [Circular]，不抛错', () => {
    const a: Record<string, unknown> = { name: '阴宅分析' };
    a.self = a;
    const out = safeSerialize(a);
    expect(out).toContain('阴宅分析');
    expect(out).toContain('[Circular]');
  });

  it('锁2：DOM 节点降级成标签名（不打印整棵树、不触发循环）', () => {
    // 用最小 DOM 形状模拟（node 环境无真实 DOM）
    const btn = { nodeType: 1, nodeName: 'BUTTON', children: [] as unknown[], parentNode: null as unknown };
    btn.children.push(btn);
    btn.parentNode = btn;
    const out = safeSerialize({ target: btn });
    expect(out).toContain('<BUTTON>');
    expect(out).not.toContain('children');
  });

  it('锁3：Error 取 stack（这是"真错误"最该保留的部分）', () => {
    const err = new Error('阴宅分析失败: coordinates is undefined');
    const out = safeSerialize(err);
    expect(out).toContain('阴宅分析失败');
    expect(out).toContain('coordinates');
  });

  it('锁4：标量/字符串/函数/超长都有明确形态（截断不炸）', () => {
    expect(safeSerialize('x'.repeat(1000), 10)).toHaveLength(10);
    expect(safeSerialize(42)).toBe('42');
    expect(safeSerialize(true)).toBe('true');
    expect(safeSerialize(undefined)).toBe('undefined');
    expect(safeSerialize(null)).toBe('null');
    expect(safeSerialize(() => 1)).toBe('[Function]');
  });

  it('锁5：上报路径改用 safeSerialize（不得再有裸 JSON.stringify 参数）', () => {
    const src = readFileSync(path.resolve(process.cwd(), 'src/utils/logger.ts'), 'utf8');
    expect(src).toContain('export function safeSerialize');
    expect(src).toContain('const msg = args.map((a) => safeSerialize(a, 600))');
    expect(src).not.toContain("typeof a === 'string' ? a : JSON.stringify(a)");
    // 本地展示（stringifyArgs）同样不得裸 stringify
    expect(src).toContain("return args.map(a => safeSerialize(a, 300)).join(' ')");
  });
});

/**
 * 端到端：真 logger.error 里塞一个循环对象 + DOM 节点 →
 * 上报体必须是**合法 JSON**，且消息里含真错误文本。
 */
describe('B3601 日志上报不吞真错误', () => {
  vi.unstubAllGlobals();   // B5195：先解除别人的 fetch stub 再取真 fetch
  const realFetch = globalThis.fetch;
  const realWindow = (globalThis as { window?: unknown }).window;
  const calls: Array<{ url: string; body: string }> = [];

  beforeEach(() => {
    calls.length = 0;
    (globalThis as { window?: unknown }).window = { location: { href: 'http://localhost/' } };
    globalThis.fetch = vi.fn(async (url: unknown, init?: { body?: unknown }) => {
      calls.push({ url: String(url), body: String(init?.body ?? '') });
      return new Response('{}', { status: 200 });
    }) as unknown as typeof fetch;
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
    (globalThis as { window?: unknown }).window = realWindow;
  });

  it('锁6：循环参数下仍发出合法 JSON，且保留真错误文本', async () => {
    const { logger } = await import('../../src/utils/logger.ts');
    const cyclic: Record<string, unknown> = { tag: 'cyclic-arg' };
    cyclic.loop = cyclic;
    const btn = { nodeType: 1, nodeName: 'BUTTON' };
    logger.error('阴宅分析', '分析失败:', new Error('coordinates undefined at step 8'), cyclic, btn);
    // fetch 是 fire-and-forget；给它一个 tick
    await new Promise((r) => setTimeout(r, 10));
    expect(calls.length).toBe(1);
    const parsed = JSON.parse(calls[0].body) as { message: string; module: string };
    expect(parsed.module).toBe('阴宅分析');
    expect(parsed.message).toContain('coordinates undefined');
    expect(parsed.message).toContain('[Circular]');
    expect(parsed.message).toContain('<BUTTON>');
    expect(parsed.message).not.toContain('Converting circular structure');
  });
});
