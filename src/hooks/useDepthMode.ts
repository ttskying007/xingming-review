/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 深浅模式 Hook（G7.4）
 * 原"概览/专业"切换已改为主题切换（见 useThemeMode），
 * 深度模式不再提供切换入口，恒为 professional（专业模式），
 * hook 保留以供后续按需恢复切换功能。
 */

import React, { useState, useCallback } from "react";

export type DepthMode = "overview" | "professional";

export interface DepthModeState {
  mode: DepthMode;
  setMode: React.Dispatch<React.SetStateAction<DepthMode>>;
  toggle: () => void;
  isDeep: boolean;
}

export function useDepthMode(): DepthModeState {
  const [mode, setMode] = useState<DepthMode>("professional");
  const toggle = useCallback(() => {
    setMode((m) => (m === "overview" ? "professional" : "overview"));
  }, []);
  return { mode, setMode, toggle, isDeep: mode === "professional" };
}
