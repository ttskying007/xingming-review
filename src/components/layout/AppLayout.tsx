/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 整体布局框架：顶栏 + 左侧导航 + 主内容 + 底栏
 * 响应式三档：
 *   - 移动端（<768px）：左导航变为底部Tab栏
 *   - 平板（768-1024px）：左导航收窄为图标
 *   - 桌面（>1024px）：完整左导航
 */

import React from "react";

interface AppLayoutProps {
  topbar: React.ReactNode;
  sidebar: React.ReactNode;
  main: React.ReactNode;
  bottombar: React.ReactNode;
  /** 移动端底部Tab栏（可选，若不传则复用 sidebar） */
  mobileTabBar?: React.ReactNode;
}

export default function AppLayout({ topbar, sidebar, main, bottombar, mobileTabBar }: AppLayoutProps) {
  return (
    <div
      className="app-root h-screen flex flex-col overflow-hidden"
      style={{
        backgroundColor: "var(--bg-primary, #0a0a1a)",
        color: "var(--text-primary, #e0e0e0)",
        // B4392：**不许在这里写死字体栈** —— 它是 `--font-sans` 的第二份副本，
        // 改 CSS 时它不会跟着变（实测：补了中文兜底后，标题仍渲染成旧栈）。
        fontFamily: 'var(--font-sans)',
      }}
    >
      {/* Q3: 氛围层——网格纹理 + app-root 径向渐变背景（z-index:-1 垫底，不拦截交互） */}
      <div className="main-grid-atmosphere" aria-hidden="true" />
      {/* 顶栏 - 固定高度 */}
      <div className="shrink-0 z-20">{topbar}</div>

      {/* 中间区域：侧栏 + 主内容 */}
      <div className="flex-1 flex min-h-0">
        {/* 左侧导航
            - 移动端: 隐藏（由底部Tab栏替代）
            - 平板 (md): 显示图标栏（窄）
            - 桌面 (lg): 显示完整侧栏
        */}
        <aside className="shrink-0 z-10 hidden md:flex md:flex-col">
          {sidebar}
        </aside>

        {/* 主内容区 - 滚动 */}
        <main className="flex-1 min-w-0 overflow-y-auto custom-scrollbar p-3 md:p-4">
          {main}
        </main>
      </div>

      {/* 移动端底部Tab导航栏（仅在 <768px 时显示） */}
      <div className="shrink-0 z-30 md:hidden">
        {mobileTabBar || sidebar}
      </div>

      {/* 底栏 - 固定高度（在移动端隐藏，因底部Tab栏已占据） */}
      <div className="shrink-0 z-20 hidden md:block">{bottombar}</div>
    </div>
  );
}
