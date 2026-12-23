/**
 * 发布前体检 — WebGL 可用性检测（B3.2 环境降级依据）
 * 断言：无 document 视为不可用、webgl2 上下文可用、结果缓存、reset 后重测
 * 注：项目测试环境为 node（无 jsdom），按 admin_token.test 惯例注入 mock document。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isWebGLAvailable, resetWebGLCache } from '../../src/utils/webgl_detect';

/** 构造假 document：createElement('canvas') 返回指定 getContext 实现的假 canvas */
function installFakeDocument(getContextImpl: ((type: string) => unknown) | null): void {
  const fakeCanvas = { getContext: getContextImpl ?? (() => null) };
  (globalThis as any).document = {
    createElement: (tag: string) => (tag === 'canvas' ? fakeCanvas : {}),
  };
}

describe('isWebGLAvailable（B3.2）', () => {
  const origDocument = (globalThis as any).document;

  beforeEach(() => {
    resetWebGLCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetWebGLCache();
    if (origDocument === undefined) delete (globalThis as any).document;
    else (globalThis as any).document = origDocument;
  });

  it('无 document 环境（node/SSR）→ 返回 false 且不抛错', () => {
    expect(isWebGLAvailable()).toBe(false);
  });

  it('存在 webgl2 上下文 → true', () => {
    installFakeDocument(() => ({}));
    expect(isWebGLAvailable()).toBe(true);
  });

  it('仅 webgl1 上下文 → true（降级链）', () => {
    // webgl2 返回 null，webgl 返回对象
    installFakeDocument((type: string) => (type === 'webgl' ? {} : null));
    expect(isWebGLAvailable()).toBe(true);
  });

  it('getContext 全部返回 null → false', () => {
    installFakeDocument(null);
    expect(isWebGLAvailable()).toBe(false);
  });

  it('结果缓存：同页面重复调用只创建一次 canvas', () => {
    installFakeDocument(() => ({}));
    const spy = vi.spyOn((globalThis as any).document, 'createElement');
    isWebGLAvailable();
    isWebGLAvailable();
    isWebGLAvailable();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('resetWebGLCache 后重新检测（环境变化场景）', () => {
    installFakeDocument(() => ({}));
    expect(isWebGLAvailable()).toBe(true);
    resetWebGLCache();
    delete (globalThis as any).document; // 模拟环境失效（如 context lost 后 document 不可用）
    expect(isWebGLAvailable()).toBe(false);
  });
});
