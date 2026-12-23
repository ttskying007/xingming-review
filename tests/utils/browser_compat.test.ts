/**
 * A10 浏览器兼容补强测试：ensureBrowserCompat 幂等性 + polyfill 行为
 * （vitest environment=node：以 globalThis 模拟 window，验证缺失时安装）
 */
import { describe, it, expect, vi, afterEach, beforeAll } from 'vitest';
import { ensureBrowserCompat } from '../../src/utils/browser_compat';

describe('ensureBrowserCompat（A10 旧内核兼容）', () => {
  beforeAll(() => {
    // node 环境无 window → 以 globalThis 替身（模拟浏览器全局）
    (globalThis as any).window = globalThis;
    (globalThis as any).addEventListener = () => {};
    (globalThis as any).removeEventListener = () => {};
  });

  afterEach(() => {
    delete (globalThis as any).ResizeObserver;
    delete (globalThis as any).IntersectionObserver;
  });

  it('缺失时安装 ResizeObserver polyfill 且幂等', () => {
    ensureBrowserCompat();
    const RO = (globalThis as any).ResizeObserver;
    expect(RO).toBeDefined();
    const inst = new RO((entries: unknown[]) => { void entries; });
    expect(typeof inst.observe).toBe('function');
    expect(typeof inst.disconnect).toBe('function');
    // 幂等：再次调用不报错
    ensureBrowserCompat();
  });

  it('polyfill observe 后首帧回调（对齐原生行为）', async () => {
    ensureBrowserCompat();
    const RO = (globalThis as any).ResizeObserver;
    const cb = vi.fn();
    const inst = new RO(cb);
    const el = { getBoundingClientRect: () => ({ width: 100, height: 50, top: 0, left: 0, right: 100, bottom: 50, x: 0, y: 0, toJSON: () => ({}) }) };
    inst.observe(el);
    await new Promise(r => setTimeout(r, 10));
    expect(cb).toHaveBeenCalled();
    expect(cb.mock.calls[0][0][0].target).toBe(el);
  });

  it('缺失时安装 IntersectionObserver polyfill（直接可见）', () => {
    ensureBrowserCompat();
    const IO = (globalThis as any).IntersectionObserver;
    expect(IO).toBeDefined();
    const cb = vi.fn();
    const inst = new IO(cb);
    const el = { getBoundingClientRect: () => ({}) };
    inst.observe(el);
    expect(cb).toHaveBeenCalled();
    expect(cb.mock.calls[0][0][0].isIntersecting).toBe(true);
  });
});
