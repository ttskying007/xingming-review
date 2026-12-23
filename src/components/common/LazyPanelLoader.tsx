import React, { useState, useEffect } from 'react';
import LoadingSkeleton from '../visualizations/LoadingSkeleton.tsx';

/**
 * 懒加载面板安全包装（偶发渲染错误治理）：
 * - 动态 import 失败（网络抖动/隧道断开/Vite 模块加载失败）时，捕获错误不冒泡到整页
 * - 显示「加载失败」占位 + 手动重试 + 刷新页面；自动重试（指数退避，最多 3 次）
 * - 配合顶层 ErrorBoundary 双层防护：此处兜住懒加载错误，顶层兜住其余渲染错误
 *
 * 用法（App.tsx 懒加载面板）：
 *   const FengshuiYinPanel = lazyWithRetry(() => import('./components/panels/FengshuiYinPanel'));
 *   ... <LazyPanelBoundary><Panel/></LazyPanelBoundary>  （在 renderMainPanel 输出外包一层）
 *
 * ── 评审 BLOCKER 修复说明 ──
 * React.lazy 的 payload._status 一旦 Rejected 便永久缓存该错误，渲染层无法重置同一实例。
 * 因此「重试加载」必须让子树整体重挂载，并在重挂载时重新创建 React.lazy(factory)：
 *   1. lazyWithRetry 返回一个组件（而非 LazyExoticComponent），组件内部用 useState
 *      持有 React.lazy(factory) 实例，仅在挂载时创建一次；
 *   2. LazyPanelBoundary 捕获错误后点击「重试加载」→ retryKey 自增 → 用 key={retryKey}
 *      包裹 children 强制子树卸载重挂 → 面板组件重新挂载 → 重建全新 lazy 实例 → import() 重新发起。
 */

/**
 * 自动重试的动态 import 包装：返回一个可重试的懒加载组件。
 *
 * 与直接 React.lazy 的区别：
 * - 内部持有 lazy 实例（useState），子树重挂载时重新创建（新 payload，_status=0）
 * - import 失败自动重试：1s → 2s → 4s 指数退避，最多 max 次
 * - 自带 Suspense fallback（骨架屏），最内层捕获网络抖动
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
  max = 3,
): React.ComponentType<React.ComponentProps<T>> {
  const RetryLazyComponent = (props: React.ComponentProps<T>) => {
    // 每次挂载（含重试后的重挂载）都创建一个全新 lazy 实例——React.lazy Rejected 状态不可重置，
    // 只有新实例才能让 import() 重新发起
    const [LazyComp] = useState<React.LazyExoticComponent<T>>(() =>
      React.lazy(() => {
        let delay = 1000;
        let attempt = 0;
        const attemptLoad = (): Promise<{ default: T }> =>
          loader().catch((err: Error) => {
            attempt++;
            if (attempt >= max) throw err;
            // 评审 S1：指数退避（1s → 2s → 4s）；原实现 delay 未自增，实际为 1s/1s
            const wait = delay;
            delay *= 2;
            return new Promise<{ default: T }>((resolve) => setTimeout(resolve, wait)).then(attemptLoad);
          });
        return attemptLoad();
      }),
    );

    return (
      <React.Suspense
        fallback={
          <div className="flex flex-col gap-4 py-6 px-4">
            <LoadingSkeleton variant="bar" height={160} label="加载面板中…" />
            <LoadingSkeleton variant="table" height={120} />
            <LoadingSkeleton variant="grid" height={200} />
          </div>
        }
      >
        <LazyComp {...props} />
      </React.Suspense>
    );
  };
  return RetryLazyComponent;
}

/**
 * 面板级错误边界：捕获动态 import 失败等渲染错误，显示重试/刷新，不冒泡整页。
 *
 * 「重试加载」机制：retryKey 自增 → hasError 清除 → key={retryKey} 包裹 children
 * 强制子树卸载重挂 → 子树内的 lazyWithRetry 组件重建 lazy 实例 → import() 重新发起。
 */
export class LazyPanelBoundary extends React.Component<
  /**
   * `resetKey`（B4902）：**切换面板时自动清错误态**。
   *
   * 现场：`<LazyPanelBoundary label={activePanel}>` 包住整个面板区，**React 复用同一实例**
   * ⇒ `hasError` 与 `activePanel` 无关 ⇒ **A 面板崩了就一直是错误页，切到 B 也看不到 B**
   * （用户只会说"整个应用坏了"）。
   *
   * 修法用**组件能力**而不是"调用方记得写 key"：`getDerivedStateFromProps` 比对 `resetKey`，
   * 变了就清 `hasError`（与 `retryKey` 的自增语义分开：一个来自外部、一个来自"重试加载"按钮）。
   */
  { children: React.ReactNode; label?: string; resetKey?: string | number },
  { hasError: boolean; error?: Error; retryKey: number; lastResetKey?: string | number }
> {
  state: { hasError: boolean; error?: Error; retryKey: number; lastResetKey?: string | number } =
    { hasError: false, retryKey: 0 };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  /** B4902：`resetKey` 变化 ⇒ 清错误态（切面板不该继承上一个面板的崩溃） */
  static getDerivedStateFromProps(
    props: { resetKey?: string | number },
    state: { hasError: boolean; error?: Error; lastResetKey?: string | number },
  ) {
    if (props.resetKey !== state.lastResetKey) {
      return { hasError: false, error: undefined, lastResetKey: props.resetKey };
    }
    return null;
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // 日志可观测性（评审）：追加 label 与 componentStack（截断），便于定位具体面板
    console.warn(
      `[LazyPanelBoundary] 面板渲染错误（可重试） label=${this.props.label ?? '未知'}`,
      error?.message,
      info.componentStack?.slice(0, 200) ?? '',
    );
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center py-16 px-4 gap-3 text-center">
          <div className="text-3xl">⚠️</div>
          <p className="text-sm text-slate-300">{this.props.label ?? '面板'}加载失败</p>
          <p className="text-xs text-slate-500 max-w-md break-all font-mono">
            {this.state.error?.message || '网络异常'}
          </p>
          <div className="flex gap-2 mt-1">
            <button
              type="button"
              onClick={() => this.setState((s) => ({ hasError: false, error: undefined, retryKey: s.retryKey + 1 }))}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 rounded-lg text-sm cursor-pointer transition-colors"
            >
              重试加载
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 border border-slate-600 hover:border-slate-500 rounded-lg text-sm text-slate-300 cursor-pointer transition-colors"
            >
              刷新页面
            </button>
          </div>
          {typeof navigator !== 'undefined' && !navigator.onLine && (
            <p className="text-xs text-red-400 mt-1">当前处于离线状态，请检查网络连接</p>
          )}
        </div>
      );
    }
    // key={retryKey}：重试后强制子树整体重挂载 → 内部 lazyWithRetry 重建 lazy 实例
    return <div key={this.state.retryKey} className="contents">{this.props.children}</div>;
  }
}

/** 兼容旧引用的默认导出：作为纯错误边界包装（配合 lazyWithRetry + Suspense 使用） */
export default function LazyPanelLoader({ children, label }: { children: React.ReactNode; label?: string }) {
  return <LazyPanelBoundary label={label}>{children}</LazyPanelBoundary>;
}
