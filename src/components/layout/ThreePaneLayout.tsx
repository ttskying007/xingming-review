/**
 * 风水面板三区布局容器（E19）
 *
 * 桌面（≥1024px）：左侧参数栏(clamp 180-300px 可折叠) / 中央主视图(最大区域) / 右侧结果栏(clamp 220-380px 可折叠)
 * 移动端（<1024px）：中央主视图全屏，参数/结果降级为底部抽屉
 * 悬浮计算按钮固定于中央视图底部；结果栏计算中可用 ResultSkeleton 骨架屏。
 *
 * 纯布局容器：不持有任何业务状态，分析逻辑全部留在调用方。
 */

import React, { useState, useEffect } from 'react';
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, SlidersHorizontal, ClipboardList, X } from 'lucide-react';

/** 视口断点 Hook（SSR 安全） */
function useIsDesktop(breakpointPx = 1024): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= breakpointPx : true
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(`(min-width: ${breakpointPx}px)`);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [breakpointPx]);
  return isDesktop;
}

export interface ThreePaneLayoutProps {
  /** 顶部标题区（可选，跨三栏） */
  header?: React.ReactNode;
  /** 左侧参数栏内容 */
  left: React.ReactNode;
  /** 中央主视图内容 */
  center: React.ReactNode;
  /** 右侧结果栏内容 */
  right: React.ReactNode;
  /** 移动端抽屉标题 */
  leftTitle?: string;
  rightTitle?: string;
  /** 悬浮计算按钮（固定在中央视图底部居中） */
  floatingAction?: React.ReactNode;
}

export default function ThreePaneLayout({
  header, left, center, right,
  leftTitle = '参数设置', rightTitle = '分析结果',
  floatingAction,
}: ThreePaneLayoutProps) {
  const isDesktop = useIsDesktop();
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState<'left' | 'right' | null>(null);

  if (isDesktop) {
    return (
      <div className="flex flex-col h-full min-h-0 gap-2">
        {header}
        <div className="flex-1 min-h-0 flex gap-2">
          {/* 左侧参数栏 */}
          {/* R2-6: 栏宽 clamp 按视口比例收缩（zoom 改变视口 CSS 宽度时中央不再被压成极小） */}
          {/* G61: 下限 180→210（单栏完整显示输入控件，避免双列挤压） */}
          <div className={`shrink-0 transition-all duration-200 overflow-hidden ${leftOpen ? 'w-[clamp(210px,20vw,310px)]' : 'w-0'}`}>
            <div className="w-[clamp(210px,20vw,310px)] h-full overflow-y-auto pr-1 space-y-3">{left}</div>
          </div>
          <button
            onClick={() => setLeftOpen(v => !v)}
            title={leftOpen ? '折叠参数栏' : '展开参数栏'}
            className="shrink-0 self-stretch w-5 flex items-center justify-center rounded-md bg-theme-inset border border-theme text-slate-500 hover:text-slate-200 hover:border-slate-500/50 cursor-pointer transition-colors"
          >
            {leftOpen ? <PanelLeftClose className="w-3.5 h-3.5" /> : <PanelLeftOpen className="w-3.5 h-3.5" />}
          </button>

          {/* 中央主视图 */}
          <div className="flex-1 min-w-0 h-full relative flex flex-col">
            {/* B3326：有浮动操作时预留底部空间，避免 CTA 遮挡最后一块内容（门店图例实证被盖） */}
            <div className={`flex-1 min-h-0 overflow-y-auto ${floatingAction ? 'pb-16' : ''}`}>{center}</div>
            {floatingAction && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 drop-shadow-xl">
                {floatingAction}
              </div>
            )}
          </div>

          <button
            onClick={() => setRightOpen(v => !v)}
            title={rightOpen ? '折叠结果栏' : '展开结果栏'}
            className="shrink-0 self-stretch w-5 flex items-center justify-center rounded-md bg-theme-inset border border-theme text-slate-500 hover:text-slate-200 hover:border-slate-500/50 cursor-pointer transition-colors"
          >
            {rightOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
          </button>
          {/* 右侧结果栏 */}
          <div className={`shrink-0 transition-all duration-200 overflow-hidden ${rightOpen ? 'w-[clamp(220px,26vw,380px)]' : 'w-0'}`}>
            <div className="w-[clamp(220px,26vw,380px)] h-full overflow-y-auto pl-1 space-y-3">{right}</div>
          </div>
        </div>
      </div>
    );
  }

  // 移动端：中央全屏 + 底部抽屉
  return (
    <div className="flex flex-col h-full min-h-0 gap-2">
      {header}
      <div className="flex-1 min-h-0 overflow-y-auto relative">
        {center}
        {floatingAction && (
          <div className="sticky bottom-2 flex justify-center z-20 pointer-events-none">
            <div className="pointer-events-auto drop-shadow-xl">{floatingAction}</div>
          </div>
        )}
      </div>
      {/* 底部工具条 */}
      <div className="shrink-0 flex gap-2">
        <button
          onClick={() => setMobileDrawer('left')}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-theme-inset border border-theme text-xs text-slate-300 cursor-pointer hover:border-slate-500/50 transition-colors"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />{leftTitle}
        </button>
        <button
          onClick={() => setMobileDrawer('right')}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-theme-inset border border-theme text-xs text-slate-300 cursor-pointer hover:border-slate-500/50 transition-colors"
        >
          <ClipboardList className="w-3.5 h-3.5" />{rightTitle}
        </button>
      </div>
      {/* 底部抽屉 */}
      {mobileDrawer && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60" onClick={() => setMobileDrawer(null)}>
          <div
            className="max-h-[78vh] flex flex-col rounded-t-2xl bg-theme-card border-t border-theme"
            onClick={e => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-theme">
              <span className="text-xs font-bold text-slate-200">
                {mobileDrawer === 'left' ? leftTitle : rightTitle}
              </span>
              <button onClick={() => setMobileDrawer(null)} className="text-slate-500 hover:text-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {mobileDrawer === 'left' ? left : right}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** 结果栏计算中骨架屏 */
export function ResultSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: cards }).map((_, i) => (
        <div key={i} className="glass-card rounded-xl p-4 animate-pulse">
          <div className="h-3.5 w-1/2 rounded bg-slate-700/40 mb-3" />
          <div className="space-y-2">
            <div className="h-2.5 rounded bg-slate-700/30" />
            <div className="h-2.5 rounded bg-slate-700/30 w-5/6" />
            <div className="h-2.5 rounded bg-slate-700/30 w-2/3" />
          </div>
          <div className="grid grid-cols-4 gap-1.5 mt-3">
            {Array.from({ length: 4 }).map((_, j) => (
              <div key={j} className="h-10 rounded bg-slate-700/20" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
