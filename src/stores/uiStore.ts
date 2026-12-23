/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * UI 全局状态管理 — Zustand Store
 * 管理标签页、侧边栏、设置抽屉等 UI 状态
 */

import { create } from 'zustand';

export interface UIState {
  activeTab: string;
  sideNavOpen: boolean;
  settingsDrawerOpen: boolean;
  // actions
  setActiveTab: (tab: string) => void;
  toggleSideNav: () => void;
  toggleSettings: () => void;
  openSettings: () => void;
  closeSettings: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeTab: 'overview',
  sideNavOpen: true,
  settingsDrawerOpen: false,
  setActiveTab: (tab) => set({ activeTab: tab }),
  toggleSideNav: () => set((s) => ({ sideNavOpen: !s.sideNavOpen })),
  toggleSettings: () => set((s) => ({ settingsDrawerOpen: !s.settingsDrawerOpen })),
  openSettings: () => set({ settingsDrawerOpen: true }),
  closeSettings: () => set({ settingsDrawerOpen: false }),
}));
