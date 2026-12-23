/**
 * 结果卡片懒渲染容器（E20）
 *
 * 基于 IntersectionObserver：占位骨架进入视口（含 rootMargin 预读区）后才真正渲染子内容，
 * 一次显示后保持渲染（不反复卸载）。不支持 IO 的环境直接渲染。
 */

import React, { useState, useRef, useEffect } from 'react';

export interface LazyRevealProps {
  children: React.ReactNode;
  /** 占位骨架最小高度（px） */
  placeholderHeight?: number;
  /** 提前加载距离 */
  rootMargin?: string;
}

export default function LazyReveal({ children, placeholderHeight = 120, rootMargin = '160px' }: LazyRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible, rootMargin]);

  if (visible) return <>{children}</>;
  return (
    <div ref={ref} style={{ minHeight: placeholderHeight }} className="glass-card rounded-xl p-4 animate-pulse">
      <div className="h-3.5 w-1/2 rounded bg-slate-700/40 mb-3" />
      <div className="space-y-2">
        <div className="h-2.5 rounded bg-slate-700/30" />
        <div className="h-2.5 rounded bg-slate-700/30 w-5/6" />
      </div>
    </div>
  );
}
