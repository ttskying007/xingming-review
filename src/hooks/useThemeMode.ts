/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 主题切换 Hook（G7.4）
 * 深色/浅色/跟随系统/高对比 四态循环（计划要求前三态，保留高对比作为附加态），
 * localStorage 持久化，跟随系统时监听 prefers-color-scheme 变化，
 * 通过 <html> class（light-theme / high-contrast）应用 CSS 变量主题。
 */

import React, { useState, useEffect, useCallback } from "react";
import { Moon, Sun, Monitor, Contrast } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { t } from "../utils/i18n.ts";

export type ThemeMode = "dark" | "light" | "system" | "high-contrast";

const STORAGE_KEY = "xmsy-theme-mode";

/** 主题循环顺序：深色 → 亮色 → 跟随系统 → 高对比 */
export const THEME_MODES: ThemeMode[] = ["dark", "light", "system", "high-contrast"];

export const THEME_ICONS: Record<ThemeMode, LucideIcon> = {
  dark: Moon,
  light: Sun,
  system: Monitor,
  "high-contrast": Contrast,
};

export interface ThemeModeState {
  themeMode: ThemeMode;
  setThemeMode: (m: ThemeMode) => void;
  cycleTheme: () => void;
  /** 解析后的实际明暗："dark" | "light"（跟随系统已解析） */
  resolved: "dark" | "light";
  /** 容器兜底主题类（<html> 已全局挂载） */
  themeClass: string;
  themeLabel: string;
  ThemeIcon: LucideIcon;
}

/**
 * B4438 —— **默认主题必须是 `dark`**（此前是 `system`）。
 *
 * 现场：视觉设计（DESIGN.md「Astrolabe Dark 星轨浑仪」）是为深色做的，
 * 但默认 `system` ⇒ 系统浅色（Windows/macOS 默认浅色）时整站渲染成 `light-theme`，
 * 与设计相反、对比也对不上（用户反馈"默认主题显示为黑色"→ 实际是**默认不是黑**）。
 *
 * 处置：**没有保存过偏好时**默认 `dark`；用户主动选过 `system/light/high-contrast` 一律尊重保存值。
 */
export const DEFAULT_THEME_MODE: ThemeMode = "dark";

function readSaved(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && (THEME_MODES as string[]).includes(saved)) return saved as ThemeMode;
  } catch {
    /* localStorage 不可用时回退 */
  }
  return DEFAULT_THEME_MODE;
}

function systemPrefersDark(): boolean {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return true;
  }
}

export function useThemeMode(): ThemeModeState {
  const [themeMode, setThemeMode] = useState<ThemeMode>(readSaved);
  const [systemDark, setSystemDark] = useState<boolean>(systemPrefersDark);

  // 跟随系统：监听 prefers-color-scheme 变化
  useEffect(() => {
    try {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    } catch {
      return undefined;
    }
  }, []);

  // 持久化
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, themeMode);
    } catch {
      /* ignore */
    }
  }, [themeMode]);

  const resolved: "dark" | "light" =
    themeMode === "system"
      ? systemDark ? "dark" : "light"
      : themeMode === "high-contrast"
        ? "dark"
        : themeMode;

  // 应用 CSS 变量主题类到 <html>：使覆盖对 body、fixed 浮层、portal 全部生效
  useEffect(() => {
    const el = document.documentElement;
    el.classList.remove("light-theme", "high-contrast");
    if (resolved === "light") el.classList.add("light-theme");
    if (themeMode === "high-contrast") el.classList.add("high-contrast");
  }, [themeMode, resolved]);

  const cycleTheme = useCallback(() => {
    setThemeMode((m) => THEME_MODES[(THEME_MODES.indexOf(m) + 1) % THEME_MODES.length]);
  }, []);

  return {
    themeMode,
    setThemeMode,
    cycleTheme,
    resolved,
    themeClass: resolved === "light" ? "light-theme" : "",
    themeLabel: t(`topbar.theme.${themeMode}`),
    ThemeIcon: THEME_ICONS[themeMode],
  };
}
