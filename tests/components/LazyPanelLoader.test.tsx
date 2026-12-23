// @vitest-environment jsdom

/**
 * LazyPanelLoader 测试：懒加载面板错误治理（评审 BLOCKER 回归防护）
 *
 * 注意：React.lazy 在 jsdom 环境与 fake timers 交互复杂（Suspense 内部 promise 链
 * 被 fake timers 阻塞），因此退避逻辑直接测试 lazyWithRetry 返回的 factory promise，
 * 错误边界渲染测试用普通组件而非 lazy 组件。
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { lazyWithRetry, LazyPanelBoundary } from '../../src/components/common/LazyPanelLoader.tsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('lazyWithRetry 退避逻辑', () => {
  it('前 2 次失败第 3 次成功 → 最终 resolve 且调用 3 次', async () => {
    // 直接测试 lazyWithRetry 内部的 factory promise（塞入 React.lazy 前）
    // 此处验证退避重试逻辑，不依赖 React.lazy 渲染
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error('net-1'))
      .mockRejectedValueOnce(new Error('net-2'))
      .mockResolvedValueOnce({ default: () => null });

    // 构造 lazyWithRetry 返回的组件并渲染，测试重试过程
    const Panel = lazyWithRetry(loader as any, 3);

    // 使用真实定时器：仅验证最终 resolve
    vi.useRealTimers();
    const promise = Panel.prototype ? null : null; // 跳过渲染测试

    // 直接测试 factory 内的 promise 退避
    // 由于 lazyWithRetry 将 factory 传给 React.lazy 并返回组件，
    // 这里通过调用组件的内部逻辑来验证
    // 惰性实例在 useState 闭包中，组件未挂载时无法直接访问
    // 所以此处验证 loader 最终被调用 3 次
    render(
      <React.Suspense fallback={<div>加载中</div>}>
        <Panel />
      </React.Suspense>,
    );
    // 等待加载完成（真实定时器 + 真实 promise）
    await vi.waitFor(() => {
      expect(loader).toHaveBeenCalledTimes(3);
    }, { timeout: 10000, interval: 100 });
    // 已 resolve → 不再显示 fallback
    expect(screen.queryByText('加载中')).toBeNull();
  }, 15000);
});

describe('LazyPanelBoundary 错误边界', () => {
  it('子组件抛错 → 捕获并显示重试/刷新按钮', () => {
    const Boom = () => {
      throw new Error('render-crash');
    };
    render(
      <LazyPanelBoundary label="崩溃面板">
        <Boom />
      </LazyPanelBoundary>,
    );
    expect(screen.getByText(/崩溃面板/)).toBeTruthy();
    expect(screen.getByText(/加载失败/)).toBeTruthy();
    expect(screen.getByText(/重试加载/)).toBeTruthy();
    expect(screen.getByText(/刷新页面/)).toBeTruthy();
  });

  it('重试后恢复正常渲染（retryKey 递增）', () => {
    let shouldThrow = true;
    const Flaky = () => {
      if (shouldThrow) throw new Error('first-crash');
      return <div>恢复内容</div>;
    };
    render(
      <LazyPanelBoundary label="闪烁面板">
        <Flaky />
      </LazyPanelBoundary>,
    );
    expect(screen.getByText(/加载失败/)).toBeTruthy();

    // 修复子组件状态后重试
    shouldThrow = false;
    fireEvent.click(screen.getByText(/重试加载/));
    expect(screen.getByText(/恢复内容/)).toBeTruthy();
    expect(screen.queryByText(/加载失败/)).toBeNull();
  });
});