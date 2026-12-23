/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * useUISettings — 全局 UI 设置 hook（全局字体/强调色）
 *
 * 挂载即读 localStorage → 应用到 <html> CSS 变量（--accent / font-size），
 * 变更即保存并广播 UI_SETTINGS_CHANGE_EVENT；消费组件监听后重读生效。
 * 主题（深色/浅色/高对比）沿用 useThemeMode，本 hook 只负责字号与强调色。
 */

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_UI_SETTINGS,
  loadUISettings,
  resolveUISettings,
  saveUISettings,
  applyUISettingsToDom,
  notifyUISettingsChange,
  type UISettingsConfig,
} from "../services/ui_settings.ts";

export interface UISettingsState {
  settings: UISettingsConfig;
  /** 更新设置（合并补丁；自动保存 + 应用 DOM + 广播） */
  updateSettings: (patch: Partial<UISettingsConfig>) => void;
  /** 恢复默认（保存 + 应用 DOM + 广播） */
  resetSettings: () => void;
}

export function useUISettings(): UISettingsState {
  const [settings, setSettings] = useState<UISettingsConfig>(() => resolveUISettings(loadUISettings()));

  // 应用 DOM（首次挂载 + 设置变化）
  useEffect(() => {
    applyUISettingsToDom(settings);
  }, [settings]);

  // 持久化 + 广播：放在 effect 而非 setState updater 内（updater 须为纯函数，
  // StrictMode 下双调会双写 localStorage + 双广播）
  useEffect(() => {
    saveUISettings(settings);
    notifyUISettingsChange();
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<UISettingsConfig>) => {
    setSettings((prev) => resolveUISettings({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings({ ...DEFAULT_UI_SETTINGS });
  }, []);

  return { settings, updateSettings, resetSettings };
}
